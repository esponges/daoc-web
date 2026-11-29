package world

import (
	"path/filepath"
	"strings"
	"testing"
)

// knownUnready are the Midgard towns not ready on 2026-11-29, each for a
// reason outside the town census's reach (README, "Midgard's towns"):
//   - no bind point: the community data has no bind row for the town, and
//     no adopted source says where its stone stands;
//   - walled in: the bind point stands inside a fort whose gate is a door,
//     and doors are not built;
//   - off the ground: the townspeople stand on a deck or floor the outdoor
//     collision does not have (Aegirhamn's stone platform), so the server
//     sets them on the terrain under it.
var knownUnready = map[string]string{
	"Mularn":                         "off the ground",
	"Fort Veldon":                    "no bind point",
	"Audliten":                       "no bind point",
	"East Svealand (4418, 52770)":    "no bind point",
	"Nalliten":                       "no bind point",
	"Gna Faste":                      "no bind point",
	"Svasud Faste":                   "walled in",
	"Aegir's Landing (44941, 44220)": "off the ground",
	"Knarr":                          "off the ground",
}

// Every Midgard town is ready to play: it can be bound at, its services
// stand where they can be reached, no later server's shop trades in it, and
// its ways in work; or it is a known limitation, for its recorded reason.
// Skips without the world store.
func TestMidgardTownsReady(t *testing.T) {
	cat := realWorld(t)
	towns, err := MidgardTowns(cat, filepath.FromSlash(testWebData))
	if err != nil {
		t.Fatal(err)
	}
	jordheim := false
	for _, tw := range towns {
		t.Logf("%-32s %-20s services %3d binds %d ready %v %v", tw.Name, tw.ZoneName, tw.Services, tw.Binds, tw.Ready, tw.Reasons)
		if tw.Name == "Jordheim" {
			jordheim = true
			if !tw.Ready {
				t.Errorf("Jordheim is not ready: %v", tw.Reasons)
			}
		}
		if tw.Ready {
			continue
		}
		why, known := knownUnready[tw.Name]
		if !known || !strings.Contains(strings.Join(tw.Reasons, "; "), why) {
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
