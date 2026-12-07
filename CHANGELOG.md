# 更新记录

[English changelog](#english-changelog)

版本号从 0.4.0 开始使用，更早的条目按提交日期整理。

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

- **2026-12-07**：中英双语界面；主菜单、战斗 HUD 和各个弹窗重做。
- **2026-12-05**：在 itch.io 上线。加入无尽深渊模式和音乐，优化战斗和界面；README 补充三种航程的事件时间线。
- **2026-12-03**：首个可玩版本。随后加入八种可选星核和三分钟的裂隙速攻，强化后期舰队并加入悬赏。

## English changelog

Version numbering started with 0.4.0. Earlier entries are listed by commit date.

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

- **December 7, 2026.** Added the English and Simplified Chinese interface and redesigned the main menu, combat HUD, and dialogs.
- **December 5, 2026.** Published the game on itch.io. Added Endless mode and music, refined combat and the interface, and documented the event timelines for all three modes in the README.
- **December 3, 2026.** Released the first playable build. Subsequent updates added eight selectable cores and the three-minute Rift Blitz, increased late-game fleet pressure, and introduced bounties.
