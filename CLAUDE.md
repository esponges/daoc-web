# daoc-web

# Most Importantly
I trust you and your proposed work. Any work that can be verified by you, it should not be
delegated to me for validation. I'll go with your suggestions 9 of 10 times. So unless you really
need to hear about me that would be when there's something you're not certain at all.

# The GOAL
This is not a POC anymore. We want to have the closest version to 1.65 version playable
via web. For the moment this is just a close friend version. Don't worry about resources
required to scale the application (servers, CDN's, replicas, etc). That's future work

## About
A fan project that rebuilds Dark Age of Camelot's Midgard in the browser. It
started as a set of Go converters that read a local DAoC install and a WebGL2
viewer for the result, and is now a multiplayer game: a Go server that owns the
world, the viewer as its client, and the game's own interface drawn from the
install's UI data. The repo is MIT and contains no game data.

`README.md` is the overview and the server's rules; `docs/formats.md` is the long reference
(file formats worked out from the install, how each converter works). Start there
for detail; this file is only what you need to work here safely.

## Layout

| path | what |
| --- | --- |
| `cmd/*` | the tools: `zoneconv`, `propconv`, `charconv`, `animconv`, `interiorconv`, `worldconv` (run them over every zone), `uiconv` (the interface), `dbimport` (the world store), `gameserver`, `serve` (static files), `census`, `charshot`, `petmodels` (the models summon spells use), `nifdump`, `mpakls` |
| `internal/*` | readers and converters: `mpak`, `nif`, `dds`, `kfa`, `zone`, `scenery`, `interior`, `ui` (interface XML, TGA, BMP, bitmap fonts); `importer` (SQL dump parser); `server/{auth,store,protocol,world,gameserver}` |
| `web/` | the browser client: `viewer.js` (main), `net.js` (connection and prediction), `ui.js` + `hud.js` + `pack.js` + `loot.js` + `chrome.js` (windows), `uiwin.js` (renders windows from the converted layout), `*.test.mjs` |
| `docs/protocol.md` | the wire format; messages are JSON, versioned, and only ever added to |
| `openspec/` | specs (`specs/`) and changes (`changes/`, `changes/archive/`) |

Gitignored and never committed: `web/data/` (everything converted from the
install, including `web/data/ui/`) and `server/data/` (the community database
checkout, `world.db`, `players.db`, `session.key`, `server.env`).

## Rules that matter

- **No game data in git.** Art, models and the imported database describe
  EA-owned content. Convert from your own install into `web/data/`; never
  commit output or copy it into a spec or test fixture.
- **The community database is GPL-3.0** (OpenDAoC-Database). It is imported at
  build time into `server/data/` by our own importer. Do not commit it and do
  not copy GPL code; the rules in `internal/server/world/rules.go` are our own.
- **The server decides everything.** The client sends what the player holds
  down and what they ask for. Movement is fixed 1/60 s steps shared by Go
  (`world/move.go`) and JS (`web/move.js`), checked against shared vectors.
- **The built-in UI is the fallback.** Anything built from `web/data/ui/` must
  fall back to the plain panels when that folder is absent.
- **A humanoid's `Head` skin in `monsters.csv` is its hair colour**; the face is the
  `Face` column. `charconv -model` uses the Face skin (see docs/formats.md, "Character
  textures").
- **No icon number is a sheet number.** The client looks each one up, as the game's client
  does: item model in `objects.csv`, style number in `styles.csv`, spell icon in `spells.csv`,
  each to a row of `icons.csv` (picture, border, badges). `uiconv` writes them to the layout's
  `iconMap`; the pictures by kind in `web/uiwin.js` are only the fallback. Never guess an offset.

## Where things come from

- **Art, models, zones, sounds, interface layouts:** your own DAoC install
  (path under "Running it"). The converters read it directly; the file formats
  were worked out from the install's files and are documented in docs/formats.md.
  Nothing converted is committed.
- **World population and numbers** (spawns, creature templates, levels, loot,
  items, styles): the [OpenDAoC database](https://github.com/OpenDAoC/OpenDAoC-Database),
  GPL-3.0, models patch 1.65. Cloned into `server/data/community/` and read by
  `cmd/dbimport`. The client install has none of this. It describes EA-owned
  content, so use stays private; re-check the licence and the EA question before
  hosting publicly. README: "Where the world's content comes from".
- **Rules and formulas** (hit points, damage, experience, weapon skill): the
  target is classic 1.65. They are written here in `internal/server/rules`,
  from the rule book (README: "The rule book"). OpenDAoC-Core and DOLSharp
  (GPL) may be read to understand a mechanic, but nothing is copied from them.
- **Sources adopted for the rules:**
  - disorder.dk's 1.65 mechanics pages: hit, evade, parry, block, stats and caps,
    hit point cap, AF cap, swing speed, hit location, skill cap, melee damage;
  - the Camelot Herald wiki: melee damage, weapon skill, styles;
  - Mythic's Grab Bag answers, and the knowledge-base note on the 1.25 experience
    clamp;
  - the published experience and constitution-restore tables (silicondragon.com);
  - Mythic's con colour band description;
  - ZAM's starting-zones table (camelot.allakhazam.com/Start_Zones.html): the
    start town of each race and class;
  - A 2001 forum thread on Guard, Protect, Intercept and Engage
    (quartertothree.com/boards/messages/17/1030.shtml): outline only, no numbers;
  - The Camelot Herald class pages for the Skald and Bard and Allakhazam's song
    entries (one song at a time; a speed song does not work in combat), and the
    Grab Bag answer that buff and item resist caps are separate;
  - The Camelot Herald patch notes (1.37c: a resurrection offer is answered within
    15 seconds; 1.52: concentration after resurrection sickness; 1.65: the release
    timer; 1.50: backup styles) and Mythic's Grab Bag answer that concentration depends on level and the
    casting stat, not the spec; the community database's own spell texts, which are
    Mythic's (a resurrection "eliminates the experience penalty and con loss");
  - The Camelot Herald 1.38 patch notes (falling damage on; Safe Fall in the Stealth line, one level per ten
    points) and the 1.87 notes as quoted on the Dawn of Light forum (standing regeneration doubled to match
    sitting): the shape of falling and resting; their numbers are this project's, provisional;
  - The Camelot Herald Savage class page (camelotherald.com/node/194) and the 1.65H test patch notes
    (gamebanshee.com/3ydp): the Savagery line and its health cost. Numbers read from the community
    database; their reading as percents is provisional.
  - The official interface guide (darkageofcamelot.com/using-and-understanding-interface): T turns
    your torch on and off; the client's keyboard actions ("Torch", torchmode) agree.
  - The GameBanshee Grab Bag answer on sprint (gamebanshee.com/dyw8): sprint is a 30 percent bonus to velocity.
  - The official Tradeskills Overview (darkageofcamelot.com/?p=2660): skill points are gained by crafting
    and the best gear needs 1050 to 1100; every other crafting number is this project's, provisional.
  - Allakhazam's Midgard class pages (camelot.allakhazam.com/db/class.html?cclass=N, N = 22 Warrior, 23 Berserker,
    24 Thane, 25 Skald, 26 Shadowblade, 27 Hunter, 28 Runemaster, 29 Spiritmaster, 30 Healer, 31 Shaman) and the
    quest pages they link (quests.html?cquest=N): the epic quest lists by level, retold in our own words.
  - OpenDAoC-Core and DOLSharp, for reference-status rules only.

  If you use another source (a wiki, a format write-up, a community table), add
  it here and to the README.

## Running it

The install is expected at
`C:\Program Files (x86)\Electronic Arts\Dark Age of Camelot` (`-game` changes it).

```bash
go run ./cmd/worldconv -only outdoor            # zones (long); also -only interiors
go run ./cmd/charconv -outfit troll-warrior && go run ./cmd/animconv -char web/data/char/troll-warrior
go run ./cmd/uiconv -skin atlantis              # the stock interface -> web/data/ui/
git clone https://github.com/OpenDAoC/OpenDAoC-Database server/data/community
go run ./cmd/dbimport                           # world population -> server/data/world.db
DAOC_ADMIN_PASSWORD=choose-one go run ./cmd/gameserver    # http://localhost:8777
```

The README's Multiplayer section has the full first-run recipe (every creature
model is converted separately) and the settings table (`DAOC_ADMIN_PASSWORD`,
Discord login, `DAOC_PUBLIC_URL`, `server/data/server.env`). Log in at
`/login.html`, make a character, press Play. `/?zone=105` is the offline viewer;
`?play=<characterId>` is network mode. In play the developer panel is hidden;
the backquote key shows it.

After changing server code, restart the server: a running `gameserver.exe` is
the old build.

## Testing

```bash
go test -short ./...        # -short skips the census over a real install
for t in web/*.test.mjs; do node $t; done
openspec validate <change>
```

Tests that read the install skip when it is absent. For UI work also look at it
in a browser (`/uidemo.html` draws sample stock windows); passing node tests do
not show that a window looks right. Check the fallback by temporarily moving
`web/data/ui/`.

## Working here

- **Specs drive work.** (Quests are data in `server/quests/`, committed, our own words, each citing its source.) Changes live in `openspec/changes/<name>/` (proposal,
  specs, design, tasks); `/opsx:propose`, `/opsx:apply` and `/opsx:archive`
  run them. Archived changes sync into `openspec/specs/`. Open now (planned 2026-11-23, and 2026-11-24 for the first four): `classic-quests-content`, `crafting-imbuing-and-salvage`, `hair-styles`, `stock-craft-and-quest-windows`, `rules-sourcing-reference`, `albion-realm`, `hibernia-realm`, `realm-versus-realm-combat`, `battlegrounds` (introduces `keep-core`), `frontiers-and-keeps`, `relics`; the RvR ones depend on a second realm and run in that order; and `stock-icons-followups` (planned 2026-12-03: ability icons, pet effect icons, proofs in play). The last changes, `stock-icon-tables` (icons through the install's `objects.csv`, `styles.csv`, `spells.csv` and `icons.csv`, as the game's client draws them; archived 2026-12-03), `movement-input-smoothing` (every step sent is acknowledged, the step budget on the wall clock, late input spread over ticks so other players run smoothly; written after the fix, archived 2026-12-02), `trainer-window` and `style-weapons-and-spell-bar` (player-reported fixes: the trainer greeting and Train window, the style weapon rule, spell slots shaded by pool and recast; archived 2026-11-30), `midgard-towns-ready` (zone-space scenery, open border keeps, install bindstones, Jordheim walked on its collision meshes, a walker radius of 24; all 24 Midgard places ready; archived 2026-11-30, left-overs in its `handoff.md`), `stock-character-screens` (the install's character selection and creation screens for players; archived 2026-11-30), `midgard-cities-and-zoning` (interiors aligned to the world store, landings, falling off indoor ledges, blocking height 90, clerk bind points, later servers' shops closed, the town census; 13 of 22 Midgard towns ready; archived 2026-11-29, pending items in its `handoff.md`), `stock-delve-pack-and-stick` (NPCs face you, right-click delve with con-coloured gear, icons by kind, the pack as a list, `/stick`; archived 2026-11-24), `rules-sourcing-pass` (the Searched record and census; sprint speed 1.30; archived 2026-11-24), `classic-quests` (the quest engine and four Mularn quests; archived 2026-11-24), `crafting` (professions, recipes, timed crafts, quality; archived 2026-11-24), `character-appearance` (hair shell split from the head, face and hair colour at creation; archived 2026-11-24), `scripted-creatures` (the creature-kind census, night/day presence counted, the model gap recorded; archived 2026-11-23), `player-guilds` (guilds, ranks, guild/officer/alliance chat, emblem numbers; archived 2026-11-23), `player-trade-and-social` (trade, duels, friends, follow; archived 2026-11-23), `finish-midgard-classes` (the Savage's Savagery line, Berserk, Charge, QuickCast, the ground target; archived 2026-11-23), `player-postures-and-emotes` (sitting, jumping and falling, swimming, sprint and the classic emotes; archived 2026-11-22), `spell-feedback` (spell effects, cast animations, the pet's fight in the log, pet and own effect icons; archived 2026-11-22), `stock-windows` (every window from its stock template, archived 2026-11-22) and `midgard-to-fifty` (archived 2026-11-20), brought line of
  sight, resurrection, concentration, merchant gear to level 50
  (`internal/importer/addedstock.go`), debuffs and wards, pets and charm, all twelve
  classes (archery, stealth, poisons, the left hand) and tasks, with the data quests
  marked not classic.
- **Game rules have a rule book.** Every mechanic the server decides has a
  `rules-<mechanic>` spec giving the formula in our words, its sources, a status
  (documented, reference or provisional) and worked examples. Each numbered
  scenario is a table test in `internal/server/rules`, and the rule is
  registered there so `cmd/parity` counts it. A change that adds or alters a
  rule updates its spec, test and registry entry together.
- **Protocol changes are additive.** New messages and fields only; document
  them in `docs/protocol.md` and add a protocol or server test.
- **Go** is not on PATH in this environment: `~/goroot-dist/go/bin`.
- **Shell:** long heredocs and scripts with backslash escapes get mangled here.
  Write files with the editor tools, and in JS replacement strings avoid `$`
  patterns (`String.replace` with a function argument is safe).
- **Browser automation:** a held key cannot be sent with the key action. Move
  the character by dispatching `keydown` and `keyup` events from page script
  with a delay between them. On a world store imported before templates were
  honoured, creatures near the Galplen start can kill a level 1 character in
  two blows (re-import; see `archive/2026-10-22-midgard-playable` design 1a).
- Commit only when asked; end commit messages with the attribution lines the
  session gives.
