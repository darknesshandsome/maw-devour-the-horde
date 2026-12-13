# MAW · Devour the Horde（试玩版 / Demo）

[简体中文](#开始游玩) · [English — full guide](#english-guide)

选择一种星核，用引力把碎岩和敌群卷进轨道。吞噬能让核心变大，也会让移动变慢。你可以挑战十分钟的标准生存，在三分钟的裂隙速攻里迎战两位首领，也可以在无尽深渊里刷新自己的生存纪录。

Choose one of eight stellar cores and pilot a black hole. Pull asteroids and enemy ships into orbit and swallow them. As you gain mass, your core grows and your movement slows. Hold out for ten minutes in **Survival**, face two bosses in three minutes in **Rift Blitz**, or beat your personal best in **Endless**.

> **v0.9.0 星图试玩版** · 第 7 级在雷暴、潮汐和掠星之间选路，点开星图查看哪张牌能点亮下一个节点。想试试更难的开局？三条航程都能开启「狂潮」。[查看更新记录](./CHANGELOG.md)
>
> **v0.9.0 Constellation demo** · Choose Storm, Tide or Drift at level 7. Tap a node on the star map to see which card will unlock it. For a tougher opening, switch on Overrun in any of the three modes. [Read the patch notes](./CHANGELOG.md#english-changelog)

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
| 选择升级 | 按卡片编号或点击卡片，R 重骰，T 全拿 | 轻触卡片、重骰或全拿按钮 |
| 暂停 | P 或 Esc | 右上角暂停键 |
| 结算后重试 | Enter 或小键盘回车 | 轻触「再次吞噬」 |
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
| 00:09 | 00:07 | 00:09 | 首次夹击。横移避开两条红线，留意后排敌舰开火前的粉红光圈 |
| 00:16 | 00:12 | 00:16 | 首对冲锋舰包抄，等冲锋方向锁定再变向 |
| 00:45 | 00:13.5 | 00:45 | 第一波蜂群涌动 |
| 02:45 | 00:49.5 | 02:45 | 更大的舰队开始定期夹击，伴随增援加速 |
| 03:00 | 00:54 | 03:00 | 主力舰队开始根据玩家周围的存活敌人数增援 |
| 03:30 | 01:03 | 03:30 | 第一枚悬赏信标，运输舰价值 8 DM |
| 04:30 | 01:21 | 04:30 | 脉冲骑士登场，横向移出冲锋轨迹 |
| 06:00 | 01:48 | 06:00 | 外环解锁，陨石开始落下 |
| 07:00 | 02:06 | 07:00 | 第二枚悬赏信标，运输舰价值 14 DM |
| 08:30 | 02:33 | 08:30 | 白矮星登场，从相向青色箭头标出的任一缺口穿过新星冲击波 |
| 09:00 | 02:42 | 09:00 | 竞技场边界收缩 |
| 10:00 | 03:00 | 10:00 | 标准生存和裂隙速攻获胜，无尽深渊继续 |
| — | — | 10:30 起 | 每隔 3 分 30 秒有机会出现一枚价值 14 DM 的悬赏信标 |
| — | — | 11:00 起 | 深渊首领潮每隔 2 分 30 秒来袭，从第三波起每波额外增援一名脉冲骑士 |

质量雨在标准生存和无尽深渊的 02:12、裂隙速攻的 01:32 开始，碎岩和微粒会从附近掠过 15 秒。引力潮汐分别在 05:03 和 02:03 开始，20 秒内引力半径扩大 35%，质量蒸发加快 50%。无尽深渊的每波深渊首领潮过后 15 秒和 51 秒会分别出现质量雨和引力潮汐。

**在起飞前打开「狂潮」可以提高难度。** 敌舰更密集、耐久更高，精英出现得更早。每消灭一艘精英额外获得 2 DM。击破精英后，沿八条红线的反击会在 1 秒后发射，先拉开距离，再横移到两线之间。吞噬精英可以阻止反击，但重甲舰不能靠接触吞噬。每条航程分开记录普通和狂潮的最长生存时间、最多击破数和最高等级，暗物质和永久升级共用。重试会保留选择，重新打开游戏时默认关闭狂潮。

**遇到猎手先看粉色三线。** 猎手会朝你将要经过的位置蓄力。等三条线锁定再变向，也可以退出 300 单位射程打断蓄力。每发扇形弹扣约 18% 最大完整度。狂潮的侧翼围猎多一名射手，留意第三轮火力。

**两翼夹击**时，核心四周的红色准星表示你还在炮道内。横移到准星消失，两道炮火都没碰到核心即可获得 2 秒超频。护甲或无敌挡下的攻击不算闪避。裂隙速攻中，首领登场 3.6 秒后释放第一次弹幕，标准生存和无尽深渊为 5 秒。三条航程都有 1.2 秒预警。

失败后，结算页会显示致命一击的来源和对应的躲避方法。可以直接重试当前星核、航程和难度。

**星门接力**从金色的 1 号门开始。在 12 秒内按编号穿过三道门，可得 1 次重骰和 5 秒超频，吸积盘转速和武器射速提升到 2.4 倍。不同来源的超频时长相加，倍率保持不变。错过没有惩罚。标准生存和无尽深渊最早在 00:22 出现，裂隙速攻在 00:15 出现。

**选卡时可以规划共鸣。** 重骰按钮如果标了装备名，这次重骰一定会出现那件装备。选择它就能触发共鸣。第 7、14、24 级改选星核异变，每次三选一，效果保留到本局结束。

**想尽快打出星爆，就集中升级一件武器。** 8 级起，每逢偶数级普通选卡，首张「专精」优先给出已装备的最高等级武器，直到首次进化。满级后再选一次即可进化。重骰仍会换一手牌。

首次进化会蓄满一发**星爆**。看到主动技按钮变金后，等敌群靠近再按空格或点按钮。技能会额外清除半径 400 内的普通敌弹，并对范围内的敌人造成 105 点基础伤害。此后每击破或吞噬 160 艘敌舰再蓄满一发，碎岩和星爆自身的击破不计。

连续攒够 3 次普通升级、手上有 3 张牌时，可以按 **T** 或点击「全拿」，用这 3 次选择换取眼前的全部卡片。重骰后以新牌为准。遇到异变等级时要单独选，不能用全拿跳过。

| 异变 | 适合的打法 |
| --- | --- |
| 双星刃 | 贴近敌群。两枚环绕刃每次造成 30 伤害，也能挡下普通敌弹。 |
| 彗尾追击 | 保持移动。每走 120 单位发射 3 枚追踪碎晶，每枚造成 16 伤害。虫洞的折跃也计入距离。 |
| 脉冲回响 | 先施放主动技，再切入敌群。0.6 秒后，以星核的新位置为中心，对 180 范围内的敌人造成 48 伤害并清除普通敌弹。 |
| 坍缩回流 | 连续吞噬。每次触发引力坍缩，回复 3 点完整度并缩短 2 秒主动技剩余冷却。 |
| 极星猎手 | 追猎精英和首领。每 3 秒攻击 400 范围内的目标，优先对精英和首领造成 120 伤害，普通目标承受 60 伤害。 |
| 相位护甲 | 留一层防护穿越火线。抵消一次伤害并获得 0.65 秒无敌，14 秒后护甲恢复。 |

无尽深渊从 10:00 开始，应急进食还会提供 8 秒超频。连续进食会延长超频时间，倍率保持不变。满配且进食是唯一选项时会自动领取，受伤时仍能选择修复。

两翼夹击先用红线锁定位置，1.35 秒后从两侧发射炮束并派出楔形编队。第 4 潮起，清场够快时，侧翼每次还会补入最多 3 艘轻型僚机，到第 10 潮增至 28 艘。每艘只携带 1 点质量。附近敌人够多时，侧翼暂停增援。一击同时清掉至少六架敌机会显示「瞬灭」，结算记录本局最高值。

第 5 潮起，锚舰会抵抗牵引，爆裂体被击破 0.6 秒后引爆。避开红色爆炸圈，或抢先吞噬爆裂体获得 24 质量。

第 6 潮起，留意核心附近**紫圈里的叹号**。幽影即将现形，先拉开距离，等叹号消失再放星爆。幽影在隐身时免疫伤害，现形后你有 0.15 秒可以先出手。

**悬赏可以绕过，也可以主动接取。** 飞入青色信标，护航舰队就会出现。沿青色箭头追击运输舰，在它跃迁前击破可获得本轮暗物质，随后四秒会吸附周围的质量微粒。标准生存和无尽深渊有 20 秒追击时间，裂隙速攻有 16 秒。

### 技能树与专长

**先看前几手牌，再决定这局怎么玩。** 每次选武器、被动或异变，给牌面标注的路线加 1 点。升级和进化也算，初始武器、修复和进食不加点。选卡时展开「技能树」，点节点可以查看效果、缺少的条件、已有配件和这手能点亮它的牌。查看不消耗选择次数。

**7 级选本局路线。** 1 是雷暴，2 是潮汐，3 是掠星。按 **R** 会换成各系的另一种异变，顺序不变。比如已有 4 点雷暴，拿「脉冲回响」就能同时点亮跳跃电弧和偏转。下一手普通升级会提供一件同系武器，重骰后不保留这项保证。14、24 级还可以拿其他系异变，改走另一条觉醒路线。

| 路线 | 3 点 | 5 点 | 匹配异变，任选其一 | 8 点觉醒 |
| --- | --- | --- | --- | --- |
| 雷暴 | 盘速与射速提高 14% | 每 1.65 秒电击最多 3 艘 | 脉冲回响、极星猎手 | 每 0.75 秒连锁最多 7 艘，优先攻击精英和首领 |
| 潮汐 | 绞碎伤害提高 35% | 每 2.4 秒清弹并震击周围敌舰 | 双星刃、坍缩回流 | 每 1.45 秒触发巨浪，命中至少 6 艘修复 3 点 |
| 掠星 | 移速提高 10% | 每移动 150 单位向两侧发射光束 | 彗尾追击、相位护甲 | 每移动 100 单位打出十字光束，获得 0.2 秒无敌 |

首次集齐 **5 点和同系异变**，偏转会立即修复约 18% 最大完整度，本局猎手扇形弹伤害减半。首条集齐 **8 点和同系异变** 的路线觉醒。每局只能觉醒一条，其余路线仍可点亮 3 点和 5 点技能。「全拿」按编号依次生效，按钮预告即将觉醒的路线。选卡、暂停、结算和奇点档案都能展开技能树。

**奇点档案只管升级专长。** 三条路线每局都能选。7 级选路时，自动启用该系已有的专长。这局之后再拿别系异变，专长不会切换。下一局重新选择。任意航程达到 7 级并结算后，首条专长免费领取。旧存档的等级和已购专长都保留。历史最高等级取三条航程普通和狂潮纪录中的最高值。

| 专长 | 要求 | 本阶花费 | 本局选中该系后的新增效果 |
| --- | --- | --- | --- |
| Ⅰ | 最高等级达 7 | 首条免费，其他各 40 DM | 同系武器保底从接下来 1 手普通升级延长至 2 手 |
| Ⅱ | 最高等级达 14 | 180 DM | 7 级选路时额外获得同系 1 点 |
| Ⅲ | 最高等级达 24 | 450 DM | 同系觉醒技能伤害提高 25% |

六种内环武器、三种外环武器各有独立攻击方式，满级后再次选取即可在原槽位进化。升级池还包括十一种被动和两种应急补给。结算获得的暗物质可在「奇点档案」中提高初始质量、完整度和引力半径，或增加每局初始重骰次数。战绩和永久升级保存在当前浏览器。

## 试玩版范围

试玩版包含 8 种星核、3 种航程、可选狂潮难度、6 种星核异变、9 种武器（6 种内环、3 种外环）及各自的进化形态、11 种被动、7 组星轨共鸣和 2 名首领，支持中英双语界面、键盘与触屏操作。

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
- **更深的局外成长**将围绕三条专长继续扩展，每局依然根据拿到的牌决定路线。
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
- **美术**　[事件视界封面](./assets/event-horizon.webp)、[白矮星](./assets/white-dwarf.webp)、[舰队图集](./assets/fleet.webp)、[深渊舰队](./assets/abyss-fleet.webp)、[碎月战场](./assets/fractured-moon.webp)、[八星核立绘](./assets/stellar-cores.webp)和[三系星图](./assets/path-atlas.webp)由 ImageGen 生成，提示词存档在 [docs/art-prompts.md](./docs/art-prompts.md)。引力轨迹、波前、弹道和粒子由 Canvas 实时绘制。
- **音乐与音效**：Web Audio 实时合成配乐与音效。连吞、敌群突袭、超频和首领战会改变配器与节奏。

## English guide

[Play on itch.io](https://darknesshandsome.itch.io/maw-devour-the-horde) · [Stellar cores](#the-eight-stellar-cores) · [Flight modes and event times](#the-three-flight-modes) · [Development roadmap](#development-roadmap)

### How to play

Choose a core and a flight mode, then select **Launch Run**. The dashed circle marks the reach of your gravity well. Asteroids are safe to swallow. Enemy ships that touch your core damage its hull. Weapons on the accretion disk fire automatically and usually leave half the target's mass behind as collectible motes. Graviton Pulse and Event Horizon activate Event Horizon Harvest, which gives full-value motes on Pulse and shred kills.

**Swallow six targets to trigger a gravity collapse.** You have up to 3.2 seconds between swallows. The collapse pulls enemies toward you, deals area damage, and clears nearby ordinary enemy shots. The six segments in the upper-left corner track your chain. XP earned in the first three seconds counts toward your first upgrade.

| Action | Keyboard or mouse | Touchscreen |
| --- | --- | --- |
| Move | WASD or arrow keys | Touch and drag anywhere on the battlefield |
| Use the core skill | Space | Tap the skill button at the bottom right, with a second finger if steering |
| Pick an upgrade | Press its number or click a card. R rerolls, T takes all. | Tap a card, Reroll or Take all |
| Pause | P or Esc | Tap the pause button at the top right |
| Retry after a run | Enter or keypad Enter | Tap Run Again |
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
| 00:09 | 00:07 | 00:09 | Dodge both red lanes of the first pincer. A pink ring marks a ship about to shoot. |
| 00:16 | 00:12 | 00:16 | The first pair of Chargers closes in. Change direction once their paths lock. |
| 00:45 | 00:13.5 | 00:45 | The first Swarm Surge arrives. |
| 02:45 | 00:49.5 | 02:45 | Larger pincers begin arriving regularly, each with a surge of reinforcements. |
| 03:00 | 00:54 | 03:00 | The main fleet starts sending reinforcements based on how many enemies are still alive near you. |
| 03:30 | 01:03 | 03:30 | The first bounty beacon appears. The courier is worth 8 Dark Matter (DM). |
| 04:30 | 01:21 | 04:30 | The Pulse Knight arrives. Strafe out of its charge path. |
| 06:00 | 01:48 | 06:00 | The outer ring unlocks and meteors start falling. |
| 07:00 | 02:06 | 07:00 | The second bounty beacon appears. The courier is worth 14 DM. |
| 08:30 | 02:33 | 08:30 | The White Dwarf arrives. Fly through either gap marked by inward-pointing cyan arrows. |
| 09:00 | 02:42 | 09:00 | The arena boundary starts to shrink. |
| 10:00 | 03:00 | 10:00 | Survival and Rift Blitz end in victory. Endless continues. |
| — | — | 10:30 onward | A bounty beacon worth 14 DM has a chance to appear every 3 minutes 30 seconds. |
| — | — | 11:00 onward | An Abyss boss wave arrives every 2 minutes 30 seconds. From the third wave on, an extra Pulse Knight joins each wave. |

**Mass Rain** starts at 02:12 in Survival and Endless and 01:32 in Rift Blitz. Asteroids and motes drift past the core for 15 seconds. **Gravity Tide** starts at 05:03 in Survival and Endless and 02:03 in Rift Blitz. It widens your pull by 35% for 20 seconds while speeding evaporation by 50%. In Endless, the events repeat 15 and 51 seconds after each Abyss boss wave begins.

**Switch on Overrun before launch for a harder run.** Fleets are denser, ships are tougher and elites arrive earlier. Each elite is worth 2 extra DM. If you destroy one, back away and move between the eight red lines before it fires a final volley 1 second later. Devouring an elite prevents its volley. Armored ships cannot be devoured on contact. Each route keeps separate normal and Overrun records for survival time, kills and level. Both share your Dark Matter and permanent upgrades. Retrying keeps your selection. Reopening the game starts with Overrun off.

**Watch for three pink lines.** Hunters aim ahead of you. Change direction after the lines lock or move beyond 300 units to cancel the shot. Each fan projectile costs about 18% of max hull. Overrun adds a third gunner to each flanking squad.

**During a pincer**, a red sight around your core means you are still in the line of fire. Move sideways until it disappears. Dodge both shots for 2 seconds of Overdrive. Blocking either hit with a shield or invulnerability does not count. Bosses fire their first barrage 3.6 seconds after arrival in Rift Blitz and 5 seconds after arrival in Survival and Endless. Every mode gives 1.2 seconds of warning.

After a defeat, the results screen identifies the final hit and suggests how to avoid it. Retry keeps the same core, route and difficulty.

**Gate Relay** starts at the gold gate marked 1. Cross all three in order within 12 seconds to earn one reroll and 5 seconds of Overdrive at 2.4× orbit and fire speed. Overdrive from any source extends the timer at the same multiplier. Missing a relay costs nothing. Look for the first one at 00:22 in Survival and Endless, or 00:15 in Rift Blitz.

**Plan your resonances.** When the reroll button names an item, that item is guaranteed to appear on the next roll. Taking it activates a resonance. At levels 7, 14 and 24, choose one of three core mutations in place of the regular upgrade. Each lasts until the run ends.

**Focus on one weapon to unlock Starburst early.** From level 8 until your first evolution, the first card in regular even-level drafts offers your highest-level equipped weapon. Look for the **Focus** tag. Pick a maxed weapon again to evolve it. Rerolling still gives you a fresh hand.

Your first evolution fully charges **Starburst**. When the skill button turns gold, let a crowd approach and press Space or tap the button. Your skill clears ordinary enemy shots and deals 105 base damage within 400 units. Destroy or devour 160 ships for another charge. Asteroids and kills from the blast itself do not count.

With three consecutive regular picks saved up and three cards on offer, press **T** or tap **Take all** to spend all three picks on the hand you see. If you reroll first, you get the new hand. Mutation levels always require a separate choice.

| Mutation | How to use it |
| --- | --- |
| Twin Blades | Skim a swarm. Two orbiting blades deal 30 damage per hit and intercept ordinary bullets. |
| Startrail | Keep moving. Every 120 units of travel fires three homing shards for 16 damage each. Wormhole blinks count. |
| Pulse Echo | Cast and dive in. After 0.6 seconds, a wave centered on your new position deals 48 damage and clears ordinary bullets within 180 units. |
| Collapse Dynamo | Chain your swallows. Each Gravity Collapse heals 3 hull and cuts 2 seconds off your remaining skill cooldown. |
| Polaris | Stay within 400 units of an elite or boss. A strike every 3 seconds prioritizes these targets for 120 damage and deals 60 to ordinary foes. |
| Phase Shell | Cross a firing lane. The shell absorbs one hit, grants 0.65 seconds of invulnerability and recharges in 14 seconds. |

From 10:00 in Endless, Emergency Feed also adds 8 seconds of Overdrive. Repeat feeds add time at the same multiplier. Once your build is complete, the game takes a lone feed automatically. When damaged, you can still choose Repair.

In a Pincer Assault, two red lines lock into place for 1.35 seconds before the fleet fires from both sides and sends in wedge formations. From wave 4, fast clears draw an extra light wing from the flank. Its cap rises from 3 ships per formation to 28 in wave 10. Each carries just 1 mass. A crowded field stops these extra reinforcements. Destroy at least six ships with one hit to earn a **Wipe**. The results screen records your biggest wipe of the run.

From wave 5, Anchors resist your pull and Volatiles explode 0.6 seconds after they are destroyed. Dodge the red blast ring, or swallow a Volatile before it is destroyed to earn 24 mass.

From wave 6, a **purple circle with an exclamation mark** warns that a nearby Wraith is about to reappear. Make space and wait for the mark to disappear before triggering Starburst. Wraiths are immune while phased. When they return, you have 0.15 seconds to hit them before contact deals damage.

**Bounties are optional.** Fly into a cyan beacon to summon the escort fleet. Follow the cyan arrow and destroy the courier before it warps out to earn Dark Matter for the run. Nearby mass motes then fly to you for four seconds. You have 20 seconds for the chase in Survival and Endless, or 16 seconds in Rift Blitz.

#### Skill paths and training

**Let your first few picks guide the run.** Each weapon, passive or mutation adds one point to the path on its card. Upgrades and evolutions count. Starter weapons, Repair and Snack give no points. Open the skill tree during a draft and tap a node to see its effect, requirements, owned parts and which cards can unlock it now. Inspecting a node costs nothing.

**Choose your path at level 7.** Pick 1 for Storm, 2 for Tide or 3 for Drift. Press **R** to swap each mutation for its alternative in the same slot. With four points in Storm, for example, taking Pulse Echo unlocks both Forked Arc and Deflection. Your next regular draft offers a matching weapon. Rerolling replaces that offer. At levels 14 and 24 you can pick mutations from other paths and pursue a different awakening.

| Path | 3 points | 5 points | Matching mutations | Awakening at 8 points |
| --- | --- | --- | --- | --- |
| Storm | +14% orbit and fire speed | Zap up to 3 ships every 1.65s | Pulse Echo or Polaris | Chain through up to 7 ships every 0.75s, prioritizing elites and bosses |
| Tide | +35% shred damage | Clear shots and hit nearby ships every 2.4s | Twin Blades or Collapse Dynamo | Sweep a wider area every 1.45s and repair 3 hull when you hit at least 6 ships |
| Drift | +10% speed | Fire to both sides every 150 units traveled | Startrail or Phase Shell | Fire crossing beams every 100 units and gain 0.2s of immunity |

Your first **5 points with a matching mutation** grant Deflection. It restores about 18% of max hull once and halves hunter fan damage for the run. The first path with **8 points and a matching mutation** awakens. Other paths can still unlock their 3- and 5-point skills. Take all resolves in card order and previews the path that will awaken. Open the skill tree in the Archive, a draft, the pause menu or the results screen.

**Train in the Singularity Archive.** Every path is available on every run. Your level 7 choice activates its training for the rest of the run. Later mutations leave that training in place. Choose again next run. Finish a run at level 7 or higher to claim your first training rank for free. Existing records and purchased ranks carry over. Your best level counts across all three modes, including Overrun.

| Rank | Requirement | Rank cost | Added benefit when you pick this path |
| --- | --- | --- | --- |
| I | Reach level 7 | First path free, then 40 DM each | Get a matching weapon offer in your next two regular drafts instead of one |
| II | Reach level 14 | 180 DM | Gain one extra point on choosing this path at level 7 |
| III | Reach level 24 | 450 DM | Its awakened skill deals 25% more damage |

Each of the six inner-ring weapons and three outer-ring weapons has its own attack. Pick a max-level weapon again to evolve it in the same slot. The upgrade pool also includes eleven passives and two emergency supplies. Spend Dark Matter from completed runs in the **Singularity Archive** to increase your starting mass, hull integrity, gravity radius or starting rerolls. Your records and permanent upgrades are saved in the browser you play in.

### Demo scope

The demo includes eight cores, three modes, optional Overrun difficulty, six core mutations, nine weapons (six inner-ring and three outer-ring, each with an evolution), eleven passives, seven equipment combinations that unlock resonances, and two bosses. It supports English and Simplified Chinese, with keyboard and touchscreen controls.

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
- Expand the three training paths while keeping the choice of path in the run.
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
- **Art.** ImageGen generated the seven art assets. Canvas draws gravity trails, wavefronts, projectiles, and particles in real time. [Event Horizon cover](./assets/event-horizon.webp) · [White Dwarf](./assets/white-dwarf.webp) · [Fleet sprite sheet](./assets/fleet.webp) · [Abyss fleet sprite sheet](./assets/abyss-fleet.webp) · [Fractured Moon battlefield](./assets/fractured-moon.webp) · [Eight core portraits](./assets/stellar-cores.webp) · [Skill path atlas](./assets/path-atlas.webp) · [Original art prompts](./docs/art-prompts.md)
- **Music and sound effects.** Web Audio synthesizes all audio in real time. Chains, surges, and boss encounters change the arrangement and tempo.
