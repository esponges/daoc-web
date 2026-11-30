package scenery

import (
	"testing"

	"daocweb/internal/nif"
)

// A keep: a wall, and a door node holding a gate leaf and its hull. With
// the doors open only the wall is drawn and collided.
func TestOpenDoors(t *testing.T) {
	av := func(name string) nif.AVObject {
		return nif.AVObject{ObjectNET: nif.ObjectNET{Name: name}, Local: nif.Identity}
	}
	f := &nif.File{
		Blocks: []any{
			&nif.Node{AVObject: av("keep"), Children: []int32{1, 2, 4}}, // 0
			&nif.TriShape{AVObject: av("wall"), Data: 7},                // 1
			&nif.Node{AVObject: av("door001"), Children: []int32{3, 5}}, // 2
			&nif.TriShape{AVObject: av("nopick gateL"), Data: 7},        // 3
			&nif.Node{AVObject: av("collidee"), Children: []int32{6}},   // 4: the wall's hull
			&nif.Node{AVObject: av("collidee"), Children: []int32{6}},   // 5: the gate's hull
			&nif.TriShape{AVObject: av("hull"), Data: 7},                // 6
			&nif.ShapeData{Vertices: [][3]float32{{0, 0, 0}, {1, 0, 0}, {0, 0, 1}}, // 7
				Triangles: []nif.Triangle{{0, 1, 2}}},
		},
		TypeOf: make([]string, 8),
		Roots:  []int32{0},
	}
	bake := func(opts ...Options) *Model {
		var v []Vertex
		var ix []uint32
		mo, err := Bake(f, "keep", "keep.nif", &v, &ix, opts...)
		if err != nil {
			t.Fatal(err)
		}
		return mo
	}
	drawn := func(mo *Model) (n int) {
		for _, g := range mo.Groups {
			n += g.Count / 3
		}
		return n
	}
	shut := bake()
	if drawn(shut) != 2 || len(shut.Hull.Tris) != 2 || shut.DoorsLeftOut != 0 {
		t.Errorf("shut: %d drawn, %d hull triangles, %d left out", drawn(shut), len(shut.Hull.Tris), shut.DoorsLeftOut)
	}
	open := bake(Options{OpenDoors: true})
	if drawn(open) != 1 || len(open.Hull.Tris) != 1 || open.DoorsLeftOut != 2 {
		t.Errorf("open: %d drawn, %d hull triangles, %d left out", drawn(open), len(open.Hull.Tris), open.DoorsLeftOut)
	}
}
