package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

// KeyPreset is one section of the install's keyboard.dat: the four keyboard
// options and, per stock slot, the key and its modifier bits. The converter
// only copies; what a slot means is the client's business (web/keymap.js).
type KeyPreset struct {
	Options map[string]int `json:"options"` // ModifiersBreakMoveKeys, ForwardBreaksRunlock, AltModifier, CtrlModifier
	Keys    []int          `json:"keys"`    // keys[n]: a DirectInput scancode, 100 and up a mouse button, 0 none
	Mods    []int          `json:"mods"`    // mods[n]: bit 1 Shift, 2 Ctrl, 4 Alt
}

var keyLine = regexp.MustCompile(`^(key|shift)(\d+)$`)

// parseKeyboard reads keyboard.dat: INI sections named after the preset
// ("rpgdefault"), each with the options and keyNN / shiftNN lines.
func parseKeyboard(text string) map[string]*KeyPreset {
	out := map[string]*KeyPreset{}
	var cur *KeyPreset
	for _, l := range strings.Split(strings.ReplaceAll(text, "\r", ""), "\n") {
		l = strings.TrimSpace(l)
		if strings.HasPrefix(l, "[") && strings.HasSuffix(l, "]") {
			cur = &KeyPreset{Options: map[string]int{}}
			out[strings.ToLower(l[1:len(l)-1])] = cur
			continue
		}
		k, v, ok := strings.Cut(l, "=")
		if cur == nil || !ok {
			continue
		}
		n, err := strconv.Atoi(strings.TrimSpace(v))
		if err != nil {
			continue
		}
		k = strings.TrimSpace(k)
		m := keyLine.FindStringSubmatch(k)
		if m == nil {
			cur.Options[k] = n
			continue
		}
		slot, _ := strconv.Atoi(m[2])
		for len(cur.Keys) <= slot {
			cur.Keys = append(cur.Keys, 0)
			cur.Mods = append(cur.Mods, 0)
		}
		if m[1] == "key" {
			cur.Keys[slot] = n
		} else {
			cur.Mods[slot] = n
		}
	}
	return out
}

// convertKeyboard writes <out>/keyboard.json from the install's keyboard.dat.
// An install without one has no presets, and the client uses its own.
func convertKeyboard(game, out string) error {
	b, err := os.ReadFile(filepath.Join(game, "keyboard.dat"))
	if err != nil {
		fmt.Printf("no keyboard presets (%v); skipped\n", err)
		return nil
	}
	p := parseKeyboard(string(b))
	j, err := json.Marshal(map[string]any{"presets": p})
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(out, "keyboard.json"), j, 0o644); err != nil {
		return err
	}
	fmt.Printf("keyboard: %d presets\n", len(p))
	return nil
}
