// Command propconv converts a zone's scenery -- the trees, fences, buildings
// and other props that fixtures.csv places -- into a single vertex buffer plus
// an instance list the viewer can draw.
//
// Reading the zone's CSVs is internal/zone's; baking each model is
// internal/scenery's. This command picks the models the zone places, bakes
// each once, and writes the shared buffers, the instance list and the
// textures.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"

	"daocweb/internal/scenery"
	"daocweb/internal/zone"
)

const defaultGame = `C:\Program Files (x86)\Electronic Arts\Dark Age of Camelot`

// homeRegions are the realms' own lands: Albion's mainland and isles,
// Midgard's and Hibernia's. A border keep there stands open (see
// scenery.Options.OpenDoors); the frontiers' doors are left as they are.
var homeRegions = map[int]bool{1: true, 51: true, 100: true, 151: true, 181: true, 200: true}

// frontierWorks are the fortifications of the classic frontiers, which lie
// in the same regions as the realms' own lands: relic keeps, frontier keeps,
// gate forts and mile forts. Their doors stay shut.
var frontierWorks = regexp.MustCompile(`(?i)(relickeep|front-?keep|gatefort|milefort)`)

func main() {
	game := flag.String("game", defaultGame, "DAoC install directory")
	zoneNum := flag.Int("zone", 100, "zone number")
	out := flag.String("out", "web/data", "output directory")
	listOnly := flag.Bool("list", false, "list the models a zone places and stop")
	flag.Parse()

	if err := run(*game, *zoneNum, *out, *listOnly); err != nil {
		fmt.Fprintln(os.Stderr, "propconv:", err)
		os.Exit(1)
	}
}

func run(game string, zoneNum int, out string, listOnly bool) error {
	z, err := zone.Open(game, zoneNum)
	if err != nil {
		return err
	}
	models, err := z.Models()
	if err != nil {
		return err
	}
	fixtures, err := z.PlacedFixtures()
	if err != nil {
		return err
	}
	fmt.Printf("zone %d: %d model definitions, %d fixtures\n", zoneNum, len(models), len(fixtures))

	// Only convert what the zone actually places.
	used := map[int]int{}
	for _, f := range fixtures {
		used[f.NifID]++
	}
	ids := make([]int, 0, len(used))
	for id := range used {
		ids = append(ids, id)
	}
	sort.Ints(ids)

	if listOnly {
		for _, id := range ids {
			m, ok := models[id]
			name := "<not in nifs.csv>"
			if ok {
				name = fmt.Sprintf("%-28s %s", m.Name, m.File)
			}
			fmt.Printf("  %4d  %5d placements  %s\n", id, used[id], name)
		}
		return nil
	}

	dir := filepath.Join(out, fmt.Sprintf("zone%03d", zoneNum), "props")
	dirs := scenery.ModelDirs(game, z.Frontier)
	region, _, err := zone.RegionOf(game, zoneNum)
	if err != nil {
		return err
	}
	home := homeRegions[region]
	var (
		verts    []scenery.Vertex
		indices  []uint32
		outModel []scenery.Model
		skipped  []string
		slot     = map[int]int{} // nif id -> index into outModel
		spaced   = map[int]int{} // nif id -> its mirrored bake, for zone space
		doors    []string
	)
	atOrigin := map[int]int{} // nif id -> fixtures standing at (0, 0)
	for _, f := range fixtures {
		if f.X == 0 && f.Y == 0 {
			atOrigin[f.NifID]++
		}
	}
	for _, id := range ids {
		def, ok := models[id]
		if !ok {
			skipped = append(skipped, fmt.Sprintf("%d: no entry in nifs.csv (%d placements)", id, used[id]))
			continue
		}
		bake := func() (*scenery.Model, int, error) {
			v0 := len(verts)
			opt := scenery.Options{OpenDoors: home && !frontierWorks.MatchString(def.File)}
			mo, err := scenery.ConvertModel(dirs, def.Name, def.File, &verts, &indices, opt)
			if err == nil {
				mo.Radius = def.Radius
			}
			return mo, v0, err
		}
		mo, v0, err := bake()
		if err != nil {
			skipped = append(skipped, fmt.Sprintf("%s: %v (%d placements)", def.File, err, used[id]))
			continue
		}
		if mo.DoorsLeftOut > 0 {
			doors = append(doors, fmt.Sprintf("%s: %d door meshes left out (%d placements)", def.File, mo.DoorsLeftOut, used[id]))
		}
		if atOrigin[id] == 0 || !scenery.ZoneSpace(mo) {
			slot[id] = len(outModel)
			outModel = append(outModel, *mo)
			continue
		}
		// A piece of the zone modelled in zone space: it is baked mirrored
		// in y. The plain bake is kept only if something else places it too.
		if used[id] > atOrigin[id] {
			slot[id] = len(outModel)
			outModel = append(outModel, *mo)
			if mo, v0, err = bake(); err != nil {
				return err
			}
		}
		scenery.MirrorY(mo, verts, v0, indices)
		mo.Radius = 0 // a trunk at the corner of the zone would mean nothing
		spaced[id] = len(outModel)
		outModel = append(outModel, *mo)
	}

	var inst []scenery.Instance
	pieces := 0
	for _, f := range fixtures {
		if s, ok := spaced[f.NifID]; ok && f.X == 0 && f.Y == 0 {
			height := f.Z
			if f.OnGround {
				height = 0 // its own coordinates give its height
			}
			inst = append(inst, scenery.Instance{Model: s, Pos: [3]float32{0, 0, height}, Yaw: f.Yaw, Scale: f.Scale})
			m := outModel[s]
			fmt.Printf("  zone space: %-28s x %.0f..%.0f  y %.0f..%.0f  z %.0f..%.0f\n", m.Name,
				m.Min[0], m.Max[0], m.Min[1], m.Max[1], m.Min[2]+height, m.Max[2]+height)
			pieces++
			continue
		}
		s, ok := slot[f.NifID]
		if !ok {
			continue
		}
		inst = append(inst, scenery.Instance{
			Model: s,
			Pos:   [3]float32{f.X, f.Y, f.Z},
			Yaw:   f.Yaw,
			Scale: f.Scale,
		})
	}
	if err := scenery.WriteProps(dir, zoneNum, dirs, outModel, verts, indices, inst, skipped); err != nil {
		return err
	}

	if err := scenery.WriteCollision(dir, outModel); err != nil {
		return err
	}
	hulls := 0
	for _, mo := range outModel {
		if mo.Hull != nil {
			hulls++
		}
	}
	fmt.Printf("\n%d models converted, %d skipped, %d with collision hulls\n", len(outModel), len(skipped), hulls)
	for _, s := range skipped {
		fmt.Printf("  skipped %s\n", s)
	}
	if pieces > 0 {
		fmt.Printf("%d zone-space pieces placed by their own coordinates\n", pieces)
	}
	for _, d := range doors {
		fmt.Println("  " + d)
	}
	fmt.Printf("%d of %d fixtures placed (%.1f%%)\n",
		len(inst), len(fixtures), 100*float64(len(inst))/float64(len(fixtures)))
	fmt.Printf("%d vertices, %d indices, %d textures -> %s\n",
		len(verts), len(indices), scenery.TextureCount(outModel), dir)
	return nil
}
