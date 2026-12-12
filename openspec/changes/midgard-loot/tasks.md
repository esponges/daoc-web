# Tasks: midgard-loot

## 0. Decisions for the user

- [ ] 0.1 D6: adopt "animals carry no coin", or keep coin on every creature.
- [ ] 0.2 D3: creatures linked only to empty tables keep the fallback roll (proposed), or drop no items.

## 1. Sources

- [ ] 1.1 Read the Prima Official eGuide (revised and expanded, archive.org) for loot: item drop chance by level, the window, coin, animal parts, one-time drops. Record what it gives, or that it gives nothing, in `rules-loot` and README → "The rule book", with the date.
- [ ] 1.2 Add the 1.63 and 1.65 patch notes (design → Sources) to README → "The rule book" and the `rules-loot` spec.

## 2. Import

- [ ] 2.1 `internal/importer/world.go`: keep `mob_loot.drop_count`; add `one_time_drop(mob_name, item, min_level)` from `loototd`, keeping rows whose item exists; print the four counts the `world-data-import` delta lists. Verify: an importer test on a small hand-written dump (our own made-up rows, no data) checks each table and count.
- [ ] 2.2 `internal/server/world/catalog.go`: load drop counts and one-time drops, with the old-store fallback (no table or column: no one-time drops, drop count 0). Verify: a catalog test on an old-shape store.

## 3. Rules

- [ ] 3.1 New `internal/server/rules/loot.go`: a pure `NamedDrops(rows, dropCount, realm, rng)` for D1, D2 and realm, and the name-only case. One table test per scenario in `rules-loot`. Register `loot.named` and `loot.onetime` (reference), keep `loot.generic` (provisional, searched) and `loot.money`, with sources.
- [ ] 3.2 Move `GenericDropPercent` and `KillMoney` beside them unchanged. If D6 is adopted, add `CarriesCoin(bodyType)` and its scenarios.

## 4. Server

- [ ] 4.1 `rollLoot` uses `rules.NamedDrops` over the creature's links, or its name-only table, with the killer's realm. Verify: world tests for a drop count of one, a fixed row, an Albion row and an XP-item-only creature falling back.
- [ ] 4.2 `randomDrop`'s pool adds jewellery and cloaks (the object types the item data uses for them), same realm and level rules. Verify: a world test that the pool at level 10 holds at least one of each kind, on a store built for the test.
- [ ] 4.3 One-time drops: on a kill, give each qualifying player the item into their pack and record it in a `one_time_drop_had` table in the players store, in one transaction; full pack is told and not recorded; send the message. Verify: world tests for the four `rules-loot` scenarios, and a restart between two kills keeps the record.
- [ ] 4.4 If D6 is adopted: no coin for the animal body type, using the template's or spawn's body type. Verify: a world test with an animal and a humanoid.
- [ ] 4.5 `docs/protocol.md`: document the one-time drop message, and any new event kind (additive). Protocol test if a field is added.

## 5. Census

- [ ] 5.1 `cmd/parity`: the loot counts (D7) in `Report`, the summary line and a table in `docs/parity/README.md`, counts only. Verify: `parity_test.go` checks the line, the baseline and that `parity.json` holds no names.
- [ ] 5.2 Re-run the census and commit `docs/parity/`.

## 6. Verify

- [ ] 6.1 `go test ./...` and `node --test web/`.
- [ ] 6.2 Re-import, then in the browser: kill a creature with a named drop and a drop count of one several times (never more than one random item); kill a creature with a one-time drop at and below its level, twice; kill ordinary creatures until a piece of jewellery drops; if D6 is adopted, an animal leaves no coin. Record what was seen in this change folder.
- [ ] 6.3 README: update the progression section's loot sentence and the known limitations, from the census.
