package world

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"testing"
)

// midgardInteriors is Midgard's capital and its dungeons (the list
// cmd/census checks, Jordheim and the twelve dungeons).
var midgardInteriors = MidgardInteriors

const (
	testWorldDB = "../../../server/data/world.db"
	testWebData = "../../../web/data"
)

// realWorld opens the world store, or skips.
func realWorld(t *testing.T) *Catalog {
	t.Helper()
	cat, err := LoadCatalog(filepath.FromSlash(testWorldDB))
	if err != nil {
		t.Skip("no world store: run go run ./cmd/dbimport")
	}
	t.Cleanup(cat.CloseDB)
	return cat
}

// alignedInterior loads a converted interior, or says why it cannot be
// used: not converted (skip) or not aligned to the world (fail, with the fix).
func alignedInterior(t *testing.T, zone int) (*Interior, bool) {
	t.Helper()
	web := filepath.FromSlash(testWebData)
	in, _, err := LoadInterior(web, zone)
	if err != nil {
		t.Logf("zone %d not converted: %v", zone, err)
		return nil, false
	}
	b, _ := os.ReadFile(filepath.Join(web, fmt.Sprintf("zone%03d", zone), "zone.json"))
	var m struct {
		Aligned *json.RawMessage `json:"aligned"`
	}
	json.Unmarshal(b, &m)
	if m.Aligned == nil {
		t.Errorf("zone %d is not aligned to the world store: run go run ./cmd/interiorconv -align -zone %d", zone, zone)
		return nil, false
	}
	return in, true
}

// Every way into a Midgard interior sets the character on its floor, at the
// arrival or at the landing recorded for it, with the place open before
// them and a way out within a walk; every way out, as the server places it,
// stands on the floor and leads to a converted zone, where the arrival
// stands on the ground.
func TestMidgardInteriorWays(t *testing.T) {
	cat := realWorld(t)
	web := filepath.FromSlash(testWebData)
	grounds := map[int]Ground{}
	groundOf := func(zone int) Ground {
		if g, ok := grounds[zone]; ok {
			return g
		}
		var g Ground
		if tr, _, err := LoadTerrain(web, zone); err == nil {
			if c := LoadOutdoorCollision(web, zone, 65536); c != nil {
				tr.SetFloors(c)
			}
			g = tr
		} else if in, _, err := LoadInterior(web, zone); err == nil {
			g = in
		}
		grounds[zone] = g
		return g
	}
	for _, zone := range midgardInteriors {
		in, ok := alignedInterior(t, zone)
		if !ok {
			continue
		}
		name := cat.Zones[zone].Name
		arrivals := cat.ExitsInto(zone)
		var exits []Exit
		for _, e := range cat.Exits {
			if e.SrcZone == zone {
				e, _ = in.PlaceExit(e, arrivals)
				exits = append(exits, e)
			}
		}
		for _, e := range arrivals {
			x, y, z, moved := in.Arrive(e.TX, e.TY, e.TZ)
			if moved {
				t.Logf("%s: the way in from zone %d lands %.0f away, %.0f higher", name, e.SrcZone, math.Hypot(x-e.TX, y-e.TY), z-e.TZ)
			}
			if !in.floorWithin(x, y, z, 0) {
				t.Errorf("%s: the way in from zone %d sets the player at (%.0f, %.0f, %.0f), off the floor", name, e.SrcZone, x, y, z)
				continue
			}
			walked := in.Walk(x, y, z, 8000, 0)
			far := 0.0
			for _, p := range walked {
				far = math.Max(far, math.Hypot(p[0]-x, p[1]-y))
			}
			if far < OpenReach {
				t.Errorf("%s: from the way in from zone %d a walker gets no further than %.0f", name, e.SrcZone, far)
			}
			out := len(exits) == 0
			for _, o := range exits {
				for _, p := range walked {
					if math.Hypot(p[0]-o.X, p[1]-o.Y) < 350 && math.Abs(p[2]-o.Z) < 400 {
						out = true
						break
					}
				}
			}
			if !out {
				t.Errorf("%s: from the way in from zone %d no way out can be walked to (%d places reached)", name, e.SrcZone, len(walked))
			}
		}
		for _, e := range exits {
			if !in.floorWithin(e.X, e.Y, e.Z, exitReach) {
				t.Errorf("%s: the way out to zone %d at (%.0f, %.0f, %.0f) is not within reach of the floor", name, e.DstZone, e.X, e.Y, e.Z)
			}
			info := cat.Zones[e.DstZone]
			if info == nil || !info.Converted {
				t.Errorf("%s: the way out at (%.0f, %.0f) leads to zone %d, which is not converted", name, e.X, e.Y, e.DstZone)
				continue
			}
			g := groundOf(e.DstZone)
			if g == nil {
				t.Errorf("%s: the way out leads to zone %d, which has no converted data", name, e.DstZone)
				continue
			}
			// The server sets an arrival on the ground under it; one far above
			// or below the ground is in the wrong place.
			switch gz := g.GroundAt(e.TX, e.TY, e.TZ); {
			case math.Abs(gz-e.TZ) > 600:
				t.Errorf("%s: the way out to %s arrives at (%.0f, %.0f, %.0f), ground %.0f", name, info.Name, e.TX, e.TY, e.TZ, gz)
			case math.Abs(gz-e.TZ) > 60:
				t.Logf("%s: the way out to %s arrives %.0f above the ground and is set down on it", name, info.Name, e.TZ-gz)
			}
		}
	}
}
