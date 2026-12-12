# MAW adversarial QA pass 1

Reviewed the combined working tree against `origin/main` (`d999466`), including the untracked UI module and tests. Cross-checked the four prior reports against the simulation, browser entry points, and original behavior. The changes below preserve the shipped content, upgrade values, and event schedules.

## High severity

| Status | Finding and resolution | Regression coverage |
| --- | --- | --- |
| Fixed | A failed Archive or results write kept a complete stale save. A later write could erase another tab’s currency, records, upgrades, and preferences. Pending rewards and purchases now replay over the latest stored data. Purchases recheck the original rank and price. The test combines a failed purchase, a failed run settlement, a competing purchase, and subsequent writes from both tabs. | `app.test.cjs` — “failed saves rebase rewards, records and purchases over newer data from another tab” |
| Fixed | A lethal fleet hit could leave the White Hole alive if its collapse fired later in the same step. Hull repair now requires remaining hull, and a running core already at zero hull settles as a loss before regeneration or a skill can revive it. Surviving White Holes still receive the usual collapse repair. | `engine.test.cjs` — “lethal fleet damage ends a White Hole run even when a collapse lands in the same step” |
| Fixed | A fully empty draft pool could spend XP, stop the run, and open a draft with zero choices. The run now retains its XP and keeps playing. The shipped maxed build still offers the two emergency cards. | `engine.test.cjs` — “empty drafts leave the run playable with XP banked, and maxed builds get emergency cards” |

## Medium severity

| Status | Finding and resolution | Regression coverage |
| --- | --- | --- |
| Fixed | The 02:36.9 Rift pincer could replace the White Dwarf’s live arrival banner. A boss introduction now takes priority over fleets, then sector events, then routine notices. Lower-priority alerts can surface for the remainder of their own display window. Defeating the introduced wave clears its banner even if a boss from an earlier wave survives. | `content.test.cjs` — “Rift keeps the Dwarf arrival above a later pincer and clears it for the correct wave” and “sector notices retain their remaining display time behind fleet warnings” |
| Fixed | Hostile orbs could cross into the core beyond their remaining lifetime. Their last movement now uses the same remaining-life bound as friendly shots. | `engine.test.cjs` — “hostile shots cannot hit beyond their remaining lifetime” |
| Fixed | A final simulation step could process enough movement after a finite flight deadline to take a lethal hit. Survival and Rift now limit that step to time remaining. | `engine.test.cjs` — “the last finite-mode step cannot take damage after the timer ends” |
| Fixed | Open Settings could show slider and quality values that differed from those the scene and audio engine had adopted from another tab. Storage updates now refresh the controls and preserve a slider edit in progress. Closing the panel discards any uncommitted preview. | `app.test.cjs` — “open Settings follows other tabs and keeps an in-progress volume edit intact” |
| Fixed | An unset screen-shake preference could become a saved off switch during an unrelated write made with system reduced motion active. The default now follows the live system preference until the player chooses a value. The menu Canvas also starts and stops its animation when the system preference changes. | `app.test.cjs` — “an unset shake preference tracks system motion without being saved by unrelated actions” |
| Fixed | Switching languages from pause Settings left the current warning and wipe text in the previous language. The HUD resolves notices in the current language, and the paused field redraws with updated text. | `app.test.cjs` — “changing language while paused updates a live warning and wipe already on screen” |
| Fixed | Space intercepted the native action on a keyboard-focused HUD button. Those buttons now receive normal keyboard activation, and Space on the field still casts the skill. A click on the dialog’s interior or scrollbar also stays in the panel. | `app.test.cjs` — “Space respects a keyboard-focused HUD button and scrolling inside a pause panel keeps it open” |
| Fixed | Very large high-DPI windows could allocate several oversized Canvas surfaces. The field, menu, and cached sky now bound their backing dimensions while using CSS-pixel coordinates for drawing and input. Resize calls with the same dimensions and pixel ratio reuse the existing sky and gradients. | `app.test.cjs` — “zero and huge viewports render safely and unchanged sizes avoid rebuilding the cached sky” |

## Low severity

| Status | Finding and resolution | Regression coverage |
| --- | --- | --- |
| Fixed | An initial animation-frame timestamp of zero was treated as missing, dropping the next frame interval. The frame loop uses an explicit initial state. | `app.test.cjs` — “a second touch casts along the stick and tab hiding pauses without catching up the run clock” |
| Fixed | The first-flight chain tip always described six targets and 3.2 seconds, even if Frenzy or Chain Keeper had changed the rule. A maxed draft advertised a shortcut for an unavailable reroll, and keyboard picks could leave later hints in touch wording. The tips now follow the live chain values, reroll availability, and input used to pick. | `app.test.cjs` — “first flight follows live controls and chain rules, and records each hint once” |
| Fixed | The results comparison rendered genuine zero bests as missing when the mode already had a record. It now shows `00:00` and `0` for those entries. Copied summaries were verified separately in both languages. | `app.test.cjs` — “localized results preserve zero previous bests and copy the same awarded run in both languages” |
| Fixed | Negative or nonfinite combat amounts could heal or poison hull and mass, and an invalid knockback could poison the core position. The affected damage, feed, and salvage entry points now reject invalid amounts and ignore invalid knockback. | `engine.test.cjs` — “zero, negative and nonfinite combat amounts cannot poison hull, XP or drops” |
| Fixed | A pair of very large finite direction components could overflow when calculating length. The engine preserves the diagonal for movement and Wormhole blink. | `engine.test.cjs` — “large finite diagonal input preserves movement and blink direction” |
| Fixed | Music mute targeted a small residual gain, so muting a zero-volume slider could raise the target. Mute now targets zero. Volume edits preserve the saved position and sanitize invalid gain inputs. | `feedback.test.cjs` — “audio mute targets silence at every slider position and unmutes to the chosen volume” |
| Fixed | Regular HUD music updates scheduled redundant SFX and music gain automation. A controlled ten-update sample now schedules a single startup SFX gain target and changes music gain only at the transition from menu to combat. The combat filter still tracks intensity. | `feedback.test.cjs` — “routine HUD music updates automate only the audio parameters that change” |

## Deliberately left

- **Boss overlap and Endless scaling.** Finite modes end on survival time, with a separate boss defeat tally. A surviving Knight can overlap the Dwarf. Endless schedules an extra Knight from the third Abyss wave onward, including two Knights on the alternating Knight wave. These rules match `origin/main` and the release documentation.
- **Sector event and warning timing.** Rift compresses the original wave milestones and uses the documented elapsed-time slots for Mass Rain and Gravity Tide. Those two events retain their full durations. Pincer lanes and Volatile blast rings still display when their combat warnings overlap other notices. An expired notice can drop out while a higher-priority alert is visible.
- **First-flight and maxed-draft behavior.** Early drafts retain their normal card controls while first-flight tips wait for the earlier lessons. Tips count as seen when displayed, and the sequence is limited to the first launch. Maxed loadouts keep their repeatable emergency cards and retain unused rerolls when every available card is already shown.
- **Results and Archive accounting.** Devoured mass includes the credit from rocks and feeding bonuses. Enemy devours and destroys count ships. Mode bests and wipes count all defeats, including rocks. Hull lost includes subsequently repaired damage and caps a lethal hit at the remaining hull. A collapse counts when triggered. Archive rewards still use raw collected mass, elapsed minutes, bosses, and bounties. The copy control shares the short recap described in the UI report.
- **Volatile and Harvest rules.** A qualifying well or Pulse kill uses the documented salvage rules. A Volatile destroyed by shred still starts its fuse. Crossing its horizon uses contact and devour rules. Anchor resistance applies to the documented inward pull paths. The published damage, mass, and timing values stayed in place.

## Checked and found clean

- Legacy Survival records, isolated Rift and Endless records, missing fields, corrupt JSON, wrong types, upgrade caps, returning-player suppression, and runtime defaults. The two-tab fixtures also check retained progress after failed writes and independent settings edits.
- All eight cores in all three modes, both weapon forms, synergies, and a 20-minute Endless run through the existing simulation tests. A separate deterministic comparison with `origin/main` matched 840 opening snapshots across the 24 core and mode combinations using a quiet arena and the same inputs. Existing catalog entries, spawn rates, and composition weights also matched.
- Pause and draft phase guards, Volatile fuse chaining, the ten Mass Rain batches, full Gravity Tide expiry, repeating Endless arrivals, compressed Rift boss and unlock timings, and a simulated tab switch with an active Mass Rain. A long resumed frame only advanced the existing bounded fixed-step window.
- Manual quality caps, adaptive recovery, reduced-motion precedence, persisted damage numbers and both slider values, and mute precedence. Combat paths reuse effect pools and collision buckets. HUD text and equipment markup are gated, and the layout reads inspected are confined to interactions outside the frame loop.
- Touch-oriented wording, joystick capture release, second-finger aiming and casting, and pause panel navigation using simulated input. Reviewed the scroll, safe-area, and pointer-event rules for the HUD and modal controls.
- `test/i18n.test.cjs` inspects the raw dictionaries to catch keys hidden by fallback. It checks nested key and placeholder parity, catalog names, runtime `t()` and `tr()` calls, deferred notice strings, dynamic key collections, and HTML translation attributes. The bilingual results test exercised clipboard success and the selectable fallback.

## Verification limits and final checks

Chrome exited during headless startup because the sandbox denied a socket operation. The app regression tests load the deferred scripts from `index.html` in order and use simulated DOM, Canvas, storage, clipboard, and pointer APIs. Audio tests observe gain targets without audio output. Real browser layout and rasterization, physical touch, audible playback, and native clipboard permission behavior remain unverified. The two-tab tests model ordered actions and write failures. Simultaneous storage writes across browser processes remain unverified.

Final results used Node v24.22.1 at `/usr/lib/code-server/lib/node`.

| Check | Result |
| --- | --- |
| `node --test` | 7 test files passed, 0 failed |
| `node --test --test-isolation=none` | 96 tests passed, 0 failed |
| `node --test --test-isolation=none test/i18n.test.cjs` | 3 audit tests passed, 0 failed |
| `node --check` | All 15 JavaScript and CommonJS files passed |
| `git diff --check` | Passed |
