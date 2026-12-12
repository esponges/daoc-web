package importer

import (
	"database/sql"
	"path/filepath"
	"testing"
)

// The loot tables come in whole: drop counts, negative chances and one-time
// drops, with the rows worth knowing about counted. The rows are made up.
func TestImportLoot(t *testing.T) {
	dump := minimalDump(t)
	dumpTable(t, dump, "itemtemplate", "`Id_nb`, `Name`", "'sword', 'sword'", "'Ring_A', 'a ring'", "'feather', 'a feather'")
	dumpTable(t, dump, "loottemplate", "`TemplateName`, `ItemTemplateID`, `Chance`, `Count`",
		"'Smith', 'sword', 50, 1", "'Smith', 'feather', -3, 1", "'smith', 'nothing', 10, 1")
	dumpTable(t, dump, "mobxloottemplate", "`MobName`, `LootTemplateName`, `DropCount`",
		"'Smith', 'SMITH', 2", "'Smith', 'empty table', 1", "'Nobody', 'Smith', 1")
	dumpTable(t, dump, "loototd", "`MobName`, `ItemTemplateID`, `MinLevel`",
		"'Smith', 'ring_a', 24", "'Smith', 'no such item', 10")
	out := filepath.Join(t.TempDir(), "world.db")
	rep, err := Run(Options{Dump: dump, Out: out})
	if err != nil {
		t.Fatal(err)
	}
	if rep.LootMissingItem != 1 || rep.LootXPItems != 1 || rep.LootEmptyLinks != 1 || rep.LootUnmatched != 1 || rep.OneTimeDrops != 1 {
		t.Errorf("counts: missing %d, XP %d, empty %d, unmatched %d, one-time %d; want 1 each",
			rep.LootMissingItem, rep.LootXPItems, rep.LootEmptyLinks, rep.LootUnmatched, rep.OneTimeDrops)
	}
	db, err := sql.Open("sqlite", out)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	var dc int
	if err := db.QueryRow(`SELECT drop_count FROM mob_loot WHERE mob_name='smith' AND template='SMITH'`).Scan(&dc); err != nil || dc != 2 {
		t.Errorf("drop count %d (%v), want 2", dc, err)
	}
	var item string
	var lvl int
	if err := db.QueryRow(`SELECT item, min_level FROM one_time_drop WHERE mob_name='smith'`).Scan(&item, &lvl); err != nil || item != "Ring_A" || lvl != 24 {
		t.Errorf("one-time drop %q at %d (%v), want Ring_A at 24", item, lvl, err)
	}
	var chance int
	if err := db.QueryRow(`SELECT chance FROM loot WHERE item='feather'`).Scan(&chance); err != nil || chance != -3 {
		t.Errorf("XP item chance %d (%v), want -3 kept for the rules", chance, err)
	}
}

// A dump with no one-time drop table imports with none.
func TestImportNoOneTimeDrops(t *testing.T) {
	rep, err := Run(Options{Dump: minimalDump(t), Out: filepath.Join(t.TempDir(), "world.db")})
	if err != nil {
		t.Fatal(err)
	}
	if rep.OneTimeDrops != 0 || len(rep.Missing) > 0 {
		t.Errorf("one-time drops %d, missing %v", rep.OneTimeDrops, rep.Missing)
	}
}
