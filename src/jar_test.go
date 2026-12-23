package main

import (
	"net/http"
	"net/url"
	"sync"
)

// cookieJar is a tiny jar that also counts how often the server set a cookie.
type cookieJar struct {
	mu      sync.Mutex
	cookies []*http.Cookie
	sets    int
}

func (j *cookieJar) SetCookies(_ *url.URL, cs []*http.Cookie) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.sets += len(cs)
	j.cookies = append(j.cookies, cs...)
}

func (j *cookieJar) Cookies(_ *url.URL) []*http.Cookie {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.cookies
}
