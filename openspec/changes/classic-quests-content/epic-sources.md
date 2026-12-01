# Epic sources (task 1.1)

Source: Allakhazam, `camelot.allakhazam.com/db/class.html?cclass=N` (class pages) and
`quests.html?cquest=N` (quest pages). Read 2026-12-01. Pages carry a disclaimer that
steps may differ; the level 5 page was last updated 2011-02-15. Page notes say characters
created after patch 1.79 do not receive the older epics; we write them anyway as the 1.65 content.

Class ids: 22 Warrior, 23 Berserker, 24 Thane, 25 Skald, 26 Shadowblade, 27 Hunter,
28 Runemaster, 29 Spiritmaster, 30 Healer, 31 Shaman. 19 Rogue, 20 Mystic, 21 Seer have no epic list.
Not read: Savage, Bonedancer (class pages not fetched; Savage shares list A, Bonedancer shares list D by the page headers).

Every list is nine quests, levels 5, 10, ... 45. Levels 35, 40 and 45 are shared by all lists:
Visions of Red (2617), Ragnarok Now (2718), Let Sleeping Serpents Lie (2645).

| list | classes | 5 | 10 | 15 | 20 | 25 | 30 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | Warrior, Berserker, Hunter, Savage | Whispers of Conflict 2742 | The Shadow of War 2743 | Armed and Dangerous 2870 | Blodfelag Jailbreak 2871 | Blodfelag Brouhaha 2872 | Caught Redhanded (no link) |
| B | Thane, Runemaster | Vision of the Visindakona 2642 | Hammering the Tomte 2643 | Tomte Dawn 2644 | Tomte Tide 2646 | Tomte Tumult 2647 | Eliminating Ingmar 2648 |
| C | Skald, Shadowblade, Healer, Shaman | Carved in Bone 2611 | The Bear Hunter 2612 | Rise of the Vendo 2613 | Vendo Vendetta 2614 | Vendo Vengeance 2615 | Searching for Skelder 2616 |
| D | Spiritmaster, Bonedancer | Stone of the Visindakona 2672 | Dark Spy Revelation 2628 | The Hunt for Nymvayas 2629 | Svartalf Subterfuge 2630 | Svartalf Suppression 2631 | Finding Freyvid 2632 |

Separate Hunter/Shadowblade line (quest 131, "A War of Old", level 15; follow-ups 204, 205, 242,
2046, 653, 722): Jordheim trainer, Morlin Caan, Masrim at Fort Atla, Scout Argyle. Steps past level 15 are not described on the page.

Level 5, list A (2742): trainer -> Visindakona Siv (Temple of the Aesir, Jordheim) -> Oslin (Vale of Mularn)
-> wear the Merchant Vest, lure the thugs on the Haggerfel road, kill Fjolg, Svardfel and Muspel -> return vest -> Siv.
Reward: 704 XP at level 5, 90 copper, a class jewel.

## Gaps

- No page read states a level 50 epic armour step. Task 1.5 depends on finding one; if none, record that.
- Only list A level 5 has been read in detail. Each quest page must be read when its file is written.

## Finding (2026-12-01): which epics are 1.65

The nine-step lists above (Visindakona Siv, Magna, Guri; Silvertone, Armond, Botolf Redhands...) are the
later epic lines. The 1.65 world data has none of their givers (no "Visindakona" NPC) and few of their
targets (no Messenger Hound, Bjorgnerfell, Siegloden, Blodvakt, Admiral Maeto, Ingmar, Aermir...). The data does
have epic armour templates for every class (XxxEpicVest, XxxEpicArms ...), so each class had an older epic line
that the class pages do not describe. The Hunter and Shadowblade line is the older one ("A War of Old", Allakhazam cquest 131, 204, 205,
242, 2046, 653; pages say characters made after patch 1.79 do not get it). Its NPCs Morlin Caan, Masrim,
Scout Argyle, Pellinistra and Oona are in the data, and so are the `HunterEpic*` and `ShadowbladeEpic*` armour
templates. So the Hunter and Shadowblade epic is the 1.65 shape; the other classes' 1.65 epic lines
still need a public description (not found on the class pages).

Written: war-of-old-15, war-of-old-30, war-of-old-50-hunter, war-of-old-50-shadowblade.
Not written, names missing from the data: level 20 (Keapi, Lieutenant Salurn), level 25 (the Galplen barkeep
and an unnamed witch), level 45 (Fionnuala, Ajniollia). No amounts of experience or coin are published, and the
mid-chain reward items are not in the data, so the intermediate parts pay nothing.
