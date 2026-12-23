package main

import (
	"bytes"
	"encoding/json"
	"image/jpeg"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func newTestServer(t *testing.T) (*httptest.Server, *Visits) {
	t.Helper()
	dir := t.TempDir()
	store, err := NewFileStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	visits, err := OpenVisits(filepath.Join(dir, "visitors.json"))
	if err != nil {
		t.Fatal(err)
	}
	srv, err := NewServer(Config{BaseURL: "https://greeting.example"}, store, visits, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	ts := httptest.NewServer(srv.Routes())
	t.Cleanup(ts.Close)
	return ts, visits
}

func form(t *testing.T, fields map[string]string) (*bytes.Buffer, string) {
	t.Helper()
	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	for k, v := range fields {
		w.WriteField(k, v)
	}
	w.Close()
	return &b, w.FormDataContentType()
}

type created struct {
	Card      PublicCard `json:"card"`
	EditToken string     `json:"editToken"`
	URL       string     `json:"url"`
}

func TestCardShareImages(t *testing.T) {
	ts, _ := newTestServer(t)
	for _, greeting := range []Greeting{GreetingChristmas, GreetingNewYear} {
		for _, design := range designs {
			for _, lang := range []Lang{LangEN, LangTH} {
				t.Run(string(greeting)+"/"+string(design)+"/"+string(lang), func(t *testing.T) {
					c, code := create(t, ts, map[string]string{
						"design": string(design), "lang": string(lang), "greeting": string(greeting), "message": "Warm wishes", "from": "A friend",
					})
					if code != http.StatusCreated || c.Card.Greeting != greeting {
						t.Fatalf("create: status %d, greeting %q", code, c.Card.Greeting)
					}
					name := string(design)
					if greeting == GreetingNewYear {
						name += "-new-year"
					}
					if lang == LangTH {
						name += "-th"
					}
					imagePath := "/og/" + name + ".jpg" + shareImageVersion
					page, err := http.Get(ts.URL + "/c/" + c.Card.ID)
					if err != nil {
						t.Fatal(err)
					}
					defer page.Body.Close()
					body, err := io.ReadAll(page.Body)
					if err != nil {
						t.Fatal(err)
					}
					want := `property="og:image" content="https://greeting.example` + imagePath + `"`
					if page.StatusCode != http.StatusOK || !strings.Contains(string(body), want) {
						t.Fatalf("card page needs the share image %s", imagePath)
					}
					image, err := http.Get(ts.URL + imagePath)
					if err != nil {
						t.Fatal(err)
					}
					defer image.Body.Close()
					if image.StatusCode != http.StatusOK || image.Header.Get("Content-Type") != "image/jpeg" {
						t.Fatalf("share image returned %d (%s)", image.StatusCode, image.Header.Get("Content-Type"))
					}
					cfg, err := jpeg.DecodeConfig(image.Body)
					if err != nil || cfg.Width != 1200 || cfg.Height != 630 {
						t.Fatalf("share image is %dx%d: %v", cfg.Width, cfg.Height, err)
					}
				})
			}
		}
	}
}

func create(t *testing.T, ts *httptest.Server, fields map[string]string) (created, int) {
	t.Helper()
	body, ct := form(t, fields)
	res, err := http.Post(ts.URL+"/api/cards", ct, body)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var c created
	json.NewDecoder(res.Body).Decode(&c)
	return c, res.StatusCode
}

func TestCreateViewEditDelete(t *testing.T) {
	ts, _ := newTestServer(t)
	c, code := create(t, ts, map[string]string{
		"design": "tuktuk", "lang": "th", "to": "แม่", "message": "สุขสันต์วันคริสต์มาส\r\n\r\n\r\nรักนะ", "from": "ลูก", "timeZone": "Asia/Bangkok",
	})
	if code != http.StatusCreated {
		t.Fatalf("create: %d", code)
	}
	if !ValidID(c.Card.ID) || c.EditToken == "" || c.URL != "https://greeting.example/c/"+c.Card.ID {
		t.Fatalf("unexpected create result: %+v", c)
	}
	if c.Card.Greeting != GreetingChristmas {
		t.Fatalf("blank greeting should default to Christmas, got %q", c.Card.Greeting)
	}
	if c.Card.Message != "สุขสันต์วันคริสต์มาส\n\nรักนะ" {
		t.Errorf("message not cleaned: %q", c.Card.Message)
	}
	if c.Card.TimeZone != "Asia/Bangkok" || c.Card.WrittenAt.IsZero() {
		t.Errorf("date not stamped: %+v", c.Card)
	}

	// The friend's page carries the card and Thai share text, never the token.
	res, _ := http.Get(ts.URL + "/c/" + c.Card.ID)
	page, _ := io.ReadAll(res.Body)
	res.Body.Close()
	if res.StatusCode != 200 || !strings.Contains(string(page), "การ์ดคริสต์มาสจาก ลูก") || strings.Contains(string(page), c.EditToken) {
		t.Fatalf("card page wrong: %d", res.StatusCode)
	}

	// Editing needs the token.
	body, ct := form(t, map[string]string{"design": "forest", "lang": "en", "message": "Hi", "from": "Me"})
	req, _ := http.NewRequest(http.MethodPut, ts.URL+"/api/cards/"+c.Card.ID, body)
	req.Header.Set("Content-Type", ct)
	req.Header.Set("Authorization", "Bearer wrong")
	if res, _ := http.DefaultClient.Do(req); res.StatusCode != http.StatusForbidden {
		t.Fatalf("edit with wrong token: %d", res.StatusCode)
	}
	fields := map[string]string{"design": "forest", "lang": "en", "message": "Hi", "from": "Me", "greeting": "new-year"}
	for range 2 {
		body, ct = form(t, fields)
		req, _ = http.NewRequest(http.MethodPut, ts.URL+"/api/cards/"+c.Card.ID, body)
		req.Header.Set("Content-Type", ct)
		req.Header.Set("Authorization", "Bearer "+c.EditToken)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		var updated created
		err = json.NewDecoder(res.Body).Decode(&updated)
		res.Body.Close()
		if err != nil || res.StatusCode != http.StatusOK || updated.Card.Greeting != GreetingNewYear {
			t.Fatalf("edit: status %d, greeting %q, error %v", res.StatusCode, updated.Card.Greeting, err)
		}
		delete(fields, "greeting") // Older clients can edit the card without changing its banner.
	}

	req, _ = http.NewRequest(http.MethodDelete, ts.URL+"/api/cards/"+c.Card.ID, nil)
	req.Header.Set("Authorization", "Bearer "+c.EditToken)
	if res, _ := http.DefaultClient.Do(req); res.StatusCode != http.StatusNoContent {
		t.Fatalf("delete: %d", res.StatusCode)
	}
	if res, _ := http.Get(ts.URL + "/c/" + c.Card.ID); res.StatusCode != http.StatusNotFound {
		t.Fatalf("deleted card still there: %d", res.StatusCode)
	}
}

func TestCreateNeedsMessageAndName(t *testing.T) {
	ts, _ := newTestServer(t)
	if _, code := create(t, ts, map[string]string{"design": "forest", "lang": "en", "message": " ", "from": ""}); code != http.StatusBadRequest {
		t.Fatalf("want 400, got %d", code)
	}
	if _, code := create(t, ts, map[string]string{"design": "nope", "lang": "en", "message": "x", "from": "y"}); code != http.StatusBadRequest {
		t.Fatalf("want 400 for unknown design, got %d", code)
	}
	if _, code := create(t, ts, map[string]string{"design": "forest", "lang": "en", "greeting": "nope", "message": "x", "from": "y"}); code != http.StatusBadRequest {
		t.Fatalf("want 400 for unknown greeting, got %d", code)
	}
}

func TestBadIDsAreNotFound(t *testing.T) {
	ts, _ := newTestServer(t)
	for _, p := range []string{"/c/..%2f..%2fetc", "/c/ABC", "/api/cards/not-a-guid", "/p/whatever"} {
		res, _ := http.Get(ts.URL + p)
		if res.StatusCode != http.StatusNotFound {
			t.Errorf("%s: %d", p, res.StatusCode)
		}
	}
}

func TestVisitorCounter(t *testing.T) {
	ts, visits := newTestServer(t)
	jar := &cookieJar{}
	client := &http.Client{Jar: jar}
	for i := 0; i < 3; i++ {
		req, _ := http.NewRequest(http.MethodGet, ts.URL+"/", nil)
		req.Header.Set("User-Agent", "Mozilla/5.0 Test")
		res, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
	}
	// A link-preview bot isn't counted.
	req, _ := http.NewRequest(http.MethodGet, ts.URL+"/", nil)
	req.Header.Set("User-Agent", "facebookexternalhit/1.1")
	http.DefaultClient.Do(req)

	st := visits.Snapshot()
	if st.Views != 3 || st.Visitors != 1 || jar.sets != 1 {
		t.Fatalf("counter: views=%d visitors=%d cookies=%d, want 3, 1, 1", st.Views, st.Visitors, jar.sets)
	}
	if err := visits.Flush(); err != nil {
		t.Fatal(err)
	}
	again, err := OpenVisits(visits.path)
	if err != nil || again.Snapshot().Views != 3 {
		t.Fatalf("counter not saved to file: %v", err)
	}
}

func TestGUID(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 1000; i++ {
		id, err := newGUID()
		if err != nil || !ValidID(id) || id[14] != '4' || seen[id] {
			t.Fatalf("bad guid %q", id)
		}
		seen[id] = true
	}
	if ValidID("../../etc/passwd0000000000000000000") {
		t.Fatal("path accepted as id")
	}
}
