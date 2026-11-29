package main

import (
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"

	"daocweb/internal/mpak"
	"daocweb/internal/ui"
)

// resolver finds the files a layout refers to. A reference is either a path
// under root, or archive://<dir>/<archive>.mpk:<entry>, an entry inside an
// archive under the install.
type resolver struct {
	root     string // plain references resolve against this directory
	game     string // the install: archive references resolve against it
	archives map[string]*mpak.Archive
}

func newResolver(root, game string) *resolver {
	return &resolver{root: root, game: game, archives: map[string]*mpak.Archive{}}
}

// splitArchive splits "archive://pregame/pregame.mpk:splash.tga" into the
// archive's path under the install and the entry's name.
func splitArchive(ref string) (archive, entry string, ok bool) {
	rest, found := strings.CutPrefix(ref, "archive://")
	if !found {
		return "", "", false
	}
	archive, entry, ok = strings.Cut(rest, ":")
	if !ok || archive == "" || entry == "" {
		return "", "", false
	}
	return archive, entry, true
}

// name is what the layout and the output call ref. A plain reference keeps
// its text. An archive entry becomes "<archive file>/<entry>" in lower case, so
// entries of different archives with one name (pregame.mpk and pregame002.mpk
// both hold hair_colors_palettes.tga) stay apart and the browser, which finds
// a PNG by the layout's text, needs no knowledge of archives.
func (r *resolver) name(ref string) string {
	if a, e, ok := splitArchive(ref); ok {
		return strings.ToLower(path.Base(a) + "/" + e)
	}
	return ref
}

func (r *resolver) read(ref string) ([]byte, error) {
	a, e, ok := splitArchive(ref)
	if !ok {
		return readInsensitive(r.root, ref)
	}
	key := strings.ToLower(a)
	arc := r.archives[key]
	if arc == nil {
		p, err := findInsensitive(r.game, a)
		if err != nil {
			return nil, err
		}
		if arc, err = mpak.Open(p); err != nil {
			return nil, err
		}
		r.archives[key] = arc
	}
	return arc.Read(e)
}

// convReport is what a conversion could not do, for the summary.
type convReport struct {
	missingTex, failedTex, odd, missingFonts []string
	tags                                     map[string]int
}

// convertElements writes the textures, bitmap fonts and TrueType fonts the
// elements refer to under out, rewrites each reference to its output name, and
// returns the layout the browser loads (without icons or classic art).
func convertElements(name string, elements []*ui.Node, res *resolver, out string) (*Layout, *convReport, error) {
	refs := map[string]string{} // output name -> reference to read
	bitmapFonts := map[string]string{}
	ttf := map[string]string{}
	rep := &convReport{tags: map[string]int{}}
	rename := func(n *ui.Node, into map[string]string) string {
		fn := n.Child("File")
		ref := fn.Text
		fn.Text = res.name(ref)
		into[fn.Text] = ref
		return fn.Text
	}
	var walk func(n *ui.Node)
	walk = func(n *ui.Node) {
		rep.tags[n.Tag]++
		switch n.Tag {
		case "Texture", "Canvas":
			if n.Str("File") != "" {
				rename(n, refs)
			}
		case "Font":
			// A font definition in assets.xml has a File; a font reference
			// inside a template has colours and no File.
			if n.Str("File") != "" {
				bitmapFonts[n.Str("Name")] = rename(n, refs)
			}
		case "TTFFont":
			if n.Str("File") != "" {
				rename(n, ttf)
			}
		}
		for _, c := range n.Children {
			walk(c)
		}
	}
	for _, e := range elements {
		walk(e)
	}

	lay := &Layout{Skin: name, Elements: elements, Bitmap: map[string]*BitmapEntry{}, Sizes: map[string][2]int{}}
	for _, f := range sortedKeys(refs) {
		b, err := res.read(refs[f])
		if err != nil {
			rep.missingTex = append(rep.missingTex, refs[f])
			continue
		}
		img, err := ui.DecodeImage(f, b)
		if err != nil {
			rep.failedTex = append(rep.failedTex, fmt.Sprintf("%s (%v)", f, err))
			continue
		}
		if err := writePNG(filepath.Join(out, pngName(f)), img); err != nil {
			return nil, nil, err
		}
		lay.Textures = append(lay.Textures, f)
		lay.Sizes[f] = [2]int{img.Bounds().Dx(), img.Bounds().Dy()}
		for fontName, ff := range bitmapFonts {
			if !strings.EqualFold(ff, f) {
				continue
			}
			bf, err := ui.ParseBitmapFont(img)
			if err != nil {
				rep.failedTex = append(rep.failedTex, fmt.Sprintf("%s (%v)", f, err))
				continue
			}
			if len(bf.Glyphs) < 223 {
				// Not the usual sheet layout; the browser falls back to another font.
				rep.odd = append(rep.odd, fmt.Sprintf("%s: %d glyphs in %s, left out", fontName, len(bf.Glyphs), f))
				continue
			}
			lay.Bitmap[fontName] = &BitmapEntry{File: f, BitmapFont: bf}
		}
	}
	for _, f := range sortedKeys(ttf) {
		b, err := res.read(ttf[f])
		if err != nil {
			rep.missingFonts = append(rep.missingFonts, ttf[f])
			continue
		}
		dst := filepath.Join(out, strings.ToLower(f))
		if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
			return nil, nil, err
		}
		if err := os.WriteFile(dst, b, 0o644); err != nil {
			return nil, nil, err
		}
		lay.Fonts = append(lay.Fonts, strings.ToLower(f))
	}
	return lay, rep, nil
}

// findInsensitive resolves rel under dir without regard to case, returning
// the path as it is spelled on disk.
func findInsensitive(dir, rel string) (string, error) {
	cur := dir
	for _, part := range strings.Split(filepath.ToSlash(rel), "/") {
		ents, err := os.ReadDir(cur)
		if err != nil {
			return "", err
		}
		found := ""
		for _, e := range ents {
			if strings.EqualFold(e.Name(), part) {
				found = e.Name()
				break
			}
		}
		if found == "" {
			return "", os.ErrNotExist
		}
		cur = filepath.Join(cur, found)
	}
	return cur, nil
}
