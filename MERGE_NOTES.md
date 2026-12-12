# MAW merge notes

This working tree combines QA `767ec1c` with Kim’s `ea1df50`, including the progress and resonance changes in `77b95f6`.

## Conflict decisions

| Original hunk | Resolution |
| --- | --- |
| `app.js` 1, profile initialization | Use `MAWProgress.create`, the incoming writer lock, and the profile-aware mode record lookup. Keep an unset shake preference distinct from an explicit Boolean so the runtime default follows reduced motion. |
| `app.js` 2, pending state | Remove the QA queues for profile preferences and progress. MAWProgress owns that queue. Retain the pending Settings edits, onboarding state, and slider previews for the existing Settings and onboarding keys. |
| `app.js` 3, refresh and save | Read shared progress through `progress.current()` and submit preference patches through `progress.change()`. Every save action can retry profile changes and flush dirty Settings and onboarding data. A Settings-only or onboarding-only action uses `progress.flush()` to retry the profile queue. |
| `app.js` 4, frame and results state | Keep the QA `null` frame timestamp so an initial frame at zero counts. Keep Kim’s `banking` promise and reset it on each new run. |
| `app.js` 5, banking a run | Use Kim’s asynchronous `MAWProgress.credit` and build the comparison from the record before the credit. Use `run.elapsedSeconds` for the saved record, the results, and the time reward. Restart, retire, and results rendering wait for the same banking promise. |
| `app.js` 6, Archive purchases | Keep Kim’s locked purchase and validate the clicked rank, catalog price, and available Dark Matter. Keep the button disabled during the attempt and refresh an open Archive afterward. MAWProgress drops rejected replays from its queue. |
| `engine.js` 1, resonance unlock | Keep Kim’s list of all newly unlocked resonances, one combined banner, and one sound. Resolve every name and description when the banner is read so a language switch updates the existing notice. Keep the multiple-resonance card preview and the single-result compatibility method. |

## QA save fixes superseded by MAWProgress

- Cross-tab progress writes use Kim’s writer lock and revision handoff so purchases and rewards build on the latest committed profile.
- Failed reward and mode-record writes use Kim’s queued credit operation, which replays the award and merges each record maximum over newer saves.
- Failed Archive writes use Kim’s queued purchase operation, which reapplies the original purchase against the latest profile.
- Failed legacy preference writes use queued field patches so edits to other fields survive a retry.
- Double-spend and stale-rank guards use Kim’s purchase check inside the writer lock. The operation checks both rank and balance before deducting Dark Matter.
- Idempotent results banking uses Kim’s per-run promise. Concurrent settlement calls share the same credit operation.

## QA fixes carried onto MAWProgress

- A Settings-only write retries failed purchases and rewards. `progress.flush()` drains the existing queue, and a clean queue leaves the profile revision alone.
- Profile changes also retry failed Settings and onboarding writes. Each auxiliary key clears its pending state after its own successful write.
- A failed purchase that later fails its rank or balance check is removed from the replay queue. Its first attempt can still use a newer balance from the lock if the tab’s cached balance is stale.
- Settings storage notifications update quality, damage numbers, and both volumes in the panel and runtime. An in-progress slider edit survives those notifications and is discarded if the panel closes before the edit is committed.
- Clearing the Settings payload restores defaults. Local or remote presentation changes repaint a frozen field.
- Onboarding `started` and `seen` survive failed writes. Pending hints are merged with the latest stored hints and retried along with the other dirty keys.
- An unset screen-shake preference follows live system motion. Saving other fields leaves the key absent, and selecting a value saves the explicit Boolean.
- Banked score time uses the engine’s whole-second calculation, including the 49 Hz rounding boundary shared by the HUD, results, and rewards.
- The merged resonance banner uses the same deferred translation as the QA warnings, so switching languages from pause also updates a multi-resonance unlock.

## QA behavior retained elsewhere

- The results comparison displays existing zero bests as `00:00` and `0`. The localized recaps use the same awarded run.
- Space preserves keyboard activation on focused HUD buttons, and clicks inside a pause dialog leave it open.
- Language changes from pause refresh existing warnings and wipe text. The raw bilingual key audit covers the resonance preview and announcement keys.
- Canvas backings retain their dimension and pixel caps, safe allocation order, and cached-sky reuse. DPR changes repaint paused and draft fields in CSS-pixel coordinates.
- The audio engine keeps silent mute targets, independent volume controls, and deduplicated HUD gain, pitch, and hum automation.
- The engine retains compensated time at the Survival deadline, the 49 Hz minute and deadline handling, and exact threshold credit for two White Dwarfs and large split or merged salvage drops.
- Frenzy checks chain expiry and its own deadline at the fixed step. Chain Keeper and collapse cooldown use the QA boundary handling.
- Combat still rejects negative or nonfinite amounts, ignores invalid knockback, and normalizes oversized finite direction vectors. Hostile shots stop at their remaining lifetime, and finite-mode movement and damage stop at the timer.
- Lethal White Hole damage, empty drafts, and boss, fleet, and sector warning priority keep their QA regressions. A comparison against QA HEAD shows the engine edits are confined to resonance preview and announcement, and confirms the catalog and the QA versions of `scene.js`, `music.js`, `ui.js`, and `i18n.js` match HEAD.

## Test adaptations

- The app fixture loads the deferred scripts from `index.html`, including `progress.js`. Its asynchronous Web Locks stub serializes tabs sharing the same storage. The existing save tests wait for the lock and UI callbacks before reading disk or results. Their assertions still cover preserved cross-tab progress, settings-only retry, a rejected purchase after a later reward, and save-load round trips.
- The incoming resonance test auto-merged into `test/content.test.cjs`. The incoming progress tests remain in `test/progress.test.cjs` and cover concurrent ranks, failed-write replay, and the stale-renderer handoff.
- New coverage checks that repeated settlement banks one reward and the rounded Endless record, two preview callouts lead to a live bilingual unlock banner, and a first purchase attempt can use a newer balance handed off by the writer lock.

## Verification

Node v24.22.1 runs from `/usr/lib/code-server/lib/node`. Browser-facing checks use simulated DOM, Canvas, Web Audio, and storage APIs, including simulated lock handoff.

| Check | Result |
| --- | --- |
| `node --test` | All 9 test files passed. |
| `node --test --test-isolation=none` | All 130 tests passed, including the 122 QA tests, Kim’s 5 tests, and 3 merge regressions. |
| `MAW_QA_MATRIX=wide node --test --test-isolation=none test/simulation.test.cjs` | All 55 checks passed, including 48 full-length flights and 528 simulated minutes. |
| `node --check` | All 18 JavaScript and CommonJS files passed. |
| Temporary Git index | Staging the resolved files cleared all unmerged entries and passed `git diff --cached --check`. |

The working files are free of conflict markers. `git add` failed because the sandbox mounts `.git` read-only and Git could not create `.git/index.lock`. The repository index still lists `app.js` and `engine.js` as unmerged. `HEAD` is `767ec1c` and `MERGE_HEAD` is `ea1df50`.
