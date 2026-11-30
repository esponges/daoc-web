package world

import (
	"fmt"
	"math"
	"math/rand"
	"sort"
	"strings"
	"unicode"

	"daocweb/internal/importer"
)

// The town census: Midgard's towns, found from the world store, and whether
// each is ready to play (openspec town-readiness).

// midgardRegions are Midgard's regions as of 1.65: the mainland, Jordheim
// and the Shrouded Isles.
var midgardRegions = map[int]bool{100: true, 101: true, 151: true}

const (
	townLink     = 2000.0 // service NPCs and bind points this close are one town
	townServices = 5      // a cluster with this many services and no bind point is a town
	townNameNear = 3000.0 // a horse route's end this near names the town
	serviceReach = 200.0  // a service NPC stands within this of a place a player reaches
	serviceRise  = 150.0  // and within this of it in height
)

// serviceKinds are the NPC kinds that make a town: what a player comes for.
var serviceKinds = map[string]bool{KindMerchant: true, KindTrainer: true, KindHealer: true, KindSmith: true,
	KindVault: true, KindCraftMaster: true, KindStable: true}

// Town is one Midgard town and its readiness.
type Town struct {
	Name     string   `json:"name"`
	Zone     int      `json:"zone"`
	ZoneName string   `json:"zoneName"`
	Services int      `json:"services"`
	Binds    int      `json:"binds"`
	Ready    bool     `json:"ready"`
	Reasons  []string `json:"reasons,omitempty"`
	x, y     float64
}

type townPoint struct {
	x, y, z float64
	sp      *Spawn // nil for a bind point
	bind    bool
}

// MidgardTowns finds Midgard's towns and checks each. webData is the
// converted data the towns' grounds are read from.
func MidgardTowns(cat *Catalog, webData string) ([]Town, error) {
	cat.SceneryBinds(webData)
	var zones []int
	for id, z := range cat.Zones {
		if midgardRegions[z.Region] && z.Converted {
			zones = append(zones, id)
		}
	}
	sort.Ints(zones)
	names := routeEnds(cat)
	rng := rand.New(rand.NewSource(1))
	var towns []Town
	for _, zone := range zones {
		spawns, err := cat.SpawnsIn(zone)
		if err != nil {
			return nil, err
		}
		var pts []townPoint
		for i := range spawns {
			s := &spawns[i]
			if s.Realm != 2 {
				continue
			}
			if k := npcKind(s.ClassType); serviceKinds[k] {
				pts = append(pts, townPoint{x: s.X, y: s.Y, z: s.Z, sp: s})
			}
		}
		for _, b := range cat.Binds {
			if b.Zone == zone && (b.Realm == 0 || b.Realm == 2) {
				pts = append(pts, townPoint{x: b.X, y: b.Y, z: b.Z, bind: true})
			}
		}
		groups := clusters(pts)
		if len(groups) == 0 {
			continue
		}
		g, mv := groundFor(webData, zone)
		stones := sceneryStones(webData, zone)
		for _, grp := range groups {
			t := Town{Zone: zone, ZoneName: cat.Zones[zone].Name}
			var sx, sy float64
			for _, p := range grp {
				sx, sy = sx+p.x, sy+p.y
				if p.bind {
					t.Binds++
				} else {
					t.Services++
				}
			}
			t.x, t.y = sx/float64(len(grp)), sy/float64(len(grp))
			if t.Binds == 0 && t.Services < townServices && zone != 120 {
				continue
			}
			t.Name = townName(zone, t, names)
			t.Reasons = checkTown(cat, g, mv, zone, grp, t, stones, rng)
			t.Ready = len(t.Reasons) == 0
			towns = append(towns, t)
		}
	}
	return towns, nil
}

// clusters joins points within townLink of one another.
func clusters(pts []townPoint) [][]townPoint {
	parent := make([]int, len(pts))
	for i := range parent {
		parent[i] = i
	}
	var find func(int) int
	find = func(i int) int {
		for parent[i] != i {
			parent[i] = parent[parent[i]]
			i = parent[i]
		}
		return i
	}
	for i := range pts {
		for j := i + 1; j < len(pts); j++ {
			if math.Hypot(pts[i].x-pts[j].x, pts[i].y-pts[j].y) <= townLink {
				parent[find(i)] = find(j)
			}
		}
	}
	byRoot := map[int][]townPoint{}
	var roots []int
	for i, p := range pts {
		r := find(i)
		if byRoot[r] == nil {
			roots = append(roots, r)
		}
		byRoot[r] = append(byRoot[r], p)
	}
	out := make([][]townPoint, 0, len(roots))
	for _, r := range roots {
		out = append(out, byRoot[r])
	}
	return out
}

type routeEnd struct {
	zone int
	x, y float64
	name string
}

// routeEnds are the named ends of the horse routes: a route HS_From_To starts
// at From's stable and ends at To's.
func routeEnds(cat *Catalog) []routeEnd {
	var out []routeEnd
	for _, r := range cat.Routes {
		parts := strings.Split(r.Path, "_")
		if len(parts) != 3 || len(r.Points) == 0 {
			continue
		}
		a, b := r.Points[0], r.Points[len(r.Points)-1]
		out = append(out, routeEnd{a.Zone, a.X, a.Y, spaced(parts[1])}, routeEnd{b.Zone, b.X, b.Y, spaced(parts[2])})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].name < out[j].name })
	return out
}

// spaced puts spaces into a CamelCase name: FortAtla is Fort Atla.
func spaced(s string) string {
	var b strings.Builder
	for i, r := range s {
		if i > 0 && unicode.IsUpper(r) {
			b.WriteByte(' ')
		}
		b.WriteRune(r)
	}
	return b.String()
}

func townName(zone int, t Town, ends []routeEnd) string {
	if zone == 120 {
		return "Jordheim"
	}
	best, name := townNameNear, ""
	for _, e := range ends {
		if e.zone == zone {
			if d := math.Hypot(e.x-t.x, e.y-t.y); d < best {
				best, name = d, e.name
			}
		}
	}
	if name != "" {
		return name
	}
	return fmt.Sprintf("%s (%.0f, %.0f)", t.ZoneName, t.x, t.y)
}

// groundFor loads a zone's ground and mover as the server does.
func groundFor(webData string, zone int) (Ground, Mover) {
	if tr, _, err := LoadTerrain(webData, zone); err == nil {
		c := LoadOutdoorCollision(webData, zone, 65536)
		if c == nil {
			return tr, nil
		}
		tr.SetFloors(c)
		return tr, c
	}
	if in, _, err := LoadInterior(webData, zone); err == nil {
		return in, in
	}
	return nil, nil
}

// checkTown says what keeps a town from being ready; nothing when it is.
// stones are the zone's scenery bindstones.
func checkTown(cat *Catalog, g Ground, mv Mover, zone int, grp []townPoint, t Town, stones [][3]float64, rng *rand.Rand) []string {
	var why []string
	if g == nil {
		return []string{"its zone is not converted"}
	}
	// A bind point is asked for only where the game places a stone. A city's
	// clerk keeps one, and is a bind point already.
	if t.Binds == 0 && stoneBeside(stones, grp) {
		why = append(why, "no bind point")
	}
	in, indoors := g.(*Interior)
	for _, p := range grp {
		if p.sp == nil {
			continue
		}
		if _, later := importer.NotClassicStock[p.sp.ItemsList]; later {
			if newNPC(*p.sp, cat, rng).Kind != KindNotClassic {
				why = append(why, p.sp.Name+" sells a later server's stock")
			}
		}
	}
	if off := outOfReach(g, mv, grp); off > 0 {
		why = append(why, fmt.Sprintf("%d services out of reach", off)) // counted, not named: the names are the data's
	}
	if indoors {
		why = append(why, interiorWaysIn(cat, in, zone)...)
	} else if !openOutdoors(g, mv, grp) {
		why = append(why, "walled in: no walk from it gets 600 units away")
	}
	return why
}

// interiorWaysIn checks every way into an interior: the player lands on a
// floor, the place is open before them, and some way out is within a walk.
func interiorWaysIn(cat *Catalog, in *Interior, zone int) []string {
	var why []string
	arrivals := cat.ExitsInto(zone)
	var exits []Exit
	for _, e := range cat.Exits {
		if e.SrcZone == zone {
			e, _ = in.PlaceExit(e, arrivals)
			exits = append(exits, e)
		}
	}
	if len(arrivals) == 0 {
		return []string{"no way in"}
	}
	for _, e := range arrivals {
		x, y, z, _ := in.Arrive(e.TX, e.TY, e.TZ)
		walked := in.Walk(x, y, z, 8000, 0)
		far, out := 0.0, len(exits) == 0
		for _, p := range walked {
			far = math.Max(far, math.Hypot(p[0]-x, p[1]-y))
			for _, o := range exits {
				out = out || math.Hypot(p[0]-o.X, p[1]-o.Y) < 350 && math.Abs(p[2]-o.Z) < 400
			}
		}
		if far < OpenReach {
			why = append(why, fmt.Sprintf("the way in from zone %d opens only %.0f", e.SrcZone, far))
		}
		if !out {
			why = append(why, fmt.Sprintf("from the way in from zone %d no way out is within a walk", e.SrcZone))
		}
	}
	return why
}

// stoneBeside says whether a scenery bindstone stands within townLink of
// any of a town's points.
func stoneBeside(stones [][3]float64, grp []townPoint) bool {
	for _, s := range stones {
		for _, p := range grp {
			if math.Hypot(p.x-s[0], p.y-s[1]) <= townLink {
				return true
			}
		}
	}
	return false
}

// townStart is where a walk of a town begins: its bind point, else its
// first service, set where the server would set a player placed there.
func townStart(g Ground, mv Mover, grp []townPoint) (x, y, z float64) {
	from := grp[0]
	for _, p := range grp {
		if p.bind {
			from = p
			break
		}
	}
	if in, ok := g.(*Interior); ok {
		x, y, z, _ = in.Arrive(from.x, from.y, from.z)
		return x, y, z
	}
	x, y, z, _ = unstick(g, mv, from.x, from.y, from.z)
	return x, y, g.GroundAt(x, y, z)
}

// standsAt is where the server stands an NPC: on the ground or deck under
// it outdoors, on the floor nearest its own height indoors.
func standsAt(g Ground, x, y, z float64) float64 {
	if in, ok := g.(*Interior); ok {
		if f, found := in.FloorNearest(x, y, z); found {
			return f
		}
		return z
	}
	return g.GroundAt(x, y, z)
}

// outOfReach counts a town's services that stand more than serviceReach
// from every place a walk from the town's start takes in.
func outOfReach(g Ground, mv Mover, grp []townPoint) int {
	x, y, z := townStart(g, mv, grp)
	var targets [][3]float64
	for _, p := range grp {
		if p.sp != nil {
			targets = append(targets, [3]float64{p.x, p.y, standsAt(g, p.x, p.y, p.z)})
		}
	}
	stands := func(_, _, _ float64) bool { return true }
	if in, ok := g.(*Interior); ok {
		stands = func(x, y, z float64) bool {
			_, floor := in.col.FloorBelow(x, y, z)
			return floor
		}
	}
	off := 0
	for _, got := range townReach(g, mv, x, y, z, targets, stands) {
		if !got {
			off++
		}
	}
	return off
}

// openOutdoors says whether a walker from the town's start gets OpenReach
// away over dry ground; from a stone that stands in water, by swimming too.
func openOutdoors(g Ground, mv Mover, grp []townPoint) bool {
	x, y, z := townStart(g, mv, grp)
	dry := func(x, y, _ float64) bool { return !g.IsWet(x, y) }
	if g.IsWet(x, y) {
		dry = anywhere
	}
	return free(g, mv, x, y, z, OpenReach, dry, map[walkKey]bool{})
}

// MidgardInteriors is Midgard's capital and its dungeons.
var MidgardInteriors = []int{120, 125, 126, 127, 128, 129, 149, 150, 160, 161, 188, 189, 226}

// InteriorCreatures is how many of an interior's spawns stand on a floor at
// their own height, the rest keeping their imported height.
type InteriorCreatures struct {
	Zone    int    `json:"zone"`
	Name    string `json:"name"`
	Spawns  int    `json:"spawns"`
	OnFloor int    `json:"onFloor"`
	Aligned bool   `json:"aligned"`
}

// MidgardInteriorCreatures counts, for each converted Midgard interior, the
// spawns with a floor within 60 of their height.
func MidgardInteriorCreatures(cat *Catalog, webData string) ([]InteriorCreatures, error) {
	var out []InteriorCreatures
	for _, zone := range MidgardInteriors {
		in, _, err := LoadInterior(webData, zone)
		if err != nil {
			continue
		}
		spawns, err := cat.SpawnsIn(zone)
		if err != nil {
			return nil, err
		}
		r := InteriorCreatures{Zone: zone, Name: cat.Zones[zone].Name, Spawns: len(spawns), Aligned: in.aligned}
		for _, s := range spawns {
			if _, ok := in.FloorNearest(s.X, s.Y, s.Z); ok {
				r.OnFloor++
			}
		}
		out = append(out, r)
	}
	return out, nil
}
