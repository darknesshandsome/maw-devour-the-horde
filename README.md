# MAW · Devour the Horde（试玩版 / Demo）

[简体中文](#开始游玩) · [English — full guide](#english-guide)

选择一种星核，用引力把碎岩和敌群卷进轨道。吞噬能让核心变大，也会让移动变慢。你可以挑战十分钟的标准生存，在三分钟的裂隙速攻里迎战两位首领，也可以在无尽深渊里刷新自己的生存纪录。

Choose one of eight stellar cores and pilot a black hole. Pull asteroids and enemy ships into orbit and swallow them. As you gain mass, your core grows and your movement slows. Hold out for ten minutes in **Survival**, face two bosses in three minutes in **Rift Blitz**, or beat your personal best in **Endless**.

> **v0.8.0 试玩版** · 星光会绕着星核弯曲，连吞会点亮吸积盘。可在「设置」切换「优先使用 WebGL 2」，在暂停页查看当前渲染器。浏览器不支持 WebGL 2 时会自动使用 Canvas 2D。[查看更新记录](./CHANGELOG.md)
>
> **v0.8.0 demo** · Starlight bends around your core and each chain brightens the accretion disk. Toggle **Prefer WebGL 2** in Settings and check the active renderer on the pause screen. The game automatically uses Canvas 2D when WebGL 2 is unavailable. [Read the patch notes](./CHANGELOG.md#english-changelog)

试玩版已在 itch.io 上线，点击 **Run game** 即可在浏览器里免费游玩。

Click **Run game** on itch.io to play for free in your browser. Select **EN** or **中** in the main menu to switch languages.

**[在 itch.io 试玩 / Play on itch.io](https://darknesshandsome.itch.io/maw-devour-the-horde)** · [GitHub Pages 备用入口 / GitHub Pages mirror](https://darknesshandsome.github.io/maw-devour-the-horde/)

![金色吸积盘环绕着新生黑洞 / A golden accretion disk surrounds a newborn black hole](./assets/event-horizon.webp)

## 开始游玩

选择星核和航程，点击「开始吞噬」。环形虚线标出引力范围。碎岩可以安全进食，敌人接触核心会损伤完整度。吸积盘自动开火，武器通常留下半额质量微粒。引力脉冲与事件视界激活「视界收割」后，引力脉冲和绞碎击破敌舰会留下全额微粒。

**连续吞噬六个目标会触发引力坍缩。** 相邻两次吞噬最多相隔 3.2 秒。坍缩先拉近敌群，随后造成范围伤害并清除附近的普通敌弹。左上角的六格指示器显示连吞进度。开局前三秒获得的经验会保留到第一次选卡。

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 在战场任意位置按住并拖动 |
| 星核主动技 | 空格 | 轻触右下角的主动技按钮，可边拖动边施放 |
| 选择升级 | 按卡片编号或点击卡片，R 重骰 | 轻触卡片或重骰按钮 |
| 暂停 | P 或 Esc | 右上角暂停键 |
| 全屏 | F | 浏览器支持时，在设置中切换 |
| 静音 | M | 右上角音乐或音效按钮 |

主动技冷却结束前的 80 毫秒内可以提前按一次。系统会记住这次的方向，冷却结束时施放。虫洞的单箭头指示折跃方向，脉冲星的两个箭头指示双束方向。暂停或进入选卡会取消预按，切出窗口会自动暂停。

首局会出现可关闭的玩法提示。主菜单和暂停页都可以打开「玩法说明」和「设置」。设置可调效果画质、屏幕震动、伤害数字、音乐与音效音量。

如果高分屏上后期战斗掉帧，可以选「自动」或「低」画质。战场会降低渲染分辨率，界面文字仍保持原有清晰度。若出现未保存提示，请保留当前页面，恢复浏览器存储后点击「重试保存」。

![实机战斗，星核在舰队夹击中迎战后期星潮 / Late-game combat with enemy fleets closing in on the core from both sides](./assets/gameplay.webp)

## 八种可选星核

所有角色首次进入即可选择。立绘依次对应表内八种星核。

<img src="./assets/stellar-cores.webp" alt="两行星核立绘，从奇点到中子星 / Two rows of core portraits, from Singularity to Neutron Star" width="600">

| 星核 | 起始武器 | 独特玩法 |
| --- | --- | --- |
| 奇点 | 火花喷流 | 初始质量 100，移速与引力均衡 |
| 脉冲星 | 火花喷流 | 移速提高 25%，盘速提高 30% |
| 类星体 | 火花喷流 | 初始质量 150，引力半径扩大 40% |
| 虫洞 | 碎晶风暴 | 沿最后的移动方向折跃 120 个场景单位，每 3 秒恢复 |
| 磁星 | 等离子电弧 | 微粒拾取半径扩大 80%，可隔着敌群收取质量 |
| 双子星 | 火花喷流、碎晶风暴 | 两门武器从相对槽位开火，初始质量 70 |
| 白洞 | 引力脉冲 | 每次引力坍缩修复 12 点完整度 |
| 中子星 | 光子长矛 | 额外获得 25 点完整度，受击会向近敌反震 16 伤害 |

## 三种航程

标准生存坚持 10 分钟即可获胜。裂隙速攻把时限缩短到 3 分钟，吞噬可得双倍经验，首领的生命值为标准生存的 55%。**无尽深渊**没有时限，吞噬可得标准生存 1.35 倍的经验。撑过 10 分钟后，新出现的敌舰生命值越来越高，速度也会逐步提升。

| 标准生存 | 裂隙速攻 | 无尽深渊 | 星域事件 |
| --- | --- | --- | --- |
| 00:00 | 00:00 | 00:00 | 三支轻舰编队入场，可以先吞噬右手边的近处陨石 |
| 00:45 | 00:13.5 | 00:45 | 第一波蜂群涌动 |
| 02:45 | 00:49.5 | 02:45 | 第一次两翼夹击，横移避开两条红色炮线 |
| 03:00 | 00:54 | 03:00 | 主力舰队开始根据玩家周围的存活敌人数增援 |
| 03:30 | 01:03 | 03:30 | 第一枚悬赏信标，运输舰价值 8 DM |
| 04:30 | 01:21 | 04:30 | 脉冲骑士登场，横向移出冲锋轨迹 |
| 06:00 | 01:48 | 06:00 | 外环解锁，陨石开始落下 |
| 07:00 | 02:06 | 07:00 | 第二枚悬赏信标，运输舰价值 14 DM |
| 08:30 | 02:33 | 08:30 | 白矮星登场，从青色缺口穿过新星冲击波 |
| 09:00 | 02:42 | 09:00 | 竞技场边界收缩 |
| 10:00 | 03:00 | 10:00 | 标准生存和裂隙速攻获胜，无尽深渊继续 |
| — | — | 10:30 起 | 每隔 3 分 30 秒有机会出现一枚价值 14 DM 的悬赏信标 |
| — | — | 11:00 起 | 深渊首领潮每隔 2 分 30 秒来袭，从第三波起每波额外增援一名脉冲骑士 |

质量雨在标准生存和无尽深渊的 02:12、裂隙速攻的 01:32 开始，碎岩和微粒会从附近掠过 15 秒。引力潮汐分别在 05:03 和 02:03 开始，20 秒内引力半径扩大 35%，质量蒸发加快 50%。无尽深渊的每波深渊首领潮过后 15 秒和 51 秒会分别出现质量雨和引力潮汐。

三种航程各自记录最长生存时间、单局最高击破数和最高等级，共享暗物质和永久升级。

大片敌群被清除后，后续舰队会从新的方向补进战场。密集的轻型僚机只携带 1 点质量，装甲护卫和普通敌人携带更多。两翼夹击会先用红线预告 1.4 秒，再从两侧发射炮束并派出楔形编队。炮线在预告时锁定位置，横移就能避开。一击同时清掉至少六架敌机会显示「瞬灭」，结算记录本局最高值。

第 5 潮起，锚舰会抵抗牵引，爆裂体被击破 0.6 秒后引爆。避开红色爆炸圈，或抢先吞噬爆裂体获得 24 质量。

**悬赏可以绕过，也可以主动接取。** 飞入青色信标，护航舰队就会出现。沿青色箭头追击运输舰，在它跃迁前击破可获得本轮暗物质，随后四秒会吸附周围的质量微粒。标准生存和无尽深渊有 20 秒追击时间，裂隙速攻有 16 秒。

六种内环武器、三种外环武器各有独立攻击方式，满级后再次选取即可在原槽位进化。升级池还包括十一种被动和两种应急补给。结算获得的暗物质可在「奇点档案」中提高初始质量、完整度和引力半径。战绩和永久升级保存在当前浏览器。

## 试玩版范围

**已包含**：8 种星核、3 种航程、9 种武器（6 种内环、3 种外环）及各自的进化形态、11 种被动、7 组星轨共鸣、2 名首领，中英双语界面，键盘与触屏操作。

**暂未支持**：

- 手柄操作。
- 存档导出与跨设备同步。战绩和永久升级只保存在当前浏览器。

## 开发计划

试玩版会继续更新。下面是目前的打算，顺序和内容会根据试玩反馈调整，没有承诺的上线日期。每个版本改了什么记在 [CHANGELOG.md](./CHANGELOG.md)。

### 试玩版阶段的后续更新

按优先顺序排列：

1. **设置与操作** 计划支持按键改绑、手柄操作以及存档的重置与导出。
2. **敌人表现** 为目前使用单帧贴图的敌人增加动画。
3. **数值与节奏**：根据试玩反馈调整开局前三分钟的节奏、各星核之间的强度差距和后期敌群密度。每次改动的具体数字都会写进更新记录。
4. **音频**：用正式的曲目和音效替换现在的实时合成音频。

### 正式版计划

正式版会在试玩版的核心循环上扩充内容和成长线：

- **星核解锁线**：星核不再一开始全部开放，而是通过达成条件逐个解锁，并追加新的星核。
- **更多内容**：新的武器、被动和共鸣组合，新的敌人类型和第三名首领，以及不止一张战场，每张战场有自己的环境机制。
- **更深的局外成长**：「奇点档案」从现在的 4 项扩充成需要取舍的成长路线。
- **挑战与记录**：固定种子的每日挑战、成就，以及每一局的详细战绩记录。
- **美术与音频重制**：统一画风，补齐动画和特效，配上完整的原声音乐。

发行方式和时间还没有确定。试玩版的存档能否带到正式版，会在正式版发布前说明。

## 本地游玩与验证

在仓库根目录运行以下命令，再用浏览器打开 [本地试玩页](http://localhost:8000/) 即可体验完整的 WebGL 画面。直接双击源码中的 `index.html` 也能玩，受本地图片读取限制，WebGL 会使用程序生成的星空，舰船由 Canvas 2D 绘制。

```sh
python -m http.server 8000
```

机制测试用 Node.js 自带的测试运行器，不需要安装依赖。

```sh
npm test
```

版本号写在 `catalog.js`、`package.json` 和 `index.html` 的 `?v=` 参数里，发布新版本时三处一起改，测试会检查它们是否一致。

游戏采用原生 JavaScript 和 Web Audio。`gravity-gl.js` 用 WebGL 2 绘制星空、吸积盘、普通舰船、玩家弹体与粒子。`scene.js` 用 Canvas 2D 绘制星核、首领、敌弹、攻击预警和文字，WebGL 不可用时接管整幅画面。`catalog.js` 保存核心、敌人、武器与波次数值，`engine.js` 驱动固定步长模拟，`disk.js` 处理武器命中与持续效果。

## 素材与致谢

- **设计与程序**：darknesshandsome
- **美术**：[事件视界封面](./assets/event-horizon.webp)、[白矮星](./assets/white-dwarf.webp)、[舰队图集](./assets/fleet.webp)、[深渊舰队](./assets/abyss-fleet.webp)、[碎月战场](./assets/fractured-moon.webp)和[八星核立绘](./assets/stellar-cores.webp)由 ImageGen 生成，提示词存档在 [docs/art-prompts.md](./docs/art-prompts.md)。引力轨迹、波前、弹道和粒子由 Canvas 实时绘制。
- **音乐与音效**：Web Audio 实时合成配乐与音效。连吞、狂潮和首领战会改变配器与节奏。

## English guide

[Play on itch.io](https://darknesshandsome.itch.io/maw-devour-the-horde) · [Stellar cores](#the-eight-stellar-cores) · [Flight modes and event times](#the-three-flight-modes) · [Development roadmap](#development-roadmap)

### How to play

Choose a core and a flight mode, then select **Launch Run**. The dashed circle marks the reach of your gravity well. Asteroids are safe to swallow. Enemy ships that touch your core damage its hull. Weapons on the accretion disk fire automatically and usually leave half the target's mass behind as collectible motes. Graviton Pulse and Event Horizon activate Event Horizon Harvest, which gives full-value motes on Pulse and shred kills.

**Swallow six targets to trigger a gravity collapse.** You have up to 3.2 seconds between swallows. The collapse pulls enemies toward you, deals area damage, and clears nearby ordinary enemy shots. The six segments in the upper-left corner track your chain. XP earned in the first three seconds counts toward your first upgrade.

| Action | Keyboard or mouse | Touchscreen |
| --- | --- | --- |
| Move | WASD or arrow keys | Touch and drag anywhere on the battlefield |
| Use the core skill | Space | Tap the skill button at the bottom right, with a second finger if steering |
| Pick an upgrade | Press the card number or click a card. Press R to reroll. | Tap a card or the reroll button |
| Pause | P or Esc | Tap the pause button at the top right |
| Fullscreen | F | Toggle in Settings where supported |
| Mute | M | Tap Music or SFX at the top right |

Press the skill button up to 80 ms early to queue one cast in the direction you were aiming. A single arrow shows Wormhole’s heading. Two arrows mark Pulsar’s beam directions. Pausing or opening an upgrade draft cancels the queued cast. Switching away from the game pauses the run.

Dismissible hints appear during your first run. Open **How to Play** or **Settings** from the main menu or pause. Settings include effects quality, screen shake, damage numbers, and separate music and sound effects volume.

If late waves slow down on a high-density screen, try **Auto** or **Low** quality. The battlefield can render at a lower resolution while UI text stays sharp. If an unsaved changes warning appears, keep the tab open and select **Retry save** once browser storage is available.

[Screenshot of a late-game pincer attack](./assets/gameplay.webp)

### The eight stellar cores

All eight cores are available on your first run. The portraits read left to right across the top row, then the bottom row, in the order shown below. [Core portraits](./assets/stellar-cores.webp)

| Core | Starting weapon | How it plays |
| --- | --- | --- |
| Singularity | Spark Jet | Starts with 100 mass and a balance of speed and gravity. |
| Pulsar | Spark Jet | Moves 25% faster and spins its disk 30% faster. |
| Quasar | Spark Jet | Starts with 150 mass and a 40% larger gravity radius. |
| Wormhole | Shard Storm | Blinks 120 units in the last direction you moved. The blink recharges every 3 seconds. |
| Magnetar | Plasma Arc | Picks up motes from 80% farther away, even across a crowd of enemies. |
| Binary | Spark Jet and Shard Storm | Starts with 70 mass and fires two weapons from opposite sides of the disk. |
| White Hole | Graviton Pulse | Repairs 12 hull with each gravity collapse. |
| Neutron Star | Photon Lance | Has 25 extra hull. When hit, it deals 16 damage to nearby enemies. |

### The three flight modes

In **Survival**, hold out for 10 minutes to win. **Rift Blitz** fits the run into 3 minutes. Swallows grant double XP, and bosses have 55% of their Survival health. **Endless** has no time limit and grants 1.35 times the Survival XP per swallow. After 10 minutes, newly arriving ships have progressively more health and move faster.

| Survival | Rift Blitz | Endless | Sector event |
| --- | --- | --- | --- |
| 00:00 | 00:00 | 00:00 | Three light wings are already in view. Follow the nearby asteroids to your right to start feeding. |
| 00:45 | 00:13.5 | 00:45 | The first Swarm Surge arrives. |
| 02:45 | 00:49.5 | 02:45 | The first Pincer Assault begins. Move sideways out of the two red firing lanes. |
| 03:00 | 00:54 | 03:00 | The main fleet starts sending reinforcements based on how many enemies are still alive near you. |
| 03:30 | 01:03 | 03:30 | The first bounty beacon appears. The courier is worth 8 Dark Matter (DM). |
| 04:30 | 01:21 | 04:30 | The Pulse Knight arrives. Strafe out of its charge path. |
| 06:00 | 01:48 | 06:00 | The outer ring unlocks and meteors start falling. |
| 07:00 | 02:06 | 07:00 | The second bounty beacon appears. The courier is worth 14 DM. |
| 08:30 | 02:33 | 08:30 | The White Dwarf arrives. Fly through the cyan gap in its nova wave. |
| 09:00 | 02:42 | 09:00 | The arena boundary starts to shrink. |
| 10:00 | 03:00 | 10:00 | Survival and Rift Blitz end in victory. Endless continues. |
| — | — | 10:30 onward | A bounty beacon worth 14 DM has a chance to appear every 3 minutes 30 seconds. |
| — | — | 11:00 onward | An Abyss boss wave arrives every 2 minutes 30 seconds. From the third wave on, an extra Pulse Knight joins each wave. |

**Mass Rain** starts at 02:12 in Survival and Endless and 01:32 in Rift Blitz. Asteroids and motes drift past the core for 15 seconds. **Gravity Tide** starts at 05:03 in Survival and Endless and 02:03 in Rift Blitz. It widens your pull by 35% for 20 seconds while speeding evaporation by 50%. In Endless, the events repeat 15 and 51 seconds after each Abyss boss wave begins.

Each mode tracks its own longest survival time, most kills in one run, and highest level. All three share your Dark Matter and permanent upgrades.

After you clear a crowd, reinforcements arrive from new directions. Light wingmen swarm in large numbers and carry just 1 mass each. Armored escorts and regular enemies carry more. During a Pincer Assault, two red lines lock into place for 1.4 seconds before the fleet fires from both sides and sends in wedge formations. Move sideways as soon as you see the lines. Destroy at least six ships with one hit to earn a **Wipe**. The results screen records your biggest wipe of the run.

From wave 5, Anchors resist your pull and Volatiles explode 0.6 seconds after they are destroyed. Dodge the red blast ring, or swallow a Volatile before it is destroyed to earn 24 mass.

**Bounties are optional.** Fly into a cyan beacon to summon the escort fleet. Follow the cyan arrow and destroy the courier before it warps out to earn Dark Matter for the run. Nearby mass motes then fly to you for four seconds. You have 20 seconds for the chase in Survival and Endless, or 16 seconds in Rift Blitz.

Each of the six inner-ring weapons and three outer-ring weapons has its own attack. Pick a max-level weapon again to evolve it in the same slot. The upgrade pool also includes eleven passives and two emergency supplies. Spend Dark Matter from completed runs in the **Singularity Archive** to increase your starting mass, hull integrity, and gravity radius. Your records and permanent upgrades are saved in the browser you play in.

### Demo scope

The demo includes eight cores, three modes, nine weapons (six inner-ring and three outer-ring, each with an evolution), eleven passives, seven equipment combinations that unlock resonances, and two bosses. It supports English and Simplified Chinese, with keyboard and touchscreen controls.

The current demo has these limits.

- Gamepad support is planned.
- Records and permanent upgrades are local to the current browser. Save export and cross-device sync are unavailable in this demo.

### Development roadmap

The demo will keep receiving updates. Player feedback may change both the priorities and the features below. Release dates are still open. Individual releases are documented in the [English changelog](./CHANGELOG.md#english-changelog).

#### Upcoming demo updates

These are listed in priority order.

1. **Settings and controls.** Add key rebinding, gamepad support, and options to reset or export a save.
2. **Enemy animation.** Animate enemies that currently use a single sprite frame.
3. **Balance and pacing.** Use playtest feedback to tune the opening three minutes, the differences in strength between cores, and late-game fleet density. Record the exact numbers in the changelog with each adjustment.
4. **Audio.** Replace the current real-time synthesis with finished music tracks and sound effects.

#### Plans for the full game

The full game will build on the demo’s core loop with more content and longer-term progression.

- **Core unlocks.** Unlock individual cores by meeting in-game conditions, and add new cores to the roster.
- **More encounters and builds.** Add weapons, passives, resonance combinations, enemy types, and a third boss. Add more battlefields, each with its own environmental mechanics.
- **Progression between runs.** Expand the four current Singularity Archive upgrades into paths that ask players to choose which upgrades to pursue.
- **Challenges and records.** Add daily challenges with fixed seeds, achievements, and detailed records for each run.
- **Art and audio.** Bring the art into a consistent style, complete the animations and effects, and add a full original soundtrack.

The release date and distribution plans are still open. Before the full game comes out, we’ll confirm whether demo saves carry over.

### Local play and tests

For the full WebGL effects, run this command in the repository root and open the [local game](http://localhost:8000/) in your browser. If you open the source `index.html` directly, WebGL uses procedural stars and Canvas 2D draws the fleet to accommodate local image restrictions.

```sh
python -m http.server 8000
```

The game mechanics tests use the test runner built into Node.js. You can run them directly, without installing dependencies.

```sh
npm test
```

When publishing a version, update `catalog.js`, `package.json`, and the `?v=` parameters in `index.html` together. A test checks that all three match.

The game uses vanilla JavaScript and Web Audio. `gravity-gl.js` uses WebGL 2 for the starfield, accretion disk, ordinary ships, player projectiles, and particles. `scene.js` draws the core, bosses, hostile shots, warnings, and text with Canvas 2D and takes over the full scene when WebGL is unavailable. `catalog.js` holds core, enemy, weapon, and wave stats. `engine.js` runs the fixed-step simulation. `disk.js` handles weapon hits and ongoing effects.

### Art and credits

- **Design and programming** by darknesshandsome.
- **Art.** ImageGen generated the six art assets. Canvas draws gravity trails, wavefronts, projectiles, and particles in real time. [Event Horizon cover](./assets/event-horizon.webp) · [White Dwarf](./assets/white-dwarf.webp) · [Fleet sprite sheet](./assets/fleet.webp) · [Abyss fleet sprite sheet](./assets/abyss-fleet.webp) · [Fractured Moon battlefield](./assets/fractured-moon.webp) · [Eight core portraits](./assets/stellar-cores.webp) · [Original art prompts](./docs/art-prompts.md)
- **Music and sound effects.** Web Audio synthesizes all audio in real time. Chains, surges, and boss encounters change the arrangement and tempo.
