package world

import "math"

// Landings. A way into a city or dungeon sets the player where the world
// store says; where the converted geometry has a pit, a scrap of floor or
// no floor there (the layout's missing pieces, or pieces that do not quite
// agree), the player would be stuck. Measured 2026-11-29 after alignment:
// Cursed Tomb's and Nisse's Lair's arrivals each let a walker get about 300
// units, Trollheim's 195. interiorconv records, for each such way in, a
// landing: the nearest floor from which a walker gets well into the place.

// OpenReach is how far a walker must get from a landing for the place to be
// open before them.
const OpenReach = 600.0

// floodCell is the grid a walk flood keeps one place per cell of.
const floodCell = 50.0

// Walk floods the floor from (x, y, z) as a player walks it: each step a
// few units a tick, sliding on walls, stopping at voids, stepping off
// ledges and landing. It returns the places reached, one per 50-unit cell,
// stopping at max places or once a place lies stop units away (0: never).
func (in *Interior) Walk(x, y, z float64, max int, stop float64) [][3]float64 {
	return walkFlood(in, in, x, y, z, max, stop, func(x, y, z float64) bool {
		_, ok := in.col.FloorBelow(x, y, z)
		return ok
	})
}

// walkFlood is Walk over any ground and mover; stands says whether a place
// reached is one to go on from.
func walkFlood(g Ground, mv Mover, x, y, z float64, max int, stop float64, stands func(x, y, z float64) bool) [][3]float64 {
	type key struct{ i, j int }
	start := [3]float64{x, y, g.GroundAt(x, y, z)}
	seen := map[key]bool{{0, 0}: true}
	queue := [][3]float64{start}
	out := [][3]float64{start}
	for len(queue) > 0 && len(out) < max {
		n := queue[0]
		queue = queue[1:]
		for _, d := range [][2]float64{{floodCell, 0}, {-floodCell, 0}, {0, floodCell}, {0, -floodCell}} {
			b := Body{X: n[0], Y: n[1], Z: n[2], Yaw: math.Atan2(d[0], -d[1])}
			for i := 0; i < 16 && math.Hypot(b.X-n[0], b.Y-n[1]) < floodCell; i++ {
				Step(g, mv, &b, Keys{Fwd: 1, Run: true})
			}
			for i := 0; i < 120 && b.Air; i++ { // let a fall finish
				Step(g, mv, &b, Keys{})
			}
			if math.Hypot(b.X-n[0], b.Y-n[1]) < floodCell/2 {
				continue // a wall or a void
			}
			k := key{int(math.Round((b.X - x) / floodCell)), int(math.Round((b.Y - y) / floodCell))}
			if seen[k] {
				continue
			}
			if !stands(b.X, b.Y, b.Z) {
				continue
			}
			seen[k] = true
			p := [3]float64{b.X, b.Y, b.Z}
			queue = append(queue, p)
			out = append(out, p)
			if stop > 0 && math.Hypot(p[0]-x, p[1]-y) >= stop {
				return out
			}
		}
	}
	return out
}

// open says whether a walker from (x, y, z) gets OpenReach away.
func (in *Interior) open(x, y, z float64) bool {
	for _, p := range in.Walk(x, y, z, 4000, OpenReach) {
		if math.Hypot(p[0]-x, p[1]-y) >= OpenReach {
			return true
		}
	}
	return false
}

// landingReach is how far from an arrival a landing is sought.
const landingReach = 2500.0

// Landing is where a player arriving at (x, y, z) should stand: there, on
// its floor, when the place is open from it; else the nearest floor, within
// landingReach on the ground and settleRise in height, from which it is.
// ok is false when there is none.
func (in *Interior) Landing(x, y, z float64) (lx, ly, lz float64, ok bool) {
	if sx, sy, sz, _, found := in.Settle(x, y, z); found && in.open(sx, sy, sz) {
		return sx, sy, sz, true
	}
	tried := map[[3]int]bool{}
	for r := floodCell; r <= landingReach; r += floodCell {
		steps := int(math.Ceil(2 * math.Pi * r / floodCell))
		best, bestZ := [3]float64{}, math.Inf(1)
		for k := 0; k < steps; k++ {
			a := float64(k) / float64(steps) * 2 * math.Pi
			px, py := x+math.Cos(a)*r, y+math.Sin(a)*r
			for dz := -settleRise; dz <= settleRise; dz += 100 {
				f, found := in.col.FloorBelow(px, py, z+dz+40)
				if !found || math.Abs(f-(z+dz)) > 50 {
					continue
				}
				key := [3]int{int(px / floodCell), int(py / floodCell), int(f / 50)}
				if tried[key] || math.Abs(f-z) >= bestZ {
					continue
				}
				tried[key] = true
				if in.open(px, py, f) {
					best, bestZ = [3]float64{px, py, f}, math.Abs(f-z)
				}
			}
		}
		if bestZ < math.Inf(1) {
			return best[0], best[1], best[2], true
		}
	}
	return x, y, z, false
}
