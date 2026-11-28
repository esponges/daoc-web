package world

import (
	"encoding/json"
	"strings"
	"testing"

	"daocweb/internal/server/protocol"
	"daocweb/internal/server/rules"
)

// quitHeard drains a player's messages: the chat and error lines and whether a
// quit came.
func quitHeard(p *Player) (lines []string, quit bool) {
	for {
		select {
		case b := <-p.out:
			var env protocol.Envelope
			json.Unmarshal(b, &env)
			switch env.T {
			case protocol.TChatMsg:
				var m protocol.ChatMsg
				json.Unmarshal(b, &m)
				lines = append(lines, m.Text)
			case protocol.TErr:
				var m protocol.Err
				json.Unmarshal(b, &m)
				lines = append(lines, m.Text)
			case protocol.TQuit:
				quit = true
			}
		default:
			return
		}
	}
}

// runQuit ticks a second at a time for the given seconds, gathering what the
// player heard.
func runQuit(r *rig, p *Player, seconds int) (lines []string, quit bool) {
	for i := 0; i < seconds; i++ {
		r.ticks(TickRate)
		l, q := quitHeard(p)
		lines, quit = append(lines, l...), quit || q
	}
	return
}

func TestQuitSitsCountsDownAndLeaves(t *testing.T) {
	r := newRig(t)
	p := r.player("Quitter", 20, 30000, 30000, false)
	quitHeard(p)
	r.w.command(r.z, p, "q")
	if !p.seated || p.quitAt == 0 {
		t.Fatalf("seated %v, quitting %v after /q", p.seated, p.quitAt != 0)
	}
	lines, quit := runQuit(r, p, int(rules.QuitDelay)-1)
	if quit {
		t.Fatal("quit before the delay ran out")
	}
	all := strings.Join(lines, "|")
	for _, n := range []string{"15", "10", "5"} {
		if !strings.Contains(all, "You will quit in "+n+" seconds.") {
			t.Errorf("no %s-second notice in %q", n, all)
		}
	}
	if _, quit = runQuit(r, p, 2); !quit {
		t.Fatal("no quit after the delay")
	}
	if p.quitAt != 0 {
		t.Error("the quit is still pending after it ran")
	}
}

func TestStandingUpCancelsQuit(t *testing.T) {
	r := newRig(t)
	p := r.player("Quitter", 20, 30000, 30000, false)
	r.z.Quit(p)
	r.z.Stand(p)
	lines, quit := runQuit(r, p, int(rules.QuitDelay)+2)
	if quit || p.quitAt != 0 {
		t.Fatal("standing up did not call off the quit")
	}
	if strings.Contains(strings.Join(lines, "|"), "You will quit in 15") {
		t.Error("the countdown went on after standing up")
	}
}

func TestQuitRefusedInCombatAndCancelledByABlow(t *testing.T) {
	r := newRig(t, wolf(1, 30100, 30000, 10))
	n := r.z.npcs[0]
	p := r.player("Quitter", 20, 30000, 30000, true)
	p.combatUntil = r.z.now + 10
	quitHeard(p)
	r.z.Quit(p)
	if p.quitAt != 0 || p.seated {
		t.Fatal("quit started in a fight")
	}
	if l, _ := quitHeard(p); !strings.Contains(strings.Join(l, "|"), "in combat") {
		t.Errorf("refusal not told: %v", l)
	}
	p.combatUntil = 0
	r.z.Quit(p)
	if p.quitAt == 0 {
		t.Fatal("quit did not start out of combat")
	}
	r.z.npcHitsPlayer(n, p)
	if p.quitAt != 0 {
		t.Error("a creature's blow did not call off the quit")
	}
}
