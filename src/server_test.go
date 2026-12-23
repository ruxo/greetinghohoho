package main

import (
	"bytes"
	"encoding/json"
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
	body, ct = form(t, map[string]string{"design": "forest", "lang": "en", "message": "Hi", "from": "Me"})
	req, _ = http.NewRequest(http.MethodPut, ts.URL+"/api/cards/"+c.Card.ID, body)
	req.Header.Set("Content-Type", ct)
	req.Header.Set("Authorization", "Bearer "+c.EditToken)
	if res, _ := http.DefaultClient.Do(req); res.StatusCode != http.StatusOK {
		t.Fatalf("edit: %d", res.StatusCode)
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
