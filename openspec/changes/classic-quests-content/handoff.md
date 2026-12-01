# Handoff: classic-quests-content (2026-12-01, commit 9e143cf)

## State
- All 9 tasks are ticked. The change is deliberately NOT archived: its spec says every Midgard
  class has an epic line, which is false (see Gaps). Fix the spec or finish the lines first.
- 24 quests are authored in `server/quests/midgard/`. `cmd/parity` counts them
  ("quests 24 authored quest files"); `TestQuestDataResolves` checks every NPC, creature,
  reward item and `requires`.
- Written: Hunter and Shadowblade "A War of Old" (15, 30, 50); Healer and Shaman "Desire of a God"
  (48, 50); ten town quests (Mularn, Fort Atla, Haggerfel, Huginfell, Audliten, Cargila, Big Paw).

## Gaps
- Epic lines left out because the 1.65 world data lacks their NPCs or creatures (the armour
  templates `XxxEpic*` exist for every class, the NPCs do not):
  - Warrior, Berserker, Savage, Thane, Skald: Elizabeth, Geyra, Red Hagen, Arica, Ydenia.
  - Runemaster, Spiritmaster, Bonedancer: Danica, Ljagnid, Serk, Kelic.
  - Healer/Shaman levels 43 and 45: Vagn, Thorkatla, Fjall. Hunter/Shadowblade 20, 25, 45.
  - To unblock: add the missing NPCs to the importer's added data (as `addedstock.go` does for
    stock), or re-read the lines' public pages for names the data does use.
- Mid-chain parts that are missing have no prerequisite on the next part, so a Healer or Shaman
  can take the level 48 part and the armour without 43 and 45.
- No source gives XP or coin for the early epic parts, so they pay nothing. Town quests that
  gave unclear figures pay a tenth of a level (the source note says so).
- Not played in the browser. Engine mechanics have whole-road tests only.

## Sources and notes
- `epic-sources.md`: class pages, quest ids, the per-line step lists, and the finding on which
  epics are 1.65.
- Allakhazam's zone and search pages are premium-only; use `/db/quests?realm=Midgard` (long,
  read in windows) and `quests.html?cquest=N`. Its page text is player-written and inconsistent.
- Not written on purpose: Dark Places of the Soul, Tale of Two Trolls, Mimir's Protection,
  Thraxia's Dilemma (long, patch-dependent); Blessed Enchantments (removed in 1.79); Brack
  (dwarf only); quests needing go-to or harvest steps the page does not place.
- Quest files: write them with the editor tools or a node script from the scratchpad; long
  shell heredocs get mangled here.

## Next (from the main handoff)
1. stock-craft-and-quest-windows (4 tasks): stock Craft and Quest Journal windows, plain panels as fallback.
2. crafting-imbuing-and-salvage (7), hair-styles (3), rules-sourcing-reference (4).
3. Later: Albion, Hibernia and realm-versus-realm.
