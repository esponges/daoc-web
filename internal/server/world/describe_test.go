package world

import (
	"encoding/json"
	"go/ast"
	"go/parser"
	"go/token"
	"math"
	"strconv"
	"strings"
	"testing"

	"daocweb/internal/server/protocol"
	"daocweb/internal/server/rules"
)

// ruleNames is the value of every string constant of the rules package whose
// name starts with a prefix, so that a type or ability added there is tested here.
func ruleNames(t *testing.T, prefix string) []string {
	t.Helper()
	pkgs, err := parser.ParseDir(token.NewFileSet(), "../rules", nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	var out []string
	for _, pkg := range pkgs {
		for _, f := range pkg.Files {
			ast.Inspect(f, func(n ast.Node) bool {
				v, ok := n.(*ast.ValueSpec)
				if !ok {
					return true
				}
				for i, name := range v.Names {
					if i >= len(v.Values) || !strings.HasPrefix(name.Name, prefix) {
						continue
					}
					if l, ok := v.Values[i].(*ast.BasicLit); ok && l.Kind == token.STRING {
						s, _ := strconv.Unquote(l.Value)
						out = append(out, s)
					}
				}
				return true
			})
		}
	}
	return out
}

func TestEffectText(t *testing.T) {
	cat := &Catalog{Spells: map[int]*SpellDef{7: {ID: 7, Name: "Zap", Type: rules.SpellDDNoVariance, Damage: 70, DamageType: rules.DamageEnergy}}}
	for _, c := range []struct {
		sp          SpellDef
		short, full string
	}{
		{SpellDef{Type: rules.SpellStrengthBuff, Value: 44}, "Strength +44", "Strength +44"},
		{SpellDef{Type: rules.SpellStrConBuff, Value: 69}, "Str/Con +69", "Strength and constitution +69"},
		{SpellDef{Type: rules.SpellStrConDebuff, Value: 30}, "Str/Con -30", "Strength and constitution -30"},
		{SpellDef{Type: rules.SpellArmourBuff, Value: 50}, "Armour +50", "Armour factor +50"},
		{SpellDef{Type: rules.SpellMatterResistBuff, Value: 24}, "Matter resist +24%", "Matter resist +24%"},
		{SpellDef{Type: rules.SpellColdResistDebuff, Value: 15}, "Cold resist -15%", "Cold resist -15%"},
		{SpellDef{Type: rules.SpellSpeedEnhancement, Value: 144}, "Run speed +44%", "Run speed +44%"},
		{SpellDef{Type: rules.SpellSpeedDecrease, Value: 40}, "Speed -40%", "Speed -40%"},
		{SpellDef{Type: rules.SpellSpeedDecrease, Value: 873}, "Cannot move", "Cannot move"},
		{SpellDef{Type: rules.SpellCombatSpeedBuff, Value: 17}, "Swing time -17%", "Time between swings -17%"},
		{SpellDef{Type: rules.SpellHealthRegenBuff, Value: 5}, "Health +5", "Health regeneration: 5 more each tick"},
		{SpellDef{Type: rules.SpellDamageOverTime, Damage: 20, DamageType: rules.DamageBody, Duration: 24, Frequency: 40}, "20 body / 4 s", "Damage: 20 body every 4 s"},
		{SpellDef{Type: rules.SpellDamageAdd, Damage: 4.5}, "+4.5 DPS", "Blows do 4.5 more damage per second"},
		{SpellDef{Type: rules.SpellHeal, Value: -50}, "Heals 50%", "Heals 50% of the caster's health"},
		{SpellDef{Type: rules.SpellOffensiveProc, Value: 7}, "70 energy damage", "Blows may set off Zap. Damage: 70 energy"},
		// Types the server does not act on: their names in words, a proc's value never as an amount.
		{SpellDef{Type: "HealOverTime", Value: 37}, "Heal over time 37", "Heal over time 37"},
		{SpellDef{Type: "DefensiveProc", Value: 1563}, "Defensive proc", "Defensive proc"},
	} {
		sp := c.sp
		if short, full := effectText(cat, &sp); short != c.short || full != c.full {
			t.Errorf("%s: %q, %q; want %q, %q", sp.Type, short, full, c.short, c.full)
		}
	}
}

func TestEverySpellTypeIsWorded(t *testing.T) {
	seen := 0
	for _, typ := range ruleNames(t, "Spell") {
		if !rules.ImplementedPlayerSpell(typ) {
			continue
		}
		seen++
		if short, full := effectText(&Catalog{}, &SpellDef{Type: typ, Value: 3, Damage: 5}); full == typeWords(typ)+" 3" || full == typ || short == "" {
			t.Errorf("%s is given by its type name: %q, %q", typ, short, full)
		}
	}
	if seen < 60 {
		t.Errorf("only %d spell types found", seen)
	}
}

func TestEveryActiveAbilityIsWorded(t *testing.T) {
	seen := 0
	for _, name := range ruleNames(t, "Ab") {
		if !rules.ActiveAbility(name) {
			continue
		}
		seen++
		a, ok := abilityTexts[name]
		if !ok || a.use == "" || a.short == "" || a.text == nil || a.text(1) == "" {
			t.Errorf("%s has no text", name)
		}
	}
	if seen < 18 {
		t.Errorf("only %d abilities found", seen)
	}
}

func ask(t *testing.T, r *rig, p *Player, from, id string) (protocol.DelveInfo, bool) {
	t.Helper()
	sent(p)
	r.z.Delve(p, &protocol.Delve{T: protocol.TDelve, From: from, ID: id})
	d, ok := lastDelve(p)
	if ok && (len(d.Mini) == 0 || len(d.Mini) > maxMini) {
		t.Errorf("%s %s: %d summary lines: %q", from, id, len(d.Mini), d.Mini)
	}
	return d, ok
}

func TestSpellSummaries(t *testing.T) {
	r := shopRig(t)
	p := r.player("Alice", 5, 30100, 30000, false)
	p.book = []bookSpell{
		{Level: 3, Spell: &SpellDef{ID: 1, Name: "Bolt", Type: rules.SpellDirectDamage, Target: "Enemy", Range: 1500, CastTime: 2.5, Recast: 20, Damage: 40, DamageType: rules.DamageCold}},
		{Level: 4, Spell: &SpellDef{ID: 2, Name: "Might", Type: rules.SpellStrConBuff, Target: "Realm", Range: 1000, CastTime: 3, Value: 20, Duration: 1200}},
		{Level: 5, Spell: &SpellDef{ID: 3, Name: "Song", Type: rules.SpellSpeedEnhancement, Target: "Group", Value: 144, Pulse: 1, Frequency: 50, Duration: 5}},
		{Level: 6, Spell: &SpellDef{ID: 4, Name: "Hold", Type: rules.SpellStrengthBuff, Target: "Realm", CastTime: 3, Value: 44, Concentration: 12}},
	}
	for id, want := range map[string]string{
		"1": "Level 3|40 cold damage|Cast 2.5 s|Range 1500|Recast 20 s",
		"2": "Level 4|Str/Con +20|Cast 3.0 s|Range 1000|Lasts 20 minutes",
		"3": "Level 5|Run speed +44%|Instant|While it plays",
		"4": "Level 6|Strength +44|Cast 3.0 s|Concentration",
	} {
		if d, ok := ask(t, r, p, "spell", id); !ok || strings.Join(d.Mini, "|") != want {
			t.Errorf("spell %s summary %q, want %q", id, d.Mini, want)
		}
	}
}

func TestStyleSummaries(t *testing.T) {
	cat := &Catalog{Styles: []StyleDef{
		{ID: 1, Class: 22, Name: "Opener", Spec: "Sword", SpecLevel: 2, Endurance: 10},
		{ID: 2, Class: 22, Name: "Riposte", Spec: "Sword", SpecLevel: 6, Endurance: 20, OpenType: openDef, ResultReq: resParry, BonusToHit: 5, BonusToDef: -5},
		{ID: 3, Class: 22, Name: "Back", Spec: "Sword", SpecLevel: 8, OpenType: openPos, OpenValue: posBack},
		{ID: 4, Class: 22, Name: "Follow", Spec: "Sword", SpecLevel: 10, ResultReq: resStyle, OpenValue: 1},
	}}
	for i, opening := range []string{"Anytime", "After a parry", "From behind", "After Opener"} {
		d := styleInfo(cat, &cat.Styles[i])
		if len(d.Mini) < 3 || d.Mini[1] != opening || !has2(d.Lines, "Opening: "+opening) || len(d.Mini) > maxMini {
			t.Errorf("%s: %q %q", d.Name, d.Mini, d.Lines)
		}
	}
	if got := strings.Join(styleInfo(cat, &cat.Styles[1]).Mini, "|"); got != "Level 6|After a parry|Endurance 20|Needs a sword weapon|To hit +5%|Defence -5%" {
		t.Errorf("riposte summary %q", got)
	}
}

func TestStyleNeedsAnAxe(t *testing.T) {
	s := StyleDef{Name: "Chop", Spec: "Axe", SpecLevel: 2, WeaponReq: 13}
	if got := styleInfo(&Catalog{}, &s).Mini; !has2(got, "Needs an axe weapon") {
		t.Errorf("axe style summary = %q", got)
	}
}

func TestDelveAbility(t *testing.T) {
	r := shopRig(t)
	p := r.player("Alice", 5, 30100, 30000, false)
	p.sh.abilities = map[string]int{"Guard": 2, "Enhanced Evade": 1, "Weaponry: Swords": 1, "Berserk": 1}
	for _, name := range []string{"Guard", "guard", "GUARD"} {
		d, ok := ask(t, r, p, "ability", name)
		if !ok || d.Name != "Guard" || d.Level != 2 || !has2(d.Mini, "On a group member") || !has2(d.Lines, "plus 10%") {
			t.Errorf("%s: %+v ok %v", name, d, ok)
		}
	}
	if d, _ := ask(t, r, p, "ability", "berserk"); !has2(d.Mini, "Reuse: 5 minutes") {
		t.Errorf("berserk summary %q", d.Mini)
	}
	if d, _ := ask(t, r, p, "ability", "Enhanced Evade"); !has2(d.Mini, "Not working yet") {
		t.Errorf("an ability the server does not act on: %q", d.Mini)
	}
	if d, _ := ask(t, r, p, "ability", "Weaponry: Swords"); !has2(d.Lines, "swords") {
		t.Errorf("weaponry: %q", d.Lines)
	}
	for _, name := range []string{"Protect", "", "nonsense"} {
		if _, ok := ask(t, r, p, "ability", name); ok {
			t.Errorf("%q was described to a player without it", name)
		}
	}
}

// fxOf is the last effects list a player was sent.
func fxOf(p *Player) (list []protocol.EffectView) {
	types, raws := sent(p)
	for i := range types {
		if types[i] == protocol.TEffects {
			var m protocol.Effects
			json.Unmarshal(raws[i], &m)
			list = m.List
		}
	}
	return list
}

func TestDelveEffect(t *testing.T) {
	r := shopRig(t)
	p := r.player("Alice", 5, 30100, 30000, false)
	o := r.player("Eira", 5, 30100, 30000, false)
	might := &SpellDef{ID: 9100, Name: "Might", Type: rules.SpellStrengthBuff, Target: "Realm", Value: 44, Duration: 600}
	sent(p)
	r.z.addEffect(p, o, might, effBuff)
	p.effects = append(p.effects,
		&effect{spell: &SpellDef{Name: "Stealth", Type: "Stealth", Value: 0.5}, kind: effStealth, ends: math.Inf(1), caster: p},
		&effect{spell: sickSpell(60, 30), kind: effSick, ends: r.z.now + 60})
	r.z.effectsChanged(p)
	list := fxOf(p)
	if len(list) != 3 || list[0].ID == 0 || list[0].ID == list[1].ID || list[1].ID == list[2].ID {
		t.Fatalf("effects need a number each: %+v", list)
	}
	id := func(i int) string { return strconv.FormatInt(list[i].ID, 10) }
	if d, ok := ask(t, r, p, "effect", id(0)); !ok || d.Name != "Might" || strings.Join(d.Mini, "|") != "Strength +44|Lasts 10 minutes|Cast by Eira" {
		t.Errorf("another player's buff: %+v ok %v", d, ok)
	}
	if d, _ := ask(t, r, p, "effect", id(1)); strings.Join(d.Mini, "|") != "Hidden|Until it ends" || !has2(d.Lines, "50%") {
		t.Errorf("stealth: %+v", d)
	}
	if d, _ := ask(t, r, p, "effect", id(2)); strings.Join(d.Mini, "|") != "Damage -30%|Lasts 1 minute" {
		t.Errorf("sickness: %+v", d)
	}
	// Cast again, it is the same effect and keeps its number.
	sent(p)
	r.z.addEffect(p, o, might, effBuff)
	if again := fxOf(p); len(again) != 3 || again[0].ID != list[0].ID {
		t.Errorf("a refreshed effect changed its number: %+v", again)
	}
	if _, ok := ask(t, r, o, "effect", id(0)); ok {
		t.Error("another player's effect was described")
	}
	p.effects = p.effects[1:]
	for _, gone := range []string{id(0), "0", "-1", ""} {
		if _, ok := ask(t, r, p, "effect", gone); ok {
			t.Errorf("effect %q was described", gone)
		}
	}
}

func TestDelvePetEffect(t *testing.T) {
	r, h, w, summon := petRig(t)
	r.z.summonPet(h, summon)
	if h.pet == nil {
		t.Fatal("no pet")
	}
	r.z.addEffect(h.pet, h, &SpellDef{ID: 9101, Name: "Frenzy", Type: rules.SpellCombatSpeedBuff, Target: "Pet", Value: 17, Duration: 600}, effHaste)
	fx := r.z.petMsg(h).FX
	if len(fx) != 1 || fx[0].ID == 0 {
		t.Fatalf("pet effects %+v", fx)
	}
	id := strconv.FormatInt(fx[0].ID, 10)
	if d, ok := ask(t, r, h, "effect", id); !ok || strings.Join(d.Mini, "|") != "Swing time -17%|Lasts 10 minutes|Cast by you" {
		t.Errorf("pet's buff: %+v ok %v", d, ok)
	}
	if _, ok := ask(t, r, w, "effect", id); ok {
		t.Error("someone else's pet was described")
	}
}
