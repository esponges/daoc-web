package world

import (
	"database/sql"
	"path/filepath"
	"strings"
	"testing"

	"daocweb/internal/importer"
	"daocweb/internal/server/store"
)

// lootRig is a rig with one level 10 creature called name, and the catalog's
// loot maps ready to fill.
func lootRig(t *testing.T, name string) (*rig, *NPC) {
	t.Helper()
	s := wolf(1, 30100, 30000, 10)
	s.Name = name
	r := newRig(t, s)
	c := r.w.Cat
	c.DropCount = map[string]int{}
	c.OneTime = map[string][]OneTimeDrop{}
	return r, r.z.byID[1]
}

func lootIDs(l []lootItem) []string {
	var out []string
	for _, x := range l {
		out = append(out, x.ID)
	}
	return out
}

// A drop count of one keeps one of the rows that passed, however many pass.
func TestLootDropCountCaps(t *testing.T) {
	r, n := lootRig(t, "smith")
	c := r.w.Cat
	c.MobLoot["smith"] = []string{"smith"}
	c.DropCount["smith"] = 1
	c.Loot["smith"] = []LootEntry{
		{Item: "axe", Chance: 99, Count: 1}, {Item: "helm", Chance: 99, Count: 1},
		{Item: "vest", Chance: 99, Count: 1}, {Item: "boots", Chance: 99, Count: 1},
		{Item: "pelt", Chance: 100, Count: 3},
	}
	for i := 0; i < 500; i++ {
		got := r.z.rollLoot(n)
		pelts, random := 0, 0
		for _, l := range got {
			if l.ID == "pelt" {
				pelts += l.Count
			} else {
				random++
			}
		}
		if pelts != 3 {
			t.Fatalf("roll %d: %d pelts, want the fixed row's 3 every time", i, pelts)
		}
		if random > 1 {
			t.Fatalf("roll %d: %v keeps %d random drops, want at most one", i, lootIDs(got), random)
		}
	}
}

// A Hibernian item never drops for a Midgard player, even at 100%.
func TestLootSkipsOtherRealms(t *testing.T) {
	r, n := lootRig(t, "smith")
	c := r.w.Cat
	c.MobLoot["smith"] = []string{"smith"}
	c.Loot["smith"] = []LootEntry{{Item: "hiblade", Chance: 100, Count: 1}}
	for i := 0; i < 200; i++ {
		for _, l := range r.z.rollLoot(n) {
			if l.ID == "hiblade" {
				t.Fatal("a Hibernian blade dropped for a Midgard killer")
			}
		}
	}
}

// A creature whose only rows are XP items drops none of them and falls back
// to the ordinary roll.
func TestLootXPItemsFallBack(t *testing.T) {
	r, n := lootRig(t, "smith")
	c := r.w.Cat
	c.MobLoot["smith"] = []string{"smith"}
	c.Loot["smith"] = []LootEntry{{Item: "pelt", Chance: -3, Count: 1}}
	n.Level = 3 // the test catalog's droppable gear is level 1 to 3
	fallback := 0
	for i := 0; i < 500; i++ {
		for _, l := range r.z.rollLoot(n) {
			if l.ID == "pelt" {
				t.Fatal("an XP-item row dropped")
			}
			fallback++
		}
	}
	if fallback == 0 {
		t.Error("the fallback roll never dropped in 500 kills of a level 3 creature")
	}
}

// A creature with no link draws on a table named for it, with no cap.
func TestLootNameOnlyTable(t *testing.T) {
	r, n := lootRig(t, "Grimbold")
	c := r.w.Cat
	c.Loot["grimbold"] = []LootEntry{{Item: "pelt", Chance: 100, Count: 1}, {Item: "axe", Chance: 100, Count: 1}}
	got := lootIDs(r.z.rollLoot(n))
	if strings.Join(got, ",") != "pelt,axe" {
		t.Errorf("drops %v, want the named table's pelt and axe", got)
	}
}

// Links name their tables in any letter case; a stored table is found
// whatever the case of the link or the creature's name.
func TestLootTableNamesIgnoreCase(t *testing.T) {
	path := filepath.Join(t.TempDir(), "world.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range []string{
		importer.Schema,
		`INSERT INTO item VALUES('pelt','a pelt',1,100,0,0,0,0,0,40,0,1,2,0,'',1,0,0,0,0,0,0,0,1,1,0,0),
			('ring','a ring',5,100,0,0,0,0,0,35,0,1,2,2,'',1,0,0,0,0,0,0,0,1,1,0,0)`,
		`INSERT INTO loot VALUES('Smith Table','pelt',100,1)`,
		`INSERT INTO mob_loot VALUES('smith','SMITH TABLE',1),('smith','smith table',2)`,
		`INSERT INTO one_time_drop VALUES('smith','ring',5)`,
	} {
		if _, err := db.Exec(s); err != nil {
			t.Fatal(err)
		}
	}
	db.Close()
	cat, err := LoadCatalog(path)
	if err != nil {
		t.Fatal(err)
	}
	defer cat.CloseDB()
	rows, dc := cat.LootFor("Smith")
	if len(rows) != 2 || rows[0].Item != "pelt" {
		t.Errorf("rows %+v, want the table's pelt through both links", rows)
	}
	if dc != 2 {
		t.Errorf("drop count %d, want the larger of the two links", dc)
	}
	if od := cat.OneTime["smith"]; len(od) != 1 || od[0].Item != "ring" || od[0].MinLevel != 5 {
		t.Errorf("one-time drops %+v", od)
	}
}

// oneTimeRig has a creature with a one-time ring at level 5 and a fighter
// who hurt it.
func oneTimeRig(t *testing.T, level int) (*rig, *NPC, *Player) {
	t.Helper()
	r, n := lootRig(t, "smith")
	c := r.w.Cat
	c.Items["ring"] = &Item{ID: "ring", Name: "a gold ring", Level: 5, Realm: 2}
	c.OneTime["smith"] = []OneTimeDrop{{Item: "ring", MinLevel: 5}}
	n.Roam = 0
	p := r.player("Fighter", level, 30000, 30000, false)
	return r, n, p
}

func killFor(r *rig, n *NPC, p *Player) {
	n.hurtBy[p.ID] += n.HP
	n.HP = 0
	r.z.killNPC(n)
}

func countItem(t *testing.T, st *store.Store, charID int64, id string) int {
	t.Helper()
	items, err := st.Items(charID)
	if err != nil {
		t.Fatal(err)
	}
	k := 0
	for _, it := range items {
		if it.ItemID == id {
			k++
		}
	}
	return k
}

func TestOneTimeDropOnce(t *testing.T) {
	r, n, p := oneTimeRig(t, 6)
	drain(p)
	killFor(r, n, p)
	if p.have("ring") != 1 || countItem(t, r.st, p.Char.ID, "ring") != 1 {
		t.Fatalf("first kill: %d rings in the pack, %d saved; want 1", p.have("ring"), countItem(t, r.st, p.Char.ID, "ring"))
	}
	told := false
	for _, m := range chats(p) {
		told = told || (m.Ch == "sys" && strings.Contains(m.Text, "a gold ring"))
	}
	if !told {
		t.Error("the player was not told of the ring")
	}
	// The record is in the store, which is what a restart reads.
	var had bool
	r.st.Tx(func(tx *store.Tx) error {
		var err error
		had, err = tx.HadOneTimeDrop(p.Char.ID, "ring")
		return err
	})
	if !had {
		t.Error("the one-time drop was not recorded")
	}
	// Second kill: nothing more, even after the ring is gone from the pack.
	r.ticks(TickRate * 130)
	if n.dead() {
		t.Fatal("the creature did not come back")
	}
	for slot, it := range p.inv {
		if it.ID == "ring" {
			r.st.Tx(func(tx *store.Tx) error { return tx.RemoveItem(p.Char.ID, slot) })
			delete(p.inv, slot)
		}
	}
	killFor(r, n, p)
	if p.have("ring") != 0 || countItem(t, r.st, p.Char.ID, "ring") != 0 {
		t.Error("the second kill gave the ring again")
	}
}

func TestOneTimeDropTooLow(t *testing.T) {
	r, n, p := oneTimeRig(t, 4)
	killFor(r, n, p)
	if p.have("ring") != 0 || countItem(t, r.st, p.Char.ID, "ring") != 0 {
		t.Error("a level 4 player got a level 5 one-time drop")
	}
}

func TestOneTimeDropFullPack(t *testing.T) {
	r, n, p := oneTimeRig(t, 6)
	r.st.Tx(func(tx *store.Tx) error {
		for s := 0; s < PackSize; s++ {
			if err := tx.AddItem(p.Char.ID, "pelt", s, 1); err != nil {
				return err
			}
		}
		return nil
	})
	drain(p)
	killFor(r, n, p)
	if countItem(t, r.st, p.Char.ID, "ring") != 0 {
		t.Fatal("a ring went into a full pack")
	}
	told := false
	for _, m := range chats(p) {
		told = told || strings.Contains(m.Text, "pack is full")
	}
	if !told {
		t.Error("the player was not told the pack was full")
	}
	var had bool
	r.st.Tx(func(tx *store.Tx) error {
		var err error
		had, err = tx.HadOneTimeDrop(p.Char.ID, "ring")
		return err
	})
	if had {
		t.Error("a drop that did not fit was recorded as had")
	}
}

// A store imported before one-time drops loads, with none.
func TestOldStoreHasNoOneTimeDrops(t *testing.T) {
	path := filepath.Join(t.TempDir(), "world.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range []string{importer.Schema, `DROP TABLE one_time_drop`} {
		if _, err := db.Exec(s); err != nil {
			t.Fatal(err)
		}
	}
	db.Close()
	cat, err := LoadCatalog(path)
	if err != nil {
		t.Fatal(err)
	}
	defer cat.CloseDB()
	if len(cat.OneTime) != 0 {
		t.Errorf("one-time drops %v from a store without them", cat.OneTime)
	}
}
