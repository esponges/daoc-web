package world

import (
	"path/filepath"
	"strings"
	"testing"
)

// knownUnready are the Midgard towns with services the census cannot walk
// to, measured 2026-11-30 (README, "Midgard's towns"). Jordheim's stand on
// platforms over a rise a walker cannot climb; Aegirhamn's three are not yet
// looked into.
var knownUnready = map[string]string{
	"Jordheim":                       "10 services out of reach",
	"Aegir's Landing (44941, 44220)": "3 services out of reach",
}

// Every other Midgard town is ready to play: it can be bound at where the
// game has a bindstone, its services stand where they can be walked to, no
// later server's shop trades in it, and its ways in work. Skips without the
// world store, and with -short: walking every town takes some minutes.
func TestMidgardTownsReady(t *testing.T) {
	if testing.Short() {
		t.Skip("walking every town takes some minutes")
	}
	cat := realWorld(t)
	towns, err := MidgardTowns(cat, filepath.FromSlash(testWebData))
	if err != nil {
		t.Fatal(err)
	}
	jordheim := false
	for _, tw := range towns {
		t.Logf("%-32s %-20s services %3d binds %d ready %v %v", tw.Name, tw.ZoneName, tw.Services, tw.Binds, tw.Ready, tw.Reasons)
		jordheim = jordheim || tw.Name == "Jordheim"
		why := strings.Join(tw.Reasons, "; ")
		if known := knownUnready[tw.Name]; why != known {
			t.Errorf("%s (%s): reasons %q, want %q", tw.Name, tw.ZoneName, why, known)
		}
	}
	if !jordheim {
		t.Error("Jordheim is not among the towns")
	}
	// every Midgard bind point belongs to a town
	in := map[int]int{}
	for _, tw := range towns {
		in[tw.Zone] += tw.Binds
	}
	for _, b := range cat.Binds {
		if z := cat.Zones[b.Zone]; z != nil && midgardRegions[z.Region] && z.Converted && (b.Realm == 0 || b.Realm == 2) {
			in[b.Zone]--
		}
	}
	for zone, n := range in {
		if n != 0 {
			t.Errorf("zone %d: %d bind points not in a town", zone, -n)
		}
	}
}
