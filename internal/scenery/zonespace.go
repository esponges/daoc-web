package scenery

// Some outdoor fixtures stand at (0, 0) and carry a whole piece of a place
// modelled in zone coordinates: Aegirhamn, Knarr, Delling Crater. A
// model's y runs opposite to the zone's, so such a piece is mirrored in y
// as it is baked, and then placed by its own coordinates.

import "math"

// ZoneSpaceReach is how far from its own origin, in the ground plane, a
// model's geometry must lie to be a piece authored in zone space: one zone
// block.
const ZoneSpaceReach = 8192

// ZoneSpace says whether a model's geometry lies more than ZoneSpaceReach
// from its origin. An ordinary prop is modelled about it.
func ZoneSpace(mo *Model) bool {
	// the box's nearest point to the origin
	near := func(lo, hi float32) float64 {
		return math.Max(0, math.Max(float64(lo), float64(-hi)))
	}
	return math.Hypot(near(mo.Min[0], mo.Max[0]), near(mo.Min[1], mo.Max[1])) > ZoneSpaceReach
}

// MirrorY turns a freshly baked model, whose vertices start at v0, into its
// mirror image in y: positions, normals and hull change sign in y, and
// triangles wind the other way so their fronts still face out. A
// billboard's normal holds its corner's offset on the card, not a
// direction, and stays.
func MirrorY(mo *Model, verts []Vertex, v0 int, indices []uint32) {
	billboard := map[int]bool{}
	for _, g := range mo.Groups {
		for i := g.First; i+2 < g.First+g.Count; i += 3 {
			indices[i+1], indices[i+2] = indices[i+2], indices[i+1]
		}
		if g.Billboard {
			for _, ix := range indices[g.First : g.First+g.Count] {
				billboard[int(ix)] = true
			}
		}
	}
	for i := v0; i < len(verts); i++ {
		verts[i].P[1] = -verts[i].P[1]
		if !billboard[i] {
			verts[i].N[1] = -verts[i].N[1]
		}
	}
	mo.Min[1], mo.Max[1] = -mo.Max[1], -mo.Min[1]
	if mo.Hull != nil {
		for i := range mo.Hull.Verts {
			mo.Hull.Verts[i][1] = -mo.Hull.Verts[i][1]
		}
		for i := range mo.Hull.Tris {
			t := &mo.Hull.Tris[i]
			t[1], t[2] = t[2], t[1]
		}
	}
	for i := range mo.Particles {
		p := &mo.Particles[i]
		p.Origin[1] = -p.Origin[1]
		// L A L, with L the mirror: the emitter's frame mirrored too.
		for r := 0; r < 3; r++ {
			for c := 0; c < 3; c++ {
				if (r == 1) != (c == 1) {
					p.Axes[r*3+c] = -p.Axes[r*3+c]
				}
			}
		}
		if p.Gravity != nil {
			g := *p.Gravity
			g[1] = -g[1]
			p.Gravity = &g
		}
	}
}
