package world

import (
	"fmt"
	"math"
	"os"
	"path/filepath"
	"testing"
)

// A scenery bindstone with no bind point near it becomes one, of the realm
// of its land; one the data already has, and an interior's, do not.
func TestSceneryBinds(t *testing.T) {
	web := t.TempDir()
	write := func(zone int, zoneJSON, props string) {
		dir := filepath.Join(web, fmt.Sprintf("zone%03d", zone))
		if err := os.MkdirAll(filepath.Join(dir, "props"), 0o755); err != nil {
			t.Fatal(err)
		}
		for f, s := range map[string]string{"zone.json": zoneJSON, "props/props.json": props} {
			if err := os.WriteFile(filepath.Join(dir, filepath.FromSlash(f)), []byte(s), 0o644); err != nil {
				t.Fatal(err)
			}
		}
	}
	props := `{"models":[{"name":"Pine"},{"name":"Bindstone"},{"name":"m06_bindstone"}],"instances":[
		{"m":0,"p":[9000,9000,1]},
		{"m":1,"p":[1100,1000,50]},
		{"m":2,"p":[20000,20000,70]},
		{"m":1,"p":[20100,20000,70]}]}`
	write(100, `{"grid":256}`, props)
	write(125, `{"kind":"dungeon"}`, props)
	c := &Catalog{
		Zones: map[int]*ZoneInfo{100: {ID: 100, Region: 100, Converted: true}, 125: {ID: 125, Region: 125, Converted: true}},
		Binds: []Bind{{Zone: 100, X: 1000, Y: 1000, Realm: 2}},
	}
	if n := c.SceneryBinds(web); n != 1 {
		t.Errorf("added %d, want 1", n)
	}
	want := Bind{Zone: 100, X: 20000, Y: 20000, Z: 70, Radius: DefaultBindRadius, Realm: 2}
	if len(c.Binds) != 2 || c.Binds[1] != want {
		t.Errorf("bind points %+v, want the old one and %+v", c.Binds, want)
	}
	if n := c.SceneryBinds(web); n != 0 {
		t.Errorf("a second run added %d", n)
	}
	if n := c.SceneryBinds(""); n != 0 {
		t.Errorf("with no web data it added %d", n)
	}
}

// With Midgard's scenery converted, its two bindstones the community data
// lacks are bind points. Skips without the world store.
func TestMidgardSceneryBinds(t *testing.T) {
	cat := realWorld(t)
	web := filepath.FromSlash(testWebData)
	if sceneryStones(web, 100) == nil {
		t.Skip("zone 100 is not converted")
	}
	before := len(cat.Binds)
	cat.SceneryBinds(web)
	var midgard []Bind
	for _, b := range cat.Binds[before:] {
		if midgardRegions[cat.Zones[b.Zone].Region] {
			midgard = append(midgard, b)
			t.Logf("added zone %d (%.0f, %.0f, %.0f)", b.Zone, b.X, b.Y, b.Z)
		}
	}
	for _, w := range []struct {
		zone int
		x, y float64
	}{{100, 12179, 16749}, {101, 40312, 21128}} {
		found := false
		for _, b := range midgard {
			found = found || b.Zone == w.zone && math.Hypot(b.X-w.x, b.Y-w.y) < 5 && b.Realm == 2
		}
		if !found {
			t.Errorf("no bind point added at zone %d (%.0f, %.0f)", w.zone, w.x, w.y)
		}
	}
	if len(midgard) != 2 {
		t.Errorf("%d bind points added in Midgard, want 2", len(midgard))
	}
}
