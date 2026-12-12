// Command parity measures how much of classic 1.65 Midgard the server
// implements: it reads the community database dump for what the realm's
// creatures, classes and styles ask for, and the rules registry for what the
// server does.
//
//	parity -dump server/data/community/opendaoc-db-core -out docs/parity
//
// It writes parity.json, the baseline the regression test compares against,
// and README.md, the same for reading. Both hold names, counts and statuses
// only, sorted, so a re-run on the same dump and code gives the same bytes.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"daocweb/internal/server/world"
)

func main() {
	dump := flag.String("dump", filepath.Join("server", "data", "community", "opendaoc-db-core"), "the community database's table directory")
	out := flag.String("out", filepath.Join("docs", "parity"), "directory for parity.json and README.md")
	worldDB := flag.String("world", filepath.Join("server", "data", "world.db"), "world store the towns are read from; skipped when absent")
	webData := flag.String("web", filepath.Join("web", "data"), "converted data the towns and interiors are checked on")
	questDir := flag.String("quests", filepath.Join("server", "quests"), "the authored quest files")
	flag.Parse()
	if _, err := os.Stat(filepath.Join(*dump, "mob.sql")); err != nil {
		fmt.Fprintf(os.Stderr, "parity: no community database at %s: %v\n", *dump, err)
		os.Exit(1)
	}
	rep, err := Run(*dump)
	if err != nil {
		fmt.Fprintln(os.Stderr, "parity:", err)
		os.Exit(1)
	}
	if qs, err := world.LoadQuests(*questDir); err == nil {
		rep.QuestsAuthored = len(qs.All())
	}
	if err := addTowns(rep, *worldDB, *webData); err != nil {
		fmt.Fprintln(os.Stderr, "parity:", err)
		os.Exit(1)
	}
	if err := write(rep, *out); err != nil {
		fmt.Fprintln(os.Stderr, "parity:", err)
		os.Exit(1)
	}
	summary(os.Stdout, rep)
	fmt.Printf("\nwrote %s and %s\n", filepath.Join(*out, "parity.json"), filepath.Join(*out, "README.md"))
}

func write(rep *Report, dir string) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	js, err := json.MarshalIndent(rep, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, "parity.json"), append(js, '\n'), 0o644); err != nil {
		return err
	}
	var b strings.Builder
	readme(&b, rep)
	return os.WriteFile(filepath.Join(dir, "README.md"), []byte(b.String()), 0o644)
}

// addTowns checks Midgard's towns and interiors when the world store and
// the converted data are present.
func addTowns(rep *Report, worldDB, webData string) error {
	if _, err := os.Stat(worldDB); err != nil {
		fmt.Printf("no world store at %s: towns not checked\n", worldDB)
		return nil
	}
	if _, err := os.Stat(filepath.Join(webData, "zones.json")); err != nil {
		fmt.Printf("no converted data at %s: towns not checked\n", webData)
		return nil
	}
	cat, err := world.LoadCatalog(worldDB)
	if err != nil {
		return err
	}
	defer cat.CloseDB()
	if rep.Towns, err = world.MidgardTowns(cat, webData); err != nil {
		return err
	}
	rep.Interiors, err = world.MidgardInteriorCreatures(cat, webData)
	return err
}

// done counts the implemented items of a list and their share of the uses.
func done(l []Item) (n, uses, total int) {
	for _, it := range l {
		total += it.Uses
		if it.Implemented {
			n++
			uses += it.Uses
		}
	}
	return
}

var sections = []struct {
	title, uses string
	get         func(*Report) []Item
}{
	{"Creature spell types", "placements x spells", func(r *Report) []Item { return r.CreatureSpells }},
	{"Class spell types", "spells", func(r *Report) []Item { return r.ClassSpells }},
	{"Style features", "styles", func(r *Report) []Item { return r.StyleFeatures }},
	{"Abilities", "grants", func(r *Report) []Item { return r.Abilities }},
	{"Creature kinds", "placements", func(r *Report) []Item { return r.CreatureKinds }},
}

func summary(w io.Writer, rep *Report) {
	fmt.Fprintf(w, "Midgard (regions 100, 101, 151): %d placements\n", rep.Placements)
	for _, s := range sections {
		l := s.get(rep)
		n, uses, total := done(l)
		nc := 0
		for _, it := range l {
			if it.NotClassic != "" {
				nc++
			}
		}
		extra := ""
		if nc > 0 {
			extra = fmt.Sprintf(", %d kinds not classic", nc)
		}
		fmt.Fprintf(w, "  %-22s %3d of %3d implemented (%d of %d %s%s)\n", s.title, n, len(l), uses, total, s.uses, extra)
	}
	for _, c := range rep.Content {
		if c.NotClassic != "" {
			fmt.Fprintf(w, "  %-22s %d (%s)\n", c.Name, c.Uses, c.NotClassic)
			continue
		}
		fmt.Fprintf(w, "  %-22s %d, none implemented\n", c.Name, c.Uses)
	}
	fmt.Fprintf(w, "  %-22s %d gaps in %d bands\n", "levelling gear", gearGaps(rep.LevellingGear), len(rep.LevellingGear))
	shops := 0
	for _, it := range rep.NotClassicStock {
		shops += it.Uses
	}
	fmt.Fprintf(w, "  %-22s %d lists, %d merchants (not classic)\n", "later servers' stock", len(rep.NotClassicStock), shops)
	fmt.Fprintf(w, "  %-22s %d authored quest files\n", "quests", rep.QuestsAuthored)
	if l := rep.Loot; l != nil {
		fmt.Fprintf(w, "  %-22s %d creatures with named drops (%d placements), %d XP items only (not classic), %d empty links, %d name-only tables, %d one-time drop creatures; %d placements on the fallback roll\n",
			"loot", l.Named, l.NamedPlacements, l.XPOnly, l.EmptyLinks, l.NameOnly, l.OneTime, l.Fallback)
	}
	if len(rep.Towns) > 0 {
		ready := 0
		for _, t := range rep.Towns {
			if t.Ready {
				ready++
			}
		}
		fmt.Fprintf(w, "  %-22s %d of %d ready\n", "towns", ready, len(rep.Towns))
	}
	if len(rep.Interiors) > 0 {
		on, all := 0, 0
		for _, in := range rep.Interiors {
			on, all = on+in.OnFloor, all+in.Spawns
		}
		fmt.Fprintf(w, "  %-22s %d of %d creatures on a floor at their height, in %d interiors\n", "interior creatures", on, all, len(rep.Interiors))
	}
	fmt.Fprintf(w, "  rules: %d documented, %d reference, %d provisional (%d searched, no source)\n",
		rep.RulesByStatus["documented"], rep.RulesByStatus["reference"], rep.RulesByStatus["provisional"], rep.RulesSearched)
}

func readme(b *strings.Builder, rep *Report) {
	b.WriteString("# Parity census\n\n")
	b.WriteString("How much of classic 1.65 Midgard the server implements, measured against the community database by `go run ./cmd/parity`. ")
	b.WriteString("Counts and names only; the rules are in `openspec/specs/rules-*` and `internal/server/rules`.\n\n")
	b.WriteString("## Summary\n\n```\n")
	summary(b, rep)
	b.WriteString("```\n")
	for _, s := range sections {
		l := s.get(rep)
		fmt.Fprintf(b, "\n## %s\n\n| name | %s | implemented |\n| --- | --- | --- |\n", s.title, s.uses)
		for _, it := range l {
			mark := ""
			if it.Implemented {
				mark = "yes"
			} else if it.NotClassic != "" {
				mark = "not classic: " + it.NotClassic
			} else if it.Reason != "" {
				mark = "no: " + it.Reason
			}
			name := it.Name
			if len(it.Classes) > 0 {
				name += " (" + strings.Join(it.Classes, ", ") + ")"
			}
			fmt.Fprintf(b, "| %s | %d | %s |\n", name, it.Uses, mark)
		}
	}
	gearTable(b, rep.LevellingGear)
	b.WriteString("\n## Later servers' stock lists\n\nMerchants that are plain merchants by class but sell a later server's stock; they answer with the not-classic line.\n\n| list | merchants | why |\n| --- | --- | --- |\n")
	for _, it := range rep.NotClassicStock {
		fmt.Fprintf(b, "| %s | %d | %s |\n", it.Name, it.Uses, it.NotClassic)
	}
	if l := rep.Loot; l != nil {
		b.WriteString("\n## Loot\n\nMidgard's creatures by the loot the data gives them (openspec `rules-loot`), counted by name; the last row counts placements.\n\n| kind | count |\n| --- | --- |\n")
		fmt.Fprintf(b, "| creatures with named drops | %d |\n| their placements | %d |\n| XP items only (not classic) | %d |\n| linked only to empty tables | %d |\n| name-only tables | %d |\n| creatures with a one-time drop | %d |\n| placements on the fallback roll | %d |\n",
			l.Named, l.NamedPlacements, l.XPOnly, l.EmptyLinks, l.NameOnly, l.OneTime, l.Fallback)
	}
	fmt.Fprintf(b, "\n## Quests\n\n%d quests are authored in server/quests (the data quests are counted above).\n", rep.QuestsAuthored)
	if len(rep.Towns) > 0 {
		b.WriteString("\n## Towns\n\nMidgard's towns, found from the world store's bind points and service NPCs, and whether each is ready to play (openspec `town-readiness`).\n\n| town | zone | services | bind points | ready |\n| --- | --- | --- | --- | --- |\n")
		for _, t := range rep.Towns {
			mark := "yes"
			if !t.Ready {
				mark = "no: " + strings.Join(t.Reasons, "; ")
			}
			fmt.Fprintf(b, "| %s | %s | %d | %d | %s |\n", t.Name, t.ZoneName, t.Services, t.Binds, mark)
		}
	}
	if len(rep.Interiors) > 0 {
		b.WriteString("\n## Creatures in the interiors\n\nSpawns with a floor within 60 units of their height; the rest keep their imported height, where the converted layout leaves a piece out.\n\n| interior | spawns | on a floor | without | aligned |\n| --- | --- | --- | --- | --- |\n")
		for _, in := range rep.Interiors {
			al := "no"
			if in.Aligned {
				al = "yes"
			}
			fmt.Fprintf(b, "| %s | %d | %d | %d | %s |\n", in.Name, in.Spawns, in.OnFloor, in.Spawns-in.OnFloor, al)
		}
	}
	b.WriteString("\n## Rules\n\n| rule | status |\n| --- | --- |\n")
	for _, r := range rep.Rules {
		fmt.Fprintf(b, "| %s | %s |\n", r.ID, r.Status)
	}
}
