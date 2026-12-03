package gamedata

import (
	"path/filepath"

	"daocweb/internal/mpak"
)

// The client never draws an icon by the number the server sends. It looks the
// number up in a table for its kind, and that table names a row of icons.csv:
//
//	objects.csv  item model   -> icons.csv row (column 3, "Icon")
//	styles.csv   style number -> icons.csv row (column 2, "Icon")
//	spells.csv   spell icon   -> icons.csv row (column 2, "Icon")
//	icons.csv    row          -> picture on the sheets (column 2, "baseIconId"),
//	                             a border on brdr_0 (column 3, -1 for none) and
//	                             up to seven small badges on wgsm_0, one per place
//	                             around the edge (columns 4 to 10: up left, up,
//	                             up right, right, down right, down, left)
//
// A server sends an item's model, a style's number (the community database's
// style Icon) and a spell's Icon (or its ClientEffect, the same row), so the
// same numbers reach the right pictures.

// IconRow is one row of icons.csv: the picture, its border (-1 for none) and
// its badges in edge order, trailing empty places dropped.
type IconRow struct {
	Base   int
	Border int
	Badges []int
}

// IconMap is the three lookups and the rows of icons.csv they reach.
type IconMap struct {
	Items  map[int]int // item model -> icons.csv row
	Styles map[int]int // style number -> icons.csv row
	Spells map[int]int // spell icon -> icons.csv row
	Icons  map[int]IconRow
}

// ParseIconMap builds the lookups from the data rows of the four tables; only
// numbers that reach a row of icons.csv are kept, and only rows that are reached.
func ParseIconMap(objects, styles, spells, icons [][]string) IconMap {
	all := map[int]IconRow{}
	for _, r := range icons {
		row := IconRow{Base: num(r, 2), Border: -1}
		if col(r, 3) != "" {
			row.Border = num(r, 3)
		}
		for i := 4; i <= 10; i++ {
			b := -1
			if col(r, i) != "" {
				b = num(r, i)
			}
			row.Badges = append(row.Badges, b)
		}
		for len(row.Badges) > 0 && row.Badges[len(row.Badges)-1] < 0 {
			row.Badges = row.Badges[:len(row.Badges)-1]
		}
		if len(row.Badges) == 0 {
			row.Badges = nil
		}
		all[num(r, 0)] = row
	}
	m := IconMap{Items: map[int]int{}, Styles: map[int]int{}, Spells: map[int]int{}, Icons: map[int]IconRow{}}
	link := func(rows [][]string, c int, into map[int]int) {
		for _, r := range rows {
			if col(r, c) == "" {
				continue
			}
			id := num(r, c)
			if row, ok := all[id]; ok {
				into[num(r, 0)] = id
				m.Icons[id] = row
			}
		}
	}
	link(objects, 3, m.Items)
	link(styles, 2, m.Styles)
	link(spells, 2, m.Spells)
	return m
}

// Icons reads the icon lookups from the install at game.
func Icons(game string) (IconMap, error) {
	a, err := mpak.Open(filepath.Join(game, "gamedata.mpk"))
	if err != nil {
		return IconMap{}, err
	}
	var rows [4][][]string
	for i, name := range []string{"objects.csv", "styles.csv", "spells.csv", "icons.csv"} {
		if rows[i], _, err = table(a, name); err != nil {
			return IconMap{}, err
		}
	}
	return ParseIconMap(rows[0], rows[1], rows[2], rows[3]), nil
}
