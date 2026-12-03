# Proposal: scenery-nearest-detail

## Why

A player reported walls missing at the Jordheim entrance (zone 101). A `NiLODNode` holds one child
per distance range, and the converter always baked the first child, taking it for the nearest.
`jordgate.nif` lists them the other way: `far` [17479, 100000], then `near` [0, 17479].

Measured 2026-12-02 on the install: of 585 scenery archives with a detail switch, 391 have one
whose first child is not the nearest. 88 such models are placed in 43 of the zones numbered
100–199: most placements are the "-s" pines, maples, chestnuts and the Iarnwood trees, and the
rest buildings, huts, bindstones, stalls and the gate. All were drawn as their distant stand-ins.

## What changes

- The converter bakes the child whose range starts nearest, from the node's own ranges or its
  `NiRangeLODData`.
- The `!LoD_cullme_*` boxes, which stand for "draw nothing here", are not drawn.
- Every converted zone is reconverted.

Not changed: the viewer still draws one level at every distance.
