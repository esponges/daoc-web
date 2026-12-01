package world

import (
	"container/heap"
	"math"
)

// The finer walk, used by the town census and to tell whether a player is
// boxed in: it answers whether a place can be walked to or from, so it must
// not miss a way that is there. The flood the landings use (walkFlood)
// steps along the axes and keeps the first place it finds in each 50-unit
// cell; that place can be one against a door's frame, from which no step
// goes through, and a house set at 45 degrees or the stairs from Jordheim's
// clerk are then missed (measured 2026-11-30). This one steps eight ways,
// keeps places half as far apart and one for each storey.

const (
	walkWays   = 8
	townStep   = 50.0   // how far one step of the walk goes
	townCell   = 25.0   // one place is kept for each cell this wide
	townStorey = 120.0  // and for each this much of height
	townCells  = 150000 // how many places a walk of a town may take in
)

type walkKey struct{ i, j, k int }

func walkKeyOf(x, y, z float64) walkKey {
	return walkKey{int(math.Floor(x / townCell)), int(math.Floor(y / townCell)), int(math.Floor(z / townStorey))}
}

// walkOne is one step of the walk from a place, in the k-th of walkWays
// directions, and whether it gets anywhere: not against a wall or a void.
func walkOne(g Ground, mv Mover, n [3]float64, k int) ([3]float64, bool) {
	a := float64(k) / walkWays * 2 * math.Pi
	b := Body{X: n[0], Y: n[1], Z: n[2], Yaw: math.Atan2(math.Cos(a), -math.Sin(a))}
	for i := 0; i < 16 && math.Hypot(b.X-n[0], b.Y-n[1]) < townStep; i++ {
		Step(g, mv, &b, Keys{Fwd: 1, Run: true})
	}
	for i := 0; i < 120 && b.Air; i++ { // let a fall finish
		Step(g, mv, &b, Keys{})
	}
	return [3]float64{b.X, b.Y, b.Z}, math.Hypot(b.X-n[0], b.Y-n[1]) >= townCell/2
}

// townReach says which of the targets, each [x, y, z], a walk from
// (x, y, z) comes within serviceReach of, about level with it; it goes on
// until it has them all or has nowhere left. stands says whether a place
// reached is one to go on from. It goes on from the place nearest a target
// still to be had: spreading evenly, a walk of open country used up its
// places before it got across Aegirhamn.
func townReach(g Ground, mv Mover, x, y, z float64, targets [][3]float64, stands func(x, y, z float64) bool) []bool {
	got := make([]bool, len(targets))
	left := len(targets)
	// mark notes what a place has reached, and how near it is to the
	// nearest target still wanted.
	mark := func(p [3]float64) (near float64) {
		near = math.Inf(1)
		for i, t := range targets {
			if got[i] {
				continue
			}
			d := math.Hypot(p[0]-t[0], p[1]-t[1])
			if d <= serviceReach && math.Abs(p[2]-t[2]) <= serviceRise {
				got[i] = true
				left--
				continue
			}
			near = math.Min(near, d)
		}
		return near
	}
	start := [3]float64{x, y, g.GroundAt(x, y, z)}
	seen := map[walkKey]bool{walkKeyOf(start[0], start[1], start[2]): true}
	q := &walkQueue{{start, -mark(start)}}
	for q.Len() > 0 && left > 0 && len(seen) < townCells {
		n := heap.Pop(q).(walkPlace)
		for k := 0; k < walkWays; k++ {
			p, moved := walkOne(g, mv, n.p, k)
			key := walkKeyOf(p[0], p[1], p[2])
			if !moved || seen[key] || !stands(p[0], p[1], p[2]) {
				continue
			}
			seen[key] = true
			heap.Push(q, walkPlace{p, -mark(p)})
		}
	}
	return got
}
