# 更新记录

[更早的版本](#更早的版本) · [English changelog](#english-changelog) · [Earlier builds](#earlier-versions)

版本号从 0.4.0 开始使用，更早的条目按提交日期整理。

## 0.8.0 · WebGL 试玩版 · 2026-12-12

- WebGL 2 首次加入公开试玩版。星光绕星核弯曲，吸积盘随连吞升温，坍缩波纹掠过星空，敌舰和预警位置保持不变。可在设置中切换渲染器，在暂停页查看当前模式。WebGL 2 不可用时会自动切回 Canvas 2D。
- 8 个星核都能在冷却结束前 80 毫秒预按一次主动技。虫洞和脉冲星会显示施放方向。切出窗口自动暂停，暂停和选卡都会清除预按。
- 敌弹带深色轮廓，绘制在光束和爆炸上方。核心边缘标出受击方向。首领受击时仍能看清舰体，宽屏上的夹击预警移到右上方。普通敌舰的受击余光和后坐变形由 WebGL 批量绘制。
- 完整度显示为满时不再出现修复卡。选卡页显示补给前后的数值、待选次数及实际可用的 3 个外环槽位。9 种武器和 11 种被动都有独立图标。
- 每个星核有不同的主动技音效，冷却结束有短提示音。首领剩余 30% 血量时加入上行琶音，鼓组加花间隔从 8 小节缩短到 4 小节。
- 支持全屏的浏览器可用 F 键或设置切换。手机横屏将航程和开始按钮放在右侧，小屏幕缩短选卡布局。

## 0.7.1 · WebGL 预览版 · 2026-12-12

- 13 种普通舰船和 3 种玩家弹体共用一张图集，减少密集战斗时的绘制次数。首领、敌弹、受击动画和攻击预警保留在前景，战斗判定不变。
- 吸积盘两侧的明暗差异更明显，坍缩波峰更清晰。仅在这些效果覆盖的区域计算细节，缩小画面时减弱过细的亮纹。
- 浏览器支持时，在菜单空闲期间提前准备 WebGL。着色器尚未编译完成时，Canvas 2D 可先显示战场。隐藏的菜单和战场会释放大画布，备用背景只在需要时生成。

## 0.7.0 · WebGL 预览版 · 2026-12-12

- 星核附近的星光会弯曲，吸积盘会随连吞升温，坍缩引发向外扩散的波纹。敌舰位置和攻击预警不受扭曲影响。开启减少动态效果可关闭背景扭曲和波纹。
- WebGL 2 将九种普通舰船、质量微粒、火花、碎片和命中光晕合并绘制。首领、受击动画、瞄准提示与界面仍由原有绘制逻辑处理。
- 在设置中切换「优先使用 WebGL 2」，可在同一局比较两种渲染方式。暂停页显示实际使用的渲染器。显卡上下文中断时自动切换到 Canvas 2D，恢复后会重新启用 WebGL。

## 0.6.2 · 2026-12-12

**存档和战斗判定**

- 修复部分内嵌浏览器明明可以写入本地存储，刷新后却丢失奖励的问题。保存失败时，战报、档案和设置面板会提示重试。
- 场上已有 260 个质量微粒时，合并一对相邻的旧微粒，给新掉落腾出位置。大额掉落更醒目。无尽深渊中有多颗白矮星时，距离微粒最近且在范围内的白矮星会吸取它。
- 修正坍缩引爆和灼烧伤害的计时。一次灼烧不会重复命中刚分裂出的幼体。低帧率下，重击停顿结束后可立即继续移动。
- 幽灵舰现身前 0.35 秒会亮起紫色警示环。如果现身时已经与核心重叠，它会先受到攻击，0.15 秒后才能造成碰撞伤害。

**操控和画面**

- 摇杆中心留出轻微手抖的余量。镜头跟随速度不再随刷新率改变，暂停时视角保持固定。
- 精英舰受伤后显示血条。寄生敌人附着时会发出提示音，核心边缘标记附着方向，界面单独显示每秒流失的质量。
- 调整手机横屏和小屏幕的首领警报，给战场中央留出空间。高分屏的自动画质可随负载调整战场渲染分辨率。

## 0.6.1 · 2026-12-12

**舰队与命中反馈**

- 锚舰、爆裂体、运输舰、吸附型敌人、镜像敌人和白矮星有了独立造型。白矮星外环会在蓄力时变色，九种轨道武器也各有轮廓和进化标记。
- 重击时，火花从接触点溅出，舰体沿来袭方向短暂受压。命中音效跟随目标的左右位置，连锁电弧的碎片在电弧抵达时飞出。关闭震动或启用减少动态效果后，重击不会晃动镜头。
- 坍缩与中子星反击只命中爆发时已在场的目标。分裂后出现的幼体会继续追击，撞上中子星的运输舰会受到反击。

**动态配乐**

- 战斗从 130 BPM 起步。连吞接近满格时，琶音从左向右攀升。坍缩前配乐短暂收紧，爆发时低音回落。首领战切入 148 BPM 的独立乐段，暂停或选卡后继续原来的节拍。

**存档与结算**

- 写入失败后会重试保存奖励、设置和引导进度。多标签页下已失效的购买不会在获得新奖励后再次扣款。
- 统一计时、奖励和战报的结算边界，修复切换语言后旧提示未更新、空选卡和静音残留等问题。

## 0.6.0 · 2026-12-11

**新手引导与战斗界面**

- 首局会在相关操作出现时提示移动、吞噬、连吞、选卡和主动技。提示可关闭。主菜单的「玩法说明」补充了键盘与触屏操作、航程目标和质量蒸发规则。
- 战斗界面显示质量净变化和蒸发速率、完整度和经验进度、下一事件倒计时及主动技冷却。首领和精英舰的离屏标记更清楚。

**暂停、战报与设置**

- 暂停时可查看当前构筑、重开、返回主界面或打开设置。战报显示吞噬与击毁、损伤、连吞、暗物质、航程纪录对比和最终构筑，并可复制。
- 主菜单与暂停页共用设置，提供四档效果画质、屏幕震动、伤害数字和独立的音乐与音效音量。

**存档与共鸣修复**

- 在两个标签页分别购买升级或结算航程时，余额、升级和纪录会合并保存。存储空间暂时不足后恢复写入，也会保留另一页已经取得的进度。
- 一张升级卡能同时激活多项共鸣时，卡片和激活横幅会列出全部共鸣。

## 0.5.0 · 2026-12-11

**敌舰与星域事件**

- 第 5 潮起会遇到锚舰和爆裂体。锚舰装甲厚重，能抵抗牵引。爆裂体被击破 0.6 秒后引爆，伤及星核和附近敌舰。直接吞噬可免于引爆并获得 24 质量。
- 质量雨会持续 15 秒，碎岩与微粒从星核附近掠过。引力潮汐持续 20 秒，引力半径扩大 35%，质量蒸发加快 50%。三种航程都有这两种事件，无尽深渊会定期重现。

**升级与共鸣**

- 新增坍缩增幅、连吞维系和视界锋刃。每级分别提升坍缩伤害 18% 和半径 10%、延长连吞间隔 0.35 秒、提高引力圈内的绞碎伤害 20%。
- 引力脉冲与事件视界激活「视界收割」。引力脉冲和绞碎击破敌舰时会留下全额质量微粒。

## 0.4.1 · 2026-12-08

**开局舰队**

- 三种航程的开场敌舰从 23 艘增至 51 艘。三支轻舰编队分布在星核周围，右手边的近处陨石留给玩家起步。每艘轻舰只携带 1 点质量，碰撞造成 2 或 3 点伤害。
- 第 3 秒起，到第 45 秒前，每隔 1.6 秒检查一次附近和航向前方的敌舰数量。有空位时，最多 10 艘轻舰从侧前方接近。地图角落里的两路夹击也会拉开距离。

**操作与战斗反馈**

- 虫洞折跃可以提前 80 毫秒按下，冷却结束时按第一次输入的方向发动。触屏摇杆长拖后，往回拨一小段就能反向。手机端也扩大了小按钮的触控范围，切换星核时出航按钮更稳定。
- 第六次连吞触发坍缩后，碎片向触发点聚拢，星核飞走也能在原处引爆。爆发前普通武器音量短暂降低，爆心的敌舰现在也会受到伤害。
- 光子长矛的命中火花和舰体后仰沿光束方向展开。等离子电弧每隔 30 毫秒点亮下一艘敌舰，伤害即时结算，被击毁的轻舰会在电弧抵达时碎裂。
- 普通连杀时可以持续走位。坍缩和击破首领分别保留 55 和 85 毫秒的短暂停顿，开启系统的「减少动态效果」时会跳过这两种停顿。

## 0.4.0 · 2026-12-07

这一版把项目明确标为试玩版，并整理了游戏内文案和仓库。

**新增**

- 主菜单的「试玩版」标记和版本号。点击版本号打开「关于试玩版」面板，里面有试玩内容、存档说明、致谢和反馈入口。暂停页也显示版本号。
- README 的试玩声明、试玩版范围、开发计划和素材致谢。
- `package.json`，可以用 `npm test` 运行测试；新增一条测试，检查 `catalog.js`、`package.json` 和 `index.html` 里的版本号是否一致。

**调整**

- 重写了「玩法说明」的四段文字，中英文都改了。
- 英文界面的提示和横幅副标题从全大写改为正常句式。
- 资源缓存参数从内部标记改为版本号。

**整理**

- 改写了音频、渲染等文件里的代码注释。
- 美术生成提示词从 README 移到 `docs/art-prompts.md`。

## 更早的版本

### 2026-12-07 · 中英双语与驾驶舱改版

- 主菜单和暂停页加入了简体中文与英文切换。浏览器会记住上次选择的语言，星核介绍、升级卡、首领预警和结算统计也会随之切换。
- 重新设计了星核选择界面、战斗 HUD、暂停页和结算页。「玩法说明」用图示讲解吞噬、吸积盘、引力坍缩和星域事件。

[游戏改动](https://github.com/darknesshandsome/maw-devour-the-horde/commit/ffea056602d76349268bba79a738e80c2b3e6dc2)

### 2026-12-05 · 无尽深渊、星轨共鸣与 itch.io 上线

- 新增第三种航程「无尽深渊」。吞噬获得标准生存 1.35 倍的经验。10 分钟后，新出现的敌舰逐渐变强。从 11:00 起，每隔 2 分 30 秒就有一波首领来袭。
- 八种星核都有了各自的主动技。六组装备搭配可以触发星轨共鸣，击败首领还可获得一次升级重骰。
- 标准生存的第一波蜂群从 1:30 提前到 0:45，第一次两翼夹击从 3:45 提前到 2:45。配乐会随舰群逼近和首领登场改变节奏。
- 试玩版在 itch.io 上线，README 补上了三种航程的事件时间线。

[游戏改动](https://github.com/darknesshandsome/maw-devour-the-horde/commit/1dbfc1bd2aaa1e5460d8741e27b00545f644bd94) · [itch.io 上线记录](https://github.com/darknesshandsome/maw-devour-the-horde/commit/0216b397c6c0e3f9f5f7ccfae6ba6eefd428cd9a) · [航程时间线](https://github.com/darknesshandsome/maw-devour-the-horde/commit/6ae123442441a5da3d3cc2e01ac6858f8dd715f5)

### 2026-12-03 · 后期舰队与运输舰悬赏

- 清掉一片敌舰后，增援会根据玩家附近的敌人数从新的方向入场。两翼夹击先用红线预警 1.4 秒，再沿锁定的航线开火。
- 加入可选悬赏。飞入青色信标后，可以追击价值 8 或 14 暗物质的运输舰。赶在跃迁前击破它，还能自动吸取周围的质量微粒 4 秒。
- 一击同时清掉至少六架敌机会显示「瞬灭」，结算页会记下本局最高的一次。

[游戏改动](https://github.com/darknesshandsome/maw-devour-the-horde/commit/7d2d599377c6ce0436402218d7a038a2137542cc)

### 2026-12-03 · 八种可选星核与裂隙速攻

- 可选星核从三种扩充到八种，加入虫洞、磁星、双子星、白洞和中子星。虫洞可以折跃，双子星开局就能用两件武器从吸积盘两侧开火。
- 新增三分钟的「裂隙速攻」。吞噬经验翻倍，两位首领的生命值均为标准生存的 55%。两种航程分别记录成绩，共享暗物质和永久升级。
- 加入引力坍缩。连续吞噬六个目标、每次间隔最多 3.2 秒，就能把周围敌群拉近、造成范围伤害并清除附近的普通敌弹。

[游戏改动](https://github.com/darknesshandsome/maw-devour-the-horde/commit/da9b84f9dfd3ef591f4171881cf3dbfdb7140993)

### 2026-12-03 · 首个可玩版本

- 最初可以选择奇点、脉冲星或类星体，在十分钟航程中驾驶黑洞吞噬碎岩和敌舰。吸积盘自动开火，升级时从三张卡中选一张。支持键盘和触屏操作。
- 脉冲骑士在 4:30 登场，6:00 解锁外环武器，8:30 迎战白矮星，9:00 起战场开始收缩。
- 首版包含九种可进化的武器。每局获得的暗物质可在「奇点档案」用于永久强化，战绩和升级保存在当前浏览器。

[游戏改动](https://github.com/darknesshandsome/maw-devour-the-horde/commit/1ae05da2aafacb0cb7b0a8dcea07a82cbca26f0e)

## English changelog

Version numbering started with 0.4.0. Earlier entries are listed by commit date.

### 0.8.0 · WebGL demo · December 12, 2026

- WebGL 2 comes to the public demo. Starlight bends around your core, the disk heats up with each chain, and collapse waves ripple across the sky. Ships and warnings stay in place. Switch renderers in Settings and check the active one on the pause screen. Canvas 2D takes over automatically if WebGL 2 is unavailable.
- All eight cores can queue a skill in the last 80 ms of its cooldown. Wormhole and Pulsar show the cast direction. Switching away pauses the run. Pausing or drafting cancels queued input.
- Outlined enemy shots stay visible over beams and explosions. A rim marker points toward incoming damage. Bosses retain hull detail on hit. On wide screens, pincer warnings move to the upper right during boss fights. WebGL batches hit afterglow and recoil for ordinary ships.
- Hull Patch no longer appears when the hull gauge reads full. Drafts show supply outcomes, pending picks, and the three available outer slots. Each of the nine weapons and eleven passives has a distinct icon.
- Each core has its own skill sound. A short chime signals a fresh charge. When a boss reaches 30% health, rising arpeggios join the score and drum fills come every four bars instead of eight.
- Toggle fullscreen with F or in Settings on supported browsers. Landscape phones keep flight modes and the launch button on the right. Small screens use a compact draft layout.

### 0.7.1 · WebGL preview · December 12, 2026

- Thirteen ordinary ship types and three player projectile types share a texture atlas to reduce draw calls in dense waves. Bosses, hostile shots, hit reactions, and warnings stay in the foreground. Hit detection is unchanged.
- The accretion disk has a brighter leading edge and the collapse wave has a clearer crest. Detailed shading stays within each effect, and fine streaks soften at smaller sizes.
- Supported browsers prepare WebGL while the menu is idle. Canvas 2D can show the fight while shaders compile. Hidden screens release their large drawing buffers, and the fallback sky is created on demand.

### 0.7.0 · WebGL preview · December 12, 2026

- Starlight bends around your core, the accretion disk brightens with each chain, and a collapse ripples through the sky. Targets and aim indicators stay in place. Reduced motion turns off background distortion and ripples.
- WebGL 2 draws nine types of ordinary ships, mass pickups, sparks, debris, and impact glows in a batch. Bosses, hit reactions, aim indicators, and the interface keep their original rendering paths.
- Toggle **Prefer WebGL 2** in Settings to compare renderers during a run. The pause screen shows the active renderer. Canvas 2D keeps the run playable if the graphics context drops, and WebGL resumes when it returns.

### 0.6.2 · December 12, 2026

**Saves and combat**

- Fixed lost rewards after reloading in embedded browsers that allow local storage but restrict locking. Results, Archive, and Settings now offer a retry when saving fails.
- At the 260-mote limit, two nearby pickups merge to keep fresh salvage at the kill site. Larger drops stand out. In Endless, the nearest White Dwarf in range now draws in each mote.
- A violet ring warns you 0.35 seconds before a Wraith reappears. If it emerges inside the core, you can hit it immediately and have 0.15 seconds before it deals contact damage.
- Corrected collapse timing and burn ticks. A single burn tick cannot hit newly split swarmers again. Movement resumes as soon as hitstop ends, even on longer frames.

**Controls and visuals**

- Small thumb movements near the center of the stick no longer change your aim. Camera follow is consistent across refresh rates and holds still during pause.
- Damaged elites show health bars. An audio cue signals a Leech attachment, an arc marks its direction, and the HUD shows the mass drained per second.
- Compact boss warnings leave room around your core on small screens and landscape phones. Auto quality can reduce battlefield resolution on high-density displays under load.

### 0.6.1 · December 12, 2026

**Fleet and impact feedback**

- Anchor, Volatile, Courier, Leech, Mirror, and White Dwarf each have a distinct silhouette. The Dwarf’s outer ring changes color as it charges. All nine orbital weapons have individual shapes and visible evolution marks.
- Heavy hits throw sparks from the contact point and briefly compress the hull along the incoming trajectory. Hit sounds follow the target across the stereo field. Arc fragments wait for the bolt to arrive. Turning off shake or enabling reduced motion keeps the camera steady on impact.
- Collapse and Neutron retaliation now strike only enemies present at the instant of impact. Newly split swarms stay in play, and a colliding Courier takes retaliation damage.

**Adaptive score**

- Combat opens at 130 BPM. A rising stereo arpeggio signals a nearly full chain. The music pulls back before a collapse, then brings the bass back on impact. Boss fights switch to a separate 148 BPM arrangement. Pausing or drafting preserves the beat.

**Saves and results**

- Failed writes for rewards, settings, and hints are retried. A purchase invalidated by another tab can no longer spend a later reward.
- Timers, payouts, and results now agree at time boundaries. Fixed stale translated notices, empty drafts, and residual audio after muting.

### 0.6.0 · December 11, 2026

**First flight and combat HUD**

- Dismissible first-run hints introduce movement, devouring, chains, upgrade cards, and core skills as they become relevant. How to Play covers keyboard and touch controls, all three modes, and the mass and evaporation loop.
- The HUD displays net mass change, evaporation, hull, XP progress, the next scheduled event, and skill recharge. Off-screen arrows distinguish bosses and elite ships.

**Pause, results, and settings**

- Review your build, restart, return to the main menu, or open settings while paused. Results show devours, destroys, damage, chains, Dark Matter, mode records, and the final build. You can copy a text recap.
- Settings are available from the main menu and pause, with four effect quality choices, screen shake and damage number toggles, and separate music and sound effects volume sliders.

**Saves and resonance previews**

- Archive purchases and run rewards from two tabs now preserve both tabs’ progress. Recovering from a full browser store also keeps purchases and records saved in the other tab.
- When one upgrade unlocks several resonances, the card preview and unlock banner show them all.

### 0.5.0 · December 11, 2026

**Enemies and sector events**

- Anchors and Volatiles arrive from wave 5 onward. Anchors are heavy ships that resist gravity. Destroyed Volatiles explode after 0.6 seconds and can damage your core and nearby ships. Swallow one to avoid the blast and earn 24 mass.
- Mass Rain sends asteroids and motes past your core for 15 seconds. Gravity Tide widens your pull by 35% for 20 seconds while increasing mass evaporation by 50%. Both events appear in all three modes and recur in Endless.

**Upgrades and resonances**

- Collapse Amplifier adds 18% collapse damage and 10% radius per rank. Chain Keeper adds 0.35 seconds between chained swallows per rank. Horizon Edge adds 20% shred damage per second per rank inside the pull radius.
- Pair Graviton Pulse with Event Horizon to activate Event Horizon Harvest. Pulse and shred kills leave full-value mass motes.

### 0.4.1 · December 8, 2026

**Opening fleets**

- All three modes now start with 51 enemy ships, up from 23. Three light wings gather around the core, leaving the nearby asteroids to your right open for a first swallow. Each scout carries 1 mass and deals 2 or 3 contact damage.
- From 3 seconds until the 45-second mark, the game checks nearby and forward enemy counts every 1.6 seconds. Up to 10 scouts approach from a forward flank when there is room. Pincer wings also keep their lanes apart at arena corners.

**Controls and combat feedback**

- Press Wormhole's blink up to 80 milliseconds before it recharges. It fires in the direction of that first input. On touchscreens, a short pull back reverses a long drag. Small buttons have larger touch targets, and the launch button stays steadier when browsing cores on a phone.
- On the sixth swallow, debris converges on the collapse point even as you fly away. Ordinary weapon sounds dip before the blast, and ships at the exact center now take damage.
- Photon Lance sparks and ship recoil follow the beam. Plasma Arc lights up the next ship every 30 milliseconds. Damage lands immediately, and destroyed scouts break apart when the arc reaches them.
- You can keep moving through ordinary multikills. A collapse pauses the action for 55 milliseconds and a boss defeat for 85. The system's reduced-motion setting skips both pauses.

### 0.4.0 · December 7, 2026

This release labels MAW as a demo and updates the in-game text and repository documentation.

**Added**

- The main menu shows a **Demo** badge and a version number. Select the version to open **About This Demo** for details on what you can play, where saves are stored, credits, and how to leave feedback. The pause screen also shows the version.
- The README now describes the demo’s status and scope, outlines development plans, and credits the assets.
- Added `package.json` so you can run the tests with `npm test`. A new test checks that `catalog.js`, `package.json`, and the asset URLs in `index.html` all use the same version.

**Changed**

- Rewrote all four sections of **How to Play** in both English and Simplified Chinese.
- English hints and banner subtitles now use sentence case.
- Asset URLs now use the release version as their cache key.

**Documentation**

- Reworded code comments in the audio and rendering files.
- Moved the original art prompts from the README to [the art prompt archive](./docs/art-prompts.md).

### Earlier versions

#### December 7, 2026 · Bilingual interface and redesigned flight deck

- Players could switch between Simplified Chinese and English from the main menu or pause screen. The browser remembered the choice and applied it to core descriptions, upgrade cards, boss warnings, and run results.
- Redesigned core selection, the combat HUD, the pause screen, and the results screen. The illustrated guide explained swallowing, the accretion disk, gravity collapses, and sector events.

[Game changes](https://github.com/darknesshandsome/maw-devour-the-horde/commit/ffea056602d76349268bba79a738e80c2b3e6dc2)

#### December 5, 2026 · Endless mode, resonances, and the itch.io launch

- Added a third mode, Endless. Each swallow awarded 1.35 times the XP it did in Survival. New enemies grew stronger after ten minutes, and recurring boss waves began at 11:00 and arrived every two minutes and thirty seconds.
- All eight cores now had their own active ability. Six equipment combinations unlocked resonances, and defeating a boss awarded a reroll for upgrade cards.
- In Survival, the first swarm moved from 1:30 to 0:45 and the first pincer attack from 3:45 to 2:45. The music changed tempo as combat intensified and bosses arrived.
- The demo launched on itch.io, and the README gained an event timeline for each of the three modes.

[Game changes](https://github.com/darknesshandsome/maw-devour-the-horde/commit/1dbfc1bd2aaa1e5460d8741e27b00545f644bd94) · [itch.io launch](https://github.com/darknesshandsome/maw-devour-the-horde/commit/0216b397c6c0e3f9f5f7ccfae6ba6eefd428cd9a) · [mode timelines](https://github.com/darknesshandsome/maw-devour-the-horde/commit/6ae123442441a5da3d3cc2e01ac6858f8dd715f5)

#### December 3, 2026 · Late-game fleets and convoy bounties

- After a group was cleared, reinforcements arrived from new directions according to how many enemies remained nearby. Pincer attacks marked their firing lanes in red for 1.4 seconds before opening fire.
- Added optional convoy bounties. Entering a cyan beacon started a chase for a courier worth 8 or 14 Dark Matter. Destroying it before it escaped also drew in nearby mass motes for four seconds.
- Destroying at least six ships in one hit triggered a wipe. The results screen recorded the biggest wipe of the run.

[Game changes](https://github.com/darknesshandsome/maw-devour-the-horde/commit/7d2d599377c6ce0436402218d7a038a2137542cc)

#### December 3, 2026 · Eight playable cores and Rift Blitz

- Expanded the roster from three to eight with Wormhole, Magnetar, Binary, White Hole, and Neutron Star. Wormhole could blink, and Binary started with two weapons firing from opposite sides of the disk.
- Added the three-minute Rift Blitz. Swallows gave double XP, and both bosses had 55% of their Survival health. The two modes kept separate records and shared Dark Matter and permanent upgrades.
- Introduced gravity collapses. Swallowing six targets with no more than 3.2 seconds between them pulled enemies in, dealt area damage, and cleared nearby ordinary enemy shots.

[Game changes](https://github.com/darknesshandsome/maw-devour-the-horde/commit/da9b84f9dfd3ef591f4171881cf3dbfdb7140993)

#### December 3, 2026 · First playable build

- The first ten-minute run let players choose between Singularity, Pulsar, and Quasar. Players steered a black hole with a keyboard or touchscreen, swallowed rocks and ships, and picked one of three upgrades while the accretion disk fired automatically.
- The Pulse Knight arrived at 4:30. Outer-ring weapons unlocked at 6:00, the White Dwarf entered the field at 8:30, and the arena began to shrink at 9:00.
- The first build included nine weapons that could evolve. Dark Matter earned on a run paid for permanent upgrades in the Singularity Archive. Records and upgrades were saved in the current browser.

[Game changes](https://github.com/darknesshandsome/maw-devour-the-horde/commit/1ae05da2aafacb0cb7b0a8dcea07a82cbca26f0e)
