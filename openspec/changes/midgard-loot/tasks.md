# Tasks: midgard-loot

## 0. Decisions for the user

- [x] 0.1 D6: keep coin on every creature, as OpenDAoC-Core's money generator does for every mob; the 1.63 animal note is recorded as disagreeing (design D6). The user asked for these to be settled from community references.
- [x] 0.2 D3: creatures linked only to empty tables keep the fallback roll, as OpenDAoC-Core's random item generator applies to every creature (design D3).

## 1. Sources

- [ ] 1.1 Read the Prima Official eGuide (revised and expanded, archive.org) for loot: item drop chance by level, the window, coin, animal parts, one-time drops. Record what it gives, or that it gives nothing, in `rules-loot` and README → "The rule book", with the date. Not done in this pass.
- [x] 1.2 Add the 1.63 and 1.65 patch notes to README → "The rule book" and the `rules-loot` spec (and the registry source `patch-1.63`).

## 2. Import

- [x] 2.1 `internal/importer/world.go`: `mob_loot.drop_count` was already kept; `one_time_drop(mob_name, item, min_level)` from `loototd`, keeping rows whose item exists (case aside), with a line when the dump has no `loototd`; the counts printed: missing items, empty links, XP-item rows, unmatched link names, one-time drops. Verified by `TestImportLoot` and `TestImportNoOneTimeDrops` on made-up rows.
- [x] 2.2 `internal/server/world/catalog.go`: load drop counts (the highest per creature) and one-time drops, with no one-time drops from a store that lacks the table; loot table names lower-cased, so links find them whatever their case. Verified by `TestLootTableNamesIgnoreCase` and `TestOldStoreHasNoOneTimeDrops`.

## 3. Rules

- [x] 3.1 New `internal/server/rules/loot.go`: `NamedDrops(rows, dropCount, realm, dice)` and `OneTimeDue`, a table test per scenario. Registered `loot.named`, `loot.realm`, `loot.xp-items`, `loot.name-only` (reference) and `loot.onetime` (documented that one-time drops existed, reference for how), with sources.
- [x] 3.2 `loot.money` and `loot.generic` moved to `rules-loot` ("Every creature carries coin", "The fallback roll"), still provisional; `GenericDropLevels` added for the window. No `CarriesCoin`: D6 keeps coin on every creature.

## 4. Server

- [x] 4.1 `rollLoot` uses `rules.NamedDrops` over the creature's links, or its name-only table, for a Midgard killer. Verified by world tests: a drop count of one over 500 kills, a fixed row, a Hibernian row at 100%, an XP-item-only creature falling back, a name-only table.
- [ ] 4.2 Jewellery and cloaks in `randomDrop`'s pool: deferred until characters have slots to wear them (design D5).
- [x] 4.3 One-time drops: on a kill, each player who hurt the creature and their groupmates in range get the item in their pack, recorded in `char_one_time_drop` in the same transaction; a full pack is told and not recorded. Verified by `TestOneTimeDropOnce` (first kill, the record in the store, no second copy after the respawn even with the first one gone), `TestOneTimeDropTooLow` and `TestOneTimeDropFullPack`. A server restart was not run; the record is read from the store on every kill, which the second-kill test covers.
- [x] 4.4 Not needed: D6 keeps coin on animals.
- [x] 4.5 No protocol change: the one-time drop and full-pack messages use the existing `sys` chat channel, so `docs/protocol.md` is unchanged.

## 5. Census

- [x] 5.1 `cmd/parity`: the loot counts in `Report`, the summary line and a table in `docs/parity/README.md`, counts only. Verified by `TestLootCensusCounts` (made-up rows), `TestLootRegressionIsNamed` and `TestReadmeLootLine`.
- [x] 5.2 Census: the loot counts and the rule list were added to the committed `docs/parity/` from a run against the community database's head of 2026-12-12. The rest of the baseline was left as it was, because the world store and converted data that the towns and interiors are checked on are not in this checkout. Re-run `go run ./cmd/parity` on a machine with them, and commit what changes.

## 6. Verify

- [x] 6.1 `go test ./...` passes. Of the 53 web test files, 49 pass; the other four (combat, grass, npc, skeleton) read converted game data from `web/data`, which is not in this checkout. This change touches no web file.
- [ ] 6.2 Re-import, then in the browser: kill a creature with a named drop and a drop count of one several times (never more than one random item); kill a creature with a one-time drop at and below its level, twice. Not done: this was built in a cloud checkout with no game install, world store or browser.
- [x] 6.3 README: the progression section's loot sentence, the status table, the rule book and the known limitations.
