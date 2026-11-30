package world

import (
	"encoding/json"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// The install's scenery places a Bindstone model where the game has a bind
// stone. Nearly all of them lie within 70 units of a bind row of the
// community data; where one has none, the world takes the stone's own place
// as a bind point (openspec starting-zone-safety). It is read from the
// converted scenery, so an existing world store needs no new import.

// homeRealm is the realm whose own lands a region is.
var homeRealm = map[int]int{1: 1, 51: 1, 100: 2, 151: 2, 181: 3, 200: 3}

// sceneryStones are the places a converted outdoor zone's scenery puts a
// bindstone, in zone coordinates; none when the zone is not converted.
func sceneryStones(webData string, zone int) [][3]float64 {
	dir := zoneDir(webData, zone)
	// an outdoor zone's zone.json has a heightmap grid; an interior's none
	zj, err := os.ReadFile(filepath.Join(dir, "zone.json"))
	var kind struct{ Grid int }
	if err != nil || json.Unmarshal(zj, &kind) != nil || kind.Grid == 0 {
		return nil
	}
	pj, err := os.ReadFile(filepath.Join(dir, "props", "props.json"))
	if err != nil {
		return nil
	}
	var pm struct {
		Models    []struct{ Name string }
		Instances []instance
	}
	if json.Unmarshal(pj, &pm) != nil {
		return nil
	}
	var out [][3]float64
	for _, in := range pm.Instances {
		if in.M >= 0 && in.M < len(pm.Models) && strings.Contains(strings.ToLower(pm.Models[in.M].Name), "bindstone") {
			out = append(out, in.P)
		}
	}
	return out
}

// SceneryBinds adds a bind point at each bindstone of a home realm's
// converted scenery that has no bind point within DefaultBindRadius. It
// returns how many it added; run again, it adds none.
func (c *Catalog) SceneryBinds(webData string) int {
	if webData == "" {
		return 0
	}
	var zones []int
	for id, z := range c.Zones {
		if z.Converted && homeRealm[z.Region] != 0 {
			zones = append(zones, id)
		}
	}
	sort.Ints(zones)
	added := 0
	for _, id := range zones {
	stones:
		for _, s := range sceneryStones(webData, id) {
			for _, b := range c.Binds {
				if b.Zone == id && math.Hypot(b.X-s[0], b.Y-s[1]) <= DefaultBindRadius {
					continue stones
				}
			}
			c.Binds = append(c.Binds, Bind{Zone: id, X: s[0], Y: s[1], Z: s[2], Radius: DefaultBindRadius, Realm: homeRealm[c.Zones[id].Region]})
			added++
		}
	}
	return added
}
