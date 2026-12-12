package world

import (
	"errors"
	"fmt"
	"math"
	"strings"

	"daocweb/internal/server/rules"
	"daocweb/internal/server/store"
)

// PlayerRealm is every character's realm: the world is Midgard's.
const PlayerRealm = 2

// errHad is a one-time drop the character already has.
var errHad = errors.New("already had")

// oneTimeDrops gives a dead creature's one-time drops (rules-loot): each
// player who hurt it, and each of their groupmates near it, who is at least
// the drop's level and has never had it, gets the item in their pack, saved
// with the record in one transaction. A full pack is told and not recorded,
// so a later kill gives it.
func (z *Zone) oneTimeDrops(n *NPC) {
	drops := z.W.Cat.OneTime[strings.ToLower(n.Name)]
	if len(drops) == 0 {
		return
	}
	seen := map[int64]bool{}
	var who []*Player
	add := func(p *Player) {
		if p == nil || seen[p.ID] || p.closed.Load() {
			return
		}
		seen[p.ID] = true
		who = append(who, p)
	}
	for _, id := range sortedIDs(n.hurtBy) {
		p := z.players[id]
		add(p)
		if p == nil {
			continue
		}
		for _, m := range z.W.groupOf(p.Char.ID) {
			o := z.players[PlayerIDBase+m]
			if o != nil && !o.dead && math.Hypot(o.Body.X-n.Body.X, o.Body.Y-n.Body.Y) <= GroupRange {
				add(o)
			}
		}
	}
	for _, p := range who {
		for _, d := range drops {
			z.giveOneTime(p, n, d)
		}
	}
}

func (z *Zone) giveOneTime(p *Player, n *NPC, d OneTimeDrop) {
	w := z.W
	it := w.Cat.Items[d.Item]
	if it == nil || p.Char.Level < d.MinLevel {
		return
	}
	slot := -1
	err := w.Store.Tx(func(tx *store.Tx) error {
		had, err := tx.HadOneTimeDrop(p.Char.ID, d.Item)
		if err != nil {
			return err
		}
		if !rules.OneTimeDue(d.MinLevel, p.Char.Level, had) {
			return errHad
		}
		if slot, err = tx.FreeSlot(p.Char.ID, PackSize); err != nil {
			return err
		}
		if slot < 0 {
			return errPackFull
		}
		if err := tx.AddItemCond(p.Char.ID, d.Item, slot, 1, w.Cat.newCondition(d.Item)); err != nil {
			return err
		}
		if err := tx.RecordOneTimeDrop(p.Char.ID, d.Item); err != nil {
			return err
		}
		return tx.SaveCharacter(p.Char)
	})
	switch {
	case errors.Is(err, errHad):
		return
	case errors.Is(err, errPackFull):
		sys(p, fmt.Sprintf("Your pack is full, so you could not take %s from %s. The next kill will give it.", it.Name, n.title()))
		return
	case err != nil:
		w.Log("one-time drop %s for %s: %v", d.Item, p.Char.Name, err)
		return
	}
	p.inv[slot] = &invItem{ID: d.Item, Slot: slot, Count: 1, Cond: w.Cat.newCondition(d.Item)}
	p.sendInv(w.Cat, p.Char.Money)
	sys(p, fmt.Sprintf("You receive %s from %s!", it.Name, n.title()))
}
