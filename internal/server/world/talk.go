package world

import "daocweb/internal/server/protocol"

// The windows a talk opens that nothing else tracks: a quest offer, a healer's
// offer and a craft master's offer. Each closes when its NPC is left behind,
// as the shop, trainer, vault and smith windows do.

// stillBy reports whether the player can go on dealing with the NPC.
func (z *Zone) stillBy(p *Player, id int64) bool {
	n := z.byID[id]
	return !p.dead && n != nil && !n.gone && !n.dead() && n.inReach(p)
}

// checkTalk closes those windows when their NPC is out of reach, dead or gone.
// Run each tick.
func (z *Zone) checkTalk(p *Player) {
	if p.questGiver != 0 && !z.stillBy(p, p.questGiver) {
		z.closeOffer(p)
	}
	if p.healer != 0 && !z.stillBy(p, p.healer) {
		z.closeHealer(p)
	}
	if p.craft != nil && p.craft.open != 0 && !z.stillBy(p, p.craft.open) {
		z.closeMaster(p)
	}
}

// closeTalk closes all of them, as a death does.
func (z *Zone) closeTalk(p *Player) {
	z.closeOffer(p)
	z.closeHealer(p)
	z.closeMaster(p)
}

func (z *Zone) closeOffer(p *Player) {
	if p.questGiver == 0 {
		return
	}
	p.questGiver, p.questOffer = 0, ""
	p.send(protocol.Closed{T: protocol.TQuestOfferClose})
}

func (z *Zone) closeHealer(p *Player) {
	if p.healer == 0 {
		return
	}
	p.healer = 0
	p.send(protocol.Closed{T: protocol.THealClose})
}

func (z *Zone) closeMaster(p *Player) {
	if p.craft == nil || p.craft.open == 0 {
		return
	}
	p.craft.open = 0
	p.send(protocol.Closed{T: protocol.TCraftClose})
}
