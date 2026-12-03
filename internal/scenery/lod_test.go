package scenery

import "testing"

// The Gates of Jordheim list their far level first. The near one is the only
// one with the metalwork, and has far more of the walls: drawing the first
// child left holes in them.
func TestJordheimGateDrawsItsNearLevel(t *testing.T) {
	var verts []Vertex
	var indices []uint32
	mo, err := ConvertModel(ModelDirs(gamePath(t), false), "Gates of Jordheim", "jordgate.nif", &verts, &indices)
	if err != nil {
		t.Fatal(err)
	}
	metal := false
	for _, g := range mo.Groups {
		metal = metal || g.Texture == "ndwfmetal"
	}
	if !metal {
		t.Error("no ndwfmetal group: the far level was drawn")
	}
	if n := len(indices) / 3; n < 4500 {
		t.Errorf("%d triangles; the near level has about 5,200", n)
	}
}

func TestCullPlaceholdersAreNotDrawn(t *testing.T) {
	if !isCulled("!LoD_cullme_flowers04") || isCulled("flowers04") {
		t.Error("cull placeholders are told apart by name")
	}
}
