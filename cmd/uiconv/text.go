package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"

	"daocweb/internal/mpak"
)

// Entry is one titled description from the install's character texts.
type Entry struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

// PregameText is text.json: what the creation screens show and the names the
// Random button builds, in the install's own words.
type PregameText struct {
	Summary   map[string]Entry    `json:"summary"`   // "NORS-WARR": the race and base class
	Startlocs map[string]Entry    `json:"startlocs"` // "NORS-WARR-1": the first start town of the same
	Names     map[string][]string `json:"names"`     // "viking-first": syllables to join first+second+third
}

// parseEntries reads the [KEY] / title / blank / body form: a line "[KEY]",
// then the title, then the body up to the next key. Paragraph breaks in the
// body are kept as blank lines.
func parseEntries(text string) map[string]Entry {
	out := map[string]Entry{}
	var key string
	var lines []string
	flush := func() {
		if key == "" {
			return
		}
		i := 0
		for i < len(lines) && strings.TrimSpace(lines[i]) == "" {
			i++
		}
		if i == len(lines) {
			out[key] = Entry{}
			return
		}
		title := strings.TrimSpace(lines[i])
		out[key] = Entry{Title: title, Body: strings.TrimSpace(strings.Join(lines[i+1:], "\n"))}
	}
	for _, l := range strings.Split(strings.ReplaceAll(text, "\r", ""), "\n") {
		if k, ok := sectionKey(l); ok {
			flush()
			key, lines = k, nil
			continue
		}
		lines = append(lines, l)
	}
	flush()
	return out
}

// parseLists reads names.dat: a "[section]" line, then one syllable per line.
func parseLists(text string) map[string][]string {
	out := map[string][]string{}
	var key string
	for _, l := range strings.Split(strings.ReplaceAll(text, "\r", ""), "\n") {
		if k, ok := sectionKey(l); ok {
			key = k
			out[key] = []string{}
			continue
		}
		if key != "" && strings.TrimSpace(l) != "" {
			out[key] = append(out[key], strings.TrimSpace(l))
		}
	}
	return out
}

func sectionKey(line string) (string, bool) {
	line = strings.TrimSpace(line)
	if len(line) > 2 && line[0] == '[' && line[len(line)-1] == ']' {
		return line[1 : len(line)-1], true
	}
	return "", false
}

// utf8Text turns the install's Windows-1252 text into UTF-8. Text that already
// is UTF-8 is left alone.
func utf8Text(b []byte) string {
	if utf8.Valid(b) {
		return string(b)
	}
	var sb strings.Builder
	for _, c := range b {
		sb.WriteRune(rune(c))
	}
	return sb.String()
}

// convertPregameText writes text.json from charman/summary.mpk,
// charman/startlocs.mpk and charman/names.dat.
func convertPregameText(game, out string) error {
	dir := filepath.Join(game, "charman")
	readPacked := func(archive, entry string) (string, error) {
		a, err := mpak.Open(filepath.Join(dir, archive))
		if err != nil {
			return "", err
		}
		b, err := a.Read(entry)
		if err != nil {
			return "", err
		}
		return utf8Text(b), nil
	}
	var t PregameText
	s, err := readPacked("summary.mpk", "summary.txt")
	if err != nil {
		return fmt.Errorf("summary: %w", err)
	}
	t.Summary = parseEntries(s)
	l, err := readPacked("startlocs.mpk", "startlocs.txt")
	if err != nil {
		return fmt.Errorf("startlocs: %w", err)
	}
	t.Startlocs = parseEntries(l)
	n, err := os.ReadFile(filepath.Join(dir, "names.dat"))
	if err != nil {
		return fmt.Errorf("names: %w", err)
	}
	t.Names = parseLists(utf8Text(n))
	b, err := json.Marshal(t)
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(out, "text.json"), b, 0o644)
}
