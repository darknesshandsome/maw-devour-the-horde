# MAW test and bug-fix report

## How the game runs

Open `index.html` directly or serve the repository with a static HTTP server. The page loads deferred scripts for the catalog and translations, combat disk, simulation, audio, renderer, and application in that order. `app.js` owns the menus, input, fixed-step frame loop, and browser saves. `disk.js` handles weapon fire, hits, and timed combat effects.

## Test results

| Check | Before fixes | After fixes |
| --- | --- | --- |
| Repository suite, `node --test --test-isolation=none` | 42 passed, 0 failed | 47 passed, 0 failed |
| `node --check` on every `.js` and `.cjs` file | 9 passed, 0 failed | 9 passed, 0 failed |
| Browser-script smoke tests using a temporary Node harness | 2 passed, 10 failed against the original checkout | 12 passed, 0 failed |

The repository suite ran under Node v24.22.1. The original `node --test` command also passed both test files before editing. The final suite covers all eight cores across all three modes, all nine weapons in base and evolved forms, six synergies, 20 simulated minutes of Endless, boss and wave timing, drafts, rerolls, bounties, and finite simulation state.

The smoke harness loaded scripts in their `index.html` order and exercised keyboard and simulated touch input, resize, visibility changes, pause and resume, draft selection, victory, defeat, retirement, retries, and repeatedly entering and leaving runs. It also checked legacy and malformed saves, Archive purchases from two tabs in sequence, failed writes, modal event ordering, and audio lifecycle. Chrome startup was blocked by this environment's sandbox, so browser-script checks used simulated DOM, Canvas, and Web Audio APIs. Actual browser rendering, touch hardware, and audio output remain unverified.

All six WebP files decoded with libwebp, and all runtime image references resolved. The review found no catalog, translation, or release-version bugs. The suite confirmed that version tags agree and both languages cover the game catalog. No syntax errors were present before the fixes.

## Bugs fixed

| File | Root cause and fix |
| --- | --- |
| [scene.js](scene.js) | At minimum mass, the gravity radius could shrink below the chain gauge's inset. Canvas rejected the negative arc radius and stopped the frame loop. The renderer now keeps that radius nonnegative. |
| [scene.js](scene.js), [app.js](app.js) | Zero-sized viewports produced invalid star and pointer coordinates. Tiny viewports could also make offscreen marker denominators zero or negative. Rendering and menu pointer updates now wait for a drawable viewport, and markers use positive denominators. |
| [app.js](app.js) | A queued dialog close event could clear the Archive's state after it opened from the results screen. A stale event now leaves an open panel alone, and native closes are handled against the current run state. |
| [app.js](app.js) | Clearing joystick input left the battlefield's pointer capture active. Pausing, opening a panel, or losing focus now releases that capture. |
| [app.js](app.js) | Retrying could inherit damage and mass animation timers from the previous run. Returning to the menu also left the renderer holding enemy references. Retry clears the timers and classes, and the menu releases per-run rendering state. |
| [app.js](app.js) | Mode selection replaced the focused flight button, and the roster's arrow handler also matched the surrounding menu. Flight buttons now retain focus, and roster navigation starts only from a core button. |
| [app.js](app.js) | Malformed saved core or mode IDs could crash startup during key coercion or load the wrong selection. Oversized counters also lost integer precision. Loading now validates IDs, bounds counters to safe integers, and uses the catalog's durations and upgrade limits. The existing save key and legacy Survival records are supported. |
| [app.js](app.js) | A tab could overwrite recently saved progression with its startup copy, and an open Archive could show an outdated upgrade price. Writes refresh stored progress, purchases verify the displayed rank, and a failed write keeps the pending save available for a later attempt. |
| [engine.js](engine.js) | Invalid frame durations could corrupt the clock or stall a spawn loop, and nonfinite movement could poison positions. The simulation rejects invalid or oversized steps and neutralizes invalid movement components. |
| [engine.js](engine.js) | Invalid aim could reach an active skill, and multiplying before normalizing a large blink direction could overflow. Active aim is checked and blink normalizes its direction before applying the distance. |
| [engine.js](engine.js) | Draft selection could treat an array property as a card. It now accepts only integer indices that refer to an offered card. |
| [engine.js](engine.js) | Wipes caused by core actives were missed because kill counts were sampled only within simulation steps. The same volley recorder now counts kills from an active cast and displays its wipe. |
| [engine.js](engine.js) | A multi-mote drop near capacity could overshoot the 260-mote limit. Drops use the remaining slots and preserve the full salvage value. |
| [disk.js](disk.js) | Projectiles traveled beyond their remaining lifetime, and a mine could still trigger as it expired. Shots now travel only for their remaining lifetime, and expired mines stop acting. |
| [disk.js](disk.js) | The collision grid held references to enemies after a dense volley, even during later sparse combat. The grid releases those references after each pass and keeps its reusable buckets. |
| [music.js](music.js) | An AudioContext constructor failure could interrupt a launch. Audio initialization now fails gracefully and the run can proceed. |
| [music.js](music.js) | Rapid tab hide and show events could skip audio resume while suspension was still pending. Visibility changes now request the matching action directly. |
| [music.js](music.js) | A wall-clock timer could disconnect a sustained chord while the audio context was suspended. Chord cleanup now follows the oscillators' end events. |

## Files changed

- `app.js`, `disk.js`, `engine.js`, `music.js`, and `scene.js`
- `test/engine.test.cjs` and `test/depth.test.cjs` for regression coverage
- `CODEX_REPORT.md`

`git diff --check` passed. The changes are in the working tree for review.
