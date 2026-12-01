package world

import (
	"path/filepath"
	"testing"
)

// Every Midgard town is ready to play: it can be bound at where the game has
// a bindstone, its services stand where they can be walked to, no later
// server's shop trades in it, and its ways in work. Skips without the world
// store.
func TestMidgardTownsReady(t *testing.T) {
	cat := realWorld(t)
	towns, err := MidgardTowns(cat, filepath.FromSlash(testWebData))
	if err != nil {
		t.Fatal(err)
	}
	jordheim := false
	for _, tw := range towns {
		t.Logf("%-32s %-20s services %3d binds %d ready %v %v", tw.Name, tw.ZoneName, tw.Services, tw.Binds, tw.Ready, tw.Reasons)
		jordheim = jordheim || tw.Name == "Jordheim"
		if !tw.Ready {
			t.Errorf("%s (%s) is not ready: %v", tw.Name, tw.ZoneName, tw.Reasons)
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
