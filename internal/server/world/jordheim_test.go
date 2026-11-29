package world

import (
	"math"
	"math/rand"
	"path/filepath"
	"testing"

	"daocweb/internal/importer"
)

// Jordheim (zone 120) is a city of its own region: it is reached only through
// its gates, from the Vale of Mularn (100), East Svealand (101) and Nisse's
// Lair (129). Every way in sets the player on the city's floor with the city
// open before them, every way out stands on it, every townsperson who offers
// a service stands where a player can reach them, a Midgardian can bind
// there, and the later servers' shops do not open. Skips without the world
// store and a Jordheim converted and aligned (interiorconv -align -zone 120).
func TestJordheimIsReachedAndWalkable(t *testing.T) {
	cat, err := LoadCatalog(filepath.Join("..", "..", "..", "server", "data", "world.db"))
	if err != nil {
		t.Skip("no world store: run go run ./cmd/dbimport")
	}
	defer cat.CloseDB()
	web := filepath.Join("..", "..", "..", "web", "data")
	in, _, err := LoadInterior(web, 120)
	if err != nil {
		t.Skip(err)
	}
	const jordheim = 120
	// onFloor: a floor at the feet' height, sought as a walker does (a little
	// above, so an upper storey is not taken), under the point or within reach
	// of it, which is as near as a townsperson needs to be to be talked to.
	onFloor := func(x, y, z float64) (float64, bool) {
		for r := 0.0; r <= 200; r += 25 {
			for a := 0.0; a < 2*math.Pi; a += math.Pi / 8 {
				if f, ok := in.col.FloorBelow(x+r*math.Cos(a), y+r*math.Sin(a), z+40); ok && math.Abs(f-z) < 60 {
					return f, true
				}
				if r == 0 {
					break
				}
			}
		}
		return 0, false
	}
	ins, outs := 0, 0
	for _, e := range cat.Exits {
		if e.DstZone == jordheim {
			ins++
			if f, ok := onFloor(e.TX, e.TY, e.TZ); !ok {
				t.Errorf("the way in from zone %d sets the player at (%.0f, %.0f, %.0f), floor %.0f", e.SrcZone, e.TX, e.TY, e.TZ, f)
			}
			// and from there the player gets somewhere: the farthest of eight
			// six-second runs ends on the street, well away from the gate
			far := 0.0
			for a := 0.0; a < 2*math.Pi; a += math.Pi / 4 {
				b := Body{X: e.TX, Y: e.TY, Yaw: a}
				b.Z = in.GroundAt(b.X, b.Y, e.TZ)
				for i := 0; i < 360; i++ {
					Step(in, in, &b, Keys{Fwd: 1, Run: true})
				}
				if _, ok := onFloor(b.X, b.Y, b.Z); ok && math.Abs(b.Z-e.TZ) < 400 {
					far = math.Max(far, math.Hypot(b.X-e.TX, b.Y-e.TY))
				}
			}
			if far < 600 {
				t.Errorf("from the way in from zone %d no run gets further than %.0f into the city", e.SrcZone, far)
			}
		}
		if e.SrcZone == jordheim {
			outs++
			if f, ok := onFloor(e.X, e.Y, e.Z); !ok {
				t.Errorf("the way out to zone %d at (%.0f, %.0f, %.0f) is not on the floor (%.0f)", e.DstZone, e.X, e.Y, e.Z, f)
			}
			if info := cat.Zones[e.DstZone]; info == nil || !info.Converted {
				t.Errorf("the way out leads to zone %d, which is not converted", e.DstZone)
			}
		}
	}
	if ins == 0 || outs == 0 {
		t.Fatalf("Jordheim has %d ways in and %d ways out", ins, outs)
	}
	spawns, err := cat.SpawnsIn(jordheim)
	if err != nil {
		t.Fatal(err)
	}
	served := 0
	rng := rand.New(rand.NewSource(1))
	for _, s := range spawns {
		if _, later := importer.NotClassicStock[s.ItemsList]; later {
			if k := newNPC(s, cat, rng).Kind; k != KindNotClassic {
				t.Errorf("%s sells the %s list, a later server's shop, and is a %q", s.Name, s.ItemsList, k)
			}
		}
		if npcKind(s.ClassType) == "" || npcKind(s.ClassType) == KindNotClassic {
			continue
		}
		served++
		if _, ok := onFloor(s.X, s.Y, s.Z); !ok {
			t.Errorf("%s (%s) stands off the floor at (%.0f, %.0f, %.0f)", s.Name, s.ClassType, s.X, s.Y, s.Z)
		}
	}
	if served < 50 {
		t.Errorf("only %d townspeople in Jordheim offer anything", served)
	}
	if !hasBind(cat, jordheim, 2) {
		t.Error("Jordheim has no bind point for Midgard")
	}
}

func hasBind(cat *Catalog, zone, realm int) bool {
	for _, b := range cat.Binds {
		if b.Zone == zone && (b.Realm == 0 || b.Realm == realm) {
			return true
		}
	}
	return false
}
