# MAW 0.5.0 content pass

This pass builds on the bug fixes and feedback work in [CODEX_REPORT.md](./CODEX_REPORT.md) and [OPTIMIZATION_V1.md](./OPTIMIZATION_V1.md). The release adds two enemies, three passives, a resonance, and two sector events in English and Simplified Chinese.

## Enemies

| Enemy | HP | Speed | Base mass | Contact damage | Radius |
| --- | ---: | ---: | ---: | ---: | ---: |
| Anchor | 140 | 22 | 30 | 20 | 16 |
| Volatile | 26 | 48 | 16 | 8 | 11 |

- **Anchor** takes 8% of the normal inward and orbital force. The same multiplier applies to the pull from collapse, evolved Graviton Pulse, Singularity's Tidal Surge, and Gravity Minefield. Shred and direct hits use their usual damage. Compared with the 60 HP, speed 26, and 20 mass of a Husk, the Anchor trades movement for armor and a larger feeding reward. Its 20 contact damage is between the Husk's 16 and the Pulse Knight's 24. The wide brass hull has two outlined armor plates.
- **Volatile** sits near the light-ship HP range and drifts faster than a Drifter. A lethal hit or shred starts a 0.6-second fuse at the death position. The 90-pixel blast checks center distance and deals 18 hull damage and 40 enemy damage, using the normal invulnerability and phased-enemy rules. Forty damage can clear light ships and leaves a full-health Husk or Anchor alive. Collateral can start another full fuse. A horizon crossing follows the 8-damage contact rule, avoids the blast, and earns 24 raw mass, including an 8-mass bonus and the corresponding XP. A normal kill drops 8 mass in motes. Its 16 base mass sits between the Charger's 15 and the Husk's 20.

| Wave | 5 | 6 | 7 | 8 and later |
| --- | ---: | ---: | ---: | ---: |
| Anchor weight | 3 | 4 | 4 | 5 |
| Volatile weight | 4 | 5 | 6 | 7 |
| Combined composition weight | 107 | 109 | 110 | 112 |

The director draws from each composition's total weight. The original weights, first four compositions, and spawn rate table match V1. Both ships enter the regular pool at 04:00 in Survival and Endless and 01:12 in Rift Blitz. The director reuses wave 8 for subsequent waves, including the usual Endless health and speed scaling on new spawns.

## Passives and resonance

| Card | Effect per rank | At rank 5 |
| --- | --- | --- |
| Collapse Amplifier | +18% collapse damage and +10% collapse radius | +90% damage, +50% radius |
| Chain Keeper | +0.35s between chained swallows | 4.95s window |
| Horizon Edge | +20% shred DPS inside the pull radius | Double well shred DPS |

Ranks stack additively within each card. Collapse Amplifier scales the existing 150–350 pixel collapse radius, so the modified radius can reach 525 pixels. Chain Keeper extends a chain already in progress and the HUD uses the current window. Horizon Edge multiplies the well's DPS component and stacks with the existing timed shred boost. The draft retains its five-rank limit, weapon-first slot, and 50/30/20 weapon, passive, and emergency category weights when all three groups are available.

**Event Horizon Harvest** activates with Graviton Pulse and Event Horizon. The engine attributes the lethal hit to Pulse, well shred, or other damage. When Harvest is equipped, base and evolved Pulse kills and well-shred kills drop 100% of base mass as motes. V1 credits ordinary well-shred kills immediately as devours, and builds without Harvest use that rule. Harvest awards the mass and XP from those kills on pickup. Volatile shred kills use its fuse and the normal 50% salvage without Harvest. Direct horizon swallows award mass immediately and advance the chain. Boss payouts and elite bonuses use their usual rules.

## Sector events

| Mode | Mass Rain | Gravity Tide | Boss arrival times |
| --- | --- | --- | --- |
| Survival | 02:12–02:27 | 05:03–05:23 | 04:30 and 08:30 |
| Rift Blitz | 01:32–01:47 | 02:03–02:23 | 01:21 and 02:33 |
| Endless | Same opening times as Survival, then 11:15–11:30 and every 2:30 | Same opening times as Survival, then 11:51–12:11 and every 2:30 | 04:30, 08:30, and every 2:30 from 11:00 |

- **Mass Rain** releases ten batches over 15 seconds, one every 1.5 seconds. Each batch has one regular 12-mass asteroid and two 2-mass motes. Batches start 245 pixels to the left or right of the core and travel horizontally at 120 pixels per second. The batch center is offset vertically from the core by 52, 68, or 84 pixels. The stream enters from the opposite side when it needs room at an arena edge. Gravity and pickup work normally as feed passes nearby. A full stream offers up to 160 raw mass if every asteroid is directly swallowed and both motes in each batch are collected. The existing entity caps apply.
- **Gravity Tide** multiplies the modified pull radius by 1.35 and the modified evaporation rate by 1.50 for 20 seconds. The 320-pixel base pull cap can reach 432 during the tide. A turquoise pull ring and two banners show the transition. The mode-specific schedule gives Rift the full event durations. Endless repeats start 15 and 51 seconds after each Abyss boss spawn, which leaves gaps around the arrivals.

Both events use the V1 warning banner and its mute-aware audio cue. Pauses and drafts freeze the event and fuse clocks. The Volatile warning draws a fixed perimeter and a shrinking inner ring. Reduced motion keeps the fixed warning and the tide color. Blast debris uses V1's pooled particles and adaptive cap. Mass Rain uses the existing asteroid and mote sprites. The new hulls and card icons use Canvas geometry.

## Balance and scope

- At a speed of 95, the core travels 57 pixels during a fuse. A close weapon kill can be hard to escape. Overlapping fuses can make it easy to lose track of blast centers. The usual hull invulnerability applies.
- Rift doubles the XP from collected Mass Rain feed. A full collection can advance strong builds quickly. Harvest helps Pulse builds farm distant targets and makes local shred kills depend on picking up motes, which may feel weaker for chain-focused builds.
- High ranks of Collapse Amplifier and Chain Keeper can increase crowd control and White Hole repair uptime. Horizon Edge can turn more Volatiles into hazards before the pilot can swallow them. A high-mass Tide build can shred a much wider area at the cost of faster evaporation.
- The initial mix uses the ordinary wave table for both ships. Fixed event times give each run the same opportunities. This pass uses the stock contact, salvage, warning audio, Archive, and input paths.

## Verification

- The standard `node --test` command passed all four test files under Node v24.22.1. The individual-test run reported 67 passing tests, including the 54 V1 tests. New cases cover late-wave draws in all modes, pull resistance, fuse timing and collateral, horizon rewards, draft ranks, lethal-source attribution, event windows, and the adaptive particle pool.
- `node --check` passed for all 11 JavaScript and CommonJS files. `git diff --check` passed. The version consistency test covers `catalog.js`, `package.json`, and all eight resource cache tags in `index.html`.
- A direct comparison with the V1 catalog matched every original enemy, core, weapon, passive, resonance, mode, spawn rate, economy table, and composition weight.
- Seeded replays of the updated code with the V1 catalog and sector additions disabled matched V1 at all 768 sampled checkpoints across Survival, Rift Blitz, and Endless. The comparison covered 91,800 fixed-step calls per build, including gameplay RNG, positions, damage, rewards, drafts, entities, and collapse state.
- The browser-script harness passed 15 checks using simulated DOM, Canvas, and Web Audio. It exercised the bilingual guide and alerts, keyboard draft selection, touch movement, pause and resume during a fuse, mute, reduced motion, and legacy saves and Archive actions. Chrome exited during startup at the sandbox's socket shutdown restriction, so live rendering, audio output, and physical touch remain unverified.
