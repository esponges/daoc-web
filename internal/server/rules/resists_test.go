package rules

import (
	"math"
	"testing"
)

func TestPlayerResists(t *testing.T) {
	vector(t, se, "Race, item and buff", func(t *testing.T) {
		buff := ResistBuffBonus(DamageMatter, []ResistBuff{{DamageType: DamageMatter, Value: 24}})
		if r := PlayerResist(2, 4, buff, 0); r != 30 {
			t.Errorf("matter resist %v, want 30", r)
		}
	})
	vector(t, se, "Debuffed below zero", func(t *testing.T) {
		if r := PlayerResist(0, 0, 0, 15); r != -15 {
			t.Errorf("body resist %v, want -15", r)
		}
	})
	vector(t, se, "Resist debuff on a player", func(t *testing.T) {
		if r := PlayerResist(5, 0, 0, 10); r != -5 || ResistFactor(r) != 1.05 {
			t.Errorf("heat resist %v, factor %v; want -5 and 1.05", r, ResistFactor(r))
		}
	})
	vector(t, "rules-melee", "Race and item resist", func(t *testing.T) {
		if d := math.Floor(100 * MeleeResistFactor(PlayerResist(3, 5, 0, 0))); d != 92 {
			t.Errorf("blow does %v, want 92", d)
		}
	})
	vector(t, "rules-melee", "No resist to that type", func(t *testing.T) {
		if d := math.Floor(100 * MeleeResistFactor(PlayerResist(0, 0, 0, 0))); d != 100 {
			t.Errorf("blow does %v, want 100", d)
		}
	})
}
