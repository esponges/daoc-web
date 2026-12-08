# Design: spell-style-info-windows

## Context

- `web/iteminfo.js` builds `MiniInfo` and `Info` and fills them from any `delveinfo`. Only its icon is tied to items: `show(info, item, anchorEl)` calls `itemIcon(item)`.
- `ui.js` wraps `net.delve(from, what, target)`. With a `target` the answer goes to the window, without one to the log. Answers are matched to requests by order (`createDelveRouter`).
- `world/delve.go` has `spellInfo` and `styleInfo`, which fill `ln` but not `mi`. `styleInfo` leaves out the opening, which `Catalog.openingText` already words for the bar. `spellInfo` prints the database's type name ("Effect: StrengthBuff, 44").
- `EffectView` carries a name, kind, icon and times, but nothing to ask about it by. A spell id would not do: stealth, camouflage and nearsight immunity have id 0, resurrection sickness has -1, and two casters can leave the same spell.
- `viewer.js` rebuilds the effects row every 250 ms, so a badge that was clicked is usually gone from the page when the answer arrives.

## Goals / Non-Goals

**Goals:** one rule for the player: right-click anything with details and the summary window opens. Reuse the existing windows and routing.

**Non-Goals:** cancelling buffs from the row, hover summaries, effects on the target or group members, and any change to what a spell, style or ability does.

## Decisions

**1. Reuse the one pair of windows.** `show(info, pic, anchor)` takes a ready icon reference instead of an item, and each caller passes the picture it already draws (`itemIcon`, `styleIcon`, `spellIconRef`, the ability's picture). That keeps the icon-table rule in one place. Right-clicking a spell while a sword is shown replaces the sword.
- *Alternative:* a separate window for each kind. Rejected: more to close, and the stock client has one `MiniInfo`.

**2. The anchor is a rectangle taken at the click**, not an element, so a badge redrawn before the answer arrives still places the window correctly. This applies to every caller.

**3. Summary lines come from the server**, at most seven short ones, as for items:

| Kind | Lines, in order, leaving out what doesn't apply |
|---|---|
| Spell | level; effect or damage; cast time; cost; range; duration; recast |
| Style | level; opening; endurance; weapon needed; to hit; defence; "From stealth" |
| Ability | its level when above 1; how it is used (on a group member, on an enemy, on yourself, always on); reuse time; "Not working yet" when the server doesn't act on it |
| Effect | what it does; "Lasts 10 minutes", "Concentration" or "Until it ends"; who cast it |

An effect's summary leaves out the time left. The window is a snapshot and would be wrong a second later; the badge already counts down.

**4. Effects are worded by one function**, `effectText(spell)`, used for spells and effects. It names the stat, resist or speed a type changes and its amount. A type it doesn't know falls back to the type name split into words with its value, never a guess. For a player's effect the amount is the spell's own value, before caps and stacking, which the character sheet shows.

**5. Effects get a number.** `effect` gains a number, given the first time it is sent and kept until it ends, unique within the zone. `EffectView` carries it as `id`. `delve` with `from: "effect"` and that `id` looks in the player's own effects, then their pet's. One that has just ended is refused like any other missing thing.

**6. Ability texts are ours.** `from: "ability"` takes the ability's name, in any letter case (the quickbar keeps lower case), and only answers for abilities the character has. A table in `world/delve.go` holds one or two sentences per ability, written from `rules-abilities`, `rules-archery` and `rules-stealth`. Numbers come from the constants in `internal/server/rules`, not typed into the text. A test fails if an ability the server acts on has no text.

**7. The fallback.** Without `web/data/ui/` there is no window, so `ui.js` routes everything to the log as now. The plain effects badges, pet panel and character sheet's abilities get the same right-click.

## Risks / Trade-offs

- **Label width.** The lines beside the icon hold about 18 characters and those below about 22. "after Some Long Style Name" may not fit. The summary shortens it with "..." and INFO has it in full. Checked in `/uidemo.html`.
- **Songs and chants** refresh their effect on each pulse. The refreshed effect keeps its number, so a click between pulses still finds it (a world test covers this).
- **Players used to the log.** Spell details no longer stay in the chat history with the converted interface. This matches what items already do.
