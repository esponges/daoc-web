package world

import (
	"fmt"
	"math"
	"testing"

	"daocweb/internal/server/store"
)

// minOnFloor is the share of a Midgard interior's spawns that must stand on
// a floor at their own height: 90 percent, or for an interior whose layout
// leaves pieces out, what it reached on 2026-11-29 (findings.md), as a floor
// it must not fall below.
var minOnFloor = map[int]float64{126: 0.85, 127: 0.75, 129: 0.5, 150: 0.5, 160: 0.65, 161: 0.8}

// Creatures in a Midgard interior start on the floor nearest their own
// height, and in a minute of roaming none changes storey or ends in a wall.
func TestMidgardInteriorCreatures(t *testing.T) {
	cat := realWorld(t)
	st, err := store.Open(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	w := New(Config{Cat: cat, Store: st, Log: func(string, ...any) {}})
	for _, zone := range midgardInteriors {
		in, ok := alignedInterior(t, zone)
		if !ok {
			continue
		}
		spawns, err := cat.SpawnsIn(zone)
		if err != nil {
			t.Fatal(err)
		}
		if len(spawns) == 0 {
			continue
		}
		name := cat.Zones[zone].Name
		z := NewZone(w, zone, name, in, in, spawns)
		on := map[int64]float64{}
		for _, n := range z.npcs {
			if f, ok := in.FloorNearest(n.Body.X, n.Body.Y, n.Spawn.Z); ok && f == n.Body.Z {
				on[n.ID] = f
			}
		}
		share := float64(len(on)) / float64(len(z.npcs))
		want := 0.9
		if m, ok := minOnFloor[zone]; ok {
			want = m
		}
		t.Logf("%s: %d of %d creatures on a floor at their height (%.0f%%)", name, len(on), len(z.npcs), share*100)
		if share < want {
			t.Errorf("%s: %d of %d creatures on a floor at their height, want %.0f%%", name, len(on), len(z.npcs), want*100)
		}
		for i := 0; i < 60*TickRate; i++ {
			z.Tick()
		}
		var storey, walled []string
		for _, n := range z.npcs {
			z0, ok := on[n.ID]
			if !ok || n.dead() || n.gone {
				continue
			}
			if math.Abs(n.Body.Z-z0) >= storeySep {
				storey = append(storey, fmt.Sprintf("%s %.0f→%.0f", n.Name, z0, n.Body.Z))
			}
			if x, y := in.col.Slide(n.Body.X, n.Body.Y, n.Body.X, n.Body.Y, n.Body.Z); math.Hypot(x-n.Body.X, y-n.Body.Y) > 1 && math.Hypot(n.Body.X-n.HX, n.Body.Y-n.HY) > 1 {
				walled = append(walled, n.Name)
			}
		}
		if len(storey) > 0 {
			t.Errorf("%s: %d creatures changed storey in a minute: %v", name, len(storey), first(storey, 5))
		}
		if len(walled) > 0 {
			t.Errorf("%s: %d creatures ended a minute's roam in a wall: %v", name, len(walled), first(walled, 5))
		}
	}
}

func first(s []string, n int) []string {
	if len(s) > n {
		return s[:n]
	}
	return s
}
