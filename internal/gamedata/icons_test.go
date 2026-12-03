package gamedata

import (
	"reflect"
	"testing"
)

// Made-up rows in the tables' shapes: an item, a style and a spell each name a
// row of icons.csv, which names the picture, border and badges.
func TestParseIconMap(t *testing.T) {
	objects := [][]string{
		{"1", "item", "7", "201"},
		{"2", "no icon row", "0", "9999"},
		{"3", "blank", "0", ""},
	}
	styles := [][]string{{"105", "style", "649", "1"}}
	spells := [][]string{{"3151", "spell", "10", "1"}}
	icons := [][]string{
		{"201", "a", "901", "-1", "-1", "-1", "-1", "-1", "-1", "-1", "-1", "-1"},
		{"649", "b", "550", "-1", "1", "-1", "-1", "-1", "-1", "-1", "-1", "-1"},
		{"705", "c", "761", "-1", "0", "-1", "-1", "-1", "-1", "7", "-1", "-1"},
		{"10", "d", "100", "2", "-1", "-1", "-1", "-1", "-1", "-1", "-1", "-1"},
	}
	m := ParseIconMap(objects, styles, spells, icons)
	if !reflect.DeepEqual(m.Items, map[int]int{1: 201}) {
		t.Errorf("items %v", m.Items)
	}
	if m.Styles[105] != 649 || m.Spells[3151] != 10 {
		t.Errorf("styles %v spells %v", m.Styles, m.Spells)
	}
	want := map[int]IconRow{
		201: {Base: 901, Border: -1},
		649: {Base: 550, Border: -1, Badges: []int{1}},
		10:  {Base: 100, Border: 2},
	}
	if !reflect.DeepEqual(m.Icons, want) {
		t.Errorf("icons %+v", m.Icons)
	}
	// A row no lookup reaches is left out; one with a badge further round keeps the empty places before it.
	all := ParseIconMap(nil, [][]string{{"335", "style", "705"}}, nil, icons)
	if got := all.Icons[705].Badges; !reflect.DeepEqual(got, []int{0, -1, -1, -1, -1, 7}) {
		t.Errorf("badges %v", got)
	}
}
