package main

import (
	"fmt"
	"image"
	"image/draw"
	"image/jpeg"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"daocweb/internal/dds"
	"daocweb/internal/mpak"
	"daocweb/internal/ui"
)

// jpegQuality suits photographs and paintings with no transparency; the
// splash images and the backdrop are large, and PNG would be several times
// the size.
const jpegQuality = 85

// convertPregameArt writes the loading splash images (pregame/splash.mpk) and
// the backdrop shown behind the selection screens (pregame/Mid_panarama.dds,
// Midgard's sky) as JPEG, and lists them in lay.
func convertPregameArt(game, out string, lay *Layout) error {
	dir := filepath.Join(game, "pregame")
	if arc, err := mpak.Open(filepath.Join(dir, "splash.mpk")); err == nil {
		var names []string
		for _, e := range arc.Entries {
			if strings.HasSuffix(strings.ToLower(e.Name), ".tga") {
				names = append(names, e.Name)
			}
		}
		sort.Strings(names)
		for _, n := range names {
			b, err := arc.Read(n)
			if err != nil {
				return err
			}
			img, err := ui.DecodeImage(n, b)
			if err != nil {
				return fmt.Errorf("%s: %w", n, err)
			}
			rel := "splash/" + strings.ToLower(strings.TrimSuffix(n, filepath.Ext(n))) + ".jpg"
			if err := writeJPEG(filepath.Join(out, rel), img); err != nil {
				return err
			}
			lay.Splash = append(lay.Splash, rel)
		}
	}
	if b, err := readInsensitive(dir, "Mid_panarama.dds"); err == nil {
		img, err := dds.Decode(b)
		if err != nil {
			return fmt.Errorf("Mid_panarama.dds: %w", err)
		}
		if err := writeJPEG(filepath.Join(out, "backdrop.jpg"), img); err != nil {
			return err
		}
		lay.Backdrop = "backdrop.jpg"
	}
	return nil
}

// writeJPEG writes img over black: JPEG has no alpha.
func writeJPEG(dst string, img image.Image) error {
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	flat := image.NewRGBA(img.Bounds())
	draw.Draw(flat, flat.Bounds(), image.Black, image.Point{}, draw.Src)
	draw.Draw(flat, flat.Bounds(), img, img.Bounds().Min, draw.Over)
	fh, err := os.Create(dst)
	if err != nil {
		return err
	}
	err = jpeg.Encode(fh, flat, &jpeg.Options{Quality: jpegQuality})
	if cerr := fh.Close(); err == nil {
		err = cerr
	}
	return err
}
