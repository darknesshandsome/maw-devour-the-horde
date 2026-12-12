# MAW simulation QA pass 2

## Full-length flights

The expanded matrix ran 48 flights for 528 simulated minutes. Survival and Rift reached victory in every row. Endless was still running at 20:00 in every row.

| Mode | Cores | Seeds per core | Step | Flights | Simulated minutes |
| --- | --- | --- | --- | ---: | ---: |
| Survival | All eight | 42, 9001 | 50 ms | 16 × 10:00 | 160 |
| Rift Blitz | All eight | 42, 9001 | 50 ms | 16 × 03:00 | 48 |
| Endless | All eight | 42, 9001 | 50 ms | 16 × 20:00 | 320 |

The eight cores were Singularity, Pulsar, Quasar, Wormhole, Magnetar, Binary, White Hole, and Neutron Star. The matrix used the maximum legal Archive ranks and provisioned a rank-3 Graviton Pulse, rank-5 Accretion Regen, and rank-2 Dark Matter Core at launch. Some exploratory flights with the normal opening loadouts ended in combat. Provisioning these builds let the pilot see the late phases for every core and seed while taking regular hull damage and using the usual XP and draft mechanics. The matrix never reset hull, cleared crowds, skipped time, or disabled drafts during a flight.

The regular suite retains four full flights for 36 simulated minutes. Singularity plays Survival at 50 ms with seed 42. Binary plays Endless at 100 ms with seed 42 and the partial test build. Wormhole plays Rift twice at the browser's 60 Hz step with seed 9001, matching all twelve 15-second snapshots and winning after surviving with as little as 0.22 hull. Singularity and Wormhole use their normal starting loadouts with maximum Archive ranks. The scripted pilot steers toward asteroids, motes, anomalies, and couriers, moves away from nearby danger, uses each core's skill, and picks and rerolls live drafts. Each flight injects a seeded generator and fails if simulation code calls the global `Math.random`.

## Invariants exercised

- At launch, every 15 seconds, and at the finish, mass, hull, XP, level, and movement stayed finite and in range. Position and motion checks covered the core, enemies, friendly and hostile shots, motes, hazards, and the real scene particle pool. An isolated Quasar test hit the 0.001 mass floor under Gravity Tide and stayed there while an attached leech drained mass.
- Peak counts were sampled every step. Hostile orbs, motes, engine effects, and scene particles stayed within their respective 220, 260, 180, and 224 caps. The enemy check allows the scheduled bosses and courier alongside the regular spawn cap. Friendly projectiles and zones were checked against count limits over the tested window.
- Every draft was checked against the current equipment ranks and outer-ring unlock. Choices were distinct, rerolls preferred fresh cards, and each pick applied the expected rank change or supply effect. Separate fixtures selected all 22 catalog cards, took every branch of the final regular draft, selected both emergency supplies with XP carried across consecutive drafts, and continued combat with the maxed build.
- The director produced the two swarms, scheduled pincer attempts, and main fleet reinforcements. Pincer fronts launched after the warning and expired at the end of their travel. The outer-ring unlock, arena shrink, and both base boss arrivals used each mode's clock. Rift bosses had 55% health. Endless added the prescribed four Abyss rounds, including extra Knights in rounds three and four. Across the matrix, 112 Mass Rains attempted 1,120 batches, and 112 Gravity Tides used exactly 1.35× pull and 1.5× evaporation before restoring both base values on their expiry steps.
- An independent ledger checked the results against observed combat and pickups. Ship devours, ship destroys, rocks, damage actually accepted, started collapses, longest chain, best wipe, and credited devour mass reconciled. The ledger counted exact fractional units for raw pickups and checked both XP and Dark Matter. The reward is one Dark Matter per 100 raw mass collected, two per full minute, five per defeated boss, and the earned bounties.
- The simulated browser loaded corrupt and legacy saves and advanced live combat. The settings and onboarding test round-tripped both through a fresh app instance while the original flight was paused. It then resumed and restarted during Mass Rain, checking that the new run and reused scene started clean. A simulated Rift defeat credited the calculated reward and improved the beaten mode record. The existing lethal-hit regression still verifies defeat when a White Hole collapse can repair hull in the same step.

### Peak live counts in the expanded matrix

| Mode | Enemies | Friendly shots | Hostile orbs | Motes | Scene particles | Engine effects | Zones |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Survival | 212 | 128 | 14 | 260 | 205 | 73 | 27 |
| Rift Blitz | 211 | 111 | 14 | 260 | 207 | 70 | 27 |
| Endless | 216 | 180 | 25 | 260 | 222 | 86 | 39 |

The expanded flights picked 19 distinct cards in Survival, 19 in Rift, and 21 in Endless. The separate draft fixture exercised all 22.

## Reproduced violations and fixes

| Violation seen in execution | Fix and regression |
| --- | --- |
| After 36,000 browser-sized steps, Survival reported `599.999999999783` seconds and was still running. An exact 20 minutes of input steps in Endless could award only 19 completed minutes. | The run clock carries forward addition error and still clips the final finite step at the deadline. The regression checks Survival and Endless at 60 Hz and Rift at 100 ms, one step before and at the deadline. [Engine tests](test/engine.test.cjs) |
| Collecting both White Dwarfs' full salvage could credit `999.9999999999994` raw mass and award nine mass-based Dark Matter instead of ten. | Raw mass uses compensated addition. The Archive and results share the mass reward calculation, which accounts for the rounding introduced when a drop is divided. Regressions cover full collection, a missing mote, and a high-level Knight drop that reaches another exact threshold. [Results tests](test/ui.test.cjs) |
| Frenzy picked up on the step when a three-swallow chain expired could convert that stale chain into a collapse. | Frenzy checks the live chain deadline before triggering a collapse. The regression picks up the same anomaly just before, at, and just after the deadline. [Content tests](test/content.test.cjs) |

### Intended behavior reflected in the assertions

Victory depends on surviving to the deadline. A living boss or a pincer whose travel extends past the finish may still be on the frozen results field. Sector batches use the existing spawn budgets, so a full enemy or mote pool can limit a batch's output. Devoured mass applies feeding bonuses and includes rocks, while the ship counters exclude rocks and the Archive uses raw mass collected. Excess XP can open consecutive drafts, and a maxed pool legitimately offers two cards. Fresh collapse shots hold direction and speed until their first motion step, and the private projectile heading cache can use a NaN sentinel. The finite-value checks cover the actual positions and velocities.

## Commands and limits

Node v24.22.1 ran the existing test harness with the new [flight simulations](test/simulation.test.cjs), [browser save and restart tests](test/app.test.cjs), and the three regression cases above.

| Command | Result |
| --- | --- |
| `/usr/lib/code-server/lib/node --test` | 8 test files passed, 0 failed in 58.06 s. The flight simulation file took 14.11 s. |
| `/usr/lib/code-server/lib/node --test --test-isolation=none` | 109 tests passed, 0 failed in 56.92 s |
| `MAW_QA_MATRIX=wide /usr/lib/code-server/lib/node --test --test-isolation=none test/simulation.test.cjs` | 55 checks passed, 0 failed in 154.79 s, including the 48 matrix flights |
| `node --check` with the same executable | Passed for all 16 JavaScript and CommonJS files |
| `git diff --check` | Passed |

The expanded matrix covers a 20-minute Endless window with a prepared build at 20 Hz. The 60 Hz replay covers Rift on this Node version and machine. The browser harness uses simulated DOM, Canvas, storage, and input. Real browser layout and rendering, physical touch, audible playback, and concurrent storage writes across browser processes remain unverified.
