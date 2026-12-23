package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"strings"
	"time"
	"unicode"
)

// Design is one of the card artworks the front end knows how to draw.
type Design string

const (
	DesignForest      Design = "forest"
	DesignGingerbread Design = "gingerbread"
	DesignTukTuk      Design = "tuktuk"
	DesignTemple      Design = "temple"
)

var designs = []Design{DesignForest, DesignGingerbread, DesignTukTuk, DesignTemple}

func (d Design) Valid() bool {
	for _, k := range designs {
		if d == k {
			return true
		}
	}
	return false
}

// Lang is the language the card is written in. It decides the cover text and
// the hints the friend sees.
type Lang string

const (
	LangEN Lang = "en"
	LangTH Lang = "th"
)

func (l Lang) Valid() bool { return l == LangEN || l == LangTH }

type Greeting string

const (
	GreetingChristmas Greeting = "christmas"
	GreetingNewYear   Greeting = "new-year"
)

func (g Greeting) orChristmas() Greeting {
	if g == "" {
		return GreetingChristmas
	}
	return g
}

// Draft is what the maker sends: everything about a card except its identity.
type Draft struct {
	Design   Design   `json:"design"`
	Lang     Lang     `json:"lang"`
	Greeting Greeting `json:"greeting"`
	To       string   `json:"to"`
	Message  string   `json:"message"`
	From     string   `json:"from"`
	// TimeZone is the writer's own time zone (IANA name such as Asia/Bangkok),
	// so the card shows when it was written in the writer's local time.
	TimeZone string `json:"timeZone"`
}

// Card is a saved greeting card.
type Card struct {
	ID        string    `json:"id"`
	Design    Design    `json:"design"`
	Lang      Lang      `json:"lang"`
	Greeting  Greeting  `json:"greeting"`
	To        string    `json:"to"`
	Message   string    `json:"message"`
	From      string    `json:"from"`
	Photo     string    `json:"photo,omitempty"` // content type of the stored photo, empty when none
	TimeZone  string    `json:"timeZone"`
	WrittenAt time.Time `json:"writtenAt"` // when the writer last saved it
	TokenHash string    `json:"tokenHash"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// PublicCard is what a friend's browser receives. It never carries the token.
type PublicCard struct {
	ID        string    `json:"id"`
	Design    Design    `json:"design"`
	Lang      Lang      `json:"lang"`
	Greeting  Greeting  `json:"greeting"`
	To        string    `json:"to"`
	Message   string    `json:"message"`
	From      string    `json:"from"`
	PhotoURL  string    `json:"photoUrl,omitempty"`
	WrittenAt time.Time `json:"writtenAt"`
	TimeZone  string    `json:"timeZone"`
}

func (c Card) Public() PublicCard {
	p := PublicCard{ID: c.ID, Design: c.Design, Lang: c.Lang, Greeting: c.Greeting.orChristmas(), To: c.To, Message: c.Message, From: c.From,
		WrittenAt: c.WrittenAt, TimeZone: c.TimeZone}
	if c.Photo != "" {
		p.PhotoURL = "/p/" + c.ID + "?v=" + c.UpdatedAt.Format("20060102150405")
	}
	return p
}

// ValidationError lists which fields are wrong, so the maker can show them.
type ValidationError struct{ Fields map[string]string }

func (e *ValidationError) Error() string {
	parts := make([]string, 0, len(e.Fields))
	for k, v := range e.Fields {
		parts = append(parts, k+": "+v)
	}
	return "invalid card: " + strings.Join(parts, "; ")
}

// Normalize cleans the text a person typed and checks it against the limits.
func (d Draft) Normalize() (Draft, error) {
	out := Draft{
		Design:   Design(strings.TrimSpace(string(d.Design))),
		Lang:     Lang(strings.TrimSpace(string(d.Lang))),
		Greeting: Greeting(strings.TrimSpace(string(d.Greeting))).orChristmas(),
		To:       cleanLine(d.To),
		Message:  cleanText(d.Message),
		From:     cleanLine(d.From),
		TimeZone: strings.TrimSpace(d.TimeZone),
	}
	// An unknown or missing zone falls back to Bangkok time rather than failing the card.
	if out.TimeZone == "" || len(out.TimeZone) > 64 {
		out.TimeZone = DefaultTimeZone
	} else if _, err := time.LoadLocation(out.TimeZone); err != nil {
		out.TimeZone = DefaultTimeZone
	}
	bad := map[string]string{}
	if !out.Design.Valid() {
		bad["design"] = "unknown design"
	}
	if !out.Lang.Valid() {
		bad["lang"] = "must be en or th"
	}
	if out.Greeting != GreetingChristmas && out.Greeting != GreetingNewYear {
		bad["greeting"] = "unknown greeting"
	}
	if out.Message == "" {
		bad["message"] = "required"
	}
	if out.From == "" {
		bad["from"] = "required"
	}
	if len(bad) > 0 {
		return out, &ValidationError{Fields: bad}
	}
	return out, nil
}

// cleanLine keeps one line of printable text.
func cleanLine(s string) string {
	s = strings.Map(func(r rune) rune {
		if r == '\n' || r == '\r' || r == '\t' {
			return ' '
		}
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, s)
	return strings.TrimSpace(strings.Join(strings.Fields(s), " "))
}

// cleanText keeps line breaks (at most two in a row) and drops other control characters.
func cleanText(s string) string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	s = strings.Map(func(r rune) rune {
		if r == '\n' {
			return r
		}
		if r == '\t' {
			return ' '
		}
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, s)
	lines := strings.Split(s, "\n")
	out := make([]string, 0, len(lines))
	blank := 0
	for _, l := range lines {
		l = strings.TrimRightFunc(l, unicode.IsSpace)
		if l == "" {
			blank++
			if blank > 1 {
				continue
			}
		} else {
			blank = 0
		}
		out = append(out, l)
	}
	return strings.TrimSpace(strings.Join(out, "\n"))
}

// NewCard turns a valid draft into a card with a fresh id and edit token.
// The token is returned once; only its hash is kept.
func NewCard(d Draft, now time.Time) (Card, string, error) {
	id, err := newGUID()
	if err != nil {
		return Card{}, "", err
	}
	tok, err := randomHex(24)
	if err != nil {
		return Card{}, "", err
	}
	return Card{
		ID: id, Design: d.Design, Lang: d.Lang, Greeting: d.Greeting, To: d.To, Message: d.Message, From: d.From,
		TimeZone: d.TimeZone, WrittenAt: now.UTC(),
		TokenHash: hashToken(tok), CreatedAt: now.UTC(), UpdatedAt: now.UTC(),
	}, tok, nil
}

// Apply changes a card's text and design from a valid draft.
func (c Card) Apply(d Draft, now time.Time) Card {
	c.Design, c.Lang, c.To, c.Message, c.From, c.TimeZone = d.Design, d.Lang, d.To, d.Message, d.From, d.TimeZone
	c.Greeting = d.Greeting
	c.UpdatedAt, c.WrittenAt = now.UTC(), now.UTC()
	return c
}

// Owns reports whether token is this card's edit token.
func (c Card) Owns(token string) bool {
	if token == "" || c.TokenHash == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(hashToken(token)), []byte(c.TokenHash)) == 1
}

// DefaultTimeZone is used when the writer's browser doesn't say its zone.
const DefaultTimeZone = "Asia/Bangkok"

var ErrNotFound = errors.New("card not found")

// newGUID makes a random (version 4) GUID in its usual lower-case form,
// for example 3f2b9c1e-8d4a-4f6b-9a2e-1c7d5e0b4a93.
func newGUID() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	b[6] = (b[6] & 0x0f) | 0x40 // version 4
	b[8] = (b[8] & 0x3f) | 0x80 // RFC 4122 variant
	h := hex.EncodeToString(b)
	return h[0:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:32], nil
}

// ValidID accepts only a lower-case GUID, so ids are safe in file paths and URLs.
func ValidID(id string) bool {
	if len(id) != 36 {
		return false
	}
	for i := 0; i < len(id); i++ {
		c := id[i]
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return false
			}
		default:
			if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
				return false
			}
		}
	}
	return true
}

func randomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func hashToken(t string) string {
	h := sha256.Sum256([]byte(t))
	return hex.EncodeToString(h[:])
}
