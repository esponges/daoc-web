package world

import (
	"container/heap"
	"math"
)

// Outdoors a place can box a walker in: Svasud Faste's bind row lies inside
// a closed pocket of its keep's walls, 700 units across, from which nothing
// of the keep is reached (measured 2026-11-30). A player placed in such a
// place is stood outside it.

const (
	boxedReach   = 1000.0 // a walker not boxed in gets this far from where they stand
	boxedCells   = 4000   // or walks this many places without finding an end
	unstickRange = 600.0  // how far from the place a free one is sought
)

// unstick is where to stand a player placed at (x, y, z) outdoors: there,
// unless they are boxed in, and then the nearest place within unstickRange,
// about level with it, where they are not. moved is false when they stay.
func unstick(g Ground, mv Mover, x, y, z float64) (nx, ny, nz float64, moved bool) {
	if mv == nil {
		return x, y, z, false
	}
	gz := g.GroundAt(x, y, z)
	shut := map[walkKey]bool{} // places already found to be boxed in
	if free(g, mv, x, y, gz, boxedReach, anywhere, shut) {
		return x, y, z, false
	}
	for r := floodCell; r <= unstickRange; r += floodCell {
		for k := 0; k < 16; k++ {
			a := float64(k) / 16 * 2 * math.Pi
			px, py := x+math.Cos(a)*r, y+math.Sin(a)*r
			pz := g.GroundAt(px, py, gz)
			if math.Abs(pz-gz) <= 100 && !shut[walkKeyOf(px, py, pz)] && free(g, mv, px, py, pz, boxedReach, anywhere, shut) {
				return px, py, pz, true
			}
		}
	}
	return x, y, z, false
}

// walkQueue gives the places of a walk, the farthest from its start first.
type walkQueue []struct {
	p [3]float64
	d float64
}

func (q walkQueue) Len() int           { return len(q) }
func (q walkQueue) Less(i, j int) bool { return q[i].d > q[j].d }
func (q walkQueue) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *walkQueue) Push(v any) {
	*q = append(*q, v.(struct {
		p [3]float64
		d float64
	}))
}
func (q *walkQueue) Pop() any {
	old := *q
	v := old[len(old)-1]
	*q = old[:len(old)-1]
	return v
}

func anywhere(_, _, _ float64) bool { return true }

// free says whether a walk from (x, y, z) gets reach away, going on
// from the farthest place first over the places stands allows, or walks
// boxedCells places without finding an end. When not, the places it took in
// are added to shut.
func free(g Ground, mv Mover, x, y, z, reach float64, stands func(x, y, z float64) bool, shut map[walkKey]bool) bool {
	start := [3]float64{x, y, z}
	seen := map[walkKey]bool{walkKeyOf(x, y, z): true}
	q := &walkQueue{{start, 0}}
	for q.Len() > 0 {
		n := heap.Pop(q).(struct {
			p [3]float64
			d float64
		})
		for k := 0; k < walkWays; k++ {
			p, ok := walkOne(g, mv, n.p, k)
			if !ok || seen[walkKeyOf(p[0], p[1], p[2])] || !stands(p[0], p[1], p[2]) {
				continue
			}
			seen[walkKeyOf(p[0], p[1], p[2])] = true
			d := math.Hypot(p[0]-x, p[1]-y)
			if d >= reach || len(seen) >= boxedCells {
				return true
			}
			heap.Push(q, struct {
				p [3]float64
				d float64
			}{p, d})
		}
	}
	for k := range seen {
		shut[k] = true
	}
	return false
}

// unstickPlayer moves a player placed outdoors out of a place that boxes
// them in; see unstick.
func (z *Zone) unstickPlayer(p *Player) {
	if _, indoors := z.G.(*Interior); indoors {
		return
	}
	b := &p.Body
	if x, y, h, moved := unstick(z.G, z.Mv, b.X, b.Y, b.Z); moved {
		z.W.Log("%s was boxed in in zone %d at (%.0f, %.0f, %.0f); set at (%.0f, %.0f, %.0f)", p.Char.Name, z.ID, b.X, b.Y, b.Z, x, y, h)
		b.X, b.Y, b.Z = x, y, h
	}
}
