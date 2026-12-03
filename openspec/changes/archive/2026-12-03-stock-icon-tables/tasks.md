# Tasks: stock-icon-tables

- [x] 1.1 Read `objects.csv`, `styles.csv`, `spells.csv` and `icons.csv` into an icon map (`internal/gamedata/icons.go`). Verify: `TestParseIconMap`.
- [x] 1.2 Read 32-bit BMPs with their alpha (`internal/ui/image.go`), for `brdr_0`.
- [x] 1.3 `uiconv` writes `iconMap` and `iconParts` and converts `brdr_0` and `wgsm_0`. Verify: both skins convert and report 4,786 item models, 585 styles, 6,281 spells, 3,821 rows.
- [x] 2.1 `resolveIcon`, `itemIcon`, `styleIcon` and `spellIconRef` in `web/uiwin.js`; `icon()` draws the border and badges. Verify: the icon cases in `web/uiwin.test.mjs`.
- [x] 2.2 Pack, loot, shop, vault, quiver, quickbars, the styles and spells windows and the effects row draw through them; the level frame on spells only for a fallback picture. Verify: all `web/*.test.mjs` pass.
- [x] 3.1 The server sends a spell's ClientEffect as `ic` when its Icon is 0.
- [x] 3.2 `docs/protocol.md` (Icons), README, CLAUDE.md.
- [x] 4.1 Seen in the browser on a scratch server (design, Proofs).
