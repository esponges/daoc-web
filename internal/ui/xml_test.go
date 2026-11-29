package ui

import (
	"os"
	"path/filepath"
	"testing"
)

func TestParse(t *testing.T) {
	n, err := Parse([]byte("<?xml version=\"1.0\" encoding=\"ISO-8859-1\"?>\n<Root_Element ID=\"x\">\n <WindowTemplate>\n  <Name>caf\xe9</Name>\n  <Width>350</Width>\n  <Position><X>5</X><Y>12</Y></Position>\n </WindowTemplate>\n <Empty/>\n</Root_Element>"))
	if err != nil {
		t.Fatal(err)
	}
	if len(n.Children) != 2 {
		t.Fatalf("children = %d, want 2", len(n.Children))
	}
	w := n.Children[0]
	if w.Str("Name") != "café" {
		t.Errorf("Name = %q, want café", w.Str("Name"))
	}
	if w.Int("Width") != 350 || w.Child("Position").Int("Y") != 12 {
		t.Errorf("numbers read wrong: %+v", w)
	}
	if n.Children[1].Tag != "Empty" {
		t.Errorf("second child = %q", n.Children[1].Tag)
	}
}

func TestLoadFrontEndReadsIncludes(t *testing.T) {
	dir := t.TempDir()
	write := func(name, body string) {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("uimain.xml", `<XML><Include>asset.xml</Include><Include>one.xml</Include><Include>gone.xml</Include></XML>`)
	write("asset.xml", `<XML><Include>one.xml</Include><Canvas><Name>c</Name></Canvas></XML>`)
	write("one.xml", `<Root_Element><WindowTemplate><Name>one</Name></WindowTemplate></Root_Element>`)
	s, missing, err := LoadFrontEnd(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(missing) != 1 || missing[0] != "gone.xml" {
		t.Errorf("missing = %v, want [gone.xml]", missing)
	}
	// one.xml is included twice and read once, at asset.xml's include.
	if len(s.Elements) != 2 || s.Elements[0].Tag != "WindowTemplate" || s.Elements[1].Tag != "Canvas" {
		t.Errorf("elements = %+v", s.Elements)
	}
}

func TestLoadFrontEndOfInstall(t *testing.T) {
	s, missing, err := LoadFrontEnd(filepath.Join(installUI, "pregame"), "character_location.xml")
	if err != nil {
		t.Skip("no install:", err)
	}
	if len(missing) != 0 {
		t.Errorf("missing includes: %v", missing)
	}
	have := map[string]bool{}
	for _, e := range s.Elements {
		if e.Tag == "WindowTemplate" {
			have[e.Str("WindowId")] = true
		}
	}
	for _, id := range []string{"Splash", "CharacterSelection", "CharacterCreation", "CharacterCustomizeStats", "CharacterLocation"} {
		if !have[id] {
			t.Errorf("window %s not found; have %v", id, have)
		}
	}
}

func TestParseRejectsEmpty(t *testing.T) {
	if _, err := Parse([]byte("")); err == nil {
		t.Error("empty input parsed")
	}
}
