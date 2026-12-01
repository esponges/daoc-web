package world

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
)

// Interior is a city or dungeon: no heightmap, a floor found in the geometry
// and walls made of it. It is the server's twin of web/interior.js.
type Interior struct {
	col       *Collision
	min, max  [3]float64
	Entrances [][2][3]float64 // each exit's box, min then max
	Landings  []Landing       // where the ways in whose arrival is stuck set the player instead
	aligned   bool            // the manifest records an alignment to the world store
}

// Landing replaces a way in's arrival (From, as the world store gives it)
// with a place the interior is open from (To). interiorconv writes them.
type Landing struct {
	From [3]float64 `json:"from"`
	To   [3]float64 `json:"to"`
}

type interiorManifest struct {
	Zone   int    `json:"zone"`
	Name   string `json:"name"`
	Kind   string `json:"kind"`
	Bounds struct {
		Min [3]float64 `json:"min"`
		Max [3]float64 `json:"max"`
	} `json:"bounds"`
	Entrances []struct {
		Min [3]float64 `json:"min"`
		Max [3]float64 `json:"max"`
	} `json:"entrances"`
	Landings []Landing        `json:"landings"`
	Aligned  *json.RawMessage `json:"aligned"`
}

// LoadInterior reads a city or dungeon from web/data/zoneN.
func LoadInterior(webData string, zone int) (*Interior, string, error) {
	b, err := os.ReadFile(filepath.Join(zoneDir(webData, zone), "zone.json"))
	if err != nil {
		return nil, "", fmt.Errorf("zone %d is not converted: %w", zone, err)
	}
	var m interiorManifest
	if err := json.Unmarshal(b, &m); err != nil {
		return nil, "", err
	}
	if m.Kind == "" {
		return nil, m.Name, fmt.Errorf("zone %d is outdoors", zone)
	}
	col, err := LoadInteriorGeometry(webData, zone, [2][3]float64{m.Bounds.Min, m.Bounds.Max})
	if err != nil {
		return nil, "", err
	}
	in := &Interior{col: col, min: m.Bounds.Min, max: m.Bounds.Max, Landings: m.Landings, aligned: m.Aligned != nil}
	for _, e := range m.Entrances {
		in.Entrances = append(in.Entrances, [2][3]float64{e.Min, e.Max})
	}
	return in, m.Name, nil
}

// GroundAt is the floor under (x, y) a step above z or lower; with no floor
// there it stays at z, as the viewer does.
func (in *Interior) GroundAt(x, y, z float64) float64 {
	if f, ok := in.col.FloorBelow(x, y, z); ok {
		return f
	}
	return z
}

func (*Interior) IsWet(x, y float64) bool { return false }

// WaterAt: there is no water indoors.
func (*Interior) WaterAt(x, y float64) (float64, bool) { return 0, false }

func (in *Interior) Clamp(x, y float64) (float64, float64) {
	return math.Max(in.min[0], math.Min(in.max[0], x)), math.Max(in.min[1], math.Min(in.max[1], y))
}

func (in *Interior) Extent() float64 { return math.Max(in.max[0], in.max[1]) }

// MaxDrop is the furthest a creature steps down in one move: a ledge any
// higher is a wall to it, so it keeps to its storey.
const MaxDrop = 110.0

// MaxFall is the deepest drop a player walks off indoors, to fall and land
// on the floor below (the falling rule prices the landing). A void, with no
// floor within it, is as solid as a wall: a hole in the converted geometry
// does not drop a player under the world. Provisional.
const MaxFall = 1000.0

// walkable reports whether there is floor to stand on at (x, y), no more than
// drop below z.
func (in *Interior) walkable(x, y, z, drop float64) bool {
	f, ok := in.col.FloorBelow(x, y, z)
	return ok && z-f <= drop
}

// Slide keeps a player out of the walls and the voids: where the move would
// leave all floor it slides along the edge or stops. Off a ledge with a
// floor below they fall.
func (in *Interior) Slide(x0, y0, x1, y1, z float64) (float64, float64) {
	return in.slide(x0, y0, x1, y1, z, MaxFall)
}

// SlideKeep is Slide for a creature: a ledge is a wall too.
func (in *Interior) SlideKeep(x0, y0, x1, y1, z float64) (float64, float64) {
	return in.slide(x0, y0, x1, y1, z, MaxDrop)
}

func (in *Interior) slide(x0, y0, x1, y1, z, drop float64) (float64, float64) {
	nx, ny := in.col.Slide(x0, y0, x1, y1, z)
	if !in.walkable(x0, y0, z, drop) {
		return nx, ny // already off the floor: let them find their way back
	}
	if in.walkable(nx, ny, z, drop) {
		return nx, ny
	}
	// Along one axis only, and that held off the walls too.
	for _, to := range [2][2]float64{{nx, y0}, {x0, ny}} {
		if ax, ay := in.col.Slide(x0, y0, to[0], to[1], z); in.walkable(ax, ay, z, drop) {
			return ax, ay
		}
	}
	return x0, y0
}

// HasFloor reports whether the interior's geometry gave any floor at all.
func (in *Interior) HasFloor() bool { return in.col != nil && in.col.hasFloor }

// SpawnAt finds a place to stand at the first entrance: on the floor under
// the box's middle, or the nearest floor around it, searched in rings.
func (in *Interior) SpawnAt() (x, y, z float64, ok bool) {
	if len(in.Entrances) == 0 {
		return 0, 0, 0, false
	}
	box := in.Entrances[0]
	cx, cy := (box[0][0]+box[1][0])/2, (box[0][1]+box[1][1])/2
	from := box[0][2] + 100
	for r := 0.0; r <= 600; r += 40 {
		steps := 1
		if r > 0 {
			steps = int(math.Ceil(2 * math.Pi * r / 40))
		}
		for k := 0; k < steps; k++ {
			a := float64(k) / float64(steps) * 2 * math.Pi
			px, py := cx+math.Cos(a)*r, cy+math.Sin(a)*r
			if f, found := in.col.FloorBelow(px, py, from); found {
				return px, py, f, true
			}
		}
	}
	return cx, cy, box[0][2], false
}

// settleReach and settleRise are how far Settle looks for a floor: across
// the ground and up or down.
const settleReach, settleRise = 2000.0, 600.0

// Settle finds where a character placed at (x, y, z) stands: on the floor
// within a step of z there, or else on the nearest floor within settleReach
// and settleRise of it, nearest on the ground first and then in height. A
// way in whose arrival lies where the layout left a piece out (Trollheim's
// and Tuscaran Glacier's, measured 2026-11-29) would otherwise leave the
// character in a void. moved is false when no floor is near at all.
func (in *Interior) Settle(x, y, z float64) (nx, ny, nz float64, moved, ok bool) {
	if f, found := in.col.FloorBelow(x, y, z+40); found && math.Abs(f-z) < 60 {
		return x, y, f, false, true
	}
	for r := 25.0; r <= settleReach; r += 25 {
		steps := int(math.Ceil(2 * math.Pi * r / 25))
		bestDZ := math.Inf(1)
		for k := 0; k < steps; k++ {
			a := float64(k) / float64(steps) * 2 * math.Pi
			px, py := x+math.Cos(a)*r, y+math.Sin(a)*r
			for dz := -settleRise; dz <= settleRise; dz += 50 {
				if f, found := in.col.FloorBelow(px, py, z+dz+40); found && math.Abs(f-(z+dz)) < 30 && math.Abs(f-z) < bestDZ {
					nx, ny, nz, bestDZ = px, py, f, math.Abs(f-z)
				}
			}
		}
		if bestDZ < math.Inf(1) {
			return nx, ny, nz, true, true
		}
	}
	return x, y, z, false, false
}

// exitReach is how near an exit's trigger a floor must be for a walker to
// set it off (exitAt answers within 400).
const exitReach = 300.0

// floorWithin reports whether a floor within 60 units of height z lies
// under (x, y) or within r of it.
func (in *Interior) floorWithin(x, y, z, r float64) bool {
	for d := 0.0; d <= r; d += 25 {
		steps := 1
		if d > 0 {
			steps = int(math.Ceil(2 * math.Pi * d / 25))
		}
		for k := 0; k < steps; k++ {
			a := float64(k) / float64(steps) * 2 * math.Pi
			if f, ok := in.col.FloorBelow(x+d*math.Cos(a), y+d*math.Sin(a), z+40); ok && math.Abs(f-z) < 60 {
				return true
			}
		}
	}
	return false
}

// spawnRise is how far above or below its imported height a creature's
// floor may be.
const spawnRise = 60.0

// FloorNearest is the floor under (x, y) nearest height z, no more than
// spawnRise above or below it, and whether there is one. A creature is set
// there: not on a storey above or below its own.
func (in *Interior) FloorNearest(x, y, z float64) (float64, bool) {
	best, found := 0.0, false
	// the highest floor up to a step over z, then the highest under that
	for from := z + spawnRise - StepHeight; ; {
		f, ok := in.col.FloorBelow(x, y, from)
		if !ok || f < z-spawnRise {
			break
		}
		if !found || math.Abs(f-z) < math.Abs(best-z) {
			best, found = f, true
		}
		from = f - StepHeight - 1
	}
	return best, found
}

// Arrive is where a character placed at (x, y, z) stands: at the landing
// recorded for that arrival, else on the floor there or the nearest one
// (Settle). moved is false when they stand where they were placed.
func (in *Interior) Arrive(x, y, z float64) (nx, ny, nz float64, moved bool) {
	for _, l := range in.Landings {
		if math.Hypot(l.From[0]-x, l.From[1]-y) < 5 && math.Abs(l.From[2]-z) < 50 {
			return l.To[0], l.To[1], l.To[2], true
		}
	}
	nx, ny, nz, moved, _ = in.Settle(x, y, z)
	return
}

// PlaceExit is where the server keeps an exit out of this interior: where
// the world store puts it when a floor is near, else at the landing of the
// way in from the same zone, so whoever came in that way can leave, else
// on the nearest floor.
func (in *Interior) PlaceExit(e Exit, arrivals []Exit) (Exit, bool) {
	if in.col == nil || in.floorWithin(e.X, e.Y, e.Z, exitReach) {
		return e, false
	}
	for _, a := range arrivals {
		if a.SrcZone != e.DstZone {
			continue
		}
		if x, y, z, moved := in.Arrive(a.TX, a.TY, a.TZ); moved {
			e.X, e.Y, e.Z = x, y, z
			return e, true
		}
	}
	if x, y, z, moved, ok := in.Settle(e.X, e.Y, e.Z); ok && moved {
		e.X, e.Y, e.Z = x, y, z
		return e, true
	}
	return e, false
}

// Sees is Collision.Sees over the interior's geometry.
func (in *Interior) Sees(a, b [3]float64) bool { return in.col.Sees(a, b) }
