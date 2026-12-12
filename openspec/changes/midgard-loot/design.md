# Design: midgard-loot

## Context

The importer keeps `loottemplate` as `loot(template, item, chance, count)` and `mobxloottemplate` as `mob_loot(mob_name, template, drop_count)`. The catalog loads both, and `Zone.rollLoot` rolls every row of every linked table on its own (`rng.Intn(100) < chance`), ignoring `drop_count`. When nothing drops, it rolls `rules.GenericDropPercent(level)` for one item from `randomDrop`'s pool: droppable, priced, level 1 or more, Midgard or no realm, and one-handed swords, hammers and axes, shields or worn armour, from level − 2 to level. Coin comes from `rules.KillMoney`. Every loot rule is provisional with the source "project".

## Findings (data read 2026-12-12, OpenDAoC-Database head)

Counts by the dump's own creature names in regions 100, 101 and 151, as `cmd/parity` counts. The game's names come from NPC templates, so the in-game numbers can differ a little. No names or rows from the data go in this change.

- 34,623 item templates: 8,882 Midgard, 7,471 of no realm.
- 1,792 loot rows in 651 tables. 42 rows name an item that does not exist.
- 3,219 link rows for 3,050 names. 2,647 of them point at a table with no rows. 190 links name their table in another letter case than the table itself; the server matched names exactly, so those links found nothing. Table names are now matched without regard to case.
- 74 Midgard names link to a table with items. 44 have only negative-chance rows. 30 have positive-chance rows, on about 930 placements. Their links allow 1 item (24 creatures), 2 (5), 3, 4 or 8 (one each).
- Of 192 Midgard loot rows, 46 have a chance of −3 and 17 have 99. No row is 100.
- 323 Midgard names (about 11,300 placements) link only to empty tables.
- 3 Midgard names have a table of their own name and no link. Two hold one XP item each. One holds a single 5% drop.
- 63 one-time drop rows, 37 for 35 Midgard creature names, every item present. Most are Midgard items, two are of no realm. Their minimum levels run from 7 to 41.
- Hostile Midgard placements by the data's body type: humanoid 6,942, animal 6,515, undead 3,929, insect 3,766, then elemental, magical, reptile, none (999), giant, plant, dragon and demon.

## How the emulator treats these (read to understand, nothing copied)

- **Negative chance.** A row with a negative chance is a timed "XP item": one is picked per kill, and it drops only if the player's cooldown, |chance| minutes, has run out. These feed the XP Item quests, which `importer.NotClassicQuest` already marks not classic.
- **Drop count.** For a linked table, rows at exactly 100 are fixed and always drop (a row's count says how many). Every other row rolls its chance, and of those that pass, at most the link's drop count are kept, chosen at random. With several links, the highest drop count applies.
- **Realm.** A row drops only when its item is of the killer's realm or of no realm.
- **Name-only table.** With no link rows at all, a table named after the creature applies, every row rolled as above with no cap.
- **One-time drops.** Each player (or a pet's owner) who shared in the kill and is at least the minimum level gets the item put in their pack, once per character, recorded at once. With a full pack, they are told and get it on a later kill.

## Decisions

**D1. Named drops follow the link.** As above, in our own code in `rules` (a pure function over rows, a drop count and a random source, so the scenarios are table tests) and called from `rollLoot`. Status: reference.

**D2. XP-item rows stay out, by rule.** Today they never drop only because a negative chance never passes `Intn(100) < chance`. The rule says so on purpose, the importer counts them, and the census reports the creatures that have nothing else as "XP items only, not classic". Status: reference (the not-classic mark is the quests' own).

**D3. Empty links take the fallback roll.** A link to an empty table counts as no named drop. That is how the server already behaves. The census reports these so the gap stays visible. Writing tables for 323 creatures has no source, so it is not done.

*Decided 2026-12-12, from the reference server:* OpenDAoC-Core registers a random item generator (its "ROG" generator) for every creature, whatever its tables hold, so a creature with an empty table still drops random items there. The 1.63 patch notes also speak of "common loot and ROG magic loot" from creatures. Both say a creature with no named drop still drops things, so the fallback roll stays. One difference is kept on purpose: the reference server rolls its random items on top of named drops, and this server rolls the fallback only when nothing named drops, as it did before.

**D4. One-time drops go to the pack.** A new `one_time_drop(mob_name, item, min_level)` table in the world store. In the players store, `char_one_time_drop(char_id, item)`, deleted with the character, written in the same transaction as the pack. Those given it are each player who hurt the creature (a pet's damage already counts for its owner) and their groupmates alive within group range. The receiver is told on the existing `sys` chat channel ("You receive … from …!"), and a full pack is told the same way; no protocol change is needed. Status: documented that 1.65 had one-time drops (patch notes below), reference for how they are given.

**D5. Fallback roll: numbers unchanged, jewellery deferred.** The chance (22% at level 1, one point per two levels, at most 40%) and the window (level − 2 to level) stay provisional. The rule lists the sources searched and the date, and the registry marks it searched. Status: provisional.

*Changed while building:* the plan was to add jewellery and cloaks to the pool, as the 1.65 note names jewellery. The server has no worn slots for them yet (its slots are weapon, shield, the six armour pieces, ranged and quiver), so a dropped ring could not be worn. They join the pool in the change that adds those slots.

**D6. Every creature carries coin.** The 1.63 note says a creature "itemized as an animal … should not be dropping cash at all". Taking the data's animal body type as that mark would have stopped coin on about 6,500 Midgard placements, which slows money for low levels, where most creatures are animals.

*Decided 2026-12-12, from the reference server:* OpenDAoC-Core's money generator is registered for every creature and has no exception by body type, so animals carry coin there. The rule follows it and stays provisional; the 1.63 note is recorded in the rule's sourcing note as a source that disagrees. The note reads as one creature's itemization being corrected, not a rule for every animal, which is a further reason not to adopt it wholesale.

**D7. The census loot line.** One summary line and a table with counts only:

```
  loot                   31 creatures with named drops (928 placements), 46 XP items only (not classic), 323 empty links, 3 name-only tables, 35 one-time drop creatures; 29004 placements on the fallback roll
```

These are the counts from today's dump. They count name-only tables with the linked ones, so the trophy table moves one creature into "named drops" and the two XP-item tables into "XP items only" (the findings above count linked names only). The census test fails when creatures with named drops fall below the baseline (the "does not go backwards" rule).

## Sources

Searched 2026-12-12:

- Camelot Herald wiki, [Patch Notes: Version 1.65](https://camelotherald.fandom.com/wiki/Patch_Notes:_Version_1.65). Low-level monsters got a higher chance to drop armour, weapons and jewellery (no figures). One-time drop rewards exist (the Ghostly Cloak note). Several named drops are corrected for Midgard creatures.
- GameBanshee, [Camelot Version 1.63 Patch Notes](https://gamebanshee.com/k69cq). Creatures drop "common loot and ROG magic loot". A Unique Object Generator exists. A creature "itemized as an animal … should not be dropping cash at all". A one-time drop item is named. Items "intended for salvage purposes" drop at 89% quality.
- OpenDAoC-Core (GPL, read to understand only): its loot generators for named tables, one-time drops, money and random items, and which creatures each applies to. Settles D3 and D6.
- Searched with no result: a 1.65 figure for the chance of an item drop by level, the level window of a random drop, and a list of animal parts by creature. The Prima Official eGuide (revised and expanded) on archive.org may hold more; task 1.1 to read it is still open.

## Risks

- **Fewer items for some named creatures.** Capping by drop count lowers what a few bosses give today. That is the intent, and the census shows the count.
- **Pack full on a one-time drop.** Handled as the emulator does: told, and given again on a later kill.
- **Name mismatch.** Links are by name, and game names come from templates. The importer prints how many link names match no spawn, so a mismatch shows.
