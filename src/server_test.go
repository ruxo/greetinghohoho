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
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func newTestServer(t *testing.T) (*httptest.Server, *Visits) {
	t.Helper()
	return newTestServerWith(t, Config{BaseURL: "https://greeting.example"})
}

func newTestServerWith(t *testing.T, cfg Config) (*httptest.Server, *Visits) {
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
	srv, err := NewServer(cfg, store, visits, slog.New(slog.NewTextHandler(io.Discard, nil)))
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
	Card PublicCard `json:"card"`
	URL  string     `json:"url"`
}

func TestCardShareImages(t *testing.T) {
	ts, _ := newTestServer(t)
	for greeting, occasion := range greetings {
		for _, design := range designs {
			for _, lang := range []Lang{LangEN, LangTH} {
				t.Run(string(greeting)+"/"+string(design)+"/"+string(lang), func(t *testing.T) {
					c, code := create(t, ts, map[string]string{
						"design": string(design), "lang": string(lang), "greeting": string(greeting), "message": "Warm wishes", "from": "A friend",
					})
					if code != http.StatusCreated || c.Card.Greeting != greeting {
						t.Fatalf("create: status %d, greeting %q", code, c.Card.Greeting)
					}
					name, title := string(design), "A "+occasion.EN+" card from A friend"
					if greeting != GreetingChristmas {
						name += "-" + string(greeting)
					}
					if lang == LangTH {
						name += "-th"
						title = "การ์ด" + occasion.TH + "จาก A friend"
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
					if !strings.Contains(string(body), "<title>"+title+"</title>") {
						t.Errorf("card page needs the title %q", title)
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
	req, err := http.NewRequest(http.MethodPost, ts.URL+"/api/cards", body)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", ct)
	req.Header.Set(apiCodeHeader, apiCode(req.Method, req.URL.Path, time.Now()))
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var c created
	json.NewDecoder(res.Body).Decode(&c)
	return c, res.StatusCode
}

// get opens a path the way the website does, with a code.
func get(t *testing.T, ts *httptest.Server, path string) *http.Response {
	t.Helper()
	req, err := http.NewRequest(http.MethodGet, ts.URL+path, nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set(apiCodeHeader, apiCode(req.Method, req.URL.Path, time.Now()))
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { res.Body.Close() })
	return res
}

func TestAPINeedsACode(t *testing.T) {
	ts, _ := newTestServer(t)
	now := time.Now()
	for name, tc := range map[string]struct {
		code string
		want int
	}{
		"fresh":              {apiCode("GET", "/api/config", now), http.StatusOK},
		"none":               {"", http.StatusForbidden},
		"nonsense":           {"abc.def", http.StatusForbidden},
		"nearly too old":     {apiCode("GET", "/api/config", now.Add(-55*time.Second)), http.StatusOK},
		"too old":            {apiCode("GET", "/api/config", now.Add(-62*time.Second)), http.StatusForbidden},
		"from the future":    {apiCode("GET", "/api/config", now.Add(time.Minute)), http.StatusForbidden},
		"for another path":   {apiCode("GET", "/api/cards", now), http.StatusForbidden},
		"for another method": {apiCode("POST", "/api/config", now), http.StatusForbidden},
		"time changed":       {"9" + apiCode("GET", "/api/config", now), http.StatusForbidden},
	} {
		t.Run(name, func(t *testing.T) {
			req, _ := http.NewRequest(http.MethodGet, ts.URL+"/api/config", nil)
			req.Header.Set(apiCodeHeader, tc.code)
			res, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			body, _ := io.ReadAll(res.Body)
			if res.StatusCode != tc.want {
				t.Fatalf("want %d, got %d %s", tc.want, res.StatusCode, body)
			}
			if tc.want == http.StatusForbidden && !strings.Contains(string(body), "You do not have permission") {
				t.Fatalf("the refusal has no warning: %s", body)
			}
		})
	}

	for _, call := range []struct{ method, path string }{
		{http.MethodPost, "/api/cards"},
		{http.MethodGet, "/api/cards/not-a-guid"},
	} {
		req, _ := http.NewRequest(call.method, ts.URL+call.path, nil)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != http.StatusForbidden {
			t.Errorf("%s %s without a code: %d", call.method, call.path, res.StatusCode)
		}
	}
}

func TestPageAndServerShareTheKey(t *testing.T) {
	js, err := webFS.ReadFile("web/js/api.js")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(js), `const KEY = "`+apiKey+`"`) {
		t.Fatal("web/js/api.js and apicode.go have different keys")
	}
}

func TestCreateAndView(t *testing.T) {
	ts, _ := newTestServer(t)
	c, code := create(t, ts, map[string]string{
		"design": "tuktuk", "lang": "th", "to": "แม่", "message": "สุขสันต์วันคริสต์มาส\r\n\r\n\r\nรักนะ", "from": "ลูก", "timeZone": "Asia/Bangkok",
	})
	if code != http.StatusCreated {
		t.Fatalf("create: %d", code)
	}
	if !ValidID(c.Card.ID) || c.URL != "https://greeting.example/c/"+c.Card.ID {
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

	// The friend's page carries the card and Thai share text.
	res, _ := http.Get(ts.URL + "/c/" + c.Card.ID)
	page, _ := io.ReadAll(res.Body)
	res.Body.Close()
	if res.StatusCode != 200 || !strings.Contains(string(page), "การ์ดคริสต์มาสจาก ลูก") {
		t.Fatalf("card page wrong: %d", res.StatusCode)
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

func TestYear(t *testing.T) {
	ts, _ := newTestServer(t)
	for typed, want := range map[string]struct {
		code int
		year Year
	}{
		"":       {http.StatusCreated, ""},
		" 2027 ": {http.StatusCreated, "2027"},
		"2570":   {http.StatusCreated, "2570"},
		"27":     {http.StatusBadRequest, ""},
		"20277":  {http.StatusBadRequest, ""},
		"soon":   {http.StatusBadRequest, ""},
	} {
		t.Run(typed, func(t *testing.T) {
			c, code := create(t, ts, map[string]string{"design": "forest", "lang": "en", "greeting": "new-year", "year": typed, "message": "x", "from": "y"})
			if code != want.code || c.Card.Year != want.year {
				t.Fatalf("create: status %d, year %q", code, c.Card.Year)
			}
			if code != http.StatusCreated {
				return
			}
			var saved PublicCard
			if err := json.NewDecoder(get(t, ts, "/api/cards/"+c.Card.ID).Body).Decode(&saved); err != nil || saved.Year != want.year {
				t.Fatalf("saved year %q: %v", saved.Year, err)
			}
		})
	}
}

func TestTooMuchTextIsNotBlamedOnThePhoto(t *testing.T) {
	for name, tc := range map[string]struct {
		maxPhoto int64
		text     int
	}{
		"over the whole-card cap": {1 << 10, 100 << 10},
		"over Go's text cap":      {defaultMaxPhotoBytes, 12 << 20},
	} {
		t.Run(name, func(t *testing.T) {
			ts, _ := newTestServerWith(t, Config{MaxPhotoBytes: tc.maxPhoto})
			body, ct := form(t, map[string]string{"design": "forest", "lang": "en", "from": "Me", "message": strings.Repeat("x", tc.text)})
			req := httptest.NewRequest(http.MethodPost, "/api/cards", body)
			req.Header.Set("Content-Type", ct)
			req.Header.Set(apiCodeHeader, apiCode(req.Method, req.URL.Path, time.Now()))
			rec := httptest.NewRecorder()
			ts.Config.Handler.ServeHTTP(rec, req)
			if rec.Code != http.StatusRequestEntityTooLarge || !strings.Contains(rec.Body.String(), `"card_too_big"`) {
				t.Fatalf("got %d %s", rec.Code, rec.Body)
			}
		})
	}
}

func TestUnreadableCardIsNotReportedMissing(t *testing.T) {
	ts, visits := newTestServer(t)
	id, err := newGUID()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(filepath.Dir(visits.path), "cards", id+".json"), []byte("{broken"), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{"/c/", "/p/", "/api/cards/"} {
		res := get(t, ts, p+id)
		if res.StatusCode != http.StatusInternalServerError {
			t.Errorf("%s: want 500, got %d", p, res.StatusCode)
		}
	}
}

func TestBadIDsAreNotFound(t *testing.T) {
	ts, _ := newTestServer(t)
	for _, p := range []string{"/c/..%2f..%2fetc", "/c/ABC", "/api/cards/not-a-guid", "/p/whatever"} {
		res := get(t, ts, p)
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
