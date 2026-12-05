package world

import (
	"math"
	"testing"

	"daocweb/internal/server/protocol"
	"daocweb/internal/server/rules"
)

// resistRig is a level 20 Healer whose race resists 2% matter and 3% slash,
// wearing a cap that adds 4% matter and 5% slash, and who knows a 24-point
// self matter resist buff lasting 30 seconds.
func resistRig(t *testing.T) (*rig, *Player) {
	r := casterWorld(t)
	h := caster(r, "Healer", rules.ClassHealer, 20)
	c := r.w.Cat
	c.Resists[h.Char.Race] = map[int]float64{rules.DamageMatter: 2, rules.DamageSlash: 3}
	c.Items["resist_cap"] = &Item{ID: "resist_cap", Name: "resist cap", Bonuses: []ItemBonus{
		{Type: resistBonus[rules.DamageMatter], Amount: 4}, {Type: resistBonus[rules.DamageSlash], Amount: 5}}}
	h.inv[SlotHead] = &invItem{ID: "resist_cap", Slot: SlotHead, Count: 1} // in place of whatever helm they wore
	c.Spells[6201] = &SpellDef{ID: 6201, Name: "Matter Ward", Type: rules.SpellMatterResistBuff, Target: "Self", Duration: 30, Value: 24}
	c.LineSpells["Mending"] = append(c.LineSpells["Mending"], LineSpell{Spec: "Mending", Line: "Mending", Spell: 6201, Level: 1})
	r.w.refreshBook(h)
	r.w.recalc(h)
	return r, h
}

// The index of a damage type in the sheet's resists.
func resistIndex(t int) int {
	for i, x := range rules.ResistOrder {
		if x == t {
			return i
		}
	}
	return -1
}

func lastStats(t *testing.T, p *Player) protocol.Stats {
	t.Helper()
	all := sentOf[protocol.Stats](p, protocol.TStats)
	if len(all) == 0 {
		t.Fatal("no stats message was sent")
	}
	return all[len(all)-1]
}

func TestAPlayersResistIsOneNumber(t *testing.T) {
	t.Run("Race, item and buff on the sheet and against a spell", func(t *testing.T) {
		r, h := resistRig(t)
		sentOf[protocol.Stats](h, protocol.TStats)
		m := resistIndex(rules.DamageMatter)
		r.z.Cast(h, 6201, 0)
		r.ticks(3)
		st := lastStats(t, h)
		if st.Resists[m] != 30 || st.ResistMod == nil || st.ResistMod[m] != 24 {
			t.Errorf("matter %d, mod %v; want 30 and 24", st.Resists[m], st.ResistMod)
		}
		if got := r.z.spellResist(h, rules.DamageMatter); got != 30 {
			t.Errorf("a matter spell meets %v, want 30", got)
		}
		// Tick a second at a time, keeping the messages, so the snapshots of 31
		// seconds do not overflow the player's queue.
		var later []protocol.Stats
		for i := 0; i < 31; i++ {
			r.ticks(TickRate)
			later = append(later, sentOf[protocol.Stats](h, protocol.TStats)...)
		}
		if len(later) == 0 {
			t.Fatal("no sheet was sent when the buff ended")
		}
		st = later[len(later)-1]
		if st.Resists[m] != 6 || st.ResistMod != nil {
			t.Errorf("after the buff: matter %d, mod %v; want 6 and none", st.Resists[m], st.ResistMod)
		}
	})
	t.Run("Resist debuff on a player", func(t *testing.T) {
		r, h := resistRig(t)
		debuff := &SpellDef{ID: 6202, Name: "Unmake", Type: rules.SpellMatterResistDebuff, Value: 15}
		h.effects = append(h.effects, &effect{spell: debuff, kind: effResDebuff, ends: math.Inf(1)})
		r.z.effectsChanged(h)
		if got := r.z.spellResist(h, rules.DamageMatter); got != -9 {
			t.Errorf("a matter spell meets %v, want -9", got)
		}
		st := lastStats(t, h)
		m := resistIndex(rules.DamageMatter)
		if st.Resists[m] != -9 || st.ResistMod == nil || st.ResistMod[m] != -15 {
			t.Errorf("sheet matter %d, mod %v; want -9 and -15", st.Resists[m], st.ResistMod)
		}
	})
	t.Run("Race and item resist in melee", func(t *testing.T) {
		r, h := resistRig(t)
		cb := h.combatant(r.w.Cat)
		if got := math.Floor(100 * rules.MeleeResistFactor(cb.Resists[rules.DamageSlash])); got != 92 {
			t.Errorf("a 100 slashing blow does %v, want 92 (resists %v)", got, cb.Resists)
		}
		if cb.Resists[rules.DamageCrush] != 0 {
			t.Errorf("crush resist %v, want 0", cb.Resists[rules.DamageCrush])
		}
	})
	t.Run("The sheet carries what spells add to stats", func(t *testing.T) {
		r, h := resistRig(t)
		sentOf[protocol.Stats](h, protocol.TStats)
		if st := h.statsMsg(r.w.Cat); st.StatMod != nil {
			t.Errorf("an unbuffed sheet has stat mods %v", st.StatMod)
		}
		r.z.Cast(h, 6001, 0) // Might: strength/constitution 12
		r.ticks(3)
		st := lastStats(t, h)
		if st.StatMod == nil || st.StatMod[rules.STR] != 12 || st.StatMod[rules.CON] != 12 || st.StatMod[rules.DEX] != 0 {
			t.Errorf("stat mods %v, want +12 strength and constitution", st.StatMod)
		}
	})
}
