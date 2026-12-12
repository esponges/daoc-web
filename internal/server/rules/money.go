package rules

// KillMoney is the copper a creature of a level carries, before the caller's
// spread. It is this project's own curve until money drops get a rule. Every
// creature carries it, animals too, as the reference server gives coin to
// every creature (rules-loot, "Every creature carries coin").
func KillMoney(level int) int64 {
	level = max(1, level)
	return int64(4 + level*level*2 + level*5)
}

func init() {
	register(Rule{ID: "loot.money", Capability: "rules-loot", Requirement: "Every creature carries coin",
		Status: Provisional, Sources: []string{"project", "opendaoc"},
		Scenarios: []string{"A level 5 creature", "An animal"}})
}

// GenericDropPercent is the chance, in percent, that a kill with no named drop
// leaves one item of about the creature's level: 22 at level 1, one more for
// every two levels, never above 40. No source gives 1.65's generators, so this
// is this project's choice.
func GenericDropPercent(level int) int {
	level = max(1, level)
	return min(40, 22+(level-1)/2)
}

// GenericDropLevels are the item levels the fallback roll picks from: two
// below the creature's level up to its level. Also this project's choice.
func GenericDropLevels(level int) (lo, hi int) {
	return level - 2, level
}

func init() {
	register(Rule{ID: "loot.generic", Capability: "rules-loot", Requirement: "The fallback roll",
		Status: Provisional, Sources: []string{"project"},
		Scenarios: []string{"Ordinary kills"}})
}
