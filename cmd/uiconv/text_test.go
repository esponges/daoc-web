package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestParseEntries(t *testing.T) {
	in := "[AA-BB]\r\nFirst Title\r\n\r\nOne para.\r\n\r\nTwo para.\r\n\r\n[AA-CC]\r\nSecond\r\n\r\nBody caf\xe9.\r\n[AA-DD]\r\n"
	got := parseEntries(utf8Text([]byte(in)))
	want := map[string]Entry{
		"AA-BB": {Title: "First Title", Body: "One para.\n\nTwo para."},
		"AA-CC": {Title: "Second", Body: "Body café."},
		"AA-DD": {},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v\nwant %+v", got, want)
	}
}

func TestParseLists(t *testing.T) {
	got := parseLists("[troll-first]\r\nAr\r\nBj\r\n\r\n[troll-second]\r\nu\r\n")
	want := map[string][]string{"troll-first": {"Ar", "Bj"}, "troll-second": {"u"}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

func TestInstallText(t *testing.T) {
	if _, err := os.Stat(filepath.Join(install, "charman", "summary.mpk")); err != nil {
		t.Skip("no install:", err)
	}
	out := t.TempDir()
	if err := convertPregameText(install, out); err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(filepath.Join(out, "text.json"))
	if err != nil {
		t.Fatal(err)
	}
	var tx PregameText
	if err := json.Unmarshal(b, &tx); err != nil {
		t.Fatal(err)
	}
	if got := tx.Summary["NORS-WARR"].Title; got != "Norse Viking" {
		t.Errorf("NORS-WARR title = %q", got)
	}
	if body := tx.Summary["NORS-WARR"].Body; len(body) < 100 {
		t.Errorf("NORS-WARR body is %q", body)
	}
	if got := tx.Startlocs["NORS-WARR-1"].Title; got != "Mularn Village" {
		t.Errorf("NORS-WARR-1 title = %q", got)
	}
	if !strings.Contains(tx.Startlocs["NORS-WARR-1"].Body, "Jordheim") {
		t.Errorf("NORS-WARR-1 body = %q", tx.Startlocs["NORS-WARR-1"].Body)
	}
	for _, k := range []string{"viking-first", "viking-second", "viking-third", "troll-first", "valkyn-third"} {
		if len(tx.Names[k]) == 0 {
			t.Errorf("no %s syllables", k)
		}
	}
	// Every Midgard race and base class has a description.
	for _, race := range []string{"NORS", "DWAR", "TROL", "KOBO", "VALK"} {
		for _, base := range []string{"WARR", "SPIR", "NROG", "MYST"} {
			if race == "VALK" && base == "SPIR" {
				continue // Valkyn have no Seers
			}
			if tx.Summary[race+"-"+base].Title == "" {
				t.Errorf("no %s-%s description", race, base)
			}
		}
	}
}
