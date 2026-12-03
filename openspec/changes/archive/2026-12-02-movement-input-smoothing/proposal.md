# Proposal: movement-input-smoothing

## Why

Reported 2026-12-02 by the player, playing two characters at once on a local server (one browser
window, one incognito):

1. Their own character, moved a few steps, was drawn somewhere else and pulled back, as if the
   client had worked out the direction wrong.
2. Once that was fixed, other players' characters moved choppily. Creatures moved smoothly.

Both came from how the server takes queued movement steps.

1. The client numbers its steps and, on each snapshot, replays the ones past the server's `ack`
   over the server's position. The server threw steps away without counting them: when the
   backlog passed 1.5 s it dropped the oldest, and a stun, death, a horse route or `/follow`
   cleared the queue. From then on the client's count stayed ahead of `ack` for the rest of the
   session, and every snapshot replayed old keys over the right position. The backlog filled up
   because the server took a fixed three steps a tick: a tick that ran late (two players in a
   busy zone, both browsers rendering on the same machine) fell behind the client's clock.
2. Input batches and ticks both come every 50 ms, so jitter put some batches a tick late. The
   server took 3, 3, 0, then 6 steps a tick, and sent speed 0 on the empty tick. Others saw a
   stop, a double step and the run flickering to a stand. Creatures are stepped by the server
   every tick, so they never did this.

## What changes

- Every step the client sends is acknowledged once it is taken or thrown away.
- The step budget follows the wall clock: a late tick lets a player take the steps real time has
  paid for, up to a quarter second's.
- A tick takes about a tick's worth of waiting steps, so a late batch is spread over the next
  ticks. A backlog over nine steps is caught up 1.5 times as fast, out of the banked budget.
- The movement others see is held through a single tick with no steps.
- A tick slower than 50 ms is logged, at most every ten seconds.

Not changed: the protocol's messages and fields, the client, and the limit on how fast anyone can
move.
