package main

import (
	"bytes"
	"compress/gzip"
	"io"
	"net/http"
	"testing"
)

func TestStaticFilesAreGzipped(t *testing.T) {
	ts, _ := newTestServer(t)
	for _, tc := range []struct {
		path, file, accept string
		gzipped            bool
	}{
		{"/js/scene3d.js?v=3", "web/js/scene3d.js", "gzip, deflate, br", true},
		{"/css/app.css", "web/css/app.css", "br, GZIP;q=0.5", true},
		{"/favicon.svg", "web/favicon.svg", "gzip", true},
		{"/js/scene3d.js", "web/js/scene3d.js", "identity", false},
		{"/js/scene3d.js", "web/js/scene3d.js", "gzip;q=0", false},
		{"/og/forest.jpg", "web/og/forest.jpg", "gzip", false},
	} {
		t.Run(tc.path+" "+tc.accept, func(t *testing.T) {
			want, err := webFS.ReadFile(tc.file)
			if err != nil {
				t.Fatal(err)
			}
			req, err := http.NewRequest(http.MethodGet, ts.URL+tc.path, nil)
			if err != nil {
				t.Fatal(err)
			}
			req.Header.Set("Accept-Encoding", tc.accept) // set by hand, so the client doesn't unzip for us
			res, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			if res.StatusCode != http.StatusOK || (res.Header.Get("Content-Encoding") == "gzip") != tc.gzipped {
				t.Fatalf("status %d, Content-Encoding %q", res.StatusCode, res.Header.Get("Content-Encoding"))
			}
			body := io.Reader(res.Body)
			if tc.gzipped {
				if res.Header.Get("Vary") != "Accept-Encoding" || res.Header.Get("Content-Type") == "" {
					t.Fatalf("headers: %v", res.Header)
				}
				if body, err = gzip.NewReader(res.Body); err != nil {
					t.Fatal(err)
				}
			}
			got, err := io.ReadAll(body)
			if err != nil || !bytes.Equal(got, want) {
				t.Fatalf("content differs from the file (%d bytes, want %d): %v", len(got), len(want), err)
			}
		})
	}
}
