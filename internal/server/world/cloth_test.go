package world

import (
	"encoding/binary"
	"math"
	"os"
	"path/filepath"
	"testing"
)

// Indoors, hung fabric is walked through while stone beside it still blocks
// (openspec zone-fidelity). Two upright panels across the way, one of each.
func TestClothDoesNotBlock(t *testing.T) {
	web := t.TempDir()
	dir := filepath.Join(zoneDir(web, 120), "props")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	var raw []byte
	// each panel: a triangle in the plane y = 100, 100 wide and 200 high
	for _, x0 := range []float32{0, 1000} {
		for _, v := range [][3]float32{{x0, 100, 0}, {x0 + 100, 100, 0}, {x0 + 50, 100, 200}} {
			for _, c := range v {
				raw = binary.LittleEndian.AppendUint32(raw, math.Float32bits(c))
			}
		}
	}
	vb := len(raw)
	for i := uint32(0); i < 6; i++ {
		raw = binary.LittleEndian.AppendUint32(raw, i)
	}
	pj := `{"stride":12,"vertexBytes":72,"indexBytes":24,"models":[{"groups":[
		{"texture":"m_housefabric","first":0,"count":3},{"texture":"n_logwall","first":3,"count":3}]}],
		"instances":[{"m":0,"p":[0,0,0],"yaw":0,"s":1}]}`
	if vb != 72 {
		t.Fatal(vb)
	}
	for name, b := range map[string][]byte{"props.json": []byte(pj), "props.bin": raw} {
		if err := os.WriteFile(filepath.Join(dir, name), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	c, err := LoadInteriorGeometry(web, 120, [2][3]float64{{-500, -500, 0}, {2000, 500, 300}})
	if err != nil {
		t.Fatal(err)
	}
	if _, y := c.Slide(50, 60, 50, 90, 0); y != 90 {
		t.Errorf("the fabric stopped a walker at y %.0f", y)
	}
	if _, y := c.Slide(1050, 60, 1050, 90, 0); y > 100-BodyRadius+1 {
		t.Errorf("the wall let a walker to y %.0f", y)
	}
}
