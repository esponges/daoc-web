package world

import "math"

// Aligning an interior to the world. interiorconv ties a city or dungeon's
// layout to zone coordinates from the install alone (internal/interior,
// fit.go), and that fit lands within a few hundred units: close enough to
// draw, not to play in. The world store says where the game itself had
// things stand: every townsperson and creature's feet, and every way in.
// Measured on 2026-11-29, Jordheim's install fit stood 8 of its 200
// townspeople on a floor and set all four of its arrivals over a hole or
// under the city; moved 350, -200, -110 it stands 175 and every arrival on
// the street. Every interior measured was off by its own amount, so each
// is aligned by its own points.

// alignTolerance is how near a floor a point's feet must be to count.
const alignTolerance = 25.0

// ArrivalWeight is how many spawns an arrival counts as. A way in is what a
// player meets first, and a dungeon's pieces do not all agree, so a shift
// that suits the creatures deep inside can miss the entrance; measured
// 2026-11-29, Spindelhalla's arrival lost reach to a spawns-only shift.
const ArrivalWeight = 10

// Alignment is how far to move an interior's geometry so the world's points
// stand on its floors, and how many do before and after, an arrival counting
// as ArrivalWeight points.
type Alignment struct {
	Shift         [3]float64 `json:"shift"`
	Before, After int
	Points        int
}

// Worth says whether the shift is worth taking: it stands clearly more of
// the points on a floor, by at least five and a tenth of them.
func (a Alignment) Worth() bool {
	return a.After >= a.Before+max(5, a.Points/10)
}

// onFloor counts the points whose feet are on a floor of c once the
// geometry is moved by g: a point p stands at p-g in the geometry's frame.
// Each point counts its weight.
func onFloor(c *Collision, pts []weighted, g [3]float64) int {
	n := 0
	for _, p := range pts {
		x, y, z := p.p[0]-g[0], p.p[1]-g[1], p.p[2]-g[2]
		if f, ok := c.FloorBelow(x, y, z+alignTolerance); ok && math.Abs(f-z) < alignTolerance {
			n += p.w
		}
	}
	return n
}

type weighted struct {
	p [3]float64
	w int
}

// AlignInterior finds the shift of the interior's geometry, within 800
// units on the ground and 400 in height, that stands the most points on a
// floor: coarsely over the whole range, then finely around the best,
// taking the middle of the shifts that tie.
func AlignInterior(in *Interior, spawns, arrivals [][3]float64) Alignment {
	var pts []weighted
	for _, p := range spawns {
		pts = append(pts, weighted{p, 1})
	}
	for _, p := range arrivals {
		pts = append(pts, weighted{p, ArrivalWeight})
	}
	a := Alignment{Points: len(spawns) + ArrivalWeight*len(arrivals)}
	if in == nil || in.col == nil || len(pts) == 0 {
		return a
	}
	c := in.col
	a.Before = onFloor(c, pts, [3]float64{})
	best, n := [3]float64{}, a.Before
	// The coarse steps are under twice the tolerance, so a point on a floor
	// at the true shift is on it at the nearest coarse one where the floor is
	// level and wider than a step.
	for dx := -800.0; dx <= 800; dx += 50 {
		for dy := -800.0; dy <= 800; dy += 50 {
			for dz := -400.0; dz <= 400; dz += 40 {
				if k := onFloor(c, pts, [3]float64{dx, dy, dz}); k > n {
					best, n = [3]float64{dx, dy, dz}, k
				}
			}
		}
	}
	var sum [3]float64
	ties := 0.0
	n = -1
	first := best
	for dx := -50.0; dx <= 50; dx += 10 {
		for dy := -50.0; dy <= 50; dy += 10 {
			for dz := -20.0; dz <= 20; dz += 5 {
				g := [3]float64{best[0] + dx, best[1] + dy, best[2] + dz}
				k := onFloor(c, pts, g)
				if k > n {
					n, sum, ties, first = k, [3]float64{}, 0, g
				}
				if k == n {
					for i := range sum {
						sum[i] += g[i]
					}
					ties++
				}
			}
		}
	}
	for i := range sum {
		a.Shift[i] = math.Round(sum[i] / ties)
	}
	a.After = onFloor(c, pts, a.Shift)
	if a.After < n {
		// the middle of the ties fell between them: take the first best
		a.Shift, a.After = first, n
	}
	return a
}
