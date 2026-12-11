# MAW game feel and performance pass

## Changes by file

| File | Change and effect in play |
| --- | --- |
| `engine.js` | Records the moment and mass award of each devour, accepted damage and its source, and the size and type of each defeated ship. Devour awards share one popup batch for 260 ms. The last 0.8 seconds of the existing chain window get an expiry cue. Boss, swarm, pincer, main fleet, escort, and arena warnings keep their banner visible through routine notices and use the existing sound cues. Enemy, orb, mote, wave, and effect lists compact in place. |
| `scene.js` | Consumed hulls spiral and shrink toward the core, the corona pulses, and a single `+N` floats up with the credited mass. Collapse charge and impact have distinct rings, flashes, and camera impulses. Damage lights the screen edges in proportion to hull lost. Contact also lights the struck side of the core. Weapon hits flash the ship, ordinary death debris scales with hull size, elites leave gold double rings, and bosses leave wider, brighter shockwaves. |
| `disk.js` | Weapon fire marks a muzzle flash directly. Shots reuse velocity for a constant heading and use stable compaction when they expire. Collision buckets retain their backing storage and release enemy references after every pass. Bucket order and same-volley splitter children are preserved. Mine, zone, and target scans reuse storage. |
| `app.js` | Presents feedback once after the frame's fixed steps. Updates urgent banners, chain pulses, and hull warnings immediately, with fewer repeated HUD writes. Measures frame work and animation-frame spacing for the cosmetic budget. The shake switch gates camera movement, and the reduced-motion preference suppresses camera impulses and full-screen collapse flashes. The existing audio mute still gates the warning cues. |
| `index.html`, `style.css` | The existing hull label displays contact damage or low integrity and announces status changes. The chain segments pulse on a devour and turn red near expiry. Major warnings use a stronger treatment in the existing banner. |
| `i18n.js` | Supplies English and Simplified Chinese for hull states, numeric feedback, and the main fleet warning. The Knight, final Dwarf, and escort banners include the relevant dodge or pursuit cue. |
| `test/feedback.test.cjs` | Covers merged mass with bonuses, chain expiry and one-shot collapse feedback, damage and contact states, bilingual warning priority, death effect scale, frame-budget adaptation, and collision bucket reuse. |

## Performance

The renderer consumes combat events directly. It reuses particle and flare storage, draws hostile orbs from a prepared sprite, culls offscreen shots and debris, and caches vignette and other recurring gradients. Optional hit numbers, ordinary debris, and individual devour animations have active caps. Major deaths and the collapse-triggering swallow can still be shown when those caps fill.

The frame loop samples main-thread work and the spacing of `requestAnimationFrame` callbacks. Pressure builds when frames arrive 20 ms apart or smoothed work reaches 13 ms. The particle limits are 224, 112, and 48. Ambient effects leave room for collapse and major-death debris, and the lower tiers also shorten orbit trails and thin cosmetic detail. Detail recovers after 120 frames with headroom. Reduced motion caps particles at 20 and keeps warnings readable with static colors and edge cues. The budget controls presentation only.

### Dense late-game estimate

I compared against the uncommitted bug-fix version in Node v24.22.1 on a two-vCPU AMD EPYC VM. The seeded Endless fixture started at 12:05 with all nine evolved weapons and sustained heavy combat. It averaged 393 enemies, 282 friendly shots, 191 hostile shots, and 260 motes. Each trial used 600 warm-up frames and 2,400 measured frames at 1366 × 768 and DPR 1. I ran two baseline trials and three trials at each reported detail level. The interval included the fixed step, feedback processing, and Canvas command generation. The fixture replenished entities outside the timed interval. A Canvas stub counted calls and paths. Rasterization was outside the measurement.

| Build | Mean JS work per frame | 95th percentile | Mean Canvas calls per frame | Mean paths per frame |
| --- | ---: | ---: | ---: | ---: |
| Prior bug-fix version | 4.00–4.04 ms | 5.40–5.44 ms | 11,701 | 1,525 |
| This pass at full detail | 3.38–3.54 ms | 4.70–4.90 ms | 5,550 | 436 |
| This pass at lowest adaptive detail | 2.99–3.08 ms | 4.13–4.21 ms | 4,461 | 293 |

Full detail issued about 53% fewer Canvas calls, and the lowest detail issued about 62% fewer. All measured JS frames fit within 16.67 ms. Chrome startup failed at the sandbox's socket shutdown restriction, so Canvas rasterization, compositing, audio output, and sustained 60 fps on a mid-range laptop remain unverified.

## Scope preserved

I kept the damage, enemy and player HP, movement, contact and projectile rules, spawn schedules, mass economy, evaporation, weapon stats, draft pool, and fixed-step cadence. The pass uses the existing modes, roster, assets, controls, and HUD positions. The prior bug fixes and their tests are included. The release version stays at 0.4.1.

## Verification

- `node --test`, the command in `npm test`, passed all three test files. `node --test --test-isolation=none` reported 54 passing tests and zero failures.
- `node --check` passed for all 10 JavaScript and CommonJS files. `git diff --check` passed.
- The temporary browser-script harness passed 13 smoke tests with simulated DOM, Canvas, and Web Audio APIs. It exercised the released script load order, reduced-motion feedback, warning banners, retry cleanup, and the prior run, input, and save checks.
- Seeded Survival, Rift Blitz, and Endless replays matched the bug-fix baseline at all 768 sampled checkpoints across 91,800 fixed-step calls per build. The comparison included position, hull, mass, XP, drafts, kills, collapse state, enemies, shots, zones, and gameplay random state.
