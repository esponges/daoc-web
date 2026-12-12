package rules

// Loot at 1.65, from the rules-loot capability: what a dead creature drops
// from its named tables, and when a character is given a one-time drop. The
// fallback roll and coin are in money.go.

// LootRow is one row of a creature's loot tables, as the caller found it: the
// item, the row's chance and count, and the item's realm (0 for none).
type LootRow struct {
	Item   string
	Chance int // percent; 100 or more always drops; below 0 marks an XP item
	Count  int
	Realm  int
}

// Drop is an item a kill leaves, and how many.
type Drop struct {
	Item  string
	Count int
}

// Dice is the random source a caller passes in: Intn(n) is a number from 0 to
// n-1. *math/rand.Rand is one.
type Dice interface{ Intn(n int) int }

// NamedDrops rolls a creature's named loot once. Rows at 100% or more always
// drop, their count of the item (at least one). A row below 0% marks a timed
// "XP item" for the turn-in quests, which are not classic, and never drops.
// Every other row drops one of its item when a roll from 1 to 100 is at or
// under its chance, and of the rows that pass, at most dropCount are kept,
// picked at random; a dropCount of 0 or less keeps them all. A row whose item
// is of a realm other than the killer's, and not of no realm, is skipped.
func NamedDrops(rows []LootRow, dropCount, killerRealm int, d Dice) []Drop {
	var fixed, passed []Drop
	for _, r := range rows {
		if r.Realm != 0 && r.Realm != killerRealm {
			continue
		}
		switch {
		case r.Chance < 0:
			continue
		case r.Chance >= 100:
			fixed = append(fixed, Drop{r.Item, max(1, r.Count)})
		case r.Chance > 0 && d.Intn(100)+1 <= r.Chance:
			passed = append(passed, Drop{r.Item, 1})
		}
	}
	if dropCount > 0 {
		var kept []Drop
		for len(passed) > 0 && len(kept) < dropCount {
			i := d.Intn(len(passed))
			kept = append(kept, passed[i])
			passed = append(passed[:i], passed[i+1:]...)
		}
		passed = kept
	}
	return append(fixed, passed...)
}

// OneTimeDue says whether a character who shared in a kill is given a
// one-time drop: they are at least its level and have never had it.
func OneTimeDue(minLevel, level int, had bool) bool {
	return !had && level >= minLevel
}

func init() {
	register(
		Rule{ID: "loot.named", Capability: "rules-loot", Requirement: "Named drops follow their link", Status: Reference,
			Sources:   []string{"opendaoc", "data"},
			Scenarios: []string{"A drop count of one", "A fixed row", "A 99% row", "Two links"}},
		Rule{ID: "loot.realm", Capability: "rules-loot", Requirement: "Named drops are of the killer's realm or none", Status: Reference,
			Sources:   []string{"opendaoc"},
			Scenarios: []string{"An Albion item on a Midgard creature"}},
		Rule{ID: "loot.xp-items", Capability: "rules-loot", Requirement: "XP-item rows are not rolled", Status: Reference,
			Sources:   []string{"opendaoc", "data"},
			Scenarios: []string{"Only XP items"}},
		Rule{ID: "loot.name-only", Capability: "rules-loot", Requirement: "A table named for a creature applies without a link", Status: Reference,
			Sources:   []string{"opendaoc", "data"},
			Scenarios: []string{"A name-only table"}},
		Rule{ID: "loot.onetime", Capability: "rules-loot", Requirement: "One-time drops", Status: Documented,
			Sources:   []string{"patch-1.63", "herald-patches", "opendaoc", "data"},
			Scenarios: []string{"First kill", "Second kill", "Too low"}},
	)
}
