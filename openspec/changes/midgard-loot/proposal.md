# Proposal: midgard-loot

## Why

The server rolls a kill's items from the community data's loot links, and falls back to a roll of its own when a creature has none. A read of the data (OpenDAoC-Database at its current head, 2026-12-12) shows how little of that is real loot today:

- **Few creatures have named drops.** In Midgard (regions 100, 101 and 151), 74 creature names link to a loot table that holds items. For 44 of them, every row has a negative chance. In the data's emulator a negative chance marks an "XP item": a collection drop on a timer for the XP Item turn-in quests, which this project already marks not classic. The server never rolls those rows, which is right, but nothing says so. That leaves **30 creatures, about 930 of 29,900 placements**, with named drops.
- **Most links point at nothing.** 323 Midgard creature names (about 11,300 placements) link to a table with no rows. Those creatures get only the fallback roll.
- **The drop count is ignored.** Each link carries the most items it may give. The server rolls every row on its own, so a creature whose link allows one item can drop several.
- **One-time drops are not imported.** The data has 37 one-time drops for 35 named Midgard creatures: an item each character gets once, straight into the pack, from the first kill at or above a level. Patch notes from 1.63 and 1.65 show Mythic had one-time drops by then.
- **One name-only table is missed.** The emulator lets a table named after a creature apply without a link row. Three Midgard creatures have one. Two of those hold only XP items. The third holds a real drop.
- **The fallback roll is the project's own.** Its chance and level window have no source, and its pool has weapons, shields and armour, but no jewellery. The 1.65 patch notes say low-level monsters had their chance to drop "armor, weapons, and jewelry" raised.
- **Nobody can see coverage.** The census has no line for loot.

## What Changes

- **Named drops follow their link.** Rows at 100% always drop. Every other row rolls its chance, and at most the link's drop count of the rows that pass are kept, picked at random. Only items of the killer's realm or of no realm drop. Rows with a negative chance (XP items) are never rolled, and the spec says why.
- **Name-only tables apply.** A creature with no link row draws on a table with its own name.
- **One-time drops.** The importer keeps the one-time drop table. When such a creature dies, each player who shares in the kill, is at least the drop's level and has not had it before gets the item in their pack. Players are saved with the drops they've had. With a full pack, they are told and can get it next time.
- **The fallback roll stays provisional, with jewellery added.** Rings, necklaces, bracers, belts, cloaks and jewels of Midgard or no realm join the pool. The chance and window stay as they are until a source gives them, and the search is recorded.
- **Animals carry no coin (if adopted).** A 1.63 patch note says a creature "itemized as an animal" should not drop cash at all. Taking the data's animal body type as that mark, animals drop no coin. This is a choice for the user, set out in the design.
- **A loot line in the census.** `cmd/parity` reports, for Midgard: creatures and placements with named drops, XP-item-only creatures (not classic), empty links, name-only tables, one-time drops, and the placements left to the fallback roll.

## Out of scope

- **Random magical items.** The 1.63 notes mention "ROG magic loot" and a Unique Object Generator, so 1.65 made random magical items. How it built them (bonus counts, sizes, names by level) needs a source first. This change keeps the fallback picking existing items.
- **Hides and creature parts.** No source found yet lists what Midgard's animals dropped. If one is found, it goes in a later change.
- **Albion and Hibernia.** Their creatures follow the same rules once those realms are added. Only Midgard is checked here.
- **Salvage of dropped gear.** That waits on `crafting-imbuing-and-salvage` (its salvage share).

## Capabilities

### New Capabilities
- `rules-loot`: named drops with drop counts and realm, XP-item rows left out, name-only tables, one-time drops, the fallback roll and its pool, and coin by body type.

### Modified Capabilities
- `loot-and-release`: "Loot by creature level" now defers to `rules-loot`, with jewellery in the pool. A one-time drop goes straight to the pack.
- `world-data-import`: the importer keeps the one-time drop table, each link's drop count and its own counts of the loot rows it set aside.
- `rule-book`: the census reports loot coverage.

## Impact

`internal/importer/world.go` (a `one_time_drop` table, `mob_loot.drop_count` kept, counts printed), `internal/server/world/catalog.go` (load them), `internal/server/world/combat.go` (`rollLoot`), `internal/server/world/inventory.go` (`randomDrop` pool), a new `internal/server/rules/loot.go` with table tests and registry entries (`loot.named`, `loot.onetime`, `loot.generic`, `loot.money`), the players store (one-time drops a character has had), `cmd/parity` (loot line and test), `docs/parity/README.md`, and README ("The rule book" sources, the progression section). The one-time drop message reuses the existing system message; any new protocol field is additive and documented in `docs/protocol.md`.
