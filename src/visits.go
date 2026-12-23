package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	_ "time/tzdata" // so Asia/Bangkok works in a scratch/distroless image
)

// Visits is the site's quiet visitor counter. Visitors never see it; it lives in
// visitors.json in the data folder (and at /stats when STATS_KEY is set).
//
// A "view" is one load of the maker page or a card page. A "visitor" is a browser
// seen for the first time; it is told apart by a random cookie, so clearing
// cookies or using another browser counts as a new visitor.
type Visits struct {
	path  string
	loc   *time.Location
	mu    sync.Mutex
	dirty bool
	data  VisitStats
}

type VisitStats struct {
	Views    int64               `json:"views"`
	Visitors int64               `json:"visitors"`
	Days     map[string]DayStats `json:"days"` // key: date in Bangkok time, 2006-01-02
	Since    time.Time           `json:"since"`
}

type DayStats struct {
	Views    int64 `json:"views"`
	Visitors int64 `json:"visitors"`
}

const visitorCookie = "gv"

func OpenVisits(path string) (*Visits, error) {
	loc, err := time.LoadLocation("Asia/Bangkok")
	if err != nil {
		return nil, err
	}
	v := &Visits{path: path, loc: loc, data: VisitStats{Days: map[string]DayStats{}, Since: time.Now().UTC()}}
	b, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return v, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, &v.data); err != nil {
		return nil, err
	}
	if v.data.Days == nil {
		v.data.Days = map[string]DayStats{}
	}
	return v, nil
}

// Count records one page view, and a new visitor when the browser has no cookie yet.
// Link-preview bots (LINE, Facebook, Slack and the like) are not counted.
func (v *Visits) Count(w http.ResponseWriter, r *http.Request) {
	if isBot(r.UserAgent()) {
		return
	}
	newVisitor := false
	if c, err := r.Cookie(visitorCookie); err != nil || len(c.Value) != 32 {
		newVisitor = true
		b := make([]byte, 16)
		_, _ = rand.Read(b)
		http.SetCookie(w, &http.Cookie{
			Name: visitorCookie, Value: hex.EncodeToString(b), Path: "/",
			MaxAge: 400 * 24 * 3600, HttpOnly: true, SameSite: http.SameSiteLaxMode,
			Secure: r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https",
		})
	}
	day := time.Now().In(v.loc).Format("2006-01-02")
	v.mu.Lock()
	defer v.mu.Unlock()
	d := v.data.Days[day]
	d.Views++
	v.data.Views++
	if newVisitor {
		d.Visitors++
		v.data.Visitors++
	}
	v.data.Days[day] = d
	v.dirty = true
}

func (v *Visits) Snapshot() VisitStats {
	v.mu.Lock()
	defer v.mu.Unlock()
	out := v.data
	out.Days = make(map[string]DayStats, len(v.data.Days))
	for k, d := range v.data.Days {
		out.Days[k] = d
	}
	return out
}

// Flush writes the counter to disk if it changed.
func (v *Visits) Flush() error {
	v.mu.Lock()
	if !v.dirty {
		v.mu.Unlock()
		return nil
	}
	b, err := json.MarshalIndent(v.data, "", "  ")
	v.dirty = false
	v.mu.Unlock()
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(v.path), ".visitors-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(b); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), v.path)
}

func (v *Visits) FlushEvery(ctx context.Context, every time.Duration, log *slog.Logger) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if err := v.Flush(); err != nil {
				log.Error("save visitor counter", "err", err)
			}
		}
	}
}

var botWords = []string{"bot", "crawl", "spider", "preview", "facebookexternalhit", "slurp", "curl/", "wget", "python-requests", "go-http-client", "headless"}

func isBot(ua string) bool {
	ua = strings.ToLower(ua)
	if ua == "" {
		return true
	}
	for _, w := range botWords {
		if strings.Contains(ua, w) {
			return true
		}
	}
	return false
}
