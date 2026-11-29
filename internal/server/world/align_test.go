package world

import (
	"math"
	"testing"
)

// tiles is an interior of square floor tiles at height z, one per centre.
func tiles(centres [][2]float32, half, z float32) *Interior {
	b := &builder{}
	for _, c := range centres {
		x0, y0, x1, y1 := c[0]-half, c[1]-half, c[0]+half, c[1]+half
		b.add(newTri([3]float32{x0, y0, z}, [3]float32{x1, y0, z}, [3]float32{x1, y1, z}), true)
		b.add(newTri([3]float32{x0, y0, z}, [3]float32{x1, y1, z}, [3]float32{x0, y1, z}), true)
	}
	return &Interior{col: b.build(-2000, -2000, 6000, 6000)}
}

// Points standing on tiles the install fit put 300 east, 200 south and 110
// low are found again: the geometry moves by exactly that, and every point
// stands on a floor after where none did before.
func TestAlignInteriorFindsTheShift(t *testing.T) {
	centres := [][2]float32{{0, 0}, {1500, 400}, {700, 2600}, {3100, 1900}, {2400, 3700}}
	in := tiles(centres, 60, 1000)
	want := [3]float64{-300, 200, 110} // where the geometry belongs, from where it is
	var pts [][3]float64
	for _, c := range centres {
		for _, o := range [][2]float64{{-20, 0}, {20, 10}, {0, -25}} {
			pts = append(pts, [3]float64{float64(c[0]) + want[0] + o[0], float64(c[1]) + want[1] + o[1], 1000 + want[2]})
		}
	}
	a := AlignInterior(in, pts, nil)
	if a.Before != 0 || a.After != len(pts) || !a.Worth() {
		t.Fatalf("on a floor %d before, %d after, of %d; worth %v", a.Before, a.After, len(pts), a.Worth())
	}
	for i := range want {
		if math.Abs(a.Shift[i]-want[i]) > 25 {
			t.Errorf("shift %v, want about %v", a.Shift, want)
			break
		}
	}
}

// Points already on the floor are left alone.
func TestAlignInteriorKeepsAGoodFit(t *testing.T) {
	in := tiles([][2]float32{{0, 0}, {900, 900}}, 400, 500)
	pts := [][3]float64{{0, 0, 500}, {100, -50, 500}, {900, 900, 500}, {950, 1000, 500}, {-200, 300, 500}}
	a := AlignInterior(in, pts, nil)
	if a.Before != len(pts) || a.Worth() {
		t.Errorf("a fit with every point on the floor: before %d, after %d, worth %v", a.Before, a.After, a.Worth())
	}
}

// A way in counts as ten creatures: six spawns that agree on one shift lose
// to an arrival that agrees on another, where the spawns-only search would
// take theirs.
func TestAlignInteriorWeighsTheWayIn(t *testing.T) {
	spawnTiles := [][2]float32{{0, 0}, {1500, 400}, {700, 2600}}
	gate := [2]float32{3600, 3600}
	in := tiles(append(spawnTiles, gate), 60, 1000)
	forSpawns := [3]float64{-300, 200, 110}
	forGate := [3]float64{250, -350, -80}
	var spawns [][3]float64
	for _, c := range spawnTiles {
		for _, o := range []float64{-20, 20} {
			spawns = append(spawns, [3]float64{float64(c[0]) + forSpawns[0] + o, float64(c[1]) + forSpawns[1], 1000 + forSpawns[2]})
		}
	}
	arrival := [][3]float64{{float64(gate[0]) + forGate[0], float64(gate[1]) + forGate[1], 1000 + forGate[2]}}
	if a := AlignInterior(in, spawns, nil); math.Abs(a.Shift[0]-forSpawns[0]) > 25 {
		t.Fatalf("spawns alone: shift %v, want about %v", a.Shift, forSpawns)
	}
	a := AlignInterior(in, spawns, arrival)
	for i := range forGate {
		// one point on a 120-unit tile stands anywhere on it: within the tile
		if math.Abs(a.Shift[i]-forGate[i]) > 65 {
			t.Fatalf("with the way in: shift %v, want about %v", a.Shift, forGate)
		}
	}
	if a.After != ArrivalWeight || a.Points != len(spawns)+ArrivalWeight {
		t.Errorf("after %d of %d, want %d of %d", a.After, a.Points, ArrivalWeight, len(spawns)+ArrivalWeight)
	}
}
