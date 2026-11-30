package scenery

import "testing"

// faceZ is the z of a triangle's geometric normal: which way up it faces.
func faceZ(a, b, c [3]float32) float32 {
	return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
}

func TestMirrorY(t *testing.T) {
	// An asymmetric floor triangle facing up, far from the origin, and the
	// same as its hull.
	pts := [][3]float32{{40000, -45000, 10}, {40100, -45000, 10}, {40000, -44700, 10}}
	verts := []Vertex{{P: [3]float32{1, 2, 3}}} // another model's, left alone
	for _, p := range pts {
		verts = append(verts, Vertex{P: p, N: [3]float32{0, 0.6, 0.8}})
	}
	indices := []uint32{1, 2, 3}
	mo := &Model{Min: [3]float32{40000, -45000, 10}, Max: [3]float32{40100, -44700, 10},
		Groups: []Group{{First: 0, Count: 3}},
		Hull:   &Hull{Verts: append([][3]float32(nil), pts...), Tris: [][3]uint32{{0, 1, 2}}}}
	if !ZoneSpace(mo) {
		t.Fatal("a model 40,000 units out is not zone space")
	}
	MirrorY(mo, verts, 1, indices)
	if verts[0].P != ([3]float32{1, 2, 3}) {
		t.Errorf("a vertex before v0 moved: %v", verts[0].P)
	}
	if verts[3].P != ([3]float32{40000, 44700, 10}) || verts[3].N != ([3]float32{0, -0.6, 0.8}) {
		t.Errorf("mirrored vertex %v normal %v", verts[3].P, verts[3].N)
	}
	if mo.Min != ([3]float32{40000, 44700, 10}) || mo.Max != ([3]float32{40100, 45000, 10}) {
		t.Errorf("bounds %v %v", mo.Min, mo.Max)
	}
	if z := faceZ(verts[indices[0]].P, verts[indices[1]].P, verts[indices[2]].P); z <= 0 {
		t.Errorf("the mirrored triangle faces down (%v)", z)
	}
	h := mo.Hull
	if z := faceZ(h.Verts[h.Tris[0][0]], h.Verts[h.Tris[0][1]], h.Verts[h.Tris[0][2]]); z <= 0 || h.Verts[0][1] != 45000 {
		t.Errorf("the mirrored hull: faces %v, first vertex %v", z, h.Verts[0])
	}
}

func TestZoneSpaceOrdinary(t *testing.T) {
	for _, mo := range []*Model{
		{Min: [3]float32{-300, -200, 0}, Max: [3]float32{300, 200, 500}},
		{Min: [3]float32{-9000, -9000, 0}, Max: [3]float32{9000, 9000, 500}}, // big, but about its origin
		{Min: [3]float32{7000, 0, 0}, Max: [3]float32{12000, 100, 500}},
	} {
		if ZoneSpace(mo) {
			t.Errorf("%v..%v taken for zone space", mo.Min, mo.Max)
		}
	}
}
