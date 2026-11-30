package world

import (
	"math"
	"testing"
)

// flatGround is open level ground.
type flatGround struct{}

func (flatGround) GroundAt(_, _, _ float64) float64      { return 0 }
func (flatGround) IsWet(_, _ float64) bool               { return false }
func (flatGround) WaterAt(_, _ float64) (float64, bool)  { return 0, false }
func (flatGround) Clamp(x, y float64) (float64, float64) { return x, y }
func (flatGround) Extent() float64                       { return 65536 }

// A place walled in is left for the nearest open one; an open place is kept.
func TestUnstick(t *testing.T) {
	const c, h = 1000.0, 90.0 // a box 180 across, 90 high, about (c, c)
	b := &builder{}
	corner := [4][2]float32{{c - h, c - h}, {c + h, c - h}, {c + h, c + h}, {c - h, c + h}}
	for i := range corner {
		p, q := corner[i], corner[(i+1)%4]
		lo0, lo1 := [3]float32{p[0], p[1], 0}, [3]float32{q[0], q[1], 0}
		hi0, hi1 := [3]float32{p[0], p[1], 200}, [3]float32{q[0], q[1], 200}
		b.add(newTri(lo0, lo1, hi1), false)
		b.add(newTri(lo0, hi1, hi0), false)
	}
	col := b.build(0, 0, 4096, 4096)
	x, y, _, moved := unstick(flatGround{}, col, c, c, 0)
	if !moved {
		t.Fatal("a walled-in walker was left where they were")
	}
	if math.Max(math.Abs(x-c), math.Abs(y-c)) <= h || math.Hypot(x-c, y-c) > unstickRange {
		t.Errorf("set at (%.0f, %.0f): inside the box, or too far", x, y)
	}
	if _, _, _, moved := unstick(flatGround{}, col, 2000, 2000, 0); moved {
		t.Error("a walker in the open was moved")
	}
	if _, _, _, moved := unstick(flatGround{}, nil, c, c, 0); moved {
		t.Error("with no collision there is nothing to be boxed in by")
	}
}
