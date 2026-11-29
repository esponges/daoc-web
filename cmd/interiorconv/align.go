package main

// Aligning the written interior to the world store. The install alone ties a
// layout to zone coordinates only to within a few hundred units (see
// internal/server/world/align.go); the world store's spawns and arrivals say
// where the game had feet on the floor, and the geometry is moved there. It
// is a shift of every instance, the transform's origin, the bounds, and the
// entrances and lights, which the install fit placed on the geometry with it.

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"

	"daocweb/internal/server/world"

	_ "modernc.org/sqlite"
)

// aligned is the record zone.json keeps of the alignment.
type aligned struct {
	By     string     `json:"by"`
	Shift  [3]float64 `json:"shift"`  // all shifts applied so far
	Before int        `json:"before"` // points on a floor before the last
	After  int        `json:"after"`  // and after it
	Points int        `json:"points"`
}

// worldPoints are the feet of every spawn in the zone and of every arrival
// into it, from the world store.
func worldPoints(dbPath string, zone int) (spawns, arrivals [][3]float64, err error) {
	db, err := sql.Open("sqlite", "file:"+filepath.ToSlash(dbPath)+"?mode=ro")
	if err != nil {
		return nil, nil, err
	}
	defer db.Close()
	for i, q := range []string{
		`SELECT x, y, z FROM spawn WHERE zone = ?`,
		`SELECT tx, ty, tz FROM zonepoint WHERE dst_zone = ?`,
	} {
		rows, err := db.Query(q, zone)
		if err != nil {
			return nil, nil, err
		}
		for rows.Next() {
			var p [3]float64
			if err := rows.Scan(&p[0], &p[1], &p[2]); err != nil {
				rows.Close()
				return nil, nil, err
			}
			if i == 0 {
				spawns = append(spawns, p)
			} else {
				arrivals = append(arrivals, p)
			}
		}
		rows.Close()
	}
	return spawns, arrivals, nil
}

func align(out string, zone int, dbPath string) error {
	if dbPath == "" {
		fmt.Printf("zone %d: not aligned to a world store (-world is empty)\n", zone)
		return nil
	}
	if _, err := os.Stat(dbPath); err != nil {
		fmt.Printf("zone %d: no world store at %s, not aligned\n", zone, dbPath)
		return nil
	}
	spawns, arrivals, err := worldPoints(dbPath, zone)
	if err != nil {
		return err
	}
	in, _, err := world.LoadInterior(out, zone)
	if err != nil {
		return err
	}
	a := world.AlignInterior(in, spawns, arrivals)
	dir := filepath.Join(out, fmt.Sprintf("zone%03d", zone))
	if !a.Worth() {
		fmt.Printf("zone %d: %d of %d world points on a floor; best shift %v stands %d, left as it is\n", zone, a.Before, a.Points, a.Shift, a.After)
		// An interior checked and left alone is recorded as checked, once: a
		// record from an earlier shift is kept as it is.
		var man map[string]any
		zp := filepath.Join(dir, "zone.json")
		if err := readJSON(zp, &man); err != nil {
			return err
		}
		if _, ok := man["aligned"]; ok {
			return nil
		}
		man["aligned"] = aligned{By: "world store spawns and arrivals", Before: a.Before, After: a.Before, Points: a.Points}
		return writeJSON(zp, man)
	}

	var props map[string]any
	pp := filepath.Join(dir, "props", "props.json")
	if err := readJSON(pp, &props); err != nil {
		return err
	}
	insts, _ := props["instances"].([]any)
	for _, it := range insts {
		if m, ok := it.(map[string]any); ok {
			addTo(m["p"], a.Shift)
		}
	}

	var man map[string]any
	zp := filepath.Join(dir, "zone.json")
	if err := readJSON(zp, &man); err != nil {
		return err
	}
	if t, ok := man["transform"].(map[string]any); ok {
		addTo(t["origin"], a.Shift)
	}
	if b, ok := man["bounds"].(map[string]any); ok {
		addTo(b["min"], a.Shift)
		addTo(b["max"], a.Shift)
	}
	for _, key := range []string{"entrances", "lights"} {
		list, _ := man[key].([]any)
		for _, it := range list {
			if m, ok := it.(map[string]any); ok {
				addTo(m["min"], a.Shift)
				addTo(m["max"], a.Shift)
				addTo(m["pos"], a.Shift)
			}
		}
	}
	rec := aligned{By: "world store spawns and arrivals", Shift: a.Shift, Before: a.Before, After: a.After, Points: a.Points}
	if prev, ok := man["aligned"].(map[string]any); ok {
		if s, ok := prev["shift"].([]any); ok && len(s) == 3 {
			for i := range rec.Shift {
				f, _ := s[i].(float64)
				rec.Shift[i] += f
			}
		}
	}
	man["aligned"] = rec

	if err := writeJSON(pp, props); err != nil {
		return err
	}
	if err := writeJSON(zp, man); err != nil {
		return err
	}
	fmt.Printf("zone %d: moved %v; %d of %d world points on a floor, was %d\n", zone, a.Shift, a.After, a.Points, a.Before)
	return nil
}

// addTo adds d to a JSON array of three numbers in place.
func addTo(v any, d [3]float64) {
	arr, ok := v.([]any)
	if !ok || len(arr) != 3 {
		return
	}
	for i := range arr {
		if f, ok := arr[i].(float64); ok {
			arr[i] = f + d[i]
		}
	}
}

func readJSON(path string, v any) error {
	b, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, v)
}

func writeJSON(path string, v any) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, append(b, '\n'), 0o644)
}

// landingOut is one entry of zone.json's landings.
type landingOut struct {
	From [3]float64 `json:"from"`
	To   [3]float64 `json:"to"`
}

// writeLandings records, for each way into the interior whose arrival would
// leave a player stuck, where they stand instead (world.Interior.Landing).
// It runs after the alignment, on the geometry as written, and replaces the
// landings an earlier run wrote.
func writeLandings(out string, zone int, dbPath string) error {
	if dbPath == "" {
		return nil
	}
	if _, err := os.Stat(dbPath); err != nil {
		return nil
	}
	_, arrivals, err := worldPoints(dbPath, zone)
	if err != nil {
		return err
	}
	in, _, err := world.LoadInterior(out, zone)
	if err != nil {
		return err
	}
	list := []landingOut{}
	for _, p := range arrivals {
		x, y, z, ok := in.Landing(p[0], p[1], p[2])
		switch {
		case !ok:
			fmt.Printf("zone %d: the arrival at (%.0f, %.0f, %.0f) has no open floor within reach\n", zone, p[0], p[1], p[2])
		case math.Hypot(x-p[0], y-p[1]) > 1 || math.Abs(z-p[2]) > 60:
			fmt.Printf("zone %d: the arrival at (%.0f, %.0f, %.0f) lands at (%.0f, %.0f, %.0f), %.0f away\n", zone, p[0], p[1], p[2], x, y, z, math.Hypot(x-p[0], y-p[1]))
			list = append(list, landingOut{From: p, To: [3]float64{math.Round(x), math.Round(y), math.Round(z)}})
		}
	}
	var man map[string]any
	zp := filepath.Join(out, fmt.Sprintf("zone%03d", zone), "zone.json")
	if err := readJSON(zp, &man); err != nil {
		return err
	}
	man["landings"] = list
	return writeJSON(zp, man)
}
