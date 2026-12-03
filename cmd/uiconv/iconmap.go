package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"

	"daocweb/internal/gamedata"
	"daocweb/internal/ui"
)

// IconMapJSON is gamedata.IconMap as the browser loads it: each lookup by the
// number the server sends, and each icons.csv row as [picture, border,
// badges...] (border -1 for none, a badge -1 for an empty place).
type IconMapJSON struct {
	Item  map[string]int   `json:"obj"`
	Style map[string]int   `json:"style"`
	Spell map[string]int   `json:"spell"`
	Icon  map[string][]int `json:"icon"`
}

// IconParts are the sheets drawn over a picture: brdr_0 holds the borders,
// ten 32-pixel frames on its top row, and wgsm_0 the badges, 10-pixel squares
// in a row, each already placed within its square.
type IconParts struct {
	Border string `json:"border,omitempty"`
	Badges string `json:"badges,omitempty"`
}

// convertIconMap reads the install's icon tables into the layout and converts
// the border and badge sheets. An install without them still converts: the
// browser then draws an icon by what the thing is.
func convertIconMap(game, skinOut string, lay *Layout) error {
	m, err := gamedata.Icons(game)
	if err != nil {
		fmt.Println("icon tables not read, icons are drawn by kind:", err)
		return nil
	}
	j := &IconMapJSON{Item: keys(m.Items), Style: keys(m.Styles), Spell: keys(m.Spells), Icon: map[string][]int{}}
	for id, r := range m.Icons {
		j.Icon[strconv.Itoa(id)] = append([]int{r.Base, r.Border}, r.Badges...)
	}
	lay.IconMap = j
	parts := &IconParts{}
	for _, p := range []struct {
		name string
		dst  *string
	}{{"brdr_0", &parts.Border}, {"wgsm_0", &parts.Badges}} {
		b, err := os.ReadFile(filepath.Join(game, "icons", p.name+".bmp"))
		if err != nil {
			continue
		}
		img, err := ui.DecodeBMP(b)
		if err != nil {
			return fmt.Errorf("%s: %w", p.name, err)
		}
		if err := writePNG(filepath.Join(skinOut, "icons", p.name+".png"), img); err != nil {
			return err
		}
		*p.dst = "icons/" + p.name + ".png"
	}
	lay.IconParts = parts
	fmt.Printf("icon tables: %d item models, %d styles, %d spells, %d icon rows\n", len(m.Items), len(m.Styles), len(m.Spells), len(m.Icons))
	return nil
}

func keys(m map[int]int) map[string]int {
	out := make(map[string]int, len(m))
	for k, v := range m {
		out[strconv.Itoa(k)] = v
	}
	return out
}
