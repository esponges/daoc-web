# Design: midgard-loot

## Context

The importer keeps `loottemplate` as `loot(template, item, chance, count)` and `mobxloottemplate` as `mob_loot(mob_name, template, drop_count)`. The catalog loads both, and `Zone.rollLoot` rolls every row of every linked table on its own (`rng.Intn(100) < chance`), ignoring `drop_count`. When nothing drops, it rolls `rules.GenericDropPercent(level)` for one item from `randomDrop`'s pool: droppable, priced, level 1 or more, Midgard or no realm, and one-handed swords, hammers and axes, shields or worn armour, from level − 2 to level. Coin comes from `rules.KillMoney`. Every loot rule is provisional with the source "project".

## Findings (data read 2026-12-12, OpenDAoC-Database head)

Counts by the dump's own creature names in regions 100, 101 and 151, as `cmd/parity` counts. The game's names come from NPC templates, so the in-game numbers can differ a little. No names or rows from the data go in this change.

- 34,623 item templates: 8,882 Midgard, 7,471 of no realm.
- 1,792 loot rows in 651 tables. 42 rows name an item that does not exist.
- 3,219 link rows for 3,050 names. 2,647 of them point at a table with no rows.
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

**D3. Empty links take the fallback roll.** A link to an empty table counts as no named drop. That is how the server already behaves. The census reports these so the gap stays visible. Writing tables for 323 creatures has no source, so it is not done. *Open to the user:* leave these creatures without items instead.

**D4. One-time drops go to the pack.** A new `one_time_drop(mob_name, item, min_level)` table. In the players store, a `one_time_drop_had(character, item)` table, written in the same transaction as the pack. The receiver is told with the existing system message ("You receive … from …!"), or a new event kind if the client needs one to colour it (additive, documented). Status: documented that 1.65 had one-time drops (patch notes below), reference for how they are given.

**D5. Fallback roll: jewellery in, numbers unchanged.** The pool adds jewellery and cloaks (the object types the data uses for rings, necklaces, bracers, belts, cloaks and jewels) of Midgard or no realm, with the same level rule. The chance (22% at level 1, one point per two levels, at most 40%) and the window (level − 2 to level) stay provisional. The rule lists the sources searched and the date, and the registry marks it searched. Status: provisional. The pool's kinds are documented by the 1.65 note.

**D6. Animals carry no coin (user's choice).** The 1.63 note says a creature "itemized as an animal … should not be dropping cash at all". Taking the data's animal body type as that mark is our reading. If adopted, about 6,500 Midgard placements stop paying coin, which slows money for low levels, where most creatures are animals. Status: documented (the rule), reference (the body type mapping). *Open to the user:* adopt, or keep coin on every creature.

**D7. The census loot line.** One summary line and a table with counts only:

```
  loot                   30 creatures with named drops (927 placements), 44 XP items only (not classic), 323 empty links, 1 name-only table, 35 one-time drop creatures; 29,005 placements on the fallback roll
```

The test fails if creatures with named drops fall without a recorded reason (the "does not go backwards" rule).

## Sources

Searched 2026-12-12:

- Camelot Herald wiki, [Patch Notes: Version 1.65](https://camelotherald.fandom.com/wiki/Patch_Notes:_Version_1.65). Low-level monsters got a higher chance to drop armour, weapons and jewellery (no figures). One-time drop rewards exist (the Ghostly Cloak note). Several named drops are corrected for Midgard creatures.
- GameBanshee, [Camelot Version 1.63 Patch Notes](https://gamebanshee.com/k69cq). Creatures drop "common loot and ROG magic loot". A Unique Object Generator exists. A creature "itemized as an animal … should not be dropping cash at all". A one-time drop item is named. Items "intended for salvage purposes" drop at 89% quality.
- Searched with no result: a 1.65 figure for the chance of an item drop by level, the level window of a random drop, and a list of animal parts by creature. The Prima Official eGuide (revised and expanded) on archive.org may hold more, and task 1.1 reads it.

## Risks

- **Fewer items for some named creatures.** Capping by drop count lowers what a few bosses give today. That is the intent, and the census shows the count.
- **Pack full on a one-time drop.** Handled as the emulator does: told, and given again on a later kill.
- **Name mismatch.** Links are by name, and game names come from templates. The importer prints how many link names match no spawn, so a mismatch shows.
