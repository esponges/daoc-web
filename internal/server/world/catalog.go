package world

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"daocweb/internal/importer"
	"daocweb/internal/server/rules"

	_ "modernc.org/sqlite"
)

// Item is an item template as the game rules use it.
type Item struct {
	ID            string
	Name          string
	Level         int
	Quality       int
	DPS           float64 // damage per second, from the table's tenths
	Speed         float64 // seconds a swing, from tenths
	AF            int     // armour factor, for armour
	Hand          int
	DamageType    int
	ObjectType    int
	ItemType      int
	Model         int
	Price         int64
	Realm         int
	Droppable     bool
	LevelReq      int
	Absorb        int         // armour absorption percent
	Bonus         int         // enchantment percent
	Condition     float64     // 0..1 of its maximum
	Bonuses       []ItemBonus // stat and skill bonuses
	ProcSpell     int         // the spell it fires on a landed blow, 0 for none
	ProcChance    int         // percent, 0 for the default
	PackSize      int         // how many a merchant sells at the price (arrows come in packs), 0 for one
	MaxCount      int         // the most a stack holds, 0 for the default
	PoisonSpell   int         // a poison item: the spell it puts on a weapon
	PoisonCharges int         // and how many hits it lasts
}

// ItemBonus is one bonus an item gives, by the item table's bonus type numbers.
type ItemBonus struct {
	Type, Amount int
}

// Object types the rules care about, as the item table numbers them.
const (
	ObjHammer = 12
	ObjShield = 42
)

// IsWeapon reports whether the item is something held to fight with.
func (i *Item) IsWeapon() bool { return i.ItemType == 10 || i.ItemType == 11 || i.ItemType == 12 }

// TwoHanded is a weapon held in both hands.
func (i *Item) TwoHanded() bool { return i.IsWeapon() && (i.Hand == 1 || i.ItemType == 12) }

// IsShield is a shield.
func (i *Item) IsShield() bool { return i.ObjectType == ObjShield }

// IsArmour is something worn on the body.
func (i *Item) IsArmour() bool { return i.ObjectType >= 32 && i.ObjectType <= 38 }

// StyleDef is one style from the style table.
type StyleDef struct {
	ID         int
	Class      int
	Name       string
	Spec       string
	SpecLevel  int
	Icon       int
	Endurance  int
	Stealth    bool // may be used only from stealth (Backstab)
	OpenType   int  // 0 offensive/anytime, 1 defensive, 2 positional
	OpenValue  int
	ResultReq  int // for offensive and defensive: what had to happen
	WeaponReq  int
	GrowthRate float64
	GrowthOff  float64
	BonusToHit int
	BonusToDef int
	// Anim is the database's TwoHandAnimation: the client style (a row of the
	// install's styles.csv, as Icon is) the style animates as with a two-handed
	// weapon. 0 when it has none.
	Anim int
}

// ClientStyle is the row of the install's styles.csv the style animates as:
// its Icon, or with a two-handed weapon its two-handed animation.
func (s *StyleDef) ClientStyle(twoHanded bool) int {
	if twoHanded && s.Anim > 0 {
		return s.Anim
	}
	return s.Icon
}

// Spawn is an NPC placement from the world store.
type Spawn struct {
	ID         int64
	Zone       int
	Name       string
	Guild      string
	Equip      string // equipment template id, "" for none
	Model      int
	X, Y, Z    float64
	Heading    int
	Level      int
	Size       int
	Speed      int
	Template   int
	Roam       int
	RespawnS   int
	AggroLevel int
	AggroRange int
	Realm      int
	Flags      int
	ClassType  string // the community class type, "" when the store predates it
	ItemsList  string // merchant stock list id, "" for none
	Race       int    // the race table row its resists come from, 0 for none
	Levels     []int  // the levels it may spawn at, from a template that replaces the row; nil uses Level
	Faction    int    // the camp it belongs to, 0 for none: only a creature with one calls for help
}

// Template is the optional fixed stats of an NPC kind.
type Template struct {
	ID        int
	Name      string
	Parry     int
	Evade     int
	Block     int
	Tether    int
	LevelLo   int
	LevelHi   int
	MeleeType int // damage type of its blows: 1 crush, 2 slash, 3 thrust
	Model     int // the first of its models
	Size      int
	Speed     int
	// From the extra template table (a store imported before pets lacks it).
	Equip    string // equipment template id
	BodyType int
	LeftHand int    // percent chance of a left-hand swing
	Models   string // every model it may be drawn with, separated by semicolons
	Styles   string
}

// LootEntry is one row of a loot table.
type LootEntry struct {
	Item   string
	Chance int
	Count  int
}

// OneTimeDrop is an item each character is given once, from the first kill of
// its creature at or above a level.
type OneTimeDrop struct {
	Item     string
	MinLevel int
}

// Start is where a new character begins.
type Start struct {
	Zone    int
	X, Y, Z float64
	Heading int
}

// Exit is a zone exit.
type Exit struct {
	SrcZone    int
	X, Y, Z    float64
	DstZone    int
	TX, TY, TZ float64
	Heading    int
	Realm      int
}

// Bind is a place to come back to after death.
type Bind struct {
	Zone    int
	X, Y, Z float64
	Radius  int
	Realm   int
}

// ZoneInfo is a row of the zone table.
type ZoneInfo struct {
	ID        int
	Region    int
	Name      string
	Realm     int
	Converted bool
	// Where the zone sits in its region, in 8192-unit blocks, and how many
	// blocks it spans, which is how neighbouring zones are found.
	OffX, OffY, W, H int
}

// Catalog is the imported world, loaded into memory. It is read-only after
// Load, so zones share it without locks.
type Catalog struct {
	Items     map[string]*Item
	Styles    []StyleDef
	Templates map[int]*Template
	Zones     map[int]*ZoneInfo
	Exits     []Exit
	Binds     []Bind
	Starts    []struct {
		Realm, Race, Class int
		Start
	}
	Loot           map[string][]LootEntry   // lower-case loot template -> entries
	Gear           map[string][][4]int      // equipment template -> [slot, model, colour, extension] per worn piece
	hasGear        bool                     // spawn.equip exists (a world.db imported before equipment was kept lacks it)
	MobLoot        map[string][]string      // lower-case mob name -> loot template names
	DropCount      map[string]int           // lower-case mob name -> the most random named drops a kill keeps; 0 for no cap
	OneTime        map[string][]OneTimeDrop // lower-case mob name -> its one-time drops
	Stock          map[string][]string      // merchant list id -> item ids, in page then slot order
	Recipes        map[string]*Recipe       // what tradeskills make, by product item id
	RecipesBySkill map[int][]*Recipe        // the same by skill, easiest first
	Routes         map[string]*Route        // horse routes by lowercase path id, which a ticket item shares
	hasShops       bool                     // spawn.classtype and merchant_stock exist (a world.db imported before merchants lacks them)
	hasRules       bool                     // item bonuses, races and abilities exist (a world.db imported before the rule book lacks them)
	hasLevels      bool                     // spawn.levels exists (a world.db imported before templates were honoured lacks it)
	hasFaction     bool                     // spawn.faction exists (a world.db imported before factions lacks it, and nothing calls for help)
	FactionFriends map[int]map[int]bool     // faction -> the factions that help it, both ways
	Resists        map[int]map[int]float64  // race -> damage type -> percent
	RaceNames      map[int]string           // race -> name, for the character sheet
	ClassSpecs     map[int][]string         // class -> its spec and career keys
	SpecNames      map[string]string        // spec key -> name
	Grants         map[int][]rules.Grant    // class -> the ability grants of its careers and specs
	Unsafe         []UnsafeStart            // starts the start rule replaced, from checkStarts
	StartEquip     map[int][]string         // class -> the items it starts with, in the table's order; nil when the store predates the table
	Spells         map[int]*SpellDef        // spell id -> spell, those something in the world casts
	LineSpells     map[string][]LineSpell   // spec -> the spells of its lines
	TemplateSpells map[int][]int            // npc template id -> its spells, in order
	StyleSpells    []StyleSpell             // spells styles fire when they land
	replaced       map[int]UnsafeStart      // index in Starts -> its replacement
	dropOnce       sync.Once
	dropPool       map[int][]string
	db             *sql.DB
}

// LoadCatalog reads world.db.
func LoadCatalog(path string) (*Catalog, error) {
	db, err := sql.Open("sqlite", "file:"+path+"?mode=ro")
	if err != nil {
		return nil, err
	}
	c := &Catalog{db: db, Items: map[string]*Item{}, Templates: map[int]*Template{}, Zones: map[int]*ZoneInfo{},
		Loot: map[string][]LootEntry{}, MobLoot: map[string][]string{}, DropCount: map[string]int{}, OneTime: map[string][]OneTimeDrop{}, Stock: map[string][]string{}}
	q := func(query string, scan func(*sql.Rows) error) error {
		rows, err := db.Query(query)
		if err != nil {
			return fmt.Errorf("world store: %w", err)
		}
		defer rows.Close()
		for rows.Next() {
			if err := scan(rows); err != nil {
				return err
			}
		}
		return rows.Err()
	}
	if err := q(`SELECT id,region,name,realm,converted,offset_x,offset_y,width,height FROM zone`, func(r *sql.Rows) error {
		z := &ZoneInfo{}
		if err := r.Scan(&z.ID, &z.Region, &z.Name, &z.Realm, &z.Converted, &z.OffX, &z.OffY, &z.W, &z.H); err != nil {
			return err
		}
		c.Zones[z.ID] = z
		return nil
	}); err != nil {
		return nil, err
	}
	c.Gear = map[string][][4]int{}
	var gearTables int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE (type='table' AND name='npc_equip') OR (type='table' AND name='spawn' AND sql LIKE '%equip TEXT%')`).Scan(&gearTables)
	if c.hasGear = gearTables == 2; c.hasGear {
		if err := q(`SELECT template,slot,model,color,ext FROM npc_equip ORDER BY template,slot`, func(r *sql.Rows) error {
			var id string
			var g [4]int
			if err := r.Scan(&id, &g[0], &g[1], &g[2], &g[3]); err != nil {
				return err
			}
			c.Gear[id] = append(c.Gear[id], g)
			return nil
		}); err != nil {
			return nil, err
		}
	}
	var ruleParts int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE type='table' AND (name IN ('item_bonus','spec_ability') OR (name='item' AND sql LIKE '%max_condition%') OR (name='spawn' AND sql LIKE '%race INTEGER%'))`).Scan(&ruleParts)
	c.hasRules = ruleParts == 4
	var levelCols int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE type='table' AND name='spawn' AND sql LIKE '%levels TEXT%'`).Scan(&levelCols)
	c.hasLevels = levelCols == 1
	var factionParts int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE type='table' AND (name='faction_friend' OR (name='spawn' AND sql LIKE '%faction INTEGER%'))`).Scan(&factionParts)
	c.FactionFriends = map[int]map[int]bool{}
	if c.hasFaction = factionParts == 2; c.hasFaction {
		if err := q(`SELECT faction,friend FROM faction_friend`, func(r *sql.Rows) error {
			var a, b int
			if err := r.Scan(&a, &b); err != nil {
				return err
			}
			c.addFactionFriends(a, b)
			return nil
		}); err != nil {
			return nil, err
		}
	}
	itemCols := "0,100,1"
	if c.hasRules {
		itemCols = "COALESCE(bonus,0),COALESCE(condition,0),COALESCE(max_condition,0)"
	}
	if err := q(`SELECT id,name,level,quality,dps_af,spd_abs,hand,damage_type,object_type,item_type,model,price,realm,droppable,COALESCE(level_req,0),`+itemCols+` FROM item`, func(r *sql.Rows) error {
		it := &Item{}
		var dps, spd int
		var drop int
		var cond, maxCond int
		if err := r.Scan(&it.ID, &it.Name, &it.Level, &it.Quality, &dps, &spd, &it.Hand, &it.DamageType, &it.ObjectType, &it.ItemType, &it.Model, &it.Price, &it.Realm, &drop, &it.LevelReq, &it.Bonus, &cond, &maxCond); err != nil {
			return err
		}
		it.DPS, it.Speed, it.AF, it.Absorb = float64(dps)/10, float64(spd)/10, dps, spd
		it.Condition = 1
		if maxCond > 0 && cond > 0 && cond < maxCond {
			it.Condition = float64(cond) / float64(maxCond)
		}
		it.Droppable = drop != 0
		c.Items[it.ID] = it
		return nil
	}); err != nil {
		return nil, err
	}
	if err := q(`SELECT id,class_id,name,spec,spec_level,icon,endurance,opening_type,opening_value,result_req,weapon_req,growth_rate,growth_offset,bonus_hit,bonus_def,anim,COALESCE(stealth,0) FROM style`, func(r *sql.Rows) error {
		s := StyleDef{}
		var stealth int
		if err := r.Scan(&s.ID, &s.Class, &s.Name, &s.Spec, &s.SpecLevel, &s.Icon, &s.Endurance, &s.OpenType, &s.OpenValue, &s.ResultReq, &s.WeaponReq, &s.GrowthRate, &s.GrowthOff, &s.BonusToHit, &s.BonusToDef, &s.Anim, &stealth); err != nil {
			return err
		}
		s.Stealth = stealth != 0
		c.Styles = append(c.Styles, s)
		return nil
	}); err != nil {
		return nil, err
	}
	if err := q(`SELECT id,name,parry,evade,block,tether,level_lo,level_hi,COALESCE(melee_type,0),COALESCE(model,0),COALESCE(size_lo,0),COALESCE(speed,0) FROM npc_template`, func(r *sql.Rows) error {
		t := &Template{}
		if err := r.Scan(&t.ID, &t.Name, &t.Parry, &t.Evade, &t.Block, &t.Tether, &t.LevelLo, &t.LevelHi, &t.MeleeType, &t.Model, &t.Size, &t.Speed); err != nil {
			return err
		}
		c.Templates[t.ID] = t
		return nil
	}); err != nil {
		return nil, err
	}
	var hasExt int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE type='table' AND name='npc_template_ext'`).Scan(&hasExt)
	if hasExt > 0 {
		if err := q(`SELECT template,COALESCE(equip,''),COALESCE(body_type,0),COALESCE(left_hand,0),COALESCE(styles,''),COALESCE(models,'') FROM npc_template_ext`, func(r *sql.Rows) error {
			var id int
			var equip, styles, models string
			var body, left int
			if err := r.Scan(&id, &equip, &body, &left, &styles, &models); err != nil {
				return err
			}
			if t := c.Templates[id]; t != nil {
				t.Equip, t.BodyType, t.LeftHand, t.Styles, t.Models = equip, body, left, styles, models
			}
			return nil
		}); err != nil {
			return nil, err
		}
	}
	if err := q(`SELECT src_zone,sx,sy,sz,dst_zone,tx,ty,tz,heading,realm FROM zonepoint`, func(r *sql.Rows) error {
		e := Exit{}
		if err := r.Scan(&e.SrcZone, &e.X, &e.Y, &e.Z, &e.DstZone, &e.TX, &e.TY, &e.TZ, &e.Heading, &e.Realm); err != nil {
			return err
		}
		c.Exits = append(c.Exits, e)
		return nil
	}); err != nil {
		return nil, err
	}
	if err := q(`SELECT zone,x,y,z,radius,realm FROM bindpoint`, func(r *sql.Rows) error {
		b := Bind{}
		if err := r.Scan(&b.Zone, &b.X, &b.Y, &b.Z, &b.Radius, &b.Realm); err != nil {
			return err
		}
		c.Binds = append(c.Binds, b)
		return nil
	}); err != nil {
		return nil, err
	}
	if err := q(`SELECT realm,race,class,zone,x,y,z,heading FROM startup`, func(r *sql.Rows) error {
		var s struct {
			Realm, Race, Class int
			Start
		}
		if err := r.Scan(&s.Realm, &s.Race, &s.Class, &s.Zone, &s.X, &s.Y, &s.Z, &s.Heading); err != nil {
			return err
		}
		c.Starts = append(c.Starts, s)
		return nil
	}); err != nil {
		return nil, err
	}
	if err := q(`SELECT template,item,chance,count FROM loot`, func(r *sql.Rows) error {
		var t string
		e := LootEntry{}
		if err := r.Scan(&t, &e.Item, &e.Chance, &e.Count); err != nil {
			return err
		}
		t = strings.ToLower(t) // the data's links name tables in any letter case
		c.Loot[t] = append(c.Loot[t], e)
		return nil
	}); err != nil {
		return nil, err
	}
	if err := q(`SELECT mob_name,template,COALESCE(drop_count,0) FROM mob_loot`, func(r *sql.Rows) error {
		var m, t string
		var dc int
		if err := r.Scan(&m, &t, &dc); err != nil {
			return err
		}
		m = strings.ToLower(m)
		c.MobLoot[m] = append(c.MobLoot[m], strings.ToLower(t))
		c.DropCount[m] = max(c.DropCount[m], dc)
		return nil
	}); err != nil {
		return nil, err
	}
	var hasOneTime int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE type='table' AND name='one_time_drop'`).Scan(&hasOneTime)
	if hasOneTime == 1 { // a store imported before one-time drops has none
		if err := q(`SELECT mob_name,item,min_level FROM one_time_drop`, func(r *sql.Rows) error {
			var m string
			var d OneTimeDrop
			if err := r.Scan(&m, &d.Item, &d.MinLevel); err != nil {
				return err
			}
			m = strings.ToLower(m)
			c.OneTime[m] = append(c.OneTime[m], d)
			return nil
		}); err != nil {
			return nil, err
		}
	}
	var shopParts int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE (type='table' AND name='merchant_stock') OR (type='table' AND name='spawn' AND sql LIKE '%classtype TEXT%')`).Scan(&shopParts)
	if c.hasShops = shopParts == 2; c.hasShops {
		if err := c.clerkBinds(q); err != nil {
			return nil, err
		}
		if err := q(`SELECT list,item FROM merchant_stock ORDER BY list,page,slot`, func(r *sql.Rows) error {
			var l, it string
			if err := r.Scan(&l, &it); err != nil {
				return err
			}
			c.Stock[l] = append(c.Stock[l], it)
			return nil
		}); err != nil {
			return nil, err
		}
		// What a Midgard merchant sells, Midgard may use. The data tags some of
		// that stock (war axes, great axes, many shields) as Albion's, and
		// canUse would refuse an item the player has just bought.
		if err := q(`SELECT DISTINCT m.item FROM merchant_stock m JOIN spawn s ON s.items_list=m.list WHERE s.realm=2`, func(r *sql.Rows) error {
			var id string
			if err := r.Scan(&id); err != nil {
				return err
			}
			if it := c.Items[id]; it != nil && it.Realm != 2 {
				it.Realm = 0
			}
			return nil
		}); err != nil {
			return nil, err
		}
	} else {
		log.Printf("world store has no merchant data; NPC interaction is off (run cmd/dbimport again)")
	}
	if err := c.loadRules(q); err != nil {
		return nil, err
	}
	var hasStartEquip int
	db.QueryRow(`SELECT count(*) FROM sqlite_master WHERE type='table' AND name='start_equip'`).Scan(&hasStartEquip)
	if hasStartEquip == 1 {
		c.StartEquip = map[int][]string{}
		if err := q(`SELECT class,item FROM start_equip ORDER BY class,ord`, func(r *sql.Rows) error {
			var cl int
			var it string
			if err := r.Scan(&cl, &it); err != nil {
				return err
			}
			c.StartEquip[cl] = append(c.StartEquip[cl], it)
			return nil
		}); err != nil {
			return nil, err
		}
	} else {
		log.Printf("world store has no starting equipment; new characters start with nothing (run cmd/dbimport again)")
	}
	if err := c.loadSpells(db, q); err != nil {
		return nil, err
	}
	if err := c.loadRecipes(db, q); err != nil {
		return nil, err
	}
	if err := c.loadRoutes(db, q); err != nil {
		return nil, err
	}
	if len(c.Routes) == 0 {
		log.Printf("world store has no horse routes; stable masters only sell (run cmd/dbimport again)")
	}
	for _, l := range c.checkStarts() {
		log.Print(l)
	}
	ensureTaskItem(c)
	return c, nil
}

// Shops reports whether the store carries merchant data.
func (c *Catalog) Shops() bool { return c.hasShops }

// addFactionFriends links two factions so each helps the other.
func (c *Catalog) addFactionFriends(a, b int) {
	if c.FactionFriends == nil {
		c.FactionFriends = map[int]map[int]bool{}
	}
	for _, p := range [][2]int{{a, b}, {b, a}} {
		if c.FactionFriends[p[0]] == nil {
			c.FactionFriends[p[0]] = map[int]bool{}
		}
		c.FactionFriends[p[0]][p[1]] = true
	}
}

// helpsFaction says whether a creature of faction b answers a call from
// faction a: the same camp, or one linked to it as a friend. No faction, no help.
func (c *Catalog) helpsFaction(a, b int) bool {
	return a > 0 && b > 0 && (a == b || c != nil && c.FactionFriends[a][b])
}

// SpawnsIn reads a zone's spawns.
func (c *Catalog) SpawnsIn(zone int) ([]Spawn, error) {
	equip := "''"
	if c.hasGear {
		equip = "COALESCE(equip,'')"
	}
	shop := "'',''"
	if c.hasShops {
		shop = "COALESCE(classtype,''),COALESCE(items_list,'')"
	}
	race := "0"
	if c.hasRules {
		race = "COALESCE(race,0)"
	}
	levels := "''"
	if c.hasLevels {
		levels = "COALESCE(levels,'')"
	}
	faction := "0"
	if c.hasFaction {
		faction = "COALESCE(faction,0)"
	}
	rows, err := c.db.Query(`SELECT id,zone,name,COALESCE(guild,''),model,x,y,z,heading,level,size,speed,template,roam,respawn_s,aggro_level,aggro_range,realm,flags,`+equip+`,`+shop+`,`+race+`,`+levels+`,`+faction+` FROM spawn WHERE zone=?`, zone)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Spawn
	for rows.Next() {
		s := Spawn{}
		var levels string
		if err := rows.Scan(&s.ID, &s.Zone, &s.Name, &s.Guild, &s.Model, &s.X, &s.Y, &s.Z, &s.Heading, &s.Level, &s.Size, &s.Speed, &s.Template, &s.Roam, &s.RespawnS, &s.AggroLevel, &s.AggroRange, &s.Realm, &s.Flags, &s.Equip, &s.ClassType, &s.ItemsList, &s.Race, &levels, &s.Faction); err != nil {
			return nil, err
		}
		s.Levels = importer.NumberList(levels)
		out = append(out, s)
	}
	return out, rows.Err()
}

// StylesFor lists a class's styles in the order a bar shows them: by line,
// then by the level they come at.
func (c *Catalog) StylesFor(class int) []StyleDef {
	var out []StyleDef
	for _, s := range c.Styles {
		if s.Class == class {
			out = append(out, s)
		}
	}
	return out
}

// StyleByID finds a class's style by its ID column.
func (c *Catalog) StyleByID(class, id int) *StyleDef {
	for i := range c.Styles {
		if c.Styles[i].Class == class && c.Styles[i].ID == id {
			return &c.Styles[i]
		}
	}
	return nil
}

// StartFor picks where a new character of a realm begins, falling back to the
// first start in the realm.
func (c *Catalog) StartFor(realm, race, class int) (Start, bool) {
	var fallback *Start
	for i := range c.Starts {
		s := &c.Starts[i]
		if s.Realm != realm || !c.Zones[s.Zone].usable() {
			continue
		}
		if s.Race == race && s.Class == class {
			if u, ok := c.replaced[i]; ok {
				return u.Instead, true
			}
			return s.Start, true
		}
		if _, bad := c.replaced[i]; fallback == nil && !bad {
			fallback = &s.Start
		}
	}
	if fallback != nil {
		return *fallback, true
	}
	return Start{}, false
}

func (z *ZoneInfo) usable() bool { return z != nil && z.Converted }

// LootFor lists the loot rows a mob name draws from and the most random rows
// a kill keeps (0 for no cap). A name with no link draws on a table of its
// own name, with no cap (rules-loot).
func (c *Catalog) LootFor(name string) ([]LootEntry, int) {
	name = strings.ToLower(name)
	links, ok := c.MobLoot[name]
	if !ok {
		return c.Loot[name], 0
	}
	var out []LootEntry
	for _, t := range links {
		out = append(out, c.Loot[strings.ToLower(t)]...)
	}
	return out, c.DropCount[name]
}

// EmptyCatalog is the world with no imported data: every converted zone,
// nothing in it. The server falls back to it when world.db is missing, so a
// fresh checkout can still be walked around.
func EmptyCatalog(webData string) *Catalog {
	c := &Catalog{Items: map[string]*Item{}, Templates: map[int]*Template{}, Zones: map[int]*ZoneInfo{},
		Loot: map[string][]LootEntry{}, MobLoot: map[string][]string{}, DropCount: map[string]int{}, OneTime: map[string][]OneTimeDrop{}, Stock: map[string][]string{}}
	b, err := os.ReadFile(filepath.Join(webData, "zones.json"))
	if err != nil {
		return c
	}
	var list []struct {
		Num  int    `json:"num"`
		Name string `json:"name"`
	}
	if json.Unmarshal(b, &list) == nil {
		for _, z := range list {
			c.Zones[z.Num] = &ZoneInfo{ID: z.Num, Region: 100, Name: z.Name, Converted: true}
		}
	}
	return c
}

// Close releases the store.
func (c *Catalog) CloseDB() {
	if c.db != nil {
		c.db.Close()
	}
}

// Pack is how many of an item one purchase gives and one price covers.
func (i *Item) Pack() int { return max(1, i.PackSize) }

// ExitsInto is every exit whose target is the zone.
func (c *Catalog) ExitsInto(zone int) []Exit {
	var out []Exit
	for _, e := range c.Exits {
		if e.DstZone == zone {
			out = append(out, e)
		}
	}
	return out
}
