# Design: movement-input-smoothing

Written after the fact: the code went in as commits `c01b5d1` and `8290cd5` on 2026-12-02,
and this records what they do and why.

## 1. The acknowledgement counts every step

`Snap.ack` is `Player.stepsApplied`. The client (`web/net.js`, `_snap`) keeps its sent steps
numbered by `seq` and replays those with `seq > ack` over `you`. The invariant is
`stepsApplied + queuedSteps == the client's seq` once its input has arrived. Every path that
throws steps away now adds them to `stepsApplied`:

- the 1.5 s backlog trim in `QueueInput`, which drops the oldest runs;
- input that arrives while dead or closed;
- `Player.dropQueue`, which replaces the bare `queue, queuedSteps = nil, 0` in death
  (`combat.go`), being held (`effects.go`), riding (`routes.go`, twice) and following
  (`social.go`).

A server-side alternative, resetting `stepsApplied` to the client's last `seq` once the queue is
empty, was not chosen: it trusts a number the client sends, and tests and older clients send
input without a `seq`.

## 2. The budget follows the wall clock

`Zone.Tick` works out `stepAllow` from the real time since the last tick: at least one tick's
worth (3 steps), at most a quarter second's (15). `applyInput` and `followStep` add it to the
budget. The budget is still capped at 20 steps, so time not spent cannot be saved up beyond
that, and a client still cannot move faster than the clock. `z.now` still advances by `TickDT`
a tick; only movement follows the wall clock. A tick run by hand (tests) has `stepAllow` 0 and
falls back to the nominal 3 (`stepAllowance`).

`noteSlowTick` logs a tick slower than `TickDT`, with the zone, players and creatures, at most
every ten seconds: if that line shows up, the zone's own cost is the bottleneck.

## 3. A tick takes a tick's worth

The cause of the choppiness was taking everything queued, up to the banked budget, in one tick.
`applyInput` now stops at `allow` steps a tick (`allow * 1.5` when more than `catchUpSteps` = 9
are waiting). After the first late batch, the steps left over form a buffer of about one tick,
and a later empty arrival is covered by it. The cost is about one tick (50 ms) more before others
see you move. Your own character is predicted, so it does not show; the client only replays one
more tick of steps.

Catching up at 1.5 times spends the bank, which only fills while the queue is empty, so it cannot
be used for speed: the total over time is still bounded by the clock plus 20 steps.

## 4. The seen movement is held through one empty tick

Even with the buffer, the first late batch still leaves one tick with no steps. `heldMotion` and
`holdTicks` keep the last moving `Motion` for that tick, and `seenMotion` is what a player entity
carries (`sp`, `bk`, `sd`). A second empty tick shows a stand, so stopping is late by at most
one tick. A follow resets the hold, since `followStep` sets the motion itself.

## Not done

The client stamps remote samples with the time the message arrived, which a busy browser rounds
to frame boundaries. Creatures moving smoothly showed this was not the visible cause. If it
becomes one, the snapshot can carry the server's time and the client can interpolate on it.
