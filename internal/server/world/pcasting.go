package world

import (
	"fmt"
	"math"
	"sort"

	"daocweb/internal/server/protocol"
	"daocweb/internal/server/rules"
)

// bookSpell is a spell a player knows: from a spec line they have trained far
// enough.
type bookSpell struct {
	Spec  string
	Level int // the spec level it opens at
	Spell *SpellDef
}

// playerCast is a spell a player is casting: at whom, and when it lands.
type playerCast struct {
	spell  *SpellDef
	target combatant
	ends   float64
	x, y   float64 // where they stood, for moving away to interrupt
}

// castMoveLimit is how far, in units, a caster may drift before the cast is
// interrupted.
const castMoveLimit = 25.0

// spellSupported says whether the server can apply a spell as a player's: its
// type is in the first slice and its target is one this slice resolves.
func spellSupported(sp *SpellDef) bool {
	if !rules.ImplementedPlayerSpell(sp.Type) {
		return false
	}
	if sp.Type == rules.SpellOffensiveProc && sp.Target != "Pet" {
		return false // a poison on a weapon is another mechanism
	}
	switch sp.Target {
	case "Enemy", "Self", "Realm", "Group", "Corpse", "Pet":
		return true
	}
	return false
}

// buildBook lists the spells a player knows: for each spec line their class
// trains, the spells that open at or below the spec's level, by spec then level.
func (w *World) buildBook(p *Player) []bookSpell {
	var out []bookSpell
	if !(p.sh.class.Casts || p.sh.class.HealthSpells) || w.Cat == nil {
		return nil
	}
	for _, spec := range w.Cat.TrainableSpecs(p.Char.Class) {
		lv := p.specLevel(spec)
		for _, l := range w.Cat.SpellsFor(p.Char.Class, spec) {
			if sp := w.Cat.Spells[l.Spell]; sp != nil && l.Level <= lv {
				out = append(out, bookSpell{Spec: spec, Level: l.Level, Spell: sp})
			}
		}
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Spec != out[j].Spec {
			return out[i].Spec < out[j].Spec
		}
		return out[i].Level < out[j].Level
	})
	return out
}

// powerCost is what a spell draws from this caster's pool: the spell's power
// as it is, or a share of the pool when the data gives it negative.
func (p *Player) powerCost(sp *SpellDef) int {
	if rules.PaysHealth(sp.Type) {
		return rules.HealthCost(sp.Power, p.sh.maxHP)
	}
	return rules.SpellPowerCost(sp.Power, p.sh.maxPower)
}

// canPay says whether the caster has what a spell costs: power from the pool,
// or for a Savage spell hit points the cost would not take to nothing.
func (p *Player) canPay(sp *SpellDef) bool {
	if rules.PaysHealth(sp.Type) {
		return rules.CanPayHealth(p.hp, p.powerCost(sp))
	}
	return p.power >= float64(p.powerCost(sp))
}

// lacks is what the caster is told when canPay is false.
func lacks(sp *SpellDef) string {
	if rules.PaysHealth(sp.Type) {
		return "You don't have enough health."
	}
	return "You don't have enough power."
}

// pay takes a spell's cost from the caster.
func (p *Player) pay(sp *SpellDef) {
	if rules.PaysHealth(sp.Type) {
		p.hp -= float64(p.powerCost(sp))
		return
	}
	p.power -= float64(p.powerCost(sp))
}

// bookMsg is the spellbook as the protocol carries it.
func (p *Player) bookMsg(cat *Catalog) protocol.Book {
	m := protocol.Book{T: protocol.TBook, Lines: []protocol.BookLine{}}
	for _, b := range p.book {
		if n := len(m.Lines); n == 0 || m.Lines[n-1].Spec != b.Spec {
			m.Lines = append(m.Lines, protocol.BookLine{Spec: b.Spec, Name: cat.SpecName(b.Spec), Spells: []protocol.BookSpell{}})
		}
		l := &m.Lines[len(m.Lines)-1]
		l.Spells = append(l.Spells, protocol.BookSpell{ID: b.Spell.ID, Name: b.Spell.Name, Level: b.Level, Cost: p.powerCost(b.Spell),
			Cast: b.Spell.CastTime, Range: int(b.Spell.Range), Type: b.Spell.Type, Target: b.Spell.Target, OK: spellSupported(b.Spell),
			Icon: b.Spell.iconNumber(), Recast: int(b.Spell.Recast), Pulse: b.Spell.pulsing(), HP: rules.PaysHealth(b.Spell.Type)})
	}
	return m
}

// refreshBook rebuilds the spellbook and tells the player when it changed,
// naming the spells they have just learned.
func (w *World) refreshBook(p *Player) {
	old := map[int]bool{}
	for _, b := range p.book {
		old[b.Spell.ID] = true
	}
	p.book = w.buildBook(p)
	if !p.welcomed {
		return
	}
	m := p.bookMsg(w.Cat)
	if fmt.Sprint(m) == fmt.Sprint(p.bookSent) {
		return
	}
	first := p.bookSent.T == ""
	p.bookSent = m
	p.send(m)
	if first {
		return
	}
	for _, b := range p.book {
		if !old[b.Spell.ID] {
			sys(p, "You learn "+b.Spell.Name+".")
		}
	}
}

// bookHas finds a spell in the player's book.
func (p *Player) bookHas(id int) *SpellDef {
	for _, b := range p.book {
		if b.Spell.ID == id {
			return b.Spell
		}
	}
	return nil
}

// Cast is a player's request to cast a spell from their book, at the target
// they name (or the one they hold, or themselves for a spell on the caster).
func (z *Zone) Cast(p *Player, spellID int, targetID int64) {
	if p.dead || p.ride != nil {
		return
	}
	if sp := p.bookHas(spellID); sp != nil && p.songPlaying(sp) {
		z.stopSong(p, "You cancel your effect.") // casting a song that is on turns it off
		return
	}
	if held(p) {
		p.errMsg("cast", "You cannot cast while you are held.")
		return
	}
	if p.casting != nil {
		if p.bookHas(spellID) == nil {
			p.errMsg("cast", "You do not know that spell.")
			return
		}
		p.nextCast = &queuedCast{spell: spellID, target: targetID}
		sys(p, "You are already casting a spell! You prepare this spell as a follow up!")
		return
	}
	sp := p.bookHas(spellID)
	if sp == nil {
		p.errMsg("cast", "You do not know that spell.")
		return
	}
	if !spellSupported(sp) {
		p.errMsg("cast", sp.Name+" does not work yet.")
		return
	}
	if z.now < p.spellReady[sp.ID] {
		p.errMsg("cast", sp.Name+" is not ready yet.")
		return
	}
	target := z.castTarget(p, sp, targetID)
	if target == nil {
		return
	}
	if !p.canPay(sp) {
		p.errMsg("cast", lacks(sp))
		return
	}
	tx, ty := target.position()
	if target != combatant(p) && math.Hypot(tx-p.Body.X, ty-p.Body.Y) > spellRange(p, sp) {
		p.errMsg("cast", "Your target is too far away.")
		return
	}
	if z.needsSight(p, sp, target) && !z.sees(p, target) {
		p.errMsg("cast", rules.SightMessage)
		return
	}
	if msg := z.concRefusal(p, sp, target); msg != "" {
		p.errMsg("cast", msg)
		return
	}
	z.unstealth(p, "You are no longer hidden.")
	z.standUp(p)
	p.casting = &playerCast{spell: sp, target: target, ends: rules.CastEnds(z.now, z.castSeconds(p, sp)), x: p.Body.X, y: p.Body.Y}
	p.pending = -1
	z.event(protocol.Event{K: "cast", From: p.ID, To: target.entityID(), Text: sp.Name, FX: sp.ClientEffect, Dur: z.castSeconds(p, sp)}, p.Body.X, p.Body.Y)
	if z.castSeconds(p, sp) <= 0 {
		z.continuePlayerCast(p)
	}
}

// castTarget resolves who a spell is aimed at, or tells the player why not and
// returns nil. A spell on an enemy needs a living creature; one on the realm
// takes a player or the caster; the rest fall on the caster (and their group).
func (z *Zone) castTarget(p *Player, sp *SpellDef, id int64) combatant {
	if isPBAoE(sp) {
		return p // an area around the caster needs no target
	}
	if id == 0 {
		id = p.target
	}
	switch sp.Target {
	case "Enemy":
		if o := z.players[id]; z.mayHarmPlayer(p, o) {
			return o
		}
		n := z.byID[id]
		if n == nil || n.dead() || n.gone {
			p.errMsg("cast", "You need an enemy target.")
			return nil
		}
		if n.Friendly {
			p.errMsg("cast", "You cannot attack that.")
			return nil
		}
		return n
	case "Realm":
		if o := z.players[id]; o != nil && o.Arch.Realm == p.Arch.Realm && o.fightable(z) {
			return o
		}
		return p
	case "Pet":
		if p.pet == nil || !p.pet.isPet() || p.pet.dead() {
			p.errMsg("cast", "You must have a pet to cast that.")
			return nil
		}
		return p.pet
	case "Corpse":
		if o := z.players[id]; o != nil && o != p && o.Arch.Realm == p.Arch.Realm && z.corpseOK(o) {
			return o
		}
		p.errMsg("cast", "You need a dead player of your realm.")
		return nil
	}
	return p
}

// isArea says whether a hostile spell covers a radius: it hits every creature
// inside it, not only the one aimed at.
func isArea(sp *SpellDef) bool { return sp.Target == "Enemy" && sp.Radius > 0 }

// isPBAoE is an area spell centred on its caster (its range is 0): it needs no
// target.
func isPBAoE(sp *SpellDef) bool { return isArea(sp) && sp.Range == 0 }

// castAreaTargets is every creature the spell reaches: those the caster may
// attack within its radius of the centre, which is the caster for a spell of
// range 0 and the target otherwise. Players are never hit. No falloff.
func (z *Zone) castAreaTargets(p *Player, sp *SpellDef, aimed combatant) []combatant {
	cx, cy, cz := p.Body.X, p.Body.Y, p.Body.Z
	if !isPBAoE(sp) {
		cx, cy = aimed.position()
		cz = aimed.footZ()
	}
	var out []combatant
	for _, n := range z.npcs {
		if n.dead() || n.gone || n.Friendly || !n.fightable(z) {
			continue
		}
		if rules.AreaHits(math.Hypot(n.Body.X-cx, n.Body.Y-cy), float64(sp.Radius)) && z.canSee(cx, cy, cz, n.Body.X, n.Body.Y, n.Body.Z) {
			out = append(out, n)
		}
	}
	return out
}

// castGroupTargets is who a group spell reaches: the caster and the members of
// their group in the zone, alive and within the spell's range.
func (z *Zone) castGroupTargets(p *Player, sp *SpellDef) []combatant {
	out := []combatant{p}
	member := map[int64]bool{}
	for _, id := range z.W.groupOf(p.Char.ID) {
		member[id] = true
	}
	for _, o := range z.players {
		if o == p || !member[o.Char.ID] || !o.fightable(z) {
			continue
		}
		if math.Hypot(o.Body.X-p.Body.X, o.Body.Y-p.Body.Y) <= sp.Range {
			out = append(out, o)
		}
	}
	return out
}

// continuePlayerCast runs a cast in progress: it stops if the caster moved
// away or is held, and lands the spell when its time is up.
func (z *Zone) continuePlayerCast(p *Player) {
	c := p.casting
	if c == nil {
		return
	}
	if held(p) {
		z.cancelPlayerCast(p, "")
		return
	}
	if math.Hypot(p.Body.X-c.x, p.Body.Y-c.y) > castMoveLimit {
		z.interruptPlayerCast(p, "You move and your spell is interrupted.")
		return
	}
	if z.now+1e-9 < c.ends {
		return
	}
	p.casting = nil
	defer z.castNext(p)
	sp := c.spell
	cost := p.powerCost(sp)
	tx, ty := c.target.position()
	dist := math.Hypot(tx-p.Body.X, ty-p.Body.Y)
	if c.target == combatant(p) {
		dist = 0
	}
	alive := c.target.fightable(z)
	if sp.Type == rules.SpellResurrect {
		alive = z.corpseOK(c.target)
	}
	if !rules.CastLands(alive, dist, spellRange(p, sp)) {
		z.event(protocol.Event{K: "castfail", From: p.ID, Text: sp.Name, FX: sp.ClientEffect}, p.Body.X, p.Body.Y)
		sys(p, "Your target is no longer there, and "+sp.Name+" fails.")
		return
	}
	if z.needsSight(p, sp, c.target) && !z.sees(p, c.target) {
		z.event(protocol.Event{K: "castfail", From: p.ID, Text: sp.Name, FX: sp.ClientEffect}, p.Body.X, p.Body.Y)
		sys(p, rules.SightMessage)
		return
	}
	if !p.canPay(sp) {
		sys(p, lacks(sp))
		return
	}
	if msg := z.concRefusal(p, sp, c.target); msg != "" {
		sys(p, msg)
		return
	}
	p.pay(sp)
	z.spendQuickCast(p)
	p.spellReady[sp.ID] = z.now + sp.Recast
	if sp.Recast > 0 {
		p.send(protocol.Recast{T: protocol.TRecast, ID: sp.ID, Secs: sp.Recast})
	}
	if sp.Hostile() {
		p.combatUntil = z.now + CombatLinger
	}
	if sp.Type == rules.SpellResurrect {
		z.offerResurrection(p, c.target.(*Player), sp, float64(cost))
		return
	}
	targets := []combatant{c.target}
	switch {
	case sp.Target == "Group":
		targets = z.castGroupTargets(p, sp)
	case isArea(sp):
		targets = z.castAreaTargets(p, sp, c.target)
	}
	for _, t := range targets {
		z.castSpell(p, t, sp)
	}
	if sp.pulsing() {
		z.startSong(p, sp)
	}
}

// queuedCast is a spell asked for while another was being cast: one only, the
// latest request replacing an earlier one.
type queuedCast struct {
	spell  int
	target int64 // the target named in the request; 0 for the one held when it starts
}

// castNext starts the follow-up spell, if one is queued, once a cast has
// landed or failed. It is checked then as any new request is.
func (z *Zone) castNext(p *Player) {
	q := p.nextCast
	if q == nil || p.casting != nil {
		return
	}
	p.nextCast = nil
	z.Cast(p, q.spell, q.target)
}

// interruptPlayerCast stops a cast with no effect and no power spent; the
// spell is ready again after a moment.
func (z *Zone) interruptPlayerCast(p *Player, text string) {
	c := p.casting
	if c == nil || !rules.Interrupts(c.spell.Uninterruptible) {
		return
	}
	z.cancelPlayerCast(p, text)
	p.spellReady[c.spell.ID] = z.now + rules.CastRetry
	z.event(protocol.Event{K: "interrupt", From: p.ID, Text: c.spell.Name}, p.Body.X, p.Body.Y)
}

// cancelPlayerCast drops a cast with no effect, and the follow-up with it.
func (z *Zone) cancelPlayerCast(p *Player, text string) {
	if p.casting == nil {
		return
	}
	p.casting = nil
	p.nextCast = nil
	if text != "" {
		sys(p, text)
	}
}

// buffBonuses is what the spell buffs on a player add to each stat and to
// armour factor, after the caps for their level: single-stat and two-stat
// buffs stack, each kind under its own cap, and within a kind the strongest
// counts (rules.BuffTotals).
func (p *Player) buffBonuses() (stats rules.Stats, af int) {
	return rules.BuffTotals(classOf(p.Char.Class), p.Char.Level, heldBuffs(p.effects))
}

// heldBuffs lists the stat and armour buffs among a holder's effects.
func heldBuffs(effects []*effect) []rules.HeldBuff {
	var out []rules.HeldBuff
	for _, e := range effects {
		if e.kind == effBuff {
			out = append(out, rules.HeldBuff{Type: e.spell.Type, Value: e.spell.Value})
		}
	}
	return out
}

// damageAdd is the damage the player's damage-add spells put on a landed blow
// of blow damage on a target: the strongest one, rolled for its swing.
func (z *Zone) damageAdd(p *Player, target combatant, blow int) int {
	add := 0
	for _, e := range p.effects {
		if e.kind == effAdd {
			add = max(add, rules.DamageAdd(e.spell.Damage, p.Char.Level, p.weaponSpeed(), blow, z.rng.Float64(), z.spellResist(target, e.spell.DamageType)))
		}
	}
	return add
}

// hasBuff says whether any effect that changes the character sheet is on the
// player: stat and armour buffs and debuffs, disease, absorption, and the
// resist buffs and debuffs the sheet shows.
func (p *Player) hasBuff() bool {
	for _, e := range p.effects {
		switch e.kind {
		case effBuff, effDebuff, effDisease, effAbsorb, effResist, effResDebuff, effPhys:
			return true
		}
	}
	return false
}
