package rules

// Quitting at 1.65, from the rules-quitting capability. /quit (or /q) sits
// the character down; after a wait they leave the world for the character
// selection. Standing up or a fight calls it off.

const (
	// QuitDelay is how long a quitting character sits before leaving, in seconds.
	QuitDelay = 20.0
	// QuitNoticeEvery is how often the time left is told, in seconds.
	QuitNoticeEvery = 5.0
)

// QuitAllowed says whether a character may start quitting: not in a fight
// and not dead.
func QuitAllowed(inCombat, dead bool) bool { return !inCombat && !dead }

// QuitNotice is the whole seconds left to tell when the time left falls from
// before to after in one tick, or 0 when this tick tells nothing. The start
// itself is told separately.
func QuitNotice(before, after float64) int {
	for s := QuitDelay - QuitNoticeEvery; s > 0; s -= QuitNoticeEvery {
		if before > s && after <= s {
			return int(s)
		}
	}
	return 0
}

func init() {
	register(
		Rule{ID: "quitting.delay", Capability: "rules-quitting", Requirement: "Quitting to the character selection", Status: Provisional,
			Sources:   []string{"zam-commands", "project"},
			Scenarios: []string{"A quiet quit", "Quitting in a fight", "The countdown"}},
	)
}
