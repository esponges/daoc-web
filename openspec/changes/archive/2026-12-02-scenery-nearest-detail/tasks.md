# Tasks: scenery-nearest-detail

- [x] 1.1 `nif.File.Nearest`, used by `scenery.Bake`; cull placeholders skipped. Verify: unit tests and `TestJordheimGateDrawsItsNearLevel`.
- [x] 1.2 Document in `docs/formats.md`.
- [x] 2.1 Reconvert every zone with `worldconv`. Verify: no zone with problems, instance counts unchanged, triangle and collision differences recorded here.
  - 2026-12-02: 400 zones converted, 0 with problems; instance counts unchanged. Collision changed only in zones 26, 50 and 209 (none of Midgard's). Drawn triangles in the Midgard zones (every instance counted) rose by up to about 2.6 times: 101 from 0.28 to 0.32 M, 112 from 0.14 to 0.36 M, 120 from 0.35 to 0.51 M, 172 from 0.14 to 0.44 M.
- [x] 2.2 Browser check: the Jordheim gate in zone 101, and a tree-heavy zone with its frame rate.
  - Offline viewer, beside a zone 101 baked by the old converter: the old one lacks the log walls behind the gate, the new one draws them. About 60 fps at the gate and in zones 112 and 172.
