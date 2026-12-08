package protocol

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func TestRoundTrip(t *testing.T) {
	cases := []interface{}{
		&Hello{T: THello, V: Version, Char: 7},
		&Input{T: TInput, Seq: 120, Steps: [][5]int{{30, 1, 0, 0, FlagRun}, {30, 1, 0, 1, 0}}, PX: 100.5, PY: -3},
		&Chat{T: TChat, Ch: "say", Text: "hello there"},
		&Target{T: TTarget, ID: 42},
		&Attack{T: TAttack, On: true},
		&Style{T: TStyle, Slot: 2},
		&Style{T: TStyle, Slot: -1, ID: 77},
		&Loot{T: TLoot, Corpse: 9, Index: -1},
		&Equip{T: TEquip, From: 3, To: 40},
		&Use{T: TUse},
		&GM{T: TGM, Line: "goto 103"},
		&Interact{T: TInteract, ID: 900},
		&Buy{T: TBuy, ID: "bronze_hammer"},
		&Sell{T: TSell, Slot: 4},
		&Train{T: TTrain, Spec: "Hammer", N: 2},
		&Restore{T: TRestore, NPC: 31},
		&Delve{T: TDelve, From: "inv", Slot: 3},
		&Delve{T: TDelve, From: "shop", ID: "bronze_hammer"},
		&Delve{T: TDelve, From: "loot", Corpse: 9, Slot: 1},
		&Delve{T: TDelve, From: "spell", ID: "4242"},
	}
	for _, c := range cases {
		b, err := json.Marshal(c)
		if err != nil {
			t.Fatal(err)
		}
		typ, got, err := Decode(b)
		if err != nil {
			t.Fatalf("%s: %v", b, err)
		}
		if want := reflect.ValueOf(c).Elem().FieldByName("T").String(); typ != want {
			t.Errorf("type %q, want %q", typ, want)
		}
		if !reflect.DeepEqual(got, c) {
			t.Errorf("round trip of %s:\n got  %+v\n want %+v", b, got, c)
		}
	}
}

func TestUnknownTypeIgnored(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"from-the-future","x":1}`))
	if typ != "" || v != nil || err != nil {
		t.Errorf("unknown type: %q %v %v", typ, v, err)
	}
}

func TestBadJSON(t *testing.T) {
	if _, _, err := Decode([]byte(`not json`)); err == nil {
		t.Error("garbage must be an error")
	}
	if _, _, err := Decode([]byte(`{"t":"input","steps":"nope"}`)); err == nil {
		t.Error("a malformed body must be an error")
	}
}

func TestDelveInfoMarshals(t *testing.T) {
	d := DelveInfo{T: TDelveInfo, Name: "bronze hammer", Level: 2, Con: true, Lines: []string{"Level 2", "Damage: 1.8 DPS"}}
	b, err := json.Marshal(d)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"t":"delveinfo"`, `"nm":"bronze hammer"`, `"lv":2`, `"con":true`, `"ln":["Level 2"`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("%s lacks %s", b, want)
		}
	}
	var back DelveInfo
	if err := json.Unmarshal(b, &back); err != nil || !reflect.DeepEqual(back, d) {
		t.Errorf("round trip: %v %+v", err, back)
	}
}

func TestDelveSourcesAndEffectNumbers(t *testing.T) {
	for _, src := range []string{"ability", "effect"} {
		_, v, err := Decode([]byte(`{"t":"delve","from":"` + src + `","id":"12"}`))
		if d, ok := v.(*Delve); err != nil || !ok || d.From != src || d.ID != "12" {
			t.Errorf("%s: %+v %v", src, v, err)
		}
	}
	b, _ := json.Marshal(EffectView{ID: 12, Name: "Might"})
	if !strings.Contains(string(b), `"id":12`) {
		t.Errorf("%s lacks its number", b)
	}
	var old Effects
	if err := json.Unmarshal([]byte(`{"t":"effects","list":[{"nm":"Might","k":"buff"}],"speed":1}`), &old); err != nil || old.List[0].ID != 0 {
		t.Errorf("a message without numbers: %+v %v", old, err)
	}
}

func TestDelveInfoSummaryIsAdditive(t *testing.T) {
	// An item's summary rides in mi; a message without one leaves it out.
	d := DelveInfo{T: TDelveInfo, Name: "bronze hammer", Level: 2, Lines: []string{"Level 2"}, Mini: []string{"Level 2", "DPS 1.8  Spd 3.1"}}
	b, _ := json.Marshal(d)
	if !strings.Contains(string(b), `"mi":["Level 2","DPS 1.8  Spd 3.1"]`) {
		t.Errorf("%s lacks mi", b)
	}
	var back DelveInfo
	if err := json.Unmarshal(b, &back); err != nil || !reflect.DeepEqual(back, d) {
		t.Errorf("round trip: %v %+v", err, back)
	}
	b, _ = json.Marshal(DelveInfo{T: TDelveInfo, Name: "Frost Bolt", Lines: []string{}})
	if strings.Contains(string(b), `"mi"`) {
		t.Errorf("a spell's delve carries mi: %s", b)
	}
	var old DelveInfo
	if err := json.Unmarshal([]byte(`{"t":"delveinfo","nm":"x","ln":["a"]}`), &old); err != nil || old.Mini != nil {
		t.Errorf("old shape: %v %+v", err, old)
	}
}

func TestServerMessagesMarshal(t *testing.T) {
	s := Snap{T: TSnap, Tick: 5, Ack: 100, You: Self{X: 1, Y: 2, HP: 10}, Ents: []Entity{{ID: 1, K: "n", Name: "wolf", X: 3}}}
	b, err := json.Marshal(s)
	if err != nil {
		t.Fatal(err)
	}
	var back Snap
	if err := json.Unmarshal(b, &back); err != nil || !reflect.DeepEqual(back, s) {
		t.Errorf("snap round trip: %v\n%+v", err, back)
	}
}

func TestEntityEquipmentIsAdditive(t *testing.T) {
	geared := Entity{ID: 1, K: "n", Name: "guard", Equip: [][4]int{{25, 662, 17, 0}, {10, 311, 0, 0}}}
	b, err := json.Marshal(geared)
	if err != nil {
		t.Fatal(err)
	}
	var back Entity
	if err := json.Unmarshal(b, &back); err != nil || !reflect.DeepEqual(back, geared) {
		t.Errorf("round trip of %s: %+v, %v", b, back, err)
	}
	if b, _ := json.Marshal(Entity{ID: 2, K: "n", Name: "wolf"}); strings.Contains(string(b), `"eq"`) {
		t.Errorf("an ungeared entity must omit eq: %s", b)
	}
	// A client that predates the field decodes the same entity into its own shape.
	var old struct {
		ID   int64  `json:"id"`
		Name string `json:"nm"`
	}
	if err := json.Unmarshal(b, &old); err != nil || old.Name != "guard" {
		t.Errorf("old client: %+v, %v", old, err)
	}
}

func TestPlayerAppearanceIsAdditive(t *testing.T) {
	p := Entity{ID: 9, K: "p", Name: "Grimm", Char: "troll-warrior", Race: 6, Female: true, Face: 3, Hair: 2, GearSet: true,
		Equip: [][4]int{{10, 311, 0, 0}}}
	b, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	var back Entity
	if err := json.Unmarshal(b, &back); err != nil || !reflect.DeepEqual(back, p) {
		t.Errorf("round trip of %s: %+v, %v", b, back, err)
	}
	// A male with no race sent adds nothing to the entity.
	if b, _ := json.Marshal(Entity{ID: 1, K: "p", Name: "x"}); strings.Contains(string(b), `"rc"`) || strings.Contains(string(b), `"fm"`) || strings.Contains(string(b), `"gs"`) || strings.Contains(string(b), `"fc"`) || strings.Contains(string(b), `"hc"`) {
		t.Errorf("an entity without appearance must omit it: %s", b)
	}
	// The inventory always states what you wear, even when it is nothing.
	if b, _ := json.Marshal(Inv{T: TInv, Eq: [][4]int{}}); !strings.Contains(string(b), `"eq":[]`) {
		t.Errorf("inv must carry eq: %s", b)
	}
	// An older client decodes the same entity into its own shape.
	var old struct {
		ID   int64  `json:"id"`
		Name string `json:"nm"`
		Char string `json:"ch"`
	}
	if err := json.Unmarshal(b, &old); err != nil {
		t.Errorf("old client: %v", err)
	}
}

func TestShopMessagesAndInteractionKindAreAdditive(t *testing.T) {
	shop := Shop{T: TShop, NPC: 900, Name: "Smith", Items: []InvItem{
		{Slot: 0, ID: "hammer", Name: "bronze hammer", Count: 1, Kind: "weapon", Line: "Hammer", Detail: "1.8 dps", Price: 1250},
		{Slot: 1, ID: "shield", Name: "round shield", Count: 1, Kind: "shield"},
	}}
	b, err := json.Marshal(shop)
	if err != nil {
		t.Fatal(err)
	}
	var back Shop
	if err := json.Unmarshal(b, &back); err != nil || !reflect.DeepEqual(back, shop) {
		t.Errorf("shop round trip of %s: %+v, %v", b, back, err)
	}
	// A price is only on shop rows: inventory and corpse rows are unchanged.
	if b, _ := json.Marshal(InvItem{Slot: 3, ID: "pelt", Name: "wolf pelt", Count: 1}); strings.Contains(string(b), `"pr"`) {
		t.Errorf("an item with no price must omit pr: %s", b)
	}
	if b, err := json.Marshal(ShopClose{T: TShopClose}); err != nil || string(b) != `{"t":"shopclose"}` {
		t.Errorf("shopclose = %s, %v", b, err)
	}

	merchant := Entity{ID: 900, K: "n", Name: "Smith", Kind: "merchant"}
	b, err = json.Marshal(merchant)
	if err != nil || !strings.Contains(string(b), `"ik":"merchant"`) {
		t.Errorf("merchant entity = %s, %v", b, err)
	}
	var back2 Entity
	if err := json.Unmarshal(b, &back2); err != nil || back2.Kind != "merchant" {
		t.Errorf("ik did not round trip: %+v, %v", back2, err)
	}
	if b, _ := json.Marshal(Entity{ID: 2, K: "n", Name: "wolf"}); strings.Contains(string(b), `"ik"`) {
		t.Errorf("an entity with no interaction must omit ik: %s", b)
	}
	// A client that predates the field decodes the same entity into its own shape.
	var old struct {
		ID   int64  `json:"id"`
		Name string `json:"nm"`
	}
	if err := json.Unmarshal(b, &old); err != nil || old.Name != "Smith" {
		t.Errorf("old client: %+v, %v", old, err)
	}
}

func TestRuleBookMessagesAreAdditive(t *testing.T) {
	if typ, v, err := Decode([]byte(`{"t":"pray"}`)); typ != TPray || v != nil || err != nil {
		t.Errorf("pray decodes as %q %v %v", typ, v, err)
	}
	con := -3
	b, _ := json.Marshal(Entity{ID: 1, K: "n", Con: &con})
	if !strings.Contains(string(b), `"cc":-3`) {
		t.Errorf("con colour missing: %s", b)
	}
	b, _ = json.Marshal(Entity{ID: 2, K: "n"})
	if strings.Contains(string(b), "cc") || strings.Contains(string(b), "own") {
		t.Errorf("an older client's entity grew fields: %s", b)
	}
	b, _ = json.Marshal(Stats{T: TStats, Class: "Warrior", Specs: []SpecRow{{Key: "Sword", Name: "Sword", Level: 3}}, Abilities: []Ability{{Name: "Evade", Level: 1, On: true}}})
	for _, want := range []string{`"t":"stats"`, `"cls":"Warrior"`, `"specs":[{"key":"Sword"`, `"ab":[{"nm":"Evade","lv":1,"on":true}]`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("stats lacks %s: %s", want, b)
		}
	}
	if strings.Contains(string(b), "statMod") || strings.Contains(string(b), "resistMod") || !strings.Contains(string(b), `"resists":[0,0,0,0,0,0,0,0,0]`) {
		t.Errorf("an unbuffed sheet carries resists and no mods: %s", b)
	}
	mod, res := [8]int{12, 12}, [9]int{0, 0, 0, 0, 0, 24}
	b, _ = json.Marshal(Stats{T: TStats, Resists: [9]int{3, 5, 0, 0, 0, 30}, StatMod: &mod, ResistMod: &res})
	for _, want := range []string{`"resists":[3,5,0,0,0,30,0,0,0]`, `"statMod":[12,12,0,0,0,0,0,0]`, `"resistMod":[0,0,0,0,0,24,0,0,0]`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("buffed stats lacks %s: %s", want, b)
		}
	}
	b, _ = json.Marshal(Healer{T: THealer, NPC: 3, Lost: 2, Price: 352, Total: 704})
	if !strings.Contains(string(b), `"total":704`) {
		t.Errorf("healer: %s", b)
	}
}

func TestEffectsMessage(t *testing.T) {
	b, _ := json.Marshal(Effects{T: TEffects, List: []EffectView{{Name: "Shroud of Doubt", Kind: "slow", Icon: 10082, Left: 4.5, Of: 5}}, Speed: 0.5})
	for _, want := range []string{`"t":"effects"`, `"list":[{"nm":"Shroud of Doubt","k":"slow","ic":10082,"left":4.5,"of":5}]`, `"speed":0.5`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("effects lacks %s: %s", want, b)
		}
	}
	if strings.Contains(string(b), "held") {
		t.Errorf("held is sent only while held: %s", b)
	}
	b, _ = json.Marshal(Event{K: "spell", From: 1, To: 2, Text: "Spirit Bolt", Amount: 24})
	if string(b) != `{"k":"spell","from":1,"to":2,"n":24,"x":"Spirit Bolt"}` {
		t.Errorf("spell event: %s", b)
	}
}

func TestCastEvent(t *testing.T) {
	b, _ := json.Marshal(Event{K: "cast", From: 5, To: 7, Text: "Simple Runebolt", Dur: 2.5})
	if string(b) != `{"k":"cast","from":5,"to":7,"x":"Simple Runebolt","dur":2.5}` {
		t.Errorf("cast event: %s", b)
	}
	b, _ = json.Marshal(Event{K: "hit", From: 1, To: 2, Amount: 3})
	if strings.Contains(string(b), "dur") {
		t.Errorf("dur appears on other events: %s", b)
	}
}

func TestGroupMessages(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"groupop","op":"invite","name":"Sigrid"}`))
	if err != nil || typ != TGroupOp {
		t.Fatalf("groupop: %v %v", typ, err)
	}
	if op := v.(*GroupOp); op.Op != GroupInvite || op.Name != "Sigrid" || op.ID != 0 {
		t.Errorf("groupop decoded as %+v", op)
	}
	b, _ := json.Marshal(Group{T: TGroup, Members: []GroupMember{{Name: "Ragnar", Level: 10, Class: "Warrior", HP: 80, End: 100, Zone: 100, ZoneN: "Vale of Mularn", InRange: true, You: true}}})
	want := `{"t":"group","members":[{"name":"Ragnar","level":10,"class":"Warrior","hp":80,"end":100,"zone":100,"zoneName":"Vale of Mularn","inRange":true,"you":true}]}`
	if string(b) != want {
		t.Errorf("group: %s", b)
	}
	b, _ = json.Marshal(GroupInv{T: TGroupInv, From: "Ragnar", Secs: 60})
	if string(b) != `{"t":"groupinv","from":"Ragnar","secs":60}` {
		t.Errorf("groupinv: %s", b)
	}
}

func TestResurrectionMessages(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"rez-answer","accept":true}`))
	if err != nil || typ != TRezAnswer {
		t.Fatalf("rez-answer: %v %v", typ, err)
	}
	if a := v.(*RezAnswer); !a.Accept {
		t.Errorf("rez-answer decoded as %+v", a)
	}
	b, _ := json.Marshal(RezOffer{T: TRezOffer, From: "Sigrid", Health: 30, Power: 10, Secs: 15})
	if string(b) != `{"t":"rez-offer","from":"Sigrid","health":30,"power":10,"secs":15}` {
		t.Errorf("rez-offer: %s", b)
	}
	b, _ = json.Marshal(RezOffer{T: TRezOffer})
	if string(b) != `{"t":"rez-offer","secs":0}` {
		t.Errorf("a withdrawn offer: %s", b)
	}
}

func TestConcentrationMessages(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"conc-cancel","id":3}`))
	if err != nil || typ != TConcCancel || v.(*ConcCancel).ID != 3 {
		t.Fatalf("conc-cancel: %v %v %v", typ, v, err)
	}
	b, _ := json.Marshal(Conc{T: TConc, Max: 92, Used: 6, List: []ConcView{{ID: 1, Spell: 8001, Name: "Blessing of Might", Target: "Ragnar", Cost: 6}}})
	want := `{"t":"conc","max":92,"used":6,"list":[{"id":1,"sp":8001,"nm":"Blessing of Might","tg":"Ragnar","cost":6}]}`
	if string(b) != want {
		t.Errorf("conc: %s", b)
	}
	b, _ = json.Marshal(EffectView{Name: "Blessing of Might", Kind: "buff", Conc: true})
	if !strings.Contains(string(b), `"cc":true`) {
		t.Errorf("a concentration effect: %s", b)
	}
	b, _ = json.Marshal(EffectView{Name: "Mind Agony", Kind: "dot", Left: 5, Of: 10})
	if strings.Contains(string(b), "cc") {
		t.Errorf("cc appears on a timed effect: %s", b)
	}
}

// A song is marked in the book, and the effects message names the one that is
// on; both are absent otherwise, so an older client sees nothing new.
func TestSongFieldsAreAdditive(t *testing.T) {
	b, _ := json.Marshal(BookSpell{ID: 3613, Name: "Simple Song of Rest", Level: 1, Type: "HealthRegenBuff", Target: "Group", OK: true, Pulse: true})
	if !strings.Contains(string(b), `"pl":true`) {
		t.Errorf("a song is not marked in the book: %s", b)
	}
	b, _ = json.Marshal(BookSpell{ID: 3501, Name: "Thor's Minor Bolt", Level: 1, OK: true})
	if strings.Contains(string(b), `"pl"`) {
		t.Errorf("an ordinary spell is marked as a song: %s", b)
	}
	b, _ = json.Marshal(Effects{T: TEffects, List: []EffectView{{Name: "Simple Song of Travel", Kind: "speed", Left: 6, Of: 6}}, Speed: 1.44, Song: 3608})
	for _, want := range []string{`"k":"speed"`, `"speed":1.44`, `"song":3608`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("effects lacks %s: %s", want, b)
		}
	}
	b, _ = json.Marshal(Effects{T: TEffects, List: []EffectView{}, Speed: 1})
	if strings.Contains(string(b), "song") {
		t.Errorf("song is sent when none is on: %s", b)
	}
	var older struct {
		T     string  `json:"t"`
		Speed float64 `json:"speed"`
	}
	b, _ = json.Marshal(Effects{T: TEffects, Speed: 1.44, Song: 3608})
	if err := json.Unmarshal(b, &older); err != nil || older.Speed != 1.44 {
		t.Errorf("an older client reads %+v, %v", older, err)
	}
}

func TestPetMessages(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"pet-cmd","cmd":"attack"}`))
	if err != nil || typ != TPetCmd || v.(*PetCmd).Cmd != "attack" {
		t.Fatalf("pet-cmd: %v %v %v", typ, v, err)
	}
	b, _ := json.Marshal(Pet{T: TPet, ID: 1500000001, Name: "spirit fighter", Level: 8, HP: 0.5, Stance: "defensive", Mode: "follow",
		Minions: []PetMinion{{ID: 1500000002, Name: "bonemage", Level: 7, HP: 1}}})
	want := `{"t":"pet","id":1500000001,"nm":"spirit fighter","lv":8,"hp":0.5,"st":"defensive","md":"follow","mn":[{"id":1500000002,"nm":"bonemage","lv":7,"hp":1}]}`
	if string(b) != want {
		t.Errorf("pet = %s\nwant %s", b, want)
	}
	b, _ = json.Marshal(Pet{T: TPet, Closed: true})
	if string(b) != `{"t":"pet","hp":0,"cl":true}` {
		t.Errorf("a closed pet = %s", b)
	}
	b, _ = json.Marshal(Entity{ID: 1, K: "n", Name: "wolf", Owner: "Alice"})
	if !strings.Contains(string(b), `"ow":"Alice"`) {
		t.Errorf("an entity does not carry its owner: %s", b)
	}
}

func TestShootMessage(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"shoot","mode":"critical"}`))
	if err != nil || typ != TShoot || v.(*Shoot).Mode != "critical" {
		t.Fatalf("shoot: %v %v %v", typ, v, err)
	}
	typ, v, err = Decode([]byte(`{"t":"shoot"}`))
	if err != nil || typ != TShoot || v.(*Shoot).Mode != "" {
		t.Fatalf("a plain shoot: %v %v %v", typ, v, err)
	}
}

func TestUseItemMessage(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"use-item","slot":3}`))
	if err != nil || typ != TUseItem || v.(*UseItem).Slot != 3 {
		t.Fatalf("use-item: %v %v %v", typ, v, err)
	}
	b, _ := json.Marshal(InvItem{Slot: 40, ID: "axe", Name: "axe", Count: 1, Poison: 2})
	if !strings.Contains(string(b), `"ps":2`) {
		t.Errorf("a poisoned weapon is %s", b)
	}
}

func TestTaskMessages(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"ask-task","id":901}`))
	if err != nil || typ != TAskTask || v.(*AskTask).ID != 901 {
		t.Fatalf("ask-task: %v %v %v", typ, v, err)
	}
	typ, _, err = Decode([]byte(`{"t":"abandon-task"}`))
	if err != nil || typ != TAbandonTask {
		t.Fatalf("abandon-task: %v %v", typ, err)
	}
	b, _ := json.Marshal(Task{T: TTask, On: true, Kind: "kill", Name: "Kill Task", Text: "Find a wolf", Giver: "Sir Gudrun", Left: 7000, Finish: 1, Max: 8})
	want := `{"t":"task","on":true,"k":"kill","nm":"Kill Task","tx":"Find a wolf","gv":"Sir Gudrun","left":7000,"n":1,"max":8}`
	if string(b) != want {
		t.Errorf("a task is %s, want %s", b, want)
	}
	b, _ = json.Marshal(Task{T: TTask, Max: 5})
	if string(b) != `{"t":"task","on":false,"n":0,"max":5}` {
		t.Errorf("no task is %s", b)
	}
}

// An event carries the client effect of its spell as fx, and says nothing when
// it has none, so older clients and spell-less events are unchanged.
func TestEventClientEffectIsAdditive(t *testing.T) {
	with, _ := json.Marshal(Event{K: "spell", From: 1, To: 2, Text: "Minor Dusk Dart", FX: 2501})
	if !strings.Contains(string(with), `"fx":2501`) {
		t.Errorf("an event with a client effect marshals as %s", with)
	}
	without, _ := json.Marshal(Event{K: "hit", From: 1, To: 2, Amount: 5})
	if strings.Contains(string(without), "fx") {
		t.Errorf("an event with none marshals as %s", without)
	}
}

func TestPostureFieldsAreAdditive(t *testing.T) {
	with, _ := json.Marshal(Entity{ID: 1, K: "p", Posture: "air", VZ: 120.5})
	if !strings.Contains(string(with), `"ps":"air"`) || !strings.Contains(string(with), `"vz":120.5`) {
		t.Errorf("a player in the air marshals as %s", with)
	}
	without, _ := json.Marshal(Entity{ID: 1, K: "p"})
	if strings.Contains(string(without), `"ps"`) || strings.Contains(string(without), `"vz"`) {
		t.Errorf("a standing player marshals as %s", without)
	}
	self, _ := json.Marshal(Self{Air: true, VZ: 5, Peak: 9000, Jumped: true})
	for _, k := range []string{`"air":true`, `"vz":5`, `"pk":9000`, `"jp":true`} {
		if !strings.Contains(string(self), k) {
			t.Errorf("your vertical state lacks %s: %s", k, self)
		}
	}
	plain, _ := json.Marshal(Self{})
	if strings.Contains(string(plain), `"air"`) || strings.Contains(string(plain), `"jp"`) {
		t.Errorf("a body on the ground marshals as %s", plain)
	}
	fx, _ := json.Marshal(Effects{T: TEffects, Spr: true})
	if !strings.Contains(string(fx), `"spr":true`) {
		t.Errorf("effects while sprinting marshal as %s", fx)
	}
}

func TestJumpIsAFlagBit(t *testing.T) {
	if FlagRun != 1 || FlagJump != 2 {
		t.Errorf("flags run %d jump %d, want 1 and 2", FlagRun, FlagJump)
	}
}

func TestGroundTargetIsAdditive(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"gt","x":100.5,"y":200,"z":30}`))
	g, ok := v.(*GroundTarget)
	if err != nil || typ != TGroundTarget || !ok || g.X != 100.5 || g.Y != 200 || g.Z != 30 || g.Clear {
		t.Fatalf("a ground target decodes as %v %#v %v", typ, v, err)
	}
	_, v, _ = Decode([]byte(`{"t":"gt","clear":true}`))
	if g, ok := v.(*GroundTarget); !ok || !g.Clear {
		t.Errorf("a clear request decodes as %#v", v)
	}
	with, _ := json.Marshal(Self{Ground: []float64{1, 2, 3}})
	if !strings.Contains(string(with), `"gt":[1,2,3]`) {
		t.Errorf("a ground target marshals as %s", with)
	}
	without, _ := json.Marshal(Self{})
	if strings.Contains(string(without), `"gt"`) {
		t.Errorf("no ground target marshals as %s", without)
	}
	book, _ := json.Marshal(BookSpell{ID: 1, HP: true})
	if !strings.Contains(string(book), `"hp":true`) {
		t.Errorf("a spell paid in health marshals as %s", book)
	}
}

func TestTradeMessages(t *testing.T) {
	typ, v, err := Decode([]byte(`{"t":"tradeop","op":"add","slot":3}`))
	op, ok := v.(*TradeOp)
	if err != nil || typ != TTradeOp || !ok || op.Op != "add" || op.Slot != 3 {
		t.Fatalf("a trade request decodes as %v %#v %v", typ, v, err)
	}
	b, _ := json.Marshal(Trade{T: TTrade, With: "Bjorn", Mine: TradeSide{Items: []InvItem{}, Money: 5, OK: true}, Theirs: TradeSide{Items: []InvItem{}}})
	if string(b) != `{"t":"trade","with":"Bjorn","mine":{"items":[],"mo":5,"ok":true},"theirs":{"items":[],"mo":0}}` {
		t.Errorf("a trade marshals as %s", b)
	}
	// The accept wait is additive: a trade still waiting says how long is left.
	w, _ := json.Marshal(Trade{T: TTrade, With: "Bjorn", Mine: TradeSide{Items: []InvItem{}}, Theirs: TradeSide{Items: []InvItem{}}, Wait: 2500})
	if !strings.HasSuffix(string(w), `"mo":0},"wait":2500}`) {
		t.Errorf("a waiting trade marshals as %s", w)
	}
	var back Trade
	if err := json.Unmarshal([]byte(`{"t":"trade","with":"Bjorn","mine":{"items":[],"mo":0},"theirs":{"items":[],"mo":0}}`), &back); err != nil || back.Wait != 0 {
		t.Errorf("a trade without wait decodes as %+v %v", back, err)
	}
	c, _ := json.Marshal(TradeClose{T: TTradeClose, Why: "Too far."})
	if string(c) != `{"t":"tradeclose","why":"Too far."}` {
		t.Errorf("a cancelled trade marshals as %s", c)
	}
}

func TestSocialFieldsAreAdditive(t *testing.T) {
	b, _ := json.Marshal(Friends{T: TFriends, List: []Friend{{Name: "Bjorn", On: true}, {Name: "Sigrid"}}})
	if string(b) != `{"t":"friends","list":[{"nm":"Bjorn","on":true},{"nm":"Sigrid"}]}` {
		t.Errorf("a friends list marshals as %s", b)
	}
	foe, _ := json.Marshal(Entity{ID: 1, K: "p", Foe: true})
	plain, _ := json.Marshal(Entity{ID: 1, K: "p"})
	if !strings.Contains(string(foe), `"foe":true`) || strings.Contains(string(plain), `"foe"`) {
		t.Errorf("the duel flag: %s and %s", foe, plain)
	}
	fl, _ := json.Marshal(Self{Follow: true})
	none, _ := json.Marshal(Self{})
	if !strings.Contains(string(fl), `"fl":true`) || strings.Contains(string(none), `"fl"`) {
		t.Errorf("the follow flag: %s and %s", fl, none)
	}
}

func TestDuelAsk(t *testing.T) {
	b, _ := json.Marshal(DuelAsk{T: TDuelAsk, From: "Thora", Secs: 30})
	if string(b) != `{"t":"duelask","from":"Thora","secs":30}` {
		t.Errorf("a challenge marshals as %s", b)
	}
}

func TestGuildInfo(t *testing.T) {
	b, _ := json.Marshal(GuildInfo{T: TGuild, Name: "Hammers", Rank: 0, Title: "Guildmaster", Perms: 511, Members: []GuildMember{{Name: "Thora", Rank: 0, On: true, Level: 20, Class: "Warrior"}}})
	want := `{"t":"guild","nm":"Hammers","rk":0,"ti":"Guildmaster","pm":511,"mem":[{"nm":"Thora","rk":0,"on":true,"lv":20,"cl":"Warrior"}]}`
	if string(b) != want {
		t.Errorf("a guild marshals as %s, want %s", b, want)
	}
	none, _ := json.Marshal(GuildInfo{T: TGuild, Members: []GuildMember{}})
	if string(none) != `{"t":"guild","rk":0,"pm":0,"mem":[]}` {
		t.Errorf("no guild marshals as %s", none)
	}
}

func TestTrainerGreetingAndUnlocksAreAdditive(t *testing.T) {
	b, _ := json.Marshal(Trainer{T: TTrainer, Specs: []SpecRow{{Key: "Axe"}}})
	if s := string(b); strings.Contains(s, "say") || strings.Contains(s, "gives") {
		t.Errorf("empty fields sent: %s", s)
	}
	b, _ = json.Marshal(Trainer{T: TTrainer, Say: "Welcome", Specs: []SpecRow{{Key: "Axe", Gives: []Unlock{{Level: 2, Name: "Plan", Kind: "style"}}}}})
	if s := string(b); !strings.Contains(s, `"say":"Welcome"`) || !strings.Contains(s, `"gives":[{"lv":2,"nm":"Plan","k":"style"}]`) {
		t.Errorf("fields missing: %s", s)
	}
}

func TestGroupMemberPosition(t *testing.T) {
	x, y := 30100, 0
	b, _ := json.Marshal(GroupMember{Name: "Sigrid", X: &x, Y: &y})
	if !strings.Contains(string(b), `"x":30100,"y":0`) {
		t.Errorf("position missing (zero must be kept): %s", b)
	}
	b, _ = json.Marshal(GroupMember{Name: "Sigrid"})
	if strings.Contains(string(b), `"x"`) || strings.Contains(string(b), `"y"`) {
		t.Errorf("position present for a member elsewhere: %s", b)
	}
}
