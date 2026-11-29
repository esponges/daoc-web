package world

import (
	"math"
	"testing"
)

// rects is an interior of level floor rectangles {x0, y0, x1, y1, z}.
func rects(rs ...[5]float32) *Interior {
	b := &builder{}
	for _, r := range rs {
		x0, y0, x1, y1, z := r[0], r[1], r[2], r[3], r[4]
		b.add(newTri([3]float32{x0, y0, z}, [3]float32{x1, y0, z}, [3]float32{x1, y1, z}), true)
		b.add(newTri([3]float32{x0, y0, z}, [3]float32{x1, y1, z}, [3]float32{x0, y1, z}), true)
	}
	return &Interior{col: b.build(-1000, -1000, 3000, 3000), min: [3]float64{-1000, -1000, -2000}, max: [3]float64{3000, 3000, 2000}}
}

// A dais 300 high over a hall; past the hall's end, nothing.
func dais() *Interior {
	return rects([5]float32{0, 0, 200, 400, 300}, [5]float32{200, 0, 800, 400, 0})
}

// A player runs east off the dais, falls 300 and lands in the hall, then
// stops at the hall's end, where there is no floor at all.
func TestPlayerFallsOffALedgeIndoors(t *testing.T) {
	in := dais()
	b := Body{X: 100, Y: 200, Z: 300, Yaw: math.Pi / 2}
	var landed *Motion
	for i := 0; i < 60*6; i++ {
		m := Step(in, in, &b, Keys{Fwd: 1, Run: true})
		if m.Landed && landed == nil {
			landed = &m
		}
	}
	if landed == nil || math.Abs(landed.FallHeight-300) > 20 {
		t.Fatalf("no landing from the 300 drop: %+v", landed)
	}
	if b.Z != 0 {
		t.Errorf("feet at %.0f after the fall, want the hall's floor at 0", b.Z)
	}
	if b.X > 800 || b.X < 700 {
		t.Errorf("stopped at x %.0f, want at the hall's end (800), not past it into the void", b.X)
	}
}

// A creature at the same ledge goes no further: it keeps to its storey.
func TestCreatureKeepsToItsStorey(t *testing.T) {
	in := dais()
	x, y := 150.0, 200.0
	for i := 0; i < 100; i++ {
		x, y = in.SlideKeep(x, y, x+5, y, 300)
	}
	if x > 200 {
		t.Errorf("the creature walked off the dais to x %.0f", x)
	}
	// and a drop deeper than MaxFall is a wall to the player too
	deep := rects([5]float32{0, 0, 200, 400, 1500}, [5]float32{200, 0, 800, 400, 0})
	px, py := 150.0, 200.0
	for i := 0; i < 100; i++ {
		px, py = deep.Slide(px, py, px+5, py, 1500)
	}
	if px > 200 {
		t.Errorf("a player walked off a 1,500 drop to x %.0f", px)
	}
}
