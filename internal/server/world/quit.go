package world

import (
	"fmt"

	"daocweb/internal/server/protocol"
	"daocweb/internal/server/rules"
)

// Quitting: /quit (or /q) sits the character down, and after rules.QuitDelay
// seconds they leave the world and the client goes back to the character
// selection. Standing up (which moving, fighting and being hit all do) or a
// fight starting calls it off. See the rules-quitting capability.

// Quit starts quitting.
func (z *Zone) Quit(p *Player) {
	switch {
	case p.quitAt > 0:
		sys(p, fmt.Sprintf("You are already quitting: %d seconds left.", int(p.quitAt-z.now+0.999)))
		return
	case p.dead:
		p.errMsg("quit", "You cannot quit while dead. Release first.")
		return
	case !rules.QuitAllowed(z.now < p.combatUntil, p.dead):
		p.errMsg("quit", "You cannot quit while in combat.")
		return
	}
	if !p.seated {
		z.Sit(p)
		if !p.seated {
			return // Sit said why not
		}
	}
	p.quitAt = z.now + rules.QuitDelay
	sys(p, fmt.Sprintf("You will quit in %d seconds. Stand up to stay.", int(rules.QuitDelay)))
}

// cancelQuit calls off a quit in progress, saying why.
func (z *Zone) cancelQuit(p *Player, why string) {
	if p.quitAt == 0 {
		return
	}
	p.quitAt = 0
	sys(p, why)
}

// tickQuit runs a quit in progress each tick: the countdown, a fight calling
// it off, and the end.
func (z *Zone) tickQuit(p *Player, dt float64) {
	if p.quitAt == 0 {
		return
	}
	if z.now < p.combatUntil || p.dead {
		z.cancelQuit(p, "You are in combat: you do not quit.")
		return
	}
	left := p.quitAt - z.now
	if n := rules.QuitNotice(left+dt, left); n > 0 {
		sys(p, fmt.Sprintf("You will quit in %d seconds.", n))
	}
	if left > 0 {
		return
	}
	p.quitAt = 0
	z.W.savePlayer(p)
	p.send(protocol.Quit{T: protocol.TQuit})
}
