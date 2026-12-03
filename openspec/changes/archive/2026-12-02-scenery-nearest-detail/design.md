# Design: scenery-nearest-detail

- **Choose by range, not position.** `nif.File.Nearest` takes the child with the smallest range
  start. A NaN start is passed over (`Ncarcass.nif`). A `NiScreenLODData` node carries screen
  proportions, and its first child is the detailed one (`rock01` 1708 triangles, `rock01_low` 518),
  so the first is kept, as it is when there is nothing to go by.
- **Check against geometry.** Across the install the rule changes the choice at 724 nodes; at 721
  the new child has more triangles, at 1 the same, and at 2 fewer, both because the file holds a
  12-triangle `!LoD_cullme_*` box at the near range.
- **No distance switching in the viewer.** The near level everywhere is what the stock client shows
  close by. Cost is measured after reconverting; switching levels by distance is a later change if
  the frame rate asks for it.
