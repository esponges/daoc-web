package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestParseKeyboard(t *testing.T) {
	in := "[aaadefault]\r\nAltModifier=1\r\nCtrlModifier=0\r\nshift02=4\r\nkey02=30\r\nkey00=17\r\nshift00=0\r\n[bbbdefault]\r\nkey01=101\r\nshift01=1\r\n"
	got := parseKeyboard(in)
	want := map[string]*KeyPreset{
		"aaadefault": {Options: map[string]int{"AltModifier": 1, "CtrlModifier": 0}, Keys: []int{17, 0, 30}, Mods: []int{0, 0, 4}},
		"bbbdefault": {Options: map[string]int{}, Keys: []int{0, 101}, Mods: []int{0, 1}},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v\nwant %+v", got, want)
	}
}

func TestInstallKeyboard(t *testing.T) {
	if _, err := os.Stat(filepath.Join(install, "keyboard.dat")); err != nil {
		t.Skip("no install:", err)
	}
	out := t.TempDir()
	if err := convertKeyboard(install, out); err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(filepath.Join(out, "keyboard.json"))
	if err != nil {
		t.Fatal(err)
	}
	var j struct{ Presets map[string]KeyPreset }
	if err := json.Unmarshal(b, &j); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"rpgdefault", "fpsdefault", "mmodefault"} {
		p, ok := j.Presets[name]
		if !ok || len(p.Keys) < 80 || len(p.Keys) != len(p.Mods) {
			t.Errorf("%s: missing or short (%d keys)", name, len(p.Keys))
		}
	}
}

func TestNoKeyboard(t *testing.T) {
	out := t.TempDir()
	if err := convertKeyboard(t.TempDir(), out); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(out, "keyboard.json")); err == nil {
		t.Error("wrote keyboard.json without a keyboard.dat")
	}
}
