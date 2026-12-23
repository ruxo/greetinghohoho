package main

import (
	"bytes"
	"crypto/subtle"
	"embed"
	"encoding/json"
	"errors"
	"html/template"
	"io"
	"io/fs"
	"log/slog"
	"mime/multipart"
	"net/http"
	"strings"
	"time"
)

//go:embed web
var webFS embed.FS

// Config is read from the environment in main.go.
type Config struct {
	BaseURL       string // e.g. https://greeting.ruxoz.net, used for share-preview tags
	MaxPhotoBytes int64
	TrustProxy    bool   // trust X-Forwarded-Proto / X-Forwarded-Host from the reverse proxy
	StatsKey      string // when set, GET /stats?key=... shows the visitor counter
}

type Server struct {
	cfg    Config
	store  CardStore
	now    func() time.Time
	pages  *template.Template
	static http.Handler
	visits *Visits
	log    *slog.Logger
}

func NewServer(cfg Config, store CardStore, visits *Visits, log *slog.Logger) (*Server, error) {
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		return nil, err
	}
	pages, err := template.ParseFS(sub, "index.html", "card.html", "missing.html")
	if err != nil {
		return nil, err
	}
	if cfg.MaxPhotoBytes <= 0 {
		cfg.MaxPhotoBytes = 3 << 20
	}
	return &Server{
		cfg: cfg, store: store, now: time.Now, pages: pages,
		static: http.FileServerFS(sub),
		visits: visits,
		log:    log,
	}, nil
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", s.handleMaker)
	mux.HandleFunc("GET /c/{id}", s.handleCardPage)
	mux.HandleFunc("GET /p/{id}", s.handlePhoto)
	mux.HandleFunc("GET /api/config", s.handleConfig)
	mux.HandleFunc("POST /api/cards", s.handleCreate)
	mux.HandleFunc("GET /api/cards/{id}", s.handleGet)
	mux.HandleFunc("PUT /api/cards/{id}", s.handleUpdate)
	mux.HandleFunc("DELETE /api/cards/{id}", s.handleDelete)
	mux.HandleFunc("GET /stats", s.handleStats)
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	for _, p := range []string{"/css/", "/js/", "/fonts/", "/og/", "/favicon.svg"} {
		mux.Handle("GET "+p, s.cacheStatic(s.static))
	}
	return securityHeaders(mux)
}

// ---- pages ----

type pageData struct {
	BaseURL string
	Card    *PublicCard
	Title   string
	Desc    string
	Image   string
	URL     string
}

// Bump this when replacing a thumbnail so crawlers can fetch the new image URL.
const shareImageVersion = "?v=2"

func (s *Server) baseURL(r *http.Request) string {
	if s.cfg.BaseURL != "" {
		return strings.TrimRight(s.cfg.BaseURL, "/")
	}
	scheme := "http"
	if r.TLS != nil || (s.cfg.TrustProxy && r.Header.Get("X-Forwarded-Proto") == "https") {
		scheme = "https"
	}
	host := r.Host
	if s.cfg.TrustProxy && r.Header.Get("X-Forwarded-Host") != "" {
		host = r.Header.Get("X-Forwarded-Host")
	}
	return scheme + "://" + host
}

func (s *Server) handleMaker(w http.ResponseWriter, r *http.Request) {
	s.visits.Count(w, r)
	b := s.baseURL(r)
	s.render(w, http.StatusOK, "index.html", pageData{
		BaseURL: b, URL: b + "/",
		Title: "Holiday card maker · ทำการ์ดส่งความสุข",
		Desc:  "Make a pop-up holiday card and send each friend their own link.",
		Image: b + "/og/forest.jpg" + shareImageVersion,
	})
}

func (s *Server) handleCardPage(w http.ResponseWriter, r *http.Request) {
	s.visits.Count(w, r)
	id := r.PathValue("id")
	c, err := s.store.Get(id)
	if err != nil {
		if !errors.Is(err, ErrNotFound) {
			s.log.Error("get card", "err", err)
		}
		s.render(w, http.StatusNotFound, "missing.html", pageData{BaseURL: s.baseURL(r), Title: "Card not found"})
		return
	}
	pc := c.Public()
	b := s.baseURL(r)
	occasion, desc := "Christmas", "Tap to open your card."
	imageName := string(pc.Design)
	if pc.Greeting == GreetingNewYear {
		occasion = "New Year"
		imageName += "-new-year"
	}
	title := "A " + occasion + " card from " + pc.From
	if pc.Lang == LangTH {
		occasion = "คริสต์มาส"
		if pc.Greeting == GreetingNewYear {
			occasion = "ปีใหม่"
		}
		title, desc = "การ์ด"+occasion+"จาก "+pc.From, "แตะเพื่อเปิดการ์ดของคุณ"
		imageName += "-th"
	}
	w.Header().Set("Cache-Control", "no-cache")
	s.render(w, http.StatusOK, "card.html", pageData{
		BaseURL: b, Card: &pc, Title: title, Desc: desc,
		Image: b + "/og/" + imageName + ".jpg" + shareImageVersion, URL: b + "/c/" + pc.ID,
	})
}

func (s *Server) render(w http.ResponseWriter, status int, name string, data pageData) {
	var buf bytes.Buffer
	if err := s.pages.ExecuteTemplate(&buf, name, data); err != nil {
		s.log.Error("render", "page", name, "err", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	w.Write(buf.Bytes())
}

func (s *Server) handlePhoto(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	c, err := s.store.Get(id)
	if err != nil || c.Photo == "" {
		http.NotFound(w, r)
		return
	}
	f, err := s.store.OpenPhoto(id)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	w.Header().Set("Content-Type", c.Photo)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, "", c.UpdatedAt, f)
}

// handleStats shows the visitor counter, only when STATS_KEY is set and given.
func (s *Server) handleStats(w http.ResponseWriter, r *http.Request) {
	k := r.URL.Query().Get("key")
	if s.cfg.StatsKey == "" || subtle.ConstantTimeCompare([]byte(k), []byte(s.cfg.StatsKey)) != 1 {
		http.NotFound(w, r)
		return
	}
	writeJSON(w, http.StatusOK, s.visits.Snapshot())
}

// ---- API ----

func (s *Server) handleConfig(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"maxPhotoBytes": s.cfg.MaxPhotoBytes,
		"designs":       designs,
	})
}

func (s *Server) handleGet(w http.ResponseWriter, r *http.Request) {
	c, err := s.store.Get(r.PathValue("id"))
	if err != nil {
		s.notFoundOrError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, c.Public())
}

func (s *Server) handleCreate(w http.ResponseWriter, r *http.Request) {
	draft, photo, ctype, err := s.readForm(w, r, GreetingChristmas)
	if err != nil {
		s.badForm(w, err)
		return
	}
	c, token, err := NewCard(draft, s.now())
	if err != nil {
		s.internal(w, err)
		return
	}
	if photo != nil {
		if err := s.store.PutPhoto(c.ID, bytes.NewReader(photo)); err != nil {
			s.internal(w, err)
			return
		}
		c.Photo = ctype
	}
	if err := s.store.Save(c); err != nil {
		s.internal(w, err)
		return
	}
	s.log.Info("card created", "id", c.ID, "design", c.Design, "lang", c.Lang)
	writeJSON(w, http.StatusCreated, map[string]any{
		"card": c.Public(), "editToken": token, "url": s.baseURL(r) + "/c/" + c.ID,
	})
}

func (s *Server) handleUpdate(w http.ResponseWriter, r *http.Request) {
	c, ok := s.ownedCard(w, r)
	if !ok {
		return
	}
	draft, photo, ctype, err := s.readForm(w, r, c.Greeting.orChristmas())
	if err != nil {
		s.badForm(w, err)
		return
	}
	c = c.Apply(draft, s.now())
	switch {
	case photo != nil:
		if err := s.store.PutPhoto(c.ID, bytes.NewReader(photo)); err != nil {
			s.internal(w, err)
			return
		}
		c.Photo = ctype
	case r.FormValue("removePhoto") == "1":
		if err := s.store.DeletePhoto(c.ID); err != nil {
			s.internal(w, err)
			return
		}
		c.Photo = ""
	}
	if err := s.store.Save(c); err != nil {
		s.internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"card": c.Public(), "url": s.baseURL(r) + "/c/" + c.ID})
}

func (s *Server) handleDelete(w http.ResponseWriter, r *http.Request) {
	c, ok := s.ownedCard(w, r)
	if !ok {
		return
	}
	if err := s.store.Delete(c.ID); err != nil {
		s.notFoundOrError(w, err)
		return
	}
	s.log.Info("card deleted", "id", c.ID)
	w.WriteHeader(http.StatusNoContent)
}

// ownedCard loads the card in the path and checks the Bearer edit token.
func (s *Server) ownedCard(w http.ResponseWriter, r *http.Request) (Card, bool) {
	c, err := s.store.Get(r.PathValue("id"))
	if err != nil {
		s.notFoundOrError(w, err)
		return Card{}, false
	}
	tok, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !c.Owns(strings.TrimSpace(tok)) {
		writeError(w, http.StatusForbidden, "not_owner", nil)
		return Card{}, false
	}
	return c, true
}

var errPhotoTooBig = errors.New("photo too big")
var errPhotoType = errors.New("photo must be JPEG, PNG or WebP")

func (s *Server) readForm(w http.ResponseWriter, r *http.Request, defaultGreeting Greeting) (Draft, []byte, string, error) {
	r.Body = http.MaxBytesReader(w, r.Body, s.cfg.MaxPhotoBytes+64<<10)
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		var mbe *http.MaxBytesError
		if errors.As(err, &mbe) {
			return Draft{}, nil, "", errPhotoTooBig
		}
		return Draft{}, nil, "", err
	}
	greeting := Greeting(strings.TrimSpace(r.FormValue("greeting")))
	if greeting == "" {
		greeting = defaultGreeting
	}
	d, err := Draft{
		Design: Design(r.FormValue("design")), Lang: Lang(r.FormValue("lang")),
		Greeting: greeting,
		To:       r.FormValue("to"), Message: r.FormValue("message"), From: r.FormValue("from"),
		TimeZone: r.FormValue("timeZone"),
	}.Normalize()
	if err != nil {
		return d, nil, "", err
	}
	f, _, err := r.FormFile("photo")
	if errors.Is(err, http.ErrMissingFile) {
		return d, nil, "", nil
	}
	if err != nil {
		return d, nil, "", err
	}
	defer f.Close()
	photo, ctype, err := readPhoto(f, s.cfg.MaxPhotoBytes)
	return d, photo, ctype, err
}

func readPhoto(f multipart.File, max int64) ([]byte, string, error) {
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if err != nil {
		return nil, "", err
	}
	if int64(len(b)) > max {
		return nil, "", errPhotoTooBig
	}
	switch ct := http.DetectContentType(b); ct {
	case "image/jpeg", "image/png", "image/webp":
		return b, ct, nil
	default:
		return nil, "", errPhotoType
	}
}

func (s *Server) badForm(w http.ResponseWriter, err error) {
	var ve *ValidationError
	switch {
	case errors.As(err, &ve):
		writeError(w, http.StatusBadRequest, "invalid", ve.Fields)
	case errors.Is(err, errPhotoTooBig):
		writeError(w, http.StatusRequestEntityTooLarge, "photo_too_big", nil)
	case errors.Is(err, errPhotoType):
		writeError(w, http.StatusUnsupportedMediaType, "photo_type", nil)
	default:
		writeError(w, http.StatusBadRequest, "bad_form", nil)
	}
}

func (s *Server) notFoundOrError(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", nil)
		return
	}
	s.internal(w, err)
}

func (s *Server) internal(w http.ResponseWriter, err error) {
	s.log.Error("request failed", "err", err)
	writeError(w, http.StatusInternalServerError, "internal", nil)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code string, fields map[string]string) {
	body := map[string]any{"error": code}
	if fields != nil {
		body["fields"] = fields
	}
	writeJSON(w, status, body)
}

// ---- headers ----

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
		next.ServeHTTP(w, r)
	})
}

func (s *Server) cacheStatic(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/fonts/") || strings.HasPrefix(r.URL.Path, "/og/") {
			w.Header().Set("Cache-Control", "public, max-age=2592000")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=300")
		}
		next.ServeHTTP(w, r)
	})
}
