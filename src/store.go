package main

import (
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
)

// CardStore keeps cards and their photos. FileStore is the only implementation:
// one JSON file per card and one file per photo, under a data directory.
type CardStore interface {
	Get(id string) (Card, error)
	Save(c Card) error
	Delete(id string) error
	PutPhoto(id string, r io.Reader) error
	OpenPhoto(id string) (*os.File, error)
	DeletePhoto(id string) error
}

type FileStore struct {
	dir string
	mu  sync.Mutex
}

func NewFileStore(dir string) (*FileStore, error) {
	for _, sub := range []string{"cards", "photos", "tmp"} {
		if err := os.MkdirAll(filepath.Join(dir, sub), 0o750); err != nil {
			return nil, err
		}
	}
	return &FileStore{dir: dir}, nil
}

func (s *FileStore) cardPath(id string) string  { return filepath.Join(s.dir, "cards", id+".json") }
func (s *FileStore) photoPath(id string) string { return filepath.Join(s.dir, "photos", id) }

func (s *FileStore) Get(id string) (Card, error) {
	if !ValidID(id) {
		return Card{}, ErrNotFound
	}
	b, err := os.ReadFile(s.cardPath(id))
	if errors.Is(err, fs.ErrNotExist) {
		return Card{}, ErrNotFound
	}
	if err != nil {
		return Card{}, err
	}
	var c Card
	if err := json.Unmarshal(b, &c); err != nil {
		return Card{}, err
	}
	return c, nil
}

func (s *FileStore) Save(c Card) error {
	if !ValidID(c.ID) {
		return errors.New("bad card id")
	}
	b, err := json.MarshalIndent(c, "", "  ")
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.writeAtomic(s.cardPath(c.ID), func(w io.Writer) error { _, err := w.Write(b); return err })
}

func (s *FileStore) Delete(id string) error {
	if !ValidID(id) {
		return ErrNotFound
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	_ = os.Remove(s.photoPath(id))
	err := os.Remove(s.cardPath(id))
	if errors.Is(err, fs.ErrNotExist) {
		return ErrNotFound
	}
	return err
}

func (s *FileStore) PutPhoto(id string, r io.Reader) error {
	if !ValidID(id) {
		return errors.New("bad card id")
	}
	return s.writeAtomic(s.photoPath(id), func(w io.Writer) error { _, err := io.Copy(w, r); return err })
}

func (s *FileStore) OpenPhoto(id string) (*os.File, error) {
	if !ValidID(id) {
		return nil, ErrNotFound
	}
	f, err := os.Open(s.photoPath(id))
	if errors.Is(err, fs.ErrNotExist) {
		return nil, ErrNotFound
	}
	return f, err
}

func (s *FileStore) DeletePhoto(id string) error {
	if !ValidID(id) {
		return ErrNotFound
	}
	err := os.Remove(s.photoPath(id))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	return err
}

// writeAtomic writes to a temp file in the same volume and renames it into place,
// so a reader never sees half a file.
func (s *FileStore) writeAtomic(path string, write func(io.Writer) error) error {
	f, err := os.CreateTemp(filepath.Join(s.dir, "tmp"), "w-*")
	if err != nil {
		return err
	}
	tmp := f.Name()
	defer os.Remove(tmp)
	if err := write(f); err != nil {
		f.Close()
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		return err
	}
	if err := f.Close(); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}
