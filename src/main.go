// Command greeting serves the Christmas card maker and the cards friends open.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
)

func main() {
	// "greeting healthcheck" lets the container check itself (the image has no shell or curl).
	if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
		os.Exit(healthcheck(envStr("ADDR", ":8080")))
	}
	log := slog.New(slog.NewTextHandler(os.Stdout, nil))
	cfg := Config{
		BaseURL:       os.Getenv("BASE_URL"),
		MaxPhotoBytes: envInt("MAX_PHOTO_BYTES", defaultMaxPhotoBytes),
		TrustProxy:    os.Getenv("TRUST_PROXY") == "1" || os.Getenv("TRUST_PROXY") == "true",
		StatsKey:      os.Getenv("STATS_KEY"),
	}
	dataDir := envStr("DATA_DIR", "./data")
	addr := envStr("ADDR", ":8080")

	store, err := NewFileStore(dataDir)
	if err != nil {
		log.Error("open data dir", "dir", dataDir, "err", err)
		os.Exit(1)
	}
	visits, err := OpenVisits(filepath.Join(dataDir, "visitors.json"))
	if err != nil {
		log.Error("open visitor counter", "err", err)
		os.Exit(1)
	}
	srv, err := NewServer(cfg, store, visits, log)
	if err != nil {
		log.Error("start", "err", err)
		os.Exit(1)
	}
	hs := &http.Server{
		Addr:              addr,
		Handler:           srv.Routes(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go visits.FlushEvery(ctx, 30*time.Second, log)
	go func() {
		log.Info("listening", "addr", addr, "data", dataDir)
		if err := hs.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("serve", "err", err)
			os.Exit(1)
		}
	}()
	<-ctx.Done()
	shut, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = hs.Shutdown(shut)
	if err := visits.Flush(); err != nil {
		log.Error("save visitor counter", "err", err)
	}
}

func envStr(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func envInt(k string, def int64) int64 {
	if v, err := strconv.ParseInt(os.Getenv(k), 10, 64); err == nil && v > 0 {
		return v
	}
	return def
}

func healthcheck(addr string) int {
	if strings.HasPrefix(addr, ":") {
		addr = "127.0.0.1" + addr
	}
	c := http.Client{Timeout: 3 * time.Second}
	res, err := c.Get("http://" + addr + "/healthz")
	if err != nil || res.StatusCode != http.StatusOK {
		return 1
	}
	return 0
}
