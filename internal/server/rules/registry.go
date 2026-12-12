// Package rules holds the game's rules: the formulas that turn levels, stats,
// items and dice into hit points, damage, experience and the rest. They are
// this project's own, written from the rule book (the rules-* capabilities in
// openspec/specs), which says for each one where it comes from.
//
// Nothing here knows about zones, clocks or connections, and nothing draws its
// own random numbers: a caller passes the rolls, so every worked example in the
// rule book is a table test.
package rules

import "sort"

// Status is how sure a rule is.
type Status int

const (
	// Documented: a public source states the rule.
	Documented Status = iota
	// Reference: no public source gives the number; it matches the classic
	// reference server, read only to understand it.
	Reference
	// Provisional: neither exists and the value is this project's choice.
	Provisional
)

func (s Status) String() string {
	switch s {
	case Documented:
		return "documented"
	case Reference:
		return "reference"
	}
	return "provisional"
}

// Rule is one entry of the registry: a mechanic the server implements.
type Rule struct {
	ID          string   // e.g. "melee.parry"
	Capability  string   // the rules-* spec, e.g. "rules-melee"
	Requirement string   // the requirement's name in that spec
	Status      Status   //
	Sources     []string // keys of Sources
	Scenarios   []string // scenario names in the spec that are table tests
	// Searched records a sourcing pass that found nothing: a date and what was
	// searched, so the search is not repeated. Only for a rule still without a
	// documented source.
	Searched string
}

// Sources are the places rules come from, by key.
var Sources = map[string]string{
	"disorder":       "disorder.dk, Dark Age of Camelot 1.65 mechanics pages",
	"herald":         "Camelot Herald wiki (melee damage, weapon skill, styles)",
	"grabbag":        "Mythic's Friday Grab Bag answers",
	"kb-xpclamp":     "Mythic knowledge base: experience clamp raised to 1.25 times a same-level kill",
	"silicondragon":  "silicondragon.com 'XPs' tables: experience and constitution restore",
	"mythic-con":     "Mythic's description of con colour bands (level / 10 + 1)",
	"zam-starts":     "ZAM's starting-zones table (camelot.allakhazam.com/Start_Zones.html)",
	"opendaoc":       "OpenDAoC-Core, read to understand (GPL; nothing copied)",
	"dolsharp":       "DOLSharp, read to understand (GPL; nothing copied)",
	"forum2001":      "a 2001 forum thread on Guard, Protect, Intercept and Engage (outline only)",
	"herald-patches": "Camelot Herald patch notes (1.37c, 1.52, 1.65; the 1.65H test notes on Savage buffs costing a share of maximum health) and the spell texts of the community database, which are Mythic's",
	"allakhazam":     "Allakhazam's song entries and the Camelot Herald class pages (one song at a time; a speed song does not work in combat)",
	"patch-1.38":     "Camelot Herald 1.38 patch notes: falling damage on, Safe Fall in the Stealth line (shape only)",
	"patch-1.87":     "the 1.87 patch notes as quoted on the Dawn of Light forum: standing regeneration doubled to match sitting",
	"data":           "the imported community database",
	"patch-1.63":     "GameBanshee's copy of the Camelot 1.63 patch notes: common loot and ROG magic loot, one-time drop items, a creature itemized as an animal dropping no cash",
	"herald-guilds":  "Camelot Herald guild guide and wiki: the Guild Registrar, /gc form, ranks, guild, officer and alliance chat (shape only; no numbers)",
	"herald-savage":  "Camelot Herald class library, Savage: the Savagery line modifies evade, parry, attack speed and DPS, and turns hit points into endurance",
	"zam-commands":   "Allakhazam's command list (camelot.allakhazam.com/Commands.html): /quit or /q quits the game; /QTD camps straight to desktop",
	"project":        "this project's choice",
}

var registry []Rule

// register adds rules to the registry; each rules file calls it from init.
func register(rs ...Rule) { registry = append(registry, rs...) }

// Registry is every implemented rule, sorted by id.
func Registry() []Rule {
	markSearched()
	out := append([]Rule(nil), registry...)
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out
}

// Implemented says whether a rule id is registered.
func Implemented(id string) bool {
	for _, r := range registry {
		if r.ID == id {
			return true
		}
	}
	return false
}
