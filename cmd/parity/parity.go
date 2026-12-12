package main

import (
	"fmt"
	"path/filepath"
	"sort"
	"strconv"
	"strings"

	"daocweb/internal/importer"
	"daocweb/internal/server/rules"
	"daocweb/internal/server/world"
)

// Midgard is what the census measures: the realm's regions and its classes as
// of 1.65, with the base classes they grow from.
var (
	midgardRegions = map[int]bool{100: true, 101: true, 151: true}
	midgardClasses = map[int]string{
		21: "Thane", 22: "Warrior", 23: "Shadowblade", 24: "Skald", 25: "Hunter", 26: "Healer",
		27: "Spiritmaster", 28: "Shaman", 29: "Runemaster", 30: "Bonedancer", 31: "Berserker", 32: "Savage",
		35: "Viking", 36: "Mystic", 37: "Seer", 38: "Midgard Rogue",
	}
)

// Item is one thing the data asks for, how much it is used, and whether the
// server implements it.
type Item struct {
	Name        string   `json:"name"`
	Uses        int      `json:"uses"`
	Classes     []string `json:"classes,omitempty"`
	Implemented bool     `json:"implemented"`
	Reason      string   `json:"reason,omitempty"`     // why a spell type, ability or style feature is not implemented
	NotClassic  string   `json:"notClassic,omitempty"` // why 1.65 did not have it, for NPC kinds that are left out on purpose
}

// RuleRow is one registered rule.
type RuleRow struct {
	Searched bool   `json:"searched,omitempty"` // a sourcing pass looked and found nothing
	ID       string `json:"id"`
	Status   string `json:"status"`
}

// Report is the census.
type Report struct {
	Regions        []int          `json:"regions"`
	CreatureSpells []Item         `json:"creatureSpellTypes"` // uses: placements x spells
	ClassSpells    []Item         `json:"classSpellTypes"`    // uses: spells
	StyleFeatures  []Item         `json:"styleFeatures"`      // uses: styles
	Abilities      []Item         `json:"abilities"`          // uses: grants
	CreatureKinds  []Item         `json:"creatureKinds"`      // uses: placements
	Content        []Item         `json:"content"`            // quests, doors, keeps, relics, battlegrounds
	Rules          []RuleRow      `json:"rules"`
	RulesByStatus  map[string]int `json:"rulesByStatus"`
	RulesSearched  int            `json:"rulesSearched"` // rules without a documented source that were searched for one
	Placements     int            `json:"placements"`
	LevellingGear  []GearRow      `json:"levellingGear"`
	// NotClassicStock are the merchants' stock lists of later servers, by
	// placements selling them.
	NotClassicStock []Item `json:"notClassicStock"`
	// Loot counts Midgard's creatures by the loot the data gives them; absent
	// from a baseline written before the census counted it.
	Loot *LootCensus `json:"loot,omitempty"`
	// Towns and Interiors come from the world store and the converted data,
	// when both are present.
	// QuestsAuthored counts the quest files in server/quests (not the data quests).
	QuestsAuthored int                       `json:"questsAuthored"`
	Towns          []world.Town              `json:"towns,omitempty"`
	Interiors      []world.InteriorCreatures `json:"interiors,omitempty"`
}

// Run reads the dump and the registry.
func Run(dump string) (*Report, error) {
	read := func(table string, fn func(*importer.Row) error) error {
		_, err := importer.ReadTable(filepath.Join(dump, table+".sql"), fn)
		if err != nil {
			return fmt.Errorf("%s: %w", table, err)
		}
		return nil
	}
	rep := &Report{Regions: []int{100, 101, 151}, RulesByStatus: map[string]int{}}

	// Spells by id, and their types.
	spellType := map[string]string{}
	if err := read("spell", func(r *importer.Row) error {
		spellType[r.Str("SpellID")] = r.Str("Type")
		return nil
	}); err != nil {
		return nil, err
	}

	// Creatures: what they are, and the spells their templates cast.
	tplSpells := map[string][]string{}
	if err := read("npctemplate", func(r *importer.Row) error {
		if s := r.Str("Spells"); s != "" && s != "0" {
			tplSpells[r.Str("TemplateId")] = strings.Split(s, ";")
		}
		return nil
	}); err != nil {
		return nil, err
	}
	kinds, creatureSpells, stock, byName := map[string]int{}, map[string]int{}, map[string]int{}, map[string]int{}
	if err := read("mob", func(r *importer.Row) error {
		if !midgardRegions[r.Int("Region")] {
			return nil
		}
		rep.Placements++
		byName[strings.ToLower(r.Str("Name"))]++
		kinds[r.Str("ClassType")]++
		if _, later := importer.NotClassicStock[r.Str("ItemsListTemplateID")]; later {
			stock[r.Str("ItemsListTemplateID")]++
		}
		for _, id := range tplSpells[r.Str("NPCTemplateID")] {
			if t := spellType[id]; t != "" {
				creatureSpells[t]++
			}
		}
		return nil
	}); err != nil {
		return nil, err
	}
	for k, n := range creatureSpells {
		rep.CreatureSpells = append(rep.CreatureSpells, Item{Name: k, Uses: n, Implemented: rules.ImplementedSpell(k)})
	}
	for list, nc := range importer.NotClassicStock {
		rep.NotClassicStock = append(rep.NotClassicStock, Item{Name: list, Uses: stock[list], NotClassic: nc.Reason})
	}
	sort.Slice(rep.NotClassicStock, func(i, j int) bool { return rep.NotClassicStock[i].Name < rep.NotClassicStock[j].Name })
	for k, n := range kinds {
		it := Item{Name: k, Uses: n, Implemented: kindImplemented(k)}
		if nc, ok := importer.NotClassicOf(k); ok {
			it.NotClassic = nc.Reason
		} else if !it.Implemented {
			it.Reason = kindReason(k)
		}
		rep.CreatureKinds = append(rep.CreatureKinds, it)
	}

	// Classes: their specs and careers, the spell lines of those specs, and the
	// abilities they grant.
	classOf := map[string][]string{} // spec or career -> class names
	if err := read("classxspecialization", func(r *importer.Row) error {
		if name, ok := midgardClasses[r.Int("ClassID")]; ok {
			k := r.Str("SpecKeyName")
			classOf[k] = appendOnce(classOf[k], name)
		}
		return nil
	}); err != nil {
		return nil, err
	}
	lineClasses := map[string][]string{}
	if err := read("spellline", func(r *importer.Row) error {
		if cs := classOf[r.Str("Spec")]; len(cs) > 0 {
			lineClasses[r.Str("KeyName")] = cs
		}
		return nil
	}); err != nil {
		return nil, err
	}
	classSpells, classSpellClasses := map[string]int{}, map[string][]string{}
	if err := read("linexspell", func(r *importer.Row) error {
		cs := lineClasses[r.Str("LineName")]
		t := spellType[r.Str("SpellID")]
		if len(cs) == 0 || t == "" {
			return nil
		}
		classSpells[t]++
		for _, c := range cs {
			classSpellClasses[t] = appendOnce(classSpellClasses[t], c)
		}
		return nil
	}); err != nil {
		return nil, err
	}
	for k, n := range classSpells {
		rep.ClassSpells = append(rep.ClassSpells, Item{Name: k, Uses: n, Classes: sorted(classSpellClasses[k]), Implemented: rules.ImplementedPlayerSpell(k), Reason: reasonIf(rules.ImplementedPlayerSpell(k), k)})
	}
	abilities, abilityClasses := map[string]int{}, map[string][]string{}
	if err := read("specxability", func(r *importer.Row) error {
		cs := classOf[r.Str("Spec")]
		if len(cs) == 0 {
			return nil
		}
		if id := r.Int("ClassId"); id != 0 {
			name, ok := midgardClasses[id]
			if !ok {
				return nil
			}
			cs = []string{name}
		}
		k := r.Str("AbilityKey")
		abilities[k]++
		for _, c := range cs {
			abilityClasses[k] = appendOnce(abilityClasses[k], c)
		}
		return nil
	}); err != nil {
		return nil, err
	}
	for k, n := range abilities {
		rep.Abilities = append(rep.Abilities, Item{Name: k, Uses: n, Classes: sorted(abilityClasses[k]), Implemented: rules.ActiveAbility(k), Reason: reasonIf(rules.ActiveAbility(k), k)})
	}

	// Styles: which features Midgard's styles use.
	features := map[string]int{}
	procStyles := map[string]bool{}
	if err := read("stylexspell", func(r *importer.Row) error {
		procStyles[r.Str("ClassID")+"/"+r.Str("StyleID")] = true
		return nil
	}); err != nil {
		return nil, err
	}
	if err := read("style", func(r *importer.Row) error {
		if _, ok := midgardClasses[r.Int("ClassId")]; !ok {
			return nil
		}
		for _, f := range styleFeatures(r) {
			features[f]++
		}
		if procStyles[r.Str("ClassId")+"/"+r.Str("ID")] || procStyles["0/"+r.Str("ID")] { // class 0 is every class
			features["proc spell"]++
		}
		return nil
	}); err != nil {
		return nil, err
	}
	for k, n := range features {
		rep.StyleFeatures = append(rep.StyleFeatures, Item{Name: k, Uses: n, Implemented: styleFeatureImplemented[k], Reason: reasonIf(styleFeatureImplemented[k], k)})
	}

	// Content the world does not have yet.
	count := func(table string, keep func(*importer.Row) bool) (int, error) {
		n := 0
		err := read(table, func(r *importer.Row) error {
			if keep == nil || keep(r) {
				n++
			}
			return nil
		})
		return n, err
	}
	for _, c := range []struct {
		name, table string
		keep        func(*importer.Row) bool
	}{
		{"quests", "dataquest", func(r *importer.Row) bool {
			_, nc := importer.NotClassicQuest(r.Str("Name"))
			return midgardRegions[r.Int("StartRegionID")] && !nc
		}},
		{"keep doors", "door", nil},
		{"keeps", "keep", nil},
		{"relics", "relic", nil},
		{"battlegrounds", "battleground", nil},
	} {
		n, err := count(c.table, c.keep)
		if err != nil {
			return nil, err
		}
		rep.Content = append(rep.Content, Item{Name: c.name, Uses: n})
	}

	not, err := count("dataquest", func(r *importer.Row) bool {
		_, nc := importer.NotClassicQuest(r.Str("Name"))
		return midgardRegions[r.Int("StartRegionID")] && nc
	})
	if err != nil {
		return nil, err
	}
	nc, _ := importer.NotClassicQuest("x XP Item")
	rep.Content = append(rep.Content, Item{Name: "quests not classic", Uses: not, NotClassic: nc.Reason})

	gear, err := levellingGear(read)
	if err != nil {
		return nil, err
	}
	rep.LevellingGear = gear

	if rep.Loot, err = lootCensus(dump, read, byName, rep.Placements); err != nil {
		return nil, err
	}

	for _, r := range rules.Registry() {
		rep.Rules = append(rep.Rules, RuleRow{ID: r.ID, Status: r.Status.String(), Searched: r.Searched != ""})
		if r.Searched != "" && r.Status != rules.Documented {
			rep.RulesSearched++
		}
		rep.RulesByStatus[r.Status.String()]++
	}
	for _, l := range [][]Item{rep.CreatureSpells, rep.ClassSpells, rep.StyleFeatures, rep.Abilities, rep.CreatureKinds} {
		sortItems(l)
	}
	return rep, nil
}

// styleFeatures names what a style row asks for.
func styleFeatures(r *importer.Row) []string {
	var out []string
	switch r.Int("OpeningRequirementType") {
	case 1:
		switch r.Int("AttackResultRequirement") {
		case 3:
			out = append(out, "opening: after a parry")
		case 4:
			out = append(out, "opening: after a block")
		case 5:
			out = append(out, "opening: after an evade")
		default:
			out = append(out, "opening: after defence "+strconv.Itoa(r.Int("AttackResultRequirement")))
		}
	case 2:
		out = append(out, []string{"opening: from behind", "opening: from the side", "opening: from the front"}[min(2, max(0, r.Int("OpeningRequirementValue")))])
	default:
		switch r.Int("AttackResultRequirement") {
		case 0:
			out = append(out, "opening: anytime")
		case 1:
			out = append(out, "opening: after a miss")
		case 2:
			out = append(out, "opening: after a hit")
		case 7:
			out = append(out, "chain: after a style")
		default:
			out = append(out, "opening: after result "+strconv.Itoa(r.Int("AttackResultRequirement")))
		}
	}
	if r.Float("GrowthRate") > 0 {
		out = append(out, "growth damage")
	}
	if r.Int("BonusToHit") != 0 {
		out = append(out, "to-hit bonus")
	}
	if r.Int("BonusToDefense") != 0 {
		out = append(out, "defence bonus")
	}
	if r.Int("ArmorHitLocation") != 0 {
		out = append(out, "fixed hit location")
	}
	if r.Int("StealthRequirement") != 0 {
		out = append(out, "stealth opener")
	}
	return out
}

// gapReasons says why a spell type, ability or style feature is still not
// implemented, for the census. Every gap has one.
var gapReasons = map[string]string{
	"Climb Walls":               "this world has no climbable walls",
	"Enhanced Evade":            "searched 2026-11-23: no source says what it did or that 1.65 had it; the data grants it at 35 in a light tank line",
	"Call of a thousand storms": "searched 2026-11-23: no source names it; the data grants it at level 51, above the level 50 this world goes to",
	"opening: after result 3":   "searched 2026-11-23: no source says what opens Aurora Borealis (the data gives it the parry code with no defence requirement)",
}

func reasonFor(name string) string {
	if r, ok := gapReasons[name]; ok {
		return r
	}
	if strings.HasPrefix(name, "Savage") {
		return "a Savage spell kind (a buff of the Savage's own); no source read for it yet"
	}
	return ""
}

// styleFeatureImplemented is what the server does with styles. A fixed hit
// location only matters against players, which nothing fights yet.
var styleFeatureImplemented = map[string]bool{
	"opening: anytime": true, "opening: after a parry": true, "opening: after a block": true, "opening: after an evade": true,
	"opening: from behind": true, "opening: from the side": true, "opening: from the front": true,
	"opening: after a miss": true, "opening: after a hit": true, "chain: after a style": true,
	"stealth opener": true, "growth damage": true, "to-hit bonus": true, "defence bonus": true, "proc spell": true,
}

// kindImplemented says whether the server gives a creature class type its
// behaviour: plain creatures, town guards, merchants, healers, and trainers of
// the classes it covers.
func kindImplemented(classType string) bool {
	if importer.SpawnTiming(classType) != importer.Always {
		return true // night and day creatures are present in their time of the game clock
	}
	if classType == "DOL.GS.GameNPC" || classType == "DOL.GS.GameGuard" || importer.IsMerchantClass(classType) || importer.IsHealerClass(classType) || importer.IsStableClass(classType) || importer.IsVaultClass(classType) || importer.IsSmithClass(classType) || importer.IsGuildRegistrarClass(classType) || importer.IsEmblemClass(classType) || importer.CraftMasterSkill(classType) != 0 {
		return true
	}
	t := importer.TrainerClass(classType)
	for _, c := range rules.Classes {
		if t != "" && c.TaughtBy(t) {
			return true
		}
	}
	return false
}

// kindReason says why a creature kind has no behaviour of its own yet. Every
// such kind still spawns, as a plain creature, when its model converts: the
// server has no sources for what these creatures do beyond their templates.
func kindReason(classType string) string {
	switch {
	case strings.HasPrefix(classType, "DOL.GS.Keeps."):
		return "a keep guard: owned by the frontiers-and-keeps change"
	case strings.HasSuffix(classType, "CraftingMaster") || strings.HasSuffix(classType, "Master") && strings.Contains(classType, "Fletching") ||
		classType == "DOL.GS.TailoringMaster" || classType == "DOL.GS.AlchemistsMaster":
		return "a crafting master: owned by the crafting change"
	case strings.HasSuffix(classType, "Enchanter") || strings.HasSuffix(classType, "Recharger"):
		return "an item service: whether 1.65 had it is unsettled; spawns as a plain creature"
	}
	return "behaviour unsourced: spawns as a plain creature"
}

func appendOnce(l []string, s string) []string {
	for _, x := range l {
		if x == s {
			return l
		}
	}
	return append(l, s)
}

func sorted(l []string) []string {
	out := append([]string(nil), l...)
	sort.Strings(out)
	return out
}

// sortItems puts the most used first, then by name.
func sortItems(l []Item) {
	sort.Slice(l, func(i, j int) bool {
		if l[i].Uses != l[j].Uses {
			return l[i].Uses > l[j].Uses
		}
		return l[i].Name < l[j].Name
	})
}

// reasonIf is the reason for a gap, empty when the item is implemented.
func reasonIf(implemented bool, name string) string {
	if implemented {
		return ""
	}
	return reasonFor(name)
}
