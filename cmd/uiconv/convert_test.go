package main

import (
	"image/jpeg"
	"os"
	"path/filepath"
	"testing"

	"daocweb/internal/ui"
)

const install = `C:\Program Files (x86)\Electronic Arts\Dark Age of Camelot`

func TestSplitArchive(t *testing.T) {
	for _, c := range []struct {
		ref, archive, entry string
		ok                  bool
	}{
		{"archive://pregame/pregame.mpk:character_selection.tga", "pregame/pregame.mpk", "character_selection.tga", true},
		{"ui/fonts/button_10.tga", "", "", false},
		{"archive://pregame/pregame.mpk", "", "", false},
		{"archive://:x.tga", "", "", false},
	} {
		a, e, ok := splitArchive(c.ref)
		if a != c.archive || e != c.entry || ok != c.ok {
			t.Errorf("splitArchive(%q) = %q, %q, %v; want %q, %q, %v", c.ref, a, e, ok, c.archive, c.entry, c.ok)
		}
	}
}

func TestNameKeepsArchivesApart(t *testing.T) {
	r := newResolver("", "")
	a := r.name("archive://pregame/pregame.mpk:Hair_Colors.tga")
	b := r.name("archive://pregame/pregame002.mpk:Hair_Colors.tga")
	if a != "pregame.mpk/hair_colors.tga" || b != "pregame002.mpk/hair_colors.tga" {
		t.Errorf("names = %q, %q", a, b)
	}
	if got := r.name("ui/fonts/button_10.tga"); got != "ui/fonts/button_10.tga" {
		t.Errorf("a plain reference changed: %q", got)
	}
}

// A reference to an archive or an entry that is not there is reported, not
// fatal: the layout is still written.
func TestMissingArchiveEntryIsReported(t *testing.T) {
	game := t.TempDir()
	if err := os.MkdirAll(filepath.Join(game, "pregame"), 0o755); err != nil {
		t.Fatal(err)
	}
	node := func(tag string, kids ...*ui.Node) *ui.Node { return &ui.Node{Tag: tag, Children: kids} }
	text := func(tag, v string) *ui.Node { return &ui.Node{Tag: tag, Text: v} }
	els := []*ui.Node{node("Canvas", text("Name", "c"), text("File", "archive://pregame/none.mpk:x.tga"))}
	lay, rep, err := convertElements("pregame", els, newResolver(game, game), t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if len(lay.Textures) != 0 || len(rep.missingTex) != 1 || rep.missingTex[0] != "archive://pregame/none.mpk:x.tga" {
		t.Errorf("textures %v, missing %v", lay.Textures, rep.missingTex)
	}
	if got := els[0].Str("File"); got != "none.mpk/x.tga" {
		t.Errorf("the layout still says %q", got)
	}
}

func TestPregameArt(t *testing.T) {
	if _, err := os.Stat(filepath.Join(install, "pregame", "splash.mpk")); err != nil {
		t.Skip("no install:", err)
	}
	out := t.TempDir()
	var lay Layout
	if err := convertPregameArt(install, out, &lay); err != nil {
		t.Fatal(err)
	}
	size := func(rel string) (int, int) {
		fh, err := os.Open(filepath.Join(out, rel))
		if err != nil {
			t.Fatal(err)
		}
		defer fh.Close()
		cfg, err := jpeg.DecodeConfig(fh)
		if err != nil {
			t.Fatalf("%s: %v", rel, err)
		}
		return cfg.Width, cfg.Height
	}
	if len(lay.Splash) != 8 {
		t.Fatalf("%d splash images, want 8: %v", len(lay.Splash), lay.Splash)
	}
	for _, rel := range lay.Splash {
		if w, h := size(rel); w != 1024 || h != 768 {
			t.Errorf("%s is %dx%d, want 1024x768", rel, w, h)
		}
	}
	if w, h := size(lay.Backdrop); w != 4096 || h != 512 {
		t.Errorf("backdrop is %dx%d, want 4096x512", w, h)
	}
}

func TestInstallSelectionCanvas(t *testing.T) {
	if _, err := os.Stat(filepath.Join(install, "pregame", "pregame.mpk")); err != nil {
		t.Skip("no install:", err)
	}
	r := newResolver(install, install)
	b, err := r.read("archive://pregame/pregame.mpk:character_selection.tga")
	if err != nil {
		t.Fatal(err)
	}
	img, err := ui.DecodeImage("character_selection.tga", b)
	if err != nil {
		t.Fatal(err)
	}
	if w, h := img.Bounds().Dx(), img.Bounds().Dy(); w != 1024 || h != 768 {
		t.Errorf("canvas is %dx%d, want 1024x768", w, h)
	}
	// A different archive's entry of the same name is read from that archive.
	if _, err := r.read("archive://pregame/pregame002.mpk:hair_colors_palettes.tga"); err != nil {
		t.Error(err)
	}
	if _, err := r.read("archive://pregame/pregame.mpk:no_such_entry.tga"); err == nil {
		t.Error("a missing entry was found")
	}
}
