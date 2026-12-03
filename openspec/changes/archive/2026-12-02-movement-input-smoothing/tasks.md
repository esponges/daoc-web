# Tasks: movement-input-smoothing

- [x] 1.1 Count every dropped or cleared step in `stepsApplied` (`QueueInput`, `dropQueue`). Verify: `TestDroppedStepsAreAcknowledged`.
- [x] 1.2 Spend steps against the wall clock, a quarter second at most, and log slow ticks. Verify: `TestStepAllowanceFollowsTheWallClock`; `TestSpeedHackIsLimitedByTheClock` still passes.
  - Commit `c01b5d1`. The player confirmed their own character no longer gets pulled away with two clients.
- [x] 2.1 Take about a tick's worth of steps a tick, and catch a backlog over nine steps up 1.5 times as fast. Verify: `TestJitteredInputMovesSteadily` (arrivals 3, 3, 0, 6 move a steady 3 a tick).
- [x] 2.2 Hold the seen movement through one empty tick. Verify: the same test; others never see a stand while running, and the runner stands once input stops.
  - Commit `8290cd5`. The player confirmed other players' characters now move smoothly.
- [x] 3.1 Document in `docs/protocol.md` (Movement: the budget and what `ack` counts).
