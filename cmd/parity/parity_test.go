package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"daocweb/internal/importer"
	"daocweb/internal/server/rules"
)

// regressions lists what fresh has lost against the baseline: an item that was
// implemented and is not, a rule that is gone, or a rule whose status weakened
// (documented to reference or provisional, reference to provisional). New
// counts from a newer dump are not regressions.
func regressions(base, fresh *Report) []string {
	var out []string
	lists := func(r *Report) map[string][]Item {
		return map[string][]Item{"creature spell type": r.CreatureSpells, "class spell type": r.ClassSpells,
			"style feature": r.StyleFeatures, "ability": r.Abilities, "creature kind": r.CreatureKinds}
	}
	fl := lists(fresh)
	for kind, items := range lists(base) {
		now := map[string]bool{}
		for _, it := range fl[kind] {
			now[it.Name] = it.Implemented
		}
		for _, it := range items {
			if it.Implemented && !now[it.Name] {
				out = append(out, kind+" "+it.Name+" is no longer implemented")
			}
		}
	}
	rank := map[string]int{"documented": 0, "reference": 1, "provisional": 2}
	status := map[string]string{}
	for _, r := range fresh.Rules {
		status[r.ID] = r.Status
	}
	for _, r := range base.Rules {
		s, ok := status[r.ID]
		switch {
		case !ok:
			out = append(out, "rule "+r.ID+" is no longer registered")
		case rank[s] > rank[r.Status]:
			out = append(out, "rule "+r.ID+" went from "+r.Status+" to "+s)
		}
	}
	if base.Loot != nil && fresh.Loot != nil && fresh.Loot.Named < base.Loot.Named {
		out = append(out, fmt.Sprintf("loot: %d creatures with named drops, %d in the baseline", fresh.Loot.Named, base.Loot.Named))
	}
	return out
}

func TestLootRegressionIsNamed(t *testing.T) {
	base := &Report{Loot: &LootCensus{Named: 31}}
	got := strings.Join(regressions(base, &Report{Loot: &LootCensus{Named: 30}}), "\n")
	if !strings.Contains(got, "loot: 30 creatures with named drops, 31 in the baseline") {
		t.Errorf("regressions %q", got)
	}
	if r := regressions(base, &Report{Loot: &LootCensus{Named: 32}}); len(r) != 0 {
		t.Errorf("more named drops counted as a regression: %v", r)
	}
}

func TestRegressionsAreNamed(t *testing.T) {
	base := &Report{Abilities: []Item{{Name: "Evade", Implemented: true}},
		Rules: []RuleRow{{ID: "melee.parry", Status: "documented"}, {ID: "melee.evade", Status: "documented"}}}
	fresh := &Report{Abilities: []Item{{Name: "Evade"}}, Rules: []RuleRow{{ID: "melee.evade", Status: "provisional"}}}
	got := strings.Join(regressions(base, fresh), "\n")
	for _, want := range []string{"ability Evade is no longer implemented", "rule melee.parry is no longer registered", "rule melee.evade went from documented to provisional"} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in:\n%s", want, got)
		}
	}
	if r := regressions(base, base); len(r) != 0 {
		t.Errorf("a report regressed against itself: %v", r)
	}
}

// The census against the committed baseline: skipped with -short (it reads the
// whole dump) or without the dump.
func TestParityDoesNotGoBackwards(t *testing.T) {
	if testing.Short() {
		t.Skip("reads the whole community database")
	}
	dump := filepath.Join("..", "..", "server", "data", "community", "opendaoc-db-core")
	if _, err := os.Stat(filepath.Join(dump, "mob.sql")); err != nil {
		t.Skip("no community database checked out in server/data/community")
	}
	b, err := os.ReadFile(filepath.Join("..", "..", "docs", "parity", "parity.json"))
	if err != nil {
		t.Fatalf("no baseline: run go run ./cmd/parity and commit docs/parity (%v)", err)
	}
	var base Report
	if err := json.Unmarshal(b, &base); err != nil {
		t.Fatal(err)
	}
	fresh, err := Run(dump)
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range regressions(&base, fresh) {
		t.Error(r)
	}
}

// count says how many of items are implemented, as the README table writes it.
func count(items []Item) (done, total, uses int) {
	for _, it := range items {
		total++
		if it.Implemented {
			done++
			uses += it.Uses
		}
	}
	return
}

// The README's status table is written by hand from docs/parity/parity.json;
// this keeps it from going stale. It needs no dump, so -short runs it.
func TestReadmeAgreesWithBaseline(t *testing.T) {
	b, err := os.ReadFile(filepath.Join("..", "..", "docs", "parity", "parity.json"))
	if err != nil {
		t.Fatal(err)
	}
	var base Report
	if err := json.Unmarshal(b, &base); err != nil {
		t.Fatal(err)
	}
	readme, err := os.ReadFile(filepath.Join("..", "..", "README.md"))
	if err != nil {
		t.Fatal(err)
	}
	text := string(readme)
	want := map[string][]Item{
		"Creature spell types": base.CreatureSpells, "Class spell types": base.ClassSpells,
		"Style features": base.StyleFeatures, "Abilities": base.Abilities, "Creature kinds": base.CreatureKinds,
	}
	for name, items := range want {
		done, total, _ := count(items)
		cell := fmt.Sprintf("| %s | %d of %d", name, done, total)
		if !strings.Contains(text, cell) {
			t.Errorf("README status table should have a row starting %q", cell)
		}
	}
	for _, it := range base.Content {
		if it.Implemented {
			continue
		}
		if it.NotClassic != "" {
			if !strings.Contains(text, fmt.Sprint(it.Uses)+" XP Item") {
				t.Errorf("README should say the %d XP Item data quests are not classic", it.Uses)
			}
			continue
		}
		if !strings.Contains(text, "0 of "+fmt.Sprint(it.Uses)) {
			t.Errorf("README should list %s as 0 of %d", it.Name, it.Uses)
		}
	}
	rules := fmt.Sprintf("%d documented, %d reference, %d provisional (%d searched, no source)",
		base.RulesByStatus["documented"], base.RulesByStatus["reference"], base.RulesByStatus["provisional"], base.RulesSearched)
	if !strings.Contains(text, rules) {
		t.Errorf("README should say rules: %s", rules)
	}
}

// spellProblem says what is wrong with the amount the server would deal or
// restore for one imported spell, from a reference caster (level 20, 100 in the
// casting stat, spec and target at 20, the middle of the range, 720 health), or
// "" when it is as the rule gives. A type with no amount has no problem.
func spellProblem(id int, typ string, damage, value float64) string {
	const stat, level, health = 100, 20, 720
	switch typ {
	case rules.SpellDirectDamage, rules.SpellBolt, rules.SpellLifedrain:
		got := rules.PlayerSpellDamage(damage, stat, level, level, level, 0.5, 0)
		if damage > 0 && got > 0 && float64(got) <= damage*rules.PlayerSpellCapFactor {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): damage %v gives %d, want 1 to %v", id, typ, damage, got, damage*rules.PlayerSpellCapFactor)
	case rules.SpellDamageOverTime:
		got := rules.PlayerDoTDamage(damage, stat, level, level, 0.5, 0)
		if damage > 0 && got > 0 && float64(got) <= damage*rules.PlayerSpellCapFactor {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): damage %v gives a tick of %d, want 1 to %v", id, typ, damage, got, damage*rules.PlayerSpellCapFactor)
	case rules.SpellDamageAdd:
		got := rules.DamageAdd(damage, level, 3, 40, 0.5, 0)
		if damage != 0 && got > 0 && got <= 40+int(damage*3) {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): damage %v gives %d on a 3 second swing and a blow of 40", id, typ, damage, got)
	case rules.SpellSpeedEnhancement:
		if rules.BoostFactor(value) > 1 {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): value %v does not raise speed above normal", id, typ, value)
	case rules.SpellHealthRegenBuff:
		if rules.HealthRegenBuffed(level, false, int(value)) > rules.HealthRegen(level, false) {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): value %v adds nothing to a health tick", id, typ, value)
	case rules.SpellBodyResistBuff, rules.SpellColdResistBuff, rules.SpellEnergyResistBuff,
		rules.SpellHeatResistBuff, rules.SpellMatterResistBuff, rules.SpellSpiritResistBuff:
		dt, _ := rules.ResistBuffType(typ)
		if got := rules.ResistBuffBonus(dt, []rules.ResistBuff{{DamageType: dt, Value: value}}); got > 0 && got <= rules.BuffResistCap {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): value %v adds no resist", id, typ, value)
	case rules.SpellDDNoVariance:
		if damage > 0 {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): damage %v gives nothing", id, typ, damage)
	case rules.SpellHeal:
		got := rules.PlayerHeal(value, level, level, 0.5)
		if value < 0 {
			got = rules.PercentHeal(value, health)
			if got > 0 && got <= health {
				return ""
			}
			return fmt.Sprintf("spell %d (%s): value %v gives %d, want 1 to %d", id, typ, value, got, health)
		}
		if got > 0 && float64(got) <= value*1.25 {
			return ""
		}
		return fmt.Sprintf("spell %d (%s): value %v gives %d, want 1 to %v", id, typ, value, got, value*1.25)
	}
	return ""
}

func TestSpellCheckFlagsAMismatch(t *testing.T) {
	if p := spellProblem(1, rules.SpellHeal, 0, 120); p != "" {
		t.Errorf("a plain heal is flagged: %s", p)
	}
	if p := spellProblem(2, rules.SpellHeal, 0, 0); !strings.Contains(p, "spell 2") || !strings.Contains(p, "value 0") {
		t.Errorf("a heal of nothing is not named: %q", p)
	}
	if p := spellProblem(3, rules.SpellBolt, -5, 0); !strings.Contains(p, "spell 3") {
		t.Errorf("a bolt of negative damage is not named: %q", p)
	}
	if p := spellProblem(4, rules.SpellHeal, 0, -40); p != "" {
		t.Errorf("a percent heal is flagged: %s", p)
	}
	if p := spellProblem(5, rules.SpellDamageOverTime, 10, 0); p != "" {
		t.Errorf("a damage over time is flagged: %s", p)
	}
	if p := spellProblem(6, rules.SpellDamageOverTime, 0, 0); !strings.Contains(p, "spell 6") {
		t.Errorf("a damage over time of nothing is not named: %q", p)
	}
	if p := spellProblem(7, rules.SpellDamageAdd, 0, 0); !strings.Contains(p, "spell 7") {
		t.Errorf("a damage add of nothing is not named: %q", p)
	}
	if p := spellProblem(8, rules.SpellDamageAdd, 4.5, 0); p != "" {
		t.Errorf("a damage add is flagged: %s", p)
	}
	for _, c := range []struct {
		typ   string
		value float64
		bad   bool
	}{
		{rules.SpellSpeedEnhancement, 144, false}, {rules.SpellSpeedEnhancement, 100, true},
		{rules.SpellHealthRegenBuff, 10, false}, {rules.SpellHealthRegenBuff, 0, true},
		{rules.SpellHeatResistBuff, 20, false}, {rules.SpellBodyResistBuff, 0, true},
	} {
		p := spellProblem(9, c.typ, 0, c.value)
		if c.bad && (!strings.Contains(p, "spell 9") || !strings.Contains(p, c.typ)) {
			t.Errorf("%s of %v is not named: %q", c.typ, c.value, p)
		}
		if !c.bad && p != "" {
			t.Errorf("%s of %v is flagged: %s", c.typ, c.value, p)
		}
	}
}

// Every spell of an implemented type in the community database has an amount
// the rules can give. Skipped with -short or without the dump.
func TestSpellAmountsAgreeWithTheTable(t *testing.T) {
	if testing.Short() {
		t.Skip("reads the spell table")
	}
	dump := filepath.Join("..", "..", "server", "data", "community", "opendaoc-db-core", "spell.sql")
	if _, err := os.Stat(dump); err != nil {
		t.Skip("no community database checked out in server/data/community")
	}
	n := 0
	if _, err := importer.ReadTable(dump, func(r *importer.Row) error {
		typ := r.Str("Type")
		if !rules.ImplementedPlayerSpell(typ) {
			return nil
		}
		n++
		if p := spellProblem(r.Int("SpellID"), typ, r.Float("Damage"), r.Float("Value")); p != "" {
			t.Error(p)
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	t.Logf("checked %d spells", n)
}

// With the project's added stock, no Midgard band from 1 to 50 lacks gear a
// Warrior needs. Skipped with -short or without the dump.
func TestLevellingGearHasNoGaps(t *testing.T) {
	if testing.Short() {
		t.Skip("reads the whole community database")
	}
	dump := filepath.Join("..", "..", "server", "data", "community", "opendaoc-db-core")
	if _, err := os.Stat(filepath.Join(dump, "mob.sql")); err != nil {
		t.Skip("no community database checked out in server/data/community")
	}
	rep, err := Run(dump)
	if err != nil {
		t.Fatal(err)
	}
	if g := gearGaps(rep.LevellingGear); g != 0 {
		t.Errorf("%d gaps in the levelling gear table", g)
	}
	for _, r := range rep.LevellingGear[6:] {
		for _, k := range gearKinds {
			if gearNeeded(k, 31) && !r.AddedOnly[k] {
				t.Errorf("%s %s: the data sells gear above level 30, so the table's note about added stock is out of date", r.Band, k)
			}
		}
	}
}

// Every spell type, ability and style feature the twelve classes use that the
// server does not implement has a stated reason. It needs no dump.
func TestEveryClassGapHasAReason(t *testing.T) {
	b, err := os.ReadFile(filepath.Join("..", "..", "docs", "parity", "parity.json"))
	if err != nil {
		t.Fatal(err)
	}
	var base Report
	if err := json.Unmarshal(b, &base); err != nil {
		t.Fatal(err)
	}
	for name, items := range map[string][]Item{"class spell type": base.ClassSpells, "ability": base.Abilities, "style feature": base.StyleFeatures} {
		for _, it := range items {
			if !it.Implemented && it.Reason == "" {
				t.Errorf("the %s %q is not implemented and has no reason in cmd/parity gapReasons", name, it.Name)
			}
		}
	}
}

// table writes one made-up dump table, in the dump's own form.
func table(t *testing.T, dir, name, cols string, rows ...string) {
	t.Helper()
	body := "REPLACE INTO `" + name + "` (" + cols + ") VALUES\n\t(" + strings.Join(rows, "),\n\t(") + ");\n"
	if err := os.WriteFile(filepath.Join(dir, name+".sql"), []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

// Made-up creatures, one of each kind the loot line counts.
func TestLootCensusCounts(t *testing.T) {
	dir := t.TempDir()
	table(t, dir, "itemtemplate", "`Id_nb`, `Realm`", "'sword', 2", "'albsword', 1", "'feather', 0", "'ring', 0")
	table(t, dir, "loottemplate", "`TemplateName`, `ItemTemplateID`, `Chance`",
		"'Smith', 'sword', 10",     // a classic drop, linked in another letter case
		"'knight', 'albsword', 50", // Albion only: no drop for Midgard
		"'boar', 'feather', -3",    // an XP item
		"'Grimbold', 'ring', 5",      // a table named for its creature, no link
		"'ghost', 'missing', 50")   // names an item that is not there
	table(t, dir, "mobxloottemplate", "`MobName`, `LootTemplateName`",
		"'smith', 'SMITH'", "'knight', 'knight'", "'boar', 'boar'", "'wolf', 'nothing here'", "'ghost', 'ghost'", "'elsewhere', 'smith'")
	table(t, dir, "loototd", "`MobName`, `ItemTemplateID`, `MinLevel`", "'Wolf', 'ring', 5", "'wolf', 'feather', 10", "'elsewhere', 'ring', 1")
	read := func(name string, fn func(*importer.Row) error) error {
		_, err := importer.ReadTable(filepath.Join(dir, name+".sql"), fn)
		return err
	}
	placements := map[string]int{"smith": 2, "knight": 1, "boar": 4, "grimbold": 1, "wolf": 10, "ghost": 1, "frog": 3}
	c, err := lootCensus(dir, read, placements, 22)
	if err != nil {
		t.Fatal(err)
	}
	want := LootCensus{Named: 2, NamedPlacements: 3, XPOnly: 1, EmptyLinks: 2, NameOnly: 1, OneTime: 1, Fallback: 19}
	if *c != want {
		t.Errorf("census %+v\nwant   %+v", *c, want)
	}
}

// The loot line in the README agrees with the baseline, once it has one.
func TestReadmeLootLine(t *testing.T) {
	b, err := os.ReadFile(filepath.Join("..", "..", "docs", "parity", "parity.json"))
	if err != nil {
		t.Fatal(err)
	}
	var base Report
	if err := json.Unmarshal(b, &base); err != nil {
		t.Fatal(err)
	}
	if base.Loot == nil {
		t.Skip("the baseline predates the loot count")
	}
	readme, err := os.ReadFile(filepath.Join("..", "..", "README.md"))
	if err != nil {
		t.Fatal(err)
	}
	want := fmt.Sprintf("%d creatures with named drops", base.Loot.Named)
	if !strings.Contains(string(readme), want) {
		t.Errorf("README should say %q", want)
	}
}
