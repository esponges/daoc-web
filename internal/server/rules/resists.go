package rules

// ResistOrder is the order the character sheet carries a player's nine
// resists in (docs/protocol.md): crush, slash, thrust, heat, cold, matter,
// energy, spirit, body, by the data's damage type numbers.
var ResistOrder = [9]int{DamageCrush, DamageSlash, DamageThrus, DamageHeat, DamageCold, DamageMatter, DamageEnergy, DamageSpirit, DamageBody}

// PlayerResist is a player's resist to one damage type, in percent: their
// race's, plus what their worn items add, plus what their buffs add (each
// buff kind already held to its own cap), less what resist debuffs take. It
// may fall below zero. Spell damage applies its own cap on top
// (rules-spell-effects, "A player's resist to a damage type").
func PlayerResist(race, items, buffs, debuff float64) float64 {
	return race + items + buffs - debuff
}

// MeleeResistFactor is what is left of a blow after a resist in percent.
func MeleeResistFactor(resist float64) float64 { return 1 - resist/100 }

func init() {
	register(
		Rule{ID: "spell.player-resist", Capability: "rules-spell-effects", Requirement: "A player's resist to a damage type",
			Status: Reference, Sources: []string{"dolsharp", "opendaoc", "data"}, Scenarios: []string{"Race, item and buff", "Debuffed below zero"}},
		Rule{ID: "melee.player-resist", Capability: "rules-melee", Requirement: "A player's melee resist",
			Status: Reference, Sources: []string{"dolsharp", "opendaoc", "data"}, Scenarios: []string{"Race and item resist", "No resist to that type"}},
	)
}
