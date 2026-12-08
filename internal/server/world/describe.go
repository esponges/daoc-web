package world

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"unicode"

	"daocweb/internal/server/protocol"
	"daocweb/internal/server/rules"
)

// What spells, effects and abilities do, in words, for a delve (delve.go). The
// amounts are the spell's own, before caps and stacking; the sheet shows those.

// upperFirst is a text with its first letter a capital.
func upperFirst(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}

// num words a number: whole when it is, else with one decimal.
func num(v float64) string {
	if v == math.Trunc(v) {
		return strconv.Itoa(int(v))
	}
	return strconv.FormatFloat(v, 'f', 1, 64)
}

// wholePct is a share as a whole percent.
func wholePct(share float64) int { return int(math.Round(share * 100)) }

// typeWords splits a spell type into words: "HealOverTime" is "Heal over time".
func typeWords(t string) string {
	var b strings.Builder
	for i, r := range t {
		if i > 0 && unicode.IsUpper(r) {
			b.WriteByte(' ')
			r = unicode.ToLower(r)
		}
		b.WriteRune(r)
	}
	return b.String()
}

// ofType is " cold" for a damage type with a name, "" for one without.
func ofType(t int) string {
	if n := damageName(t); n != "" {
		return " " + n
	}
	return ""
}

// effectText says what a spell does: short for the summary window, full for the
// details. A type it does not know is given by its name split into words.
func effectText(cat *Catalog, sp *SpellDef) (short, full string) {
	v, dmg := math.Abs(sp.Value), num(sp.Damage)+ofType(sp.DamageType)
	same := func(f string, a ...interface{}) (string, string) {
		s := fmt.Sprintf(f, a...)
		return s, s
	}
	if t, ok := rules.ResistDebuffType(sp.Type); ok {
		return same("%s resist -%s%%", upperFirst(damageName(t)), num(v))
	}
	if t, ok := rules.SavageResistType(sp.Type); ok {
		return same("%s resist +%s%%", upperFirst(damageName(t)), num(v))
	}
	slow := fmt.Sprintf("Speed -%s%%", num(v))
	if v >= 100 {
		slow = "Cannot move"
	}
	switch sp.Type {
	case rules.SpellDirectDamage, rules.SpellDDNoVariance, rules.SpellBolt:
		return dmg + " damage", "Damage: " + dmg
	case rules.SpellDamageOverTime:
		_, every := rules.DoTTicks(sp.Duration, sp.Frequency)
		return dmg + " / " + num(every) + " s", fmt.Sprintf("Damage: %s every %s s", dmg, num(every))
	case rules.SpellLifedrain:
		return dmg + " drain", fmt.Sprintf("Damage: %s, healing the caster for %d%% of it", dmg, sp.LifeDrain)
	case rules.SpellDDWithDebuff:
		return dmg + " damage", fmt.Sprintf("Damage: %s, then%s resist -%s%%", dmg, ofType(sp.DamageType), num(v))
	case rules.SpellDamageSpeedDecr:
		return dmg + " damage", fmt.Sprintf("Damage: %s, then speed -%s%%", dmg, num(v))
	case rules.SpellSpeedDecrease, rules.SpellUnbreakableSlow:
		return same("%s", slow)
	case rules.SpellMesmerize:
		return "Mesmerizes", "Mesmerizes: the target can do nothing until it ends or they are hurt"
	case rules.SpellStun:
		return "Stuns", "Stuns: the target can do nothing"
	case rules.SpellHeal:
		if sp.Value < 0 {
			return fmt.Sprintf("Heals %s%%", num(v)), fmt.Sprintf("Heals %s%% of the caster's health", num(v))
		}
		return same("Heals %s", num(v))
	case rules.SpellSpreadHeal:
		return "Heals " + num(v), fmt.Sprintf("Heals %s, shared among the hurt in the group", num(v))
	case rules.SpellLifeTransfer:
		return "Gives health", fmt.Sprintf("Heals for %s%% of the caster's health; the caster pays half of it", num(2*v))
	case rules.SpellResurrect:
		return "Resurrects", fmt.Sprintf("Resurrects with %d%% health and %d%% power", sp.ResurrectHealth, sp.ResurrectMana)
	case rules.SpellCurePoison:
		return same("Cures poison")
	case rules.SpellCureDisease:
		return same("Cures disease")
	case rules.SpellCureMezz:
		return same("Cures mesmerize")
	case rules.SpellCureNearsight:
		return same("Cures nearsight")
	case rules.SpellOffensiveProc:
		if sub := cat.Spells[int(sp.Value)]; sub != nil && sub.Type != sp.Type {
			s, f := effectText(cat, sub)
			return s, "Blows may set off " + sub.Name + ". " + f
		}
		return "Charges blows", "Blows may set off a spell"

	case rules.SpellStrengthBuff:
		return same("Strength +%s", num(v))
	case rules.SpellConstitutionBuff:
		return same("Constitution +%s", num(v))
	case rules.SpellDexterityBuff:
		return same("Dexterity +%s", num(v))
	case rules.SpellAcuityBuff:
		return "Acuity +" + num(v), fmt.Sprintf("Acuity +%s: the stat your class casts with", num(v))
	case rules.SpellStrConBuff:
		return "Str/Con +" + num(v), "Strength and constitution +" + num(v)
	case rules.SpellDexQuiBuff:
		return "Dex/Qui +" + num(v), "Dexterity and quickness +" + num(v)
	case rules.SpellStrengthDebuff:
		return same("Strength -%s", num(v))
	case rules.SpellDexterityDebuff:
		return same("Dexterity -%s", num(v))
	case rules.SpellStrConDebuff:
		return "Str/Con -" + num(v), "Strength and constitution -" + num(v)
	case rules.SpellDexQuiDebuff:
		return "Dex/Qui -" + num(v), "Dexterity and quickness -" + num(v)
	case rules.SpellArmourBuff:
		return "Armour +" + num(v), "Armour factor +" + num(v)
	case rules.SpellSpecAFBuff:
		return "Armour +" + num(v), fmt.Sprintf("Armour factor +%s, on top of a base armour buff", num(v))
	case rules.SpellArmorAbsorbBuff:
		return "Absorb +" + num(v) + "%", "Armour absorption +" + num(v) + "%"
	case rules.SpellBodyResistBuff, rules.SpellColdResistBuff, rules.SpellEnergyResistBuff,
		rules.SpellHeatResistBuff, rules.SpellMatterResistBuff, rules.SpellSpiritResistBuff:
		return same("%s resist +%s%%", strings.TrimSuffix(sp.Type, "ResistBuff"), num(v))
	case rules.SpellCombatSpeedBuff, rules.SpellSavageSpeed:
		return "Swing time -" + num(v) + "%", "Time between swings -" + num(v) + "%"
	case rules.SpellCombatSpeedDebuff:
		return same("Attack speed -%s%%", num(v))
	case rules.SpellDamageAdd:
		if sp.Damage < 0 {
			return fmt.Sprintf("+%s%% damage", num(-sp.Damage)), fmt.Sprintf("Blows do %s%% more as%s damage", num(-sp.Damage), ofType(sp.DamageType))
		}
		return "+" + num(sp.Damage) + " DPS", fmt.Sprintf("Blows do %s more%s damage per second", num(sp.Damage), ofType(sp.DamageType))
	case rules.SpellDamageShield:
		return "Hits back for " + num(sp.Damage), fmt.Sprintf("Whoever hits the holder takes %s damage", dmg)
	case rules.SpellSpeedEnhancement:
		return same("Run speed +%d%%", wholePct(rules.BoostFactor(sp.Value)-1))
	case rules.SpellHealthRegenBuff:
		return "Health +" + num(v), fmt.Sprintf("Health regeneration: %s more each tick", num(v))
	case rules.SpellPowerRegen:
		return "Power +" + num(v), fmt.Sprintf("Power regeneration: %s more each tick", num(v))
	case rules.SpellEnduranceRegen:
		return "Endurance +" + num(v), fmt.Sprintf("Endurance regeneration: %s more each tick", num(v))
	case rules.SpellMezDurationBuff:
		return "Mesmerize -" + num(v) + "%", "Mesmerizes on the holder are " + num(v) + "% shorter"
	case rules.SpellBladeturn:
		return "Turns one blow", "Turns the next blow that would land"
	case rules.SpellAblativeArmor:
		return "Absorbs " + num(v), fmt.Sprintf("Absorbs %s%% of each hit, up to %s damage in all", num(rules.AblativePercent(sp.Damage)), num(v))
	case rules.SpellSavageDPS:
		return same("Melee damage +%s%%", num(v))
	case rules.SpellSavageEvade:
		return same("Evade chance +%s%%", num(v))
	case rules.SpellSavageParry:
		return same("Parry chance +%s%%", num(v))
	case rules.SpellSavageEndHeal:
		return "Endurance +" + num(v) + "%", "Restores " + num(v) + "% of endurance"

	case rules.SpellDisease:
		return "Disease", fmt.Sprintf("Disease: speed -%s%%, strength -%s%%, healing received -%d%%",
			num(rules.DiseaseSlowPct), num(rules.DiseaseStrengthBy*100), wholePct(1-rules.DiseaseHealShare))
	case rules.SpellNearsight:
		return "Range -" + num(v) + "%", "Spell and bow range -" + num(v) + "%"
	case rules.SpellFatigueDebuff:
		return "Tiring +" + num(v) + "%", "Endurance costs +" + num(v) + "%"
	case rules.SpellConfusion:
		return "Confuses", "Confuses a creature: it keeps turning on someone else"
	case rules.SpellAmnesia:
		return "Amnesia", "A creature forgets who it was fighting"
	case rules.SpellTaunt:
		return "Taunts", "Angers a creature at the caster"
	case rules.SpellCharm:
		return "Charms to " + num(v), "Takes a creature up to level " + num(v) + " as a pet"
	case rules.SpellSummonMinion:
		return "Summons a minion", "Summons a minion for your commander"
	case rules.SpellSummonCommander:
		return "Summons a pet", fmt.Sprintf("Summons a commander, who leads %d minions", rules.MinionLimit(sp.ResurrectHealth))
	case rules.SpellSummonSpirit, rules.SpellSummonHunterPet:
		return "Summons a pet", "Summons a pet that fights for you"
	}
	// A proc's value is the number of a spell, not an amount.
	if sp.Value > 0 && !strings.HasSuffix(sp.Type, "Proc") {
		return same("%s %s", typeWords(sp.Type), num(sp.Value))
	}
	return same("%s", typeWords(sp.Type))
}

// unending is the duration, in seconds, the data gives a spell with no end.
const unending = 65535

// lastsText says how long a spell's effect lasts, "" for a spell with none.
func lastsText(sp *SpellDef) string {
	switch {
	case sp.pulsing():
		return "While it plays"
	case holdsConc(sp):
		return "Concentration"
	case sp.Duration >= unending:
		return "Until it ends"
	case sp.Duration > 0:
		return "Lasts " + durationText(sp.Duration)
	}
	return ""
}

// effectInfo describes a lasting effect on the player or their pet.
func (z *Zone) effectInfo(p *Player, e *effect) *protocol.DelveInfo {
	sp := e.spell
	short, full := "", ""
	switch e.kind {
	case effSick:
		short, full = fmt.Sprintf("Damage -%s%%", num(sp.Value)), fmt.Sprintf("Your damage and spell strength are %s%% lower", num(sp.Value))
	case effStealth:
		short, full = "Hidden", fmt.Sprintf("You are hidden, and move at %d%% of your speed", wholePct(sp.Value))
	case effCamouflage:
		short, full = "Camouflaged", "Those who detect the hidden do not see you from further away"
	case effNSImmune:
		short, full = "No nearsight", "Nearsight does not take hold"
	case effBerserk, effCharge, effQuick:
		if t, ok := abilityTexts[sp.Name]; ok {
			short, full = t.short, t.text(int(sp.Value))
		}
	default:
		short, full = effectText(z.W.Cat, sp)
	}
	lasts := lastsText(sp)
	if e.cb != nil {
		lasts = "Concentration"
	} else if math.IsInf(e.ends, 1) {
		lasts = "Until it ends"
	}
	d := &protocol.DelveInfo{Name: upperFirst(sp.Name), Lines: []string{full}, Mini: []string{short}}
	add := func(s string) { d.Lines, d.Mini = append(d.Lines, s), append(d.Mini, s) }
	if lasts != "" {
		add(lasts)
	}
	if e.kind == effAblative {
		d.Lines = append(d.Lines, fmt.Sprintf("%d damage left to absorb", e.pool))
	}
	if sp.ID > 0 { // a state such as stealth is nobody's spell
		switch c := e.caster.(type) {
		case *Player:
			if c == p {
				add("Cast by you")
			} else if c != nil {
				add("Cast by " + c.Char.Name)
			}
		case *NPC:
			if c != nil {
				add("Cast by " + c.title())
			}
		}
	}
	return d
}

// findEffect is the effect of a number on the player or their pet, or nil.
func (p *Player) findEffect(no int64) *effect {
	if no <= 0 {
		return nil
	}
	for _, e := range p.effects {
		if e.no == no {
			return e
		}
	}
	if p.pet != nil && p.pet.isPet() {
		for _, e := range p.pet.effects {
			if e.no == no {
				return e
			}
		}
	}
	return nil
}

// abilityText is what a delve says of an ability the server acts on: how it is
// used, what it does in a word or two, its reuse in seconds (0 for none), and
// what it does at a level.
type abilityText struct {
	use   string
	short string
	reuse float64
	text  func(level int) string
}

func fixed(s string) func(int) string { return func(int) string { return s } }

const (
	useMember = "On a group member"
	useEnemy  = "On an enemy"
	useSelf   = "On yourself"
	useAlways = "Always on"
	useBow    = "With a bow"
)

// abilityTexts are in our own words, from rules-abilities, rules-archery,
// rules-stealth and rules-falling; the numbers are the rules' own.
var abilityTexts = map[string]abilityText{
	rules.AbGuard: {use: useMember, short: "Blocks for them", text: func(lv int) string {
		return fmt.Sprintf("With a shield, you may block blows aimed at a group member within %.0f units, at your block chance plus %d%%. Use it on them again to stop.", rules.GuardRange, wholePct(rules.GuardPerLevel*float64(lv)))
	}},
	rules.AbProtect: {use: useMember, short: "Draws anger", text: func(lv int) string {
		return fmt.Sprintf("%d%% of the anger a group member within %.0f units causes goes to you instead. Use it on them again to stop.", wholePct(rules.ProtectShift(lv, 1)), rules.ProtectRange)
	}},
	rules.AbIntercept: {use: useMember, short: "Takes one blow", reuse: rules.InterceptCooldown, text: fixed(
		fmt.Sprintf("Each melee blow at a group member within %.0f units has a %d%% chance to hit you instead. It ends once you have taken one.", rules.InterceptRange, wholePct(rules.InterceptChance)))},
	rules.AbEngage: {use: useEnemy, short: fmt.Sprintf("Block +%d%%", wholePct(rules.EngageBonus)), text: fixed(
		fmt.Sprintf("With a shield, your chance to block one enemy from the front rises by %d%%. Each blow costs %d endurance, and you do not swing. The enemy must not have been attacked for %.0f seconds.", wholePct(rules.EngageBonus), rules.EngageCost, rules.EngageQuiet))},
	rules.AbBerserk: {use: useSelf, short: "More damage", reuse: rules.BerserkReuse, text: func(lv int) string {
		return fmt.Sprintf("For %.0f seconds your melee damage is %d%% higher, and your evade, parry and block chances are %d%% lower.", rules.BerserkSeconds, wholePct(rules.BerserkDamage(lv)), wholePct(rules.BerserkDefenceLoss))
	}},
	rules.AbCharge: {use: useSelf, short: "Run faster", reuse: rules.ChargeReuse, text: fixed(
		fmt.Sprintf("For %.0f seconds you run %d%% faster, even in combat, and nothing slows you.", rules.ChargeSeconds, wholePct(rules.ChargeFactor-1)))},
	rules.AbQuickCast: {use: useSelf, short: "Instant spell", reuse: rules.QuickCastReuse, text: fixed(
		fmt.Sprintf("Your next spell within %.0f seconds has no cast time.", rules.QuickCastWindow))},
	rules.AbDistraction: {use: "At a ground target", short: "Turns creatures", reuse: rules.DistractionReuse, text: fixed(
		fmt.Sprintf("Idle creatures within %.0f units of your ground target turn to face it.", rules.DistractionRadius))},
	rules.AbDangerSense: {use: useAlways, short: "Warns of the hidden", text: fixed(
		fmt.Sprintf("Warns you when a hidden enemy player comes within %.0f units.", rules.DangerSenseRange))},
	rules.AbCriticalShot: {use: useBow, short: "A stronger shot", text: fixed(
		fmt.Sprintf("Draws one slower shot for up to %s times the damage. Each level shortens the draw. It costs %d endurance.", num(rules.CriticalShotDamage(1, 1)), rules.ShotEndurance(true, 0)))},
	rules.AbRapidFire: {use: useBow, short: "Quicker shots", text: fixed(
		"Halves the draw of your shots, which do less damage for it. Use it again to stop.")},
	rules.AbPenetrating: {use: useAlways, short: "Pierces wards", text: func(lv int) string {
		return fmt.Sprintf("Your arrows do %d%% of their damage through a bladeturn.", wholePct(rules.PenetratingEffect(lv, false)))
	}},
	rules.AbDetectHidden: {use: useAlways, short: "Sees the hidden", text: fixed(
		"You see hidden players from further away, unless they have Detect Hidden or Camouflage themselves.")},
	rules.AbCamouflage: {use: "While hidden", short: "Harder to see", text: fixed(
		"While you are hidden, those who detect the hidden do not see you from further away. Use it again to stop.")},
	rules.AbSafeFall: {use: useAlways, short: "Softer falls", text: fixed(
		fmt.Sprintf("For every ten points of Stealth you can fall %.0f units further unharmed, and a longer fall hurts %d%% less.", rules.SafeFallHeightPerLevel, wholePct(rules.SafeFallRelief)))},
	rules.AbEvade: {use: useAlways, short: "Evades blows", text: fixed(
		"You may evade blows from the front. The chance rises with each level and with your dexterity and quickness, and falls when several enemies attack you.")},
	rules.AbShield: {use: useAlways, short: "Shields", text: func(lv int) string {
		return "You can use shields up to this size: " + strings.ToLower(shieldSize[min(max(lv, 1), 3)]) + "."
	}},
	rules.AbMidArmor: {use: useAlways, short: "Armour", text: func(lv int) string {
		return "You can wear armour up to this kind: " + strings.ToLower(armourKind[rules.ObjCloth-1+min(max(lv, 1), 5)]) + "."
	}},
}

// weaponryPrefix starts the abilities that let a character hold a weapon family.
const weaponryPrefix = "Weaponry: "

// abilityInfo describes an ability the player has, by its name in any letter
// case, or nil when they do not have it.
func abilityInfo(p *Player, name string) *protocol.DelveInfo {
	key, level := "", 0
	for k, lv := range p.sh.abilities {
		if strings.EqualFold(k, name) && lv > 0 {
			key, level = k, lv
		}
	}
	if key == "" {
		return nil
	}
	d := &protocol.DelveInfo{Name: key, Lines: []string{}}
	add := func(s string) { d.Lines, d.Mini = append(d.Lines, s), append(d.Mini, s) }
	if level > 1 {
		d.Level = level
		add(fmt.Sprintf("Level %d", level))
	}
	if !rules.ActiveAbility(key) {
		add("Not working yet")
		return d
	}
	if w, ok := strings.CutPrefix(key, weaponryPrefix); ok {
		add(useAlways)
		d.Lines = append(d.Lines, "You can use these weapons: "+strings.ToLower(w)+".")
		return d
	}
	t := abilityTexts[key]
	if t.use != "" {
		add(t.use)
		d.Mini = append(d.Mini, t.short)
	}
	if t.reuse > 0 {
		add("Reuse: " + durationText(int(t.reuse)))
	}
	if t.text != nil {
		d.Lines = append(d.Lines, t.text(level))
	}
	return d
}
