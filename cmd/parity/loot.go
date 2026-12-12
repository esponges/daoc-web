package main

import (
	"os"
	"path/filepath"
	"strings"

	"daocweb/internal/importer"
)

// LootCensus counts Midgard's creatures by the loot the data gives them
// (openspec rules-loot). Creatures are counted by name, placements by spawn.
type LootCensus struct {
	Named           int `json:"named"`           // names with a classic named drop that can fall for Midgard
	NamedPlacements int `json:"namedPlacements"` // their placements
	XPOnly          int `json:"xpOnly"`          // names whose tables hold only XP items (not classic)
	EmptyLinks      int `json:"emptyLinks"`      // names linked only to tables with no rows
	NameOnly        int `json:"nameOnly"`        // names with no link and a table of their own name
	OneTime         int `json:"oneTime"`         // names with a one-time drop
	Fallback        int `json:"fallback"`        // placements with no named drop: the fallback roll
}

// lootCensus reads the loot tables, the links and the one-time drops for the
// Midgard names in placements (lower-case name -> placements).
func lootCensus(dump string, read func(string, func(*importer.Row) error) error, placements map[string]int, total int) (*LootCensus, error) {
	realm := map[string]int{} // lower-case item id -> realm
	if err := read("itemtemplate", func(r *importer.Row) error {
		realm[strings.ToLower(r.Str("Id_nb"))] = r.Int("Realm")
		return nil
	}); err != nil {
		return nil, err
	}
	type row struct{ classic, xp bool }
	tables := map[string][]row{}
	if err := read("loottemplate", func(r *importer.Row) error {
		t := strings.ToLower(r.Str("TemplateName"))
		item := strings.ToLower(r.Str("ItemTemplateID"))
		rl, ok := realm[item]
		if !ok {
			return nil // a row naming a missing item drops nothing
		}
		ch := r.Int("Chance")
		tables[t] = append(tables[t], row{classic: ch > 0 && (rl == 0 || rl == 2), xp: ch < 0})
		return nil
	}); err != nil {
		return nil, err
	}
	links := map[string][]string{}
	if err := read("mobxloottemplate", func(r *importer.Row) error {
		m := strings.ToLower(r.Str("MobName"))
		if placements[m] > 0 {
			links[m] = append(links[m], strings.ToLower(r.Str("LootTemplateName")))
		}
		return nil
	}); err != nil {
		return nil, err
	}
	c := &LootCensus{}
	for name, n := range placements {
		var rows []row
		ls, linked := links[name]
		if linked {
			for _, t := range ls {
				rows = append(rows, tables[t]...)
			}
		} else if len(tables[name]) > 0 {
			rows = tables[name]
			c.NameOnly++
		}
		classic, xp := false, false
		for _, r := range rows {
			classic, xp = classic || r.classic, xp || r.xp
		}
		switch {
		case classic:
			c.Named++
			c.NamedPlacements += n
		case xp:
			c.XPOnly++
		case linked && len(rows) == 0:
			c.EmptyLinks++
		}
	}
	c.Fallback = total - c.NamedPlacements
	if _, err := os.Stat(filepath.Join(dump, "loototd.sql")); err == nil {
		seen := map[string]bool{}
		if err := read("loototd", func(r *importer.Row) error {
			m := strings.ToLower(r.Str("MobName"))
			if placements[m] > 0 && !seen[m] {
				seen[m] = true
				c.OneTime++
			}
			return nil
		}); err != nil {
			return nil, err
		}
	}
	return c, nil
}
