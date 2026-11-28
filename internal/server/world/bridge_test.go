package world

import (
	"math"
	"path/filepath"
	"testing"
)

// The bridge at Aegirhamn (Aegir's Landing, zone 151) spans the river along
// x, its deck at about 3528 over a riverbed near 2300. A walker crossing it
// stays on the deck, off or on centre (the railing slides them back), and is
// never taken for a swimmer in the river below. Skips without a converted
// zone 151.
func TestAegirhamnBridgeIsWalkedOn(t *testing.T) {
	web := filepath.Join("..", "..", "..", "web", "data")
	tr, _, err := LoadTerrain(web, 151)
	if err != nil {
		t.Skip(err)
	}
	c := LoadOutdoorCollision(web, 151, 65536)
	if c == nil {
		t.Skip("zone 151 has no collision")
	}
	tr.SetFloors(c)
	const bx, by = 39232.0, 34816.0

	for _, off := range []float64{0, 150, -150} {
		b := Body{X: bx - 3000, Y: by + off, Yaw: math.Pi / 2}
		b.Z = tr.GroundAt(b.X, b.Y, tr.Height(b.X, b.Y))
		lowest := math.Inf(1)
		for i := 0; i < 60*40 && b.X < bx+3000; i++ {
			m := Step(tr, c, &b, Keys{Fwd: 1, Run: true})
			if m.Landed && m.FallHeight > 50 {
				t.Fatalf("offset %v: fell %v at x %+.0f", off, m.FallHeight, b.X-bx)
			}
			if m.Swim {
				t.Fatalf("offset %v: swimming on the bridge at x %+.0f", off, b.X-bx)
			}
			if b.X > bx-1500 && b.X < bx+1500 {
				lowest = math.Min(lowest, b.Z)
			}
		}
		if b.X < bx+2500 {
			t.Errorf("offset %v: stopped at x %+.0f, short of the far bank", off, b.X-bx)
		}
		if lowest < 3400 {
			t.Errorf("offset %v: mid-span the feet were at %.0f, under the deck", off, lowest)
		}
	}
}
