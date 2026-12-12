package rules

import "testing"

// dice returns its numbers in turn, as Intn would: each is taken modulo n.
type dice struct{ n []int }

func (d *dice) Intn(n int) int {
	if len(d.n) == 0 {
		return n - 1
	}
	v := d.n[0]
	d.n = d.n[1:]
	return v % n
}

func items(ds []Drop) map[string]int {
	out := map[string]int{}
	for _, d := range ds {
		out[d.Item] += d.Count
	}
	return out
}

func TestNamedDrops(t *testing.T) {
	const mid = 2
	vector(t, "rules-loot", "A drop count of one", func(t *testing.T) {
		// Both 50% rows pass (rolls of 10 and 20), then the pick takes one.
		rows := []LootRow{{Item: "a", Chance: 50}, {Item: "b", Chance: 50}}
		got := NamedDrops(rows, 1, mid, &dice{[]int{9, 19, 1}})
		if len(got) != 1 || got[0].Item != "b" {
			t.Errorf("drops %v, want only b", got)
		}
	})
	vector(t, "rules-loot", "A fixed row", func(t *testing.T) {
		rows := []LootRow{{Item: "fixed", Chance: 100, Count: 2}, {Item: "r", Chance: 50}}
		got := items(NamedDrops(rows, 1, mid, &dice{[]int{0, 0}}))
		if got["fixed"] != 2 || got["r"] != 1 {
			t.Errorf("drops %v, want 2 fixed and 1 r", got)
		}
	})
	vector(t, "rules-loot", "A 99% row", func(t *testing.T) {
		rows := []LootRow{{Item: "a", Chance: 99}}
		if got := NamedDrops(rows, 1, mid, &dice{[]int{99}}); len(got) != 0 {
			t.Errorf("a roll of 100 dropped %v", got)
		}
		if got := NamedDrops(rows, 1, mid, &dice{[]int{98, 0}}); len(got) != 1 {
			t.Errorf("a roll of 99 dropped %v", got)
		}
	})
	vector(t, "rules-loot", "Two links", func(t *testing.T) {
		// Rows of two links, the higher drop count (2) applying: three pass, two are kept.
		rows := []LootRow{{Item: "a", Chance: 10}, {Item: "b", Chance: 10}, {Item: "c", Chance: 10}}
		got := NamedDrops(rows, 2, mid, &dice{[]int{0, 0, 0, 0, 0}})
		if len(got) != 2 {
			t.Errorf("drops %v, want 2", got)
		}
	})
	vector(t, "rules-loot", "An Albion item on a Midgard creature", func(t *testing.T) {
		rows := []LootRow{{Item: "albsword", Chance: 100, Realm: 1}, {Item: "ring", Chance: 100, Realm: 0}}
		got := items(NamedDrops(rows, 1, mid, &dice{}))
		if got["albsword"] != 0 || got["ring"] != 1 {
			t.Errorf("drops %v, want the ring only", got)
		}
	})
	vector(t, "rules-loot", "Only XP items", func(t *testing.T) {
		rows := []LootRow{{Item: "feather", Chance: -3, Count: 1}}
		if got := NamedDrops(rows, 1, mid, &dice{[]int{0, 0}}); len(got) != 0 {
			t.Errorf("an XP item dropped: %v", got)
		}
	})
	vector(t, "rules-loot", "A name-only table", func(t *testing.T) {
		rows := []LootRow{{Item: "trophy", Chance: 5}}
		if got := NamedDrops(rows, 0, mid, &dice{[]int{4}}); len(got) != 1 {
			t.Errorf("a roll of 5 dropped %v", got)
		}
		if got := NamedDrops(rows, 0, mid, &dice{[]int{5}}); len(got) != 0 {
			t.Errorf("a roll of 6 dropped %v", got)
		}
	})
}

func TestOneTimeDue(t *testing.T) {
	vector(t, "rules-loot", "First kill", func(t *testing.T) {
		if !OneTimeDue(24, 25, false) {
			t.Error("a level 25 character who never had it is not given it")
		}
	})
	vector(t, "rules-loot", "Second kill", func(t *testing.T) {
		if OneTimeDue(24, 25, true) {
			t.Error("given a second time")
		}
	})
	vector(t, "rules-loot", "Too low", func(t *testing.T) {
		if OneTimeDue(24, 20, false) {
			t.Error("a level 20 character is given a level 24 drop")
		}
	})
}

func TestLootFallbackAndCoin(t *testing.T) {
	vector(t, "rules-loot", "Ordinary kills", func(t *testing.T) {
		if got := GenericDropPercent(5); got != 24 {
			t.Errorf("chance at level 5 = %d, want 24", got)
		}
		if lo, hi := GenericDropLevels(5); lo != 3 || hi != 5 {
			t.Errorf("levels %d to %d, want 3 to 5", lo, hi)
		}
	})
	vector(t, "rules-loot", "A level 5 creature", func(t *testing.T) {
		if got := KillMoney(5); got != 79 {
			t.Errorf("KillMoney(5) = %d, want 79", got)
		}
	})
	vector(t, "rules-loot", "An animal", func(t *testing.T) {
		// Coin does not depend on what the creature is: a level 5 animal carries
		// the same as any level 5 creature.
		if got := KillMoney(5); got <= 0 {
			t.Errorf("a level 5 animal carries %d", got)
		}
	})
}
