# daoc-web

A fan project that rebuilds Dark Age of Camelot's Midgard in the browser: a Go server
that owns the world, a WebGL2 client, and the game's own interface converted from a
local install. MIT; the repo contains no game data. `README.md` is the overview and
the rule book's sources; `docs/formats.md` the file formats and converters;
`docs/protocol.md` the wire format. This file is only what you need to work here safely.

## Goal

The closest playable version of 1.65 Midgard, on the web, for a group of close friends.
Not a POC. Don't spend effort on scaling (servers, CDNs, replicas); that's future work.

## How we work

- I trust your judgement and go with your suggestions most of the time. Verify your
  own work (tests, browser) instead of handing it to me; ask only when genuinely unsure.
- Small changes: implement them and describe them together. Medium or larger: propose
  an openspec change first, get approval, then implement. The spec is the source of
  truth; the implementation is a reference.
- Commit only when asked; end commit messages with the attribution lines the session gives.

## Hard rules

- **No game data in git.** Art, models and the imported database describe EA-owned
  content. Gitignored: `web/data/` (converted from the install) and `server/data/`
  (community DB checkout, `world.db`, `players.db`, `session.key`, `server.env`).
  Never copy their contents into a spec, test or fixture.
- **The community database is GPL-3.0** (OpenDAoC-Database). Import it at build time
  with `cmd/dbimport`; never commit it. Private use only; re-check the licence and
  the EA question before hosting publicly.
- **Rules are our own.** Targets classic 1.65, written in `internal/server/rules`.
  OpenDAoC-Core and DOLSharp (GPL) may be read to understand a mechanic; nothing is copied.
- **The server decides everything.** The client sends held inputs and requests.
  Movement is fixed 1/60 s steps shared by Go (`world/move.go`) and JS (`web/move.js`),
  checked against shared vectors.
- **The built-in UI is the fallback.** Anything built from `web/data/ui/` must fall
  back to the plain panels when that folder is absent.
- **No icon number is a sheet number.** Look each one up as the game client does
  (`objects.csv` / `styles.csv` / `spells.csv` → `icons.csv`, written by `uiconv` into
  the layout's `iconMap`). Never guess an offset.
- **Protocol changes are additive.** New messages and fields only; document them in
  `docs/protocol.md` and add a protocol or server test.

## Specs and the rule book

- Changes live in `openspec/changes/<name>/`; `/opsx:propose`, `/opsx:apply`,
  `/opsx:archive` run them. Archived changes sync into `openspec/specs/`.
- Every server mechanic has a `rules-<mechanic>` spec: formula in our words, sources,
  status (documented, reference or provisional), worked examples. Each numbered
  scenario is a table test in `internal/server/rules`, and the rule is registered
  there so `cmd/parity` counts it. Change spec, test and registry entry together.
- A new source goes in README → "The rule book" and in the rules spec that uses it.
- Quests are committed data in `server/quests/`, in our own words, each citing its source.

## Local environment

- Install: `C:\Program Files (x86)\Electronic Arts\Dark Age of Camelot` (`-game`
  changes it). Command lines are in the README. Tests that read the install skip
  when it is absent.
- UI work: look at it in a browser (`/uidemo.html` draws sample stock windows);
  passing node tests don't show a window looks right. Check the fallback by
  temporarily moving `web/data/ui/`.
- Shell: long heredocs and backslash escapes get mangled. Write files with the editor
  tools; in JS replacement strings avoid `$` patterns (use a function argument).
- Browser automation: a held key can't be sent with the key action. Dispatch
  `keydown` / `keyup` from page script with a delay between them.

Facts about one feature go in its spec or `docs/formats.md`, not here.
