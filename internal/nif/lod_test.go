package nif_test

import (
	"math"
	"testing"

	"daocweb/internal/nif"
)

// The nearest level is the one whose range starts nearest, wherever it stands
// in the child list.
func TestNearestLevel(t *testing.T) {
	nan := float32(math.NaN())
	for _, c := range []struct {
		name   string
		ranges [][2]float32
		want   int32
	}{
		{"near first", [][2]float32{{0, 6575}, {6575, 100000}}, 10},
		{"far first", [][2]float32{{17479, 100000}, {0, 17479}}, 11},
		{"open ends", [][2]float32{{nan, 100000}, {0, nan}}, 11},
		{"no ranges", nil, 10},
	} {
		l := &nif.LODNode{Ranges: c.ranges, Data: -1}
		l.Children = []int32{10, 11}
		if got, ok := (&nif.File{}).Nearest(l); !ok || got != c.want {
			t.Errorf("%s: nearest = %d, %v; want %d", c.name, got, ok, c.want)
		}
	}
	if _, ok := (&nif.File{}).Nearest(&nif.LODNode{Data: -1}); ok {
		t.Error("a node with no children has a nearest level")
	}
}
