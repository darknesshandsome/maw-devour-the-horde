# MAW 0.6.0 UI, onboarding, and settings

## Screens

| Screen | Changes |
| --- | --- |
| Main menu | Added Settings and expanded the existing How to Play panel. The guide covers the objective, keyboard and touch controls, all three modes, and how feeding offsets evaporation. Settings and the guide are available from pause as well. |
| First flight | Dismissible hints introduce movement, the first credited devour, the chain, upgrade cards, and a ready core skill in that order. The hints use keyboard or touch wording based on the latest input. An early draft gives its regular card controls while the earlier lessons take their turn. A hint counts as seen when displayed. Profiles with a completed run in the existing records are treated as returning players. |
| Combat HUD | Shows signed net mass change over half-second samples, current evaporation per second, numeric integrity and XP, the level, the run timer, and a countdown to the next major scheduled event. Core skills show remaining time and a recharge bar, with a brief flash at ready. Boss and elite arrows have distinct sizes and stronger outlines. Courier and anomaly arrows use the same edge placement. Compact layouts place the skill beside the weapon strip and put passive details in the pause build. |
| Pause | Resume, settings, guide, restart, and quit are available above the current build. The build shows weapon and passive ranks, evolved forms, and active resonance descriptions. Restart banks the existing retirement payout and launches the same core and mode immediately. Quit banks the same payout and opens the retirement summary over the main menu. |
| Results | Victory, defeat, and retirement show survival time, level, mass devoured, enemies devoured and destroyed, collapses, longest chain, hull lost, bosses, best wipe, Dark Matter earned, previous mode bests, and the final build. Mass devoured is the mass actually credited to the core by devours, including bonuses. The enemy split excludes rocks. Hull loss counts accepted damage up to remaining hull, including damage repaired later. The mode comparison uses the existing total-defeats record, which includes rocks. Copy Summary offers a short localized recap and a selectable text fallback. |

Both languages cover the new screens and controls. The layouts use safe-area insets and scrollable panels, and the combat controls and hint dismiss button have at least 40 px touch targets. Combat numbers refresh at up to 15 Hz. Urgent labels and alerts can update on the frame they change. Effect settings use the existing pooled particle and flare caps.

## Settings and defaults

| Setting | Default | Behavior |
| --- | --- | --- |
| Effects quality | Auto | Uses adaptive detail. High, Medium, and Low pin the existing caps at 224, 112, or 48 particles. The system reduced-motion preference takes precedence with its 20-particle cap. |
| Screen shake | On unless the system requests reduced motion | Uses the existing saved shake preference. Reduced motion suppresses camera shake. |
| Damage numbers | On | Controls floating weapon hit and hull damage numbers. Devour mass and wipe announcements have their own display paths. |
| Music and SFX volume | 100% each | Scales the original music and SFX buses independently. The sliders preview volume as they move and save on change. The existing mute switches take precedence over their sliders. |
| Language | Simplified Chinese on a fresh save | Uses the existing language preference and menu switch. |

## Save compatibility

`maw.singularity.v1` keeps the existing Archive data, three mode records, selected core and mode, language, both mute flags, shake preference, and guide flag. `maw.settings.v1` adds quality, damage numbers, and the two volume values. `maw.onboarding.v1` adds the first-launch flag and the set of tips displayed. Missing or invalid values use validated defaults. Settings and onboarding can work in the current tab when browser storage is unavailable.

The results snapshot captures the previous mode bests before banking the run. New counters observe devour credit and accepted hull damage, and the result still uses the existing Archive reward calculation. The upcoming-event display reads the run clock and shared schedule marks. Conditional bounties and fleet attacks are surfaced by their live alerts.

## Verification

- The package’s `node --test` command passed all five test files under Node v24.22.1. Running with `--test-isolation=none` reported 73 passing tests. New coverage includes result aggregation, legacy record comparison, settings defaults and merging, onboarding order, the event countdown, and manual particle caps.
- `node --check` passed for all 13 JavaScript and CommonJS files. `git diff --check` passed. The two dictionaries have matching keys, and the version consistency test covers `catalog.js`, `package.json`, and all nine resource version tags.
- Seeded Survival, Rift Blitz, and Endless replays matched the pre-pass working tree at 768 checkpoints across 91,800 fixed-step calls per build. The comparison covered gameplay RNG, movement, hull, mass, XP, drafts, kills, collapses, rewards, entities, and sector events.
- All 20 checks in the temporary browser-script harness passed. They exercised both languages, keyboard and touch input, legacy saves, settings reloads, audio gain targets, run settlement, and clipboard success and fallback paths with simulated browser APIs. Chrome startup was blocked by the environment’s socket restrictions. Live layout, physical touch, and audio output remain unverified.

Historical run recaps, fullscreen, key rebinding, gamepad controls, and save export are outside this pass.
