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

const defaultMaxPhotoBytes = 20 << 20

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
	pages, err := template.ParseFS(sub, "index.html", "card.html", "missing.html", "error.html")
	if err != nil {
		return nil, err
	}
	if cfg.MaxPhotoBytes <= 0 {
		cfg.MaxPhotoBytes = defaultMaxPhotoBytes
	}
	static, err := gzipStatic(sub, http.FileServerFS(sub))
	if err != nil {
		return nil, err
	}
	return &Server{
		cfg: cfg, store: store, now: time.Now, pages: pages,
		static: static,
		visits: visits,
		log:    log,
	}, nil
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", s.handleMaker)
	mux.HandleFunc("GET /c/{id}", s.handleCardPage)
	mux.HandleFunc("GET /p/{id}", s.handlePhoto)
	mux.HandleFunc("GET /api/config", s.websiteOnly(s.handleConfig))
	mux.HandleFunc("POST /api/cards", s.websiteOnly(s.handleCreate))
	mux.HandleFunc("GET /api/cards/{id}", s.websiteOnly(s.handleGet))
	mux.HandleFunc("GET /stats", s.handleStats)
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	for _, p := range []string{"/css/", "/js/", "/fonts/", "/art/", "/og/", "/favicon.svg"} {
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
	if errors.Is(err, ErrNotFound) {
		s.render(w, http.StatusNotFound, "missing.html", pageData{BaseURL: s.baseURL(r), Title: "Card not found"})
		return
	}
	if err != nil {
		s.log.Error("get card", "id", id, "err", err)
		s.render(w, http.StatusInternalServerError, "error.html", pageData{BaseURL: s.baseURL(r), Title: "Something went wrong"})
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
	if err != nil {
		s.photoFailed(w, r, err)
		return
	}
	if c.Photo == "" {
		http.NotFound(w, r)
		return
	}
	f, err := s.store.OpenPhoto(id)
	if err != nil {
		s.photoFailed(w, r, err)
		return
	}
	defer f.Close()
	w.Header().Set("Content-Type", c.Photo)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, "", c.WrittenAt, f)
}

func (s *Server) photoFailed(w http.ResponseWriter, r *http.Request, err error) {
	if errors.Is(err, ErrNotFound) {
		http.NotFound(w, r)
		return
	}
	s.log.Error("get photo", "id", r.PathValue("id"), "err", err)
	http.Error(w, "internal error", http.StatusInternalServerError)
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
	draft, photo, ctype, err := s.readForm(w, r)
	if err != nil {
		s.badForm(w, err)
		return
	}
	c, err := NewCard(draft, s.now())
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
		"card": c.Public(), "url": s.baseURL(r) + "/c/" + c.ID,
	})
}

var errCardTooBig = errors.New("card too big")
var errPhotoTooBig = errors.New("photo too big")
var errPhotoType = errors.New("photo must be JPEG, PNG or WebP")

// maxCardBytes is the largest card accepted, photo and text together.
func (s *Server) maxCardBytes() int64 { return s.cfg.MaxPhotoBytes + 64<<10 }

func (s *Server) readForm(w http.ResponseWriter, r *http.Request) (Draft, []byte, string, error) {
	r.Body = http.MaxBytesReader(w, r.Body, s.maxCardBytes())
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		var mbe *http.MaxBytesError
		if errors.As(err, &mbe) {
			return Draft{}, nil, "", errCardTooBig
		}
		// Go's own cap on a form's text fields, about 11 MB here. Read the rest of the body
		// first, or the connection is reset and the browser never sees the answer.
		if errors.Is(err, multipart.ErrMessageTooLarge) {
			_, _ = io.Copy(io.Discard, r.Body)
			return Draft{}, nil, "", errCardTooBig
		}
		return Draft{}, nil, "", err
	}
	d, err := Draft{
		Design: Design(r.FormValue("design")), Lang: Lang(r.FormValue("lang")),
		Greeting: Greeting(r.FormValue("greeting")),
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
	case errors.Is(err, errCardTooBig):
		writeError(w, http.StatusRequestEntityTooLarge, "card_too_big", nil)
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
