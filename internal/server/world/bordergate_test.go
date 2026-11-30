package world

import (
	"math"
	"path/filepath"
	"testing"
)

// A home-realm border keep's gates stand open (openspec zone-fidelity): a
// player bound at Svasud Faste, inside its keep, walks out. The bind row
// lies among its bindstone's own stones, so they are first stood clear of
// them. Skips without the world store.
func TestBorderKeepOpen(t *testing.T) {
	cat := realWorld(t)
	g, mv := groundFor(filepath.FromSlash(testWebData), 111)
	if g == nil || mv == nil {
		t.Skip("zone 111 is not converted")
	}
	found := false
	for _, b := range cat.Binds {
		if b.Zone != 111 || math.Hypot(b.X-44260, b.Y-62050) > 500 {
			continue
		}
		found = true
		x, y, z, _ := unstick(g, mv, b.X, b.Y, b.Z)
		if d := math.Hypot(x-b.X, y-b.Y); d > unstickRange {
			t.Errorf("stood %.0f from the bind point", d)
		}
		far := 0.0
		for _, p := range walkFlood(g, mv, x, y, z, 12000, OpenReach, func(x, y, _ float64) bool { return !g.IsWet(x, y) }) {
			far = math.Max(far, math.Hypot(p[0]-x, p[1]-y))
		}
		if far < OpenReach {
			t.Errorf("from the bind point a walker gets only %.0f", far)
		}
	}
	if !found {
		t.Error("no bind point at Svasud Faste")
	}
}
