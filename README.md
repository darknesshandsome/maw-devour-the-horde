# MAW · Devour the Horde

你是一颗新生黑洞。靠近碎岩和敌群，让引力把它们卷进事件视界。吞噬能让黑洞变大，也会让移动变慢。撑过十分钟，便能穿过最后一轮星潮。

**[在线试玩](https://darknesshandsome.github.io/maw-devour-the-horde/)**

![金色吸积盘环绕着新生黑洞](./assets/event-horizon.webp)

## 开始游玩

选择奇点、脉冲星或类星体，点击「开始吞噬」。金色虚线是引力范围。靠近碎岩可以安全进食，敌人接触核心会损伤完整度。吸积盘自动开火，武器击破的敌人留下半额质量微粒。质量持续蒸发，已经获得的升级经验会保留。

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 在战场任意位置按住并拖动 |
| 三选一升级 | 1 / 2 / 3，或点击卡片 | 轻触卡片 |
| 暂停 | P 或 Esc | 右上角暂停键 |
| 静音 | M | 右上角声音键 |

![实机画面：第四分半，吸积盘向逼近的脉冲骑士开火，蜂群开始被引力井捕获](./assets/gameplay.webp)

## 十分钟航程

| 时间 | 星域事件 |
| --- | --- |
| 01:30 | 第一波蜂群涌动 |
| 03:45 | 超新星脉冲加快敌人生成 |
| 04:30 | 脉冲骑士登场，准备避开冲锋和环形弹幕 |
| 06:00 | 开放外环武器选项，陨石开始落下 |
| 08:30 | 白矮星进入星域，用引力夺取微粒并牵引玩家 |
| 09:00 | 竞技场边界开始收缩 |
| 10:00 | 生存胜利 |

六种内环武器、三种外环武器各有独立攻击方式，满级后再次选取即可在原槽位进化。升级池还包括八种被动和两种应急补给。结算获得的暗物质可在「奇点档案」中提高初始质量、完整度和引力半径。战绩和永久升级保存在当前浏览器。

## 本地游玩与验证

下载或克隆本仓库，用浏览器打开 `index.html` 即可离线游玩。使用本地 HTTP 服务时，可在仓库根目录运行下面的命令，再打开终端给出的地址。

```sh
python -m http.server 8000
```

使用 Node.js 运行机制测试。

```sh
node --test test/engine.test.cjs
```

游戏采用 Canvas 2D、Web Audio 和原生 JavaScript。`catalog.js` 保存核心、敌人、武器与波次数值，`engine.js` 驱动固定步长模拟，`disk.js` 处理武器命中与持续效果。

<details>
<summary>ImageGen 美术与生成提示词</summary>

主菜单使用[事件视界封面](./assets/event-horizon.webp)。[白矮星原画](./assets/white-dwarf.webp)用于档案页、首领登场提示和战场中的恒星核心。两张图均由内置 ImageGen 生成，游戏内其余星场、敌人轮廓、弹道和粒子由 Canvas 绘制。

**事件视界**

> Stylized-concept game key art, full-bleed 16:9 cinematic landscape, for the main menu of MAW. A colossal newborn black hole centered at 73% across and 45% down the frame. Obsidian shadow surrounded by a brilliant thin photon ring, a broad tilted accretion disk sweeping from lower left to upper right, luminous streams of molten gold, copper and ivory wrapping above the dark center through gravitational lensing. Tiny fractured asteroid silhouettes give scale. The left 40% is almost empty midnight indigo starfield for a menu overlay. Rich fine-grained astrophotographic detail, deep blacks, hints of violet interstellar dust, restrained bloom, sophisticated science-fiction game cover. No typography, no logo, no borders, no interface.

**白矮星**

> Stylized-concept boss encounter key art for the same dark cosmic survival game. Wide cinematic portrait of the White Dwarf, a compact blinding ivory-white stellar core with a cracked, dark metallic corona, ragged magnetic field lines and streams of pale cyan and violet plasma. The star is on the right third, the left third falls into quiet near-black indigo space for a game alert. Tangible debris, hard-edged rim light, fine astrophotographic grain, ominous and immense. Wide landscape, no lettering, no logo, no interface, no humans.

</details>
