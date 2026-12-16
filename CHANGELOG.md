# 更新记录

[更早的版本](#更早的版本) · [English changelog](#english-changelog) · [Earlier builds](#earlier-versions)

版本号从 0.4.0 开始使用，更早的条目按提交日期整理。

## 1.0.0 · 边境远航试玩版 · 2026-12-16

**第一局怎么玩**　从「开始游戏 → 战役 → 陨石矿区」出发。吞下 3 块富矿，避开落石，等第 44 秒机械巨蛇出现。金色准星亮起时用主动技打断它，在 80 秒内击败它。想试配装可以选三分钟的裂隙速攻，想打满一套融合可以选标准生存或无尽深渊。

**换一种打法**　脉冲星在第 3、6 级升级回旋光镰，第 5 级选「回锋」，第 7 级选掠星，第 8 级拿尾迹裂缝。两件武器合计 4 级就能激活「折返长廊」。沿着敌群边缘撤退，再横移接镰，让刀光扫过追兵。[八种起手与角色挑战](./README.md#八种可选星核) · [航线和配方](./README.md#五条航线与融合配方)

**旧存档**　请在原浏览器和原站点继续游玩。升级时保留已选角色、暗物质、升级和纪录，按已有战绩补解锁。新挑战以单局为准。itch.io、GitHub Pages 和离线文件各自保存进度，暂不支持跨站同步。

### 武器平衡与联动修复

- 脉冲星的双镰能命中正前方的小目标。高速撤退时，光镰有足够时间追上星核。离出手点至少 70 个单位接镰还能挡下附近 1 发敌弹，吸引微粒并无敌 0.18 秒，每秒至多一次。「流光」的额外光镰朝身后飞出。「回锋」的回程切割半径从 8 提高到 14。
- 虫洞折跃沿途清弹，穿过敌舰造成两枚当前等级碎晶的伤害，落地后吸引附近微粒 1.15 秒。碎晶风暴射程从 200 提至 250，射速和转向速度提高。「裂变」只按命中后剩余的时间计算子弹飞行距离。
- 火花喷流与光子长矛会在原射向附近微调瞄准。螺旋炮双弹保持对称，单发伤害从 30 提至 44，射程从 220 提至 270。光子长矛射速提高，灼烧和万花镜跟随实际命中位置。
- 场上同时存在超过 48 个持续效果时，最早的灼烧轨迹会提前对轨迹上的敌舰结算余下伤害，给新效果腾出空间。地雷、敌方预警和待触发的融合不会被挤掉。
- 连锁雷区的布防时间从 0.5 秒缩短到 0.28 秒，触发半径从 40 增至 52，爆炸半径增加 26。连锁只引爆附近已就绪且能炸到敌舰的暗雷。虚空系链对精英和首领造成双倍伤害，可与「断流」叠加。
- 类星体的「内卷流」会在接触前停止牵引，被拉动的敌舰在 0.25 秒内无法造成碰撞伤害。磁星「远跳」的首击距离从 180 提高到 225。双子星的「食相」每轮最多触发一次。「禁忌复制」仅对侧开火时也遵守冷却。白洞的「复震」命中原区域，保留「视界收割」的全额掉落。「回春」无法抵消致命伤。
- 修复战场拥挤时「超新星爆发」少落彗星的问题。坠日的日冕在引爆后完整等待 0.4 秒。坍缩耀斑的星弹现在与其他弹体共用 256 枚上限。

### 起手武器与局内改装

- 八名角色各有自己的[起手装备](./docs/frontier-cores.png)。脉冲星横移接回光镰获得短暂无敌，类星体用质量扩大日冕并抵挡普通弹伤。虫洞的碎晶自动瞄准，折跃后立即装填，穿过敌舰能延长无敌时间。双子星靠月霜减速、日针增伤，中子星靠星垒重盾迎击敌弹。
- 第 3 和第 6 级优先提供起手武器升级。第 5 级从本角色的三项改装中选一项，共 24 项。改装只在本局生效，不占武器槽。战斗栏显示饱食、流光和蓄电的进度。
- 第 7 级选主系，第 8 级可提前选择巡星哨塔、引力星种或尾迹裂缝中的对应武器。预览主系时可点武器进入「技能树 → 武器图谱」，查看进化条件、共鸣和融合搭档。
- 武器扩充到 18 种，各有独立进化。内环 12 选 6，外环 6 选 3。新增 9 组共鸣和熔光壁垒、折返长廊、坠日、群星聚焦、霜卫哨所 5 组融合。
- 暂停和选卡时可在「形态与融合」追踪一组配方。重骰按钮会预告能补上的材料或升级。满槽时航线发放的新武器会转为一次重骰，避免越过装备上限。

### 主菜单、战役与成长

- 首页可以开始游戏、解锁角色、预览技能树、升级天赋或调整设置。新档从奇点、脉冲星起步。旧档保留已选角色、已解锁角色、星章、天赋和原有纪录。
- 六项角色挑战改为单局完成。白洞考验一次坍缩击破 8 艘敌舰，虫洞要求无伤完成一组中继。中子星要求拆掉 4 座船坞后以至少 80% 完整度击败母舰。磁星要求在二阶段打断守卫，6 秒内击败它。双子星要求同时装备 2 组融合并进化 1 件武器。类星体要求同局击败死亡契约首领和常规星域守卫。
- 在角色页可追踪一项挑战，战斗显示进度，暂停可看攻略，结算记录单局最佳，列出未达成的条件和重试提示。未追踪的挑战也能完成。追踪类星体后，首个黑市必定提供死亡契约。
- 新增五个限时守关关卡，依次限时 80、95、110、125、145 秒。每关最多 3 枚星章，首通分别额外获得 15、25、35、50、75 DM。通关、半血通关和特殊目标可以分次完成。最快通关与自由航行纪录分开保存。
- 技能树新增试配。7 级定主系，14 级同系专精减冷却或跨系双修，24 级选万钧、碎星潮或踏星。每位角色可搭配 24 种路线。选卡显示对应效果，战斗中能看终式进度。复制战报时附上本局技能组合、终式触发次数和佩戴的星印。
- 天赋页新增[星印精通](./README.md#星印精通)。八位角色各有三项试炼，解锁后可以跨角色佩戴一枚。7 级选定主系后生效，从试炼页可直接选角色出战，暂停看进度，结算可直接佩戴。旧存档保留已有解锁与升级。
- 密集战斗中合并绘制拖尾、精英爆裂和自爆余波，减少微粒满池时的查找开销。缩短大范围击破时的停顿，为核心标出受击轮廓。自爆密集时淡化远处边线，保留近身警戒圈和每个爆点的倒计时。
- 修复用主动技击败最后一名守卫后立即暂停、退出可能丢失通关奖励的问题。
- 勘探、生存、突袭三条天赋线共有 9 层、18 项效果。每层二选一，局外可以免费更换或全额退点。[战役目标与数值](./README.md#战役与天赋)
- 战斗中可以看到关卡第三枚星章的进度。陨石矿区要求吞噬 3 块富矿，镜光裂谷要求完整躲过 4 轮十字光阵。
- 标题画面换成像素观星台。角色页会显示下一名可解锁角色的进度。选关时能预览五个星域、首领和星章条件，横屏开局按钮位于关卡列表下方。选中技能节点即可查看效果。
- 普通升级改为横排，选卡、装备栏和结算共用 37 枚装备与补给图标。方向键可以浏览菜单和选项，按 Enter 确认，原有数字键、R 重骰和 T 全拿保留。
- 结算先显示本局奖励、「再次吞噬」和战役选关按钮。向下滚动可查看详细统计、个人纪录和装备。

### 新的航程选择

- 在「自由航行」预览首段的两片星域。手机上，预览移到航程和开局按钮下方。标准生存和无尽深渊在 00:32 首次选路，裂隙速攻在 00:14 首次选路。进入星域会获得装备，接下来四手普通选卡优先补全配方。按 3 可绕行。
- 开发期间试用的 Shift 引力弹弓、抓取投掷、触屏按钮和相关任务已移除。靠近目标仍能自动吞噬。守卫蓄招时，靠近到金色准星亮起，按空格或点主动技即可打断最近的一名，造成 1.1 秒硬直。引力罗盘改为每次释放主动技追加 4 枚追踪碎晶。
- 测试版中对应的两枚徽章改为「先发制人」和「穿针引线」。旧存档保留已点亮的徽章位。
- 吞噬标记猎物能培养五种形态，3、15、45 份样本分别解锁三阶能力。十组融合都要求持有两件配方武器且合计达到 4 级。暂停和选卡时可以切换形态、替换融合。
- 新增陨石矿区、锈海舰坟、双星潮汐、赤焰巢穴和镜光裂谷。五位星域首领各有两个阶段，需留意机械巨蛇的 20 节尾甲、母舰的四座船坞、双生黑洞连线、吞噬者争食和镜像星核的复制攻击。
- 黑市提供五种契约，可以拒签。自由航行中击败星域守卫后可以挑选本局遗物，死亡契约提供传说遗物。六种遗物包含一次复生、永久护卫和第三个融合槽。结算记录本局航线、中继、坍缩战绩、打断与新发现。远航图鉴共 45 项，含 9 个成就。

### 节奏和操作

- 开局最近的陨石仍有 12 点质量，后续引导碎岩每块 5 点。前三秒积攒经验，前六次升级最早分别在第 3、4.7、6.4、8.1、9.8、11.5 秒出现，多余经验全部保留。全拿会花掉两级额外经验，须能装下全部装备，不能跳过专属改装或异变。
- 开局编队、巡逻队和常规增援从远处进场，抵近后减速。补充兵力时会计算正在赶来的编队。分裂舰和船坞释放的子机如果出生在近处，半秒内不会造成碰撞伤害。
- 拦截舰预判航向，重舰从侧翼逼近，远程舰在射程内横移。猎手的扇形弹和冲锋在预警出现时锁定方向，可以靠变向躲开。猎手的重弹改为粉色四角星，开启「减少动态效果」也能和普通圆弹区分。
- 永恒饥饿使绞碎伤害翻倍，停用自愈并每秒损失 1.8% 最大完整度。吞噬回复 4%。躲开十字光阵的两道光束获得一层镜盾，优先于护甲抵挡一次攻击，不会叠加。
- 调整窄屏选卡、改装与横屏选路布局。改装显示缺件、武器等级和将被替换的融合。
- 自动画质降至最低档后，若仍持续掉帧，会临时降低 WebGL 层的分辨率。战场预警和界面保持清晰，帧率稳定后恢复。

### 试玩修复

- 结算后回到菜单就能查看新发现。其他窗口收到存档更新时，已打开的远航图鉴也会同步。
- 结算提示标出击败你的守卫、部件或星域陷阱，超时单独提供通关提示。窄屏下的角色追踪任务可自动换行。
- 选新航线或绕行后，上一片星域的落石和十字光阵会消失。仍在追击的首领会继续蓄招。
- 主动技恰好把首领打到半血时，转阶段会保留打断造成的硬直。首领被击败后，它的蓄招预警立即消失。奇点潮汐吸入的普通敌舰在技能持续期间不会撞伤玩家。
- 一次击败多位首领时，后续奖励会排除刚领取的遗物。同类遗物已集齐时，自动跳过空的奖励页。
- 航线提前获得的外环武器也能成为「专精」推荐。首次进化前，偶数级普通选卡会优先推荐已装备的最高等级武器。
- 即使还没解锁形态，战斗栏和航程回顾也会显示已装备的融合。复制战报时会一并带上航线、中继、坍缩战绩、打断、形态、融合、契约和遗物。

### 舰队图鉴与战斗表现

- 在主菜单或暂停画面的「玩法说明」里打开「舰队图鉴」，拖动查看 20 种战场目标和 18 种武器，阅读应对方法和进化说明。图鉴提供旋转滑杆，自动旋转默认关闭。
- 八种星核各有动态表面或光流。舰体采用新模型和随星核位置变化的光照，首领装甲会随蓄力和受损程度变化。Canvas 2D 保留独立的星核立绘和新版舰体。
- 键盘轻点和摇杆快划都能移动一步。按住方向再按反向键时优先转向，松开后恢复原方向。高刷新率下移动更连贯，折跃会截断旧拖尾。
- 轻点方向后立即施放折跃或脉冲星光束，技能会沿刚才的方向释放。技能已经排队时再按空格，仍然可以轻点方向闪避。
- 开火、命中和击破分别表现为炮口反冲、定向火花和装甲碎片。重击、命中装甲和连续击破有不同的音效，连锁电弧的延迟击破与画面对齐。
- 同时引爆的爆裂体共用危险区外轮廓，错时预警仍各自显示。减弱密集命中的闪白，错开伤害数字，把敌弹和关键警示保留在最上层。
- 敌方陨石用带叹号的红圈标出真实伤害范围，内圈倒计时提示落地时间。自己的彗星轰击改用菱形准星。

## 0.9.0 · 星图试玩版 · 2026-12-13

### 局内选路与专长

- 第 7 级在局内选择雷暴、潮汐或掠星，重骰会换掉三系异变，保留按键顺序。下一手普通升级提供同系武器。第 14、24 级仍可拿其他系异变。
- 技能树改为可点选的星图。选路牌展示三系插画、点数变化和实际修复量。点开节点可查看已有配件、所缺条件和本手能点亮它的牌。重骰保留查看位置。
- 武器、被动和异变各加 1 点，3 点解锁被动，5 点增加攻击。首次集齐 5 点和同系异变可修复约 18% 最大完整度，并让猎手扇形弹伤害减半。首条同时拥有 8 点与同系异变的路线觉醒。全拿按卡片顺序结算并预告觉醒路线。
- 奇点档案保留专长等级，每局第 7 级自动启用所选路线的专长。最高等级达到 7 级后首条免费，其余每条 40 DM，同系武器保底延长至两手。达到 14、24 级后可分别花 180、450 DM 购买选路时额外 1 点和同系觉醒伤害提高 25% 的升级。旧纪录和已购专长保留。
- 第 7、14、24 级各用一次普通选卡换取星核异变。六种异变可组合成 20 套三件构筑，重骰优先给出上一手没有的候选。暂停和结算页面都能查看本局选择。
- 首次武器进化前，8 级起的偶数级普通选卡会把已装备的最高等级武器放在首位，标记「专精」或「进化 + 解锁星爆」。重骰和异变不受影响。
- 首次进化送一发星爆，下次成功发动主动技时清除半径 400 内的普通敌弹并造成 105 点基础伤害。之后每击破或吞噬 160 艘敌舰充满一次。技能按钮显示进度，结算页记录释放次数。减少动态效果时只显示范围圈。
- 普通重骰可以预告能激活共鸣的装备，优先补齐两组共鸣。标出的装备一定出现在下一手卡中。无尽深渊 10:00 后，应急进食额外延长 8 秒超频，只剩这一个选项时自动领取。
- 连续攒够 3 次普通升级时，可以用 T 键或「全拿」按钮一次选下当前 3 张牌。重骰后拿到的是新牌，星核异变仍须单独选择。

### 航程、狂潮与星门

- 三条航程都可开启狂潮。常规刷怪速率提高 35%，第 4 潮起附近敌舰目标数提高 25%，增援间隔缩短 20%。普通敌舰耐久增加 25%，首领增加 50%，碎岩和运输舰保持原样。
- 狂潮的首艘精英在 01:00 出现，裂隙速攻为 00:18。每艘额外奖励 2 DM。击破后有 1 秒预警，随后沿八条红线发射敌弹，吞噬能阻止反击。狂潮纪录独立，暗物质与普通航程共用。
- 三条航程各有围猎节奏。标准生存在第 6 至 140 秒安排 8 组侧翼猎手，裂隙速攻第 5 至 47 秒有 11 组，无尽深渊第 6 至 152 秒有 16 组。普通每组 2 艘，狂潮 3 艘，首轮开火间隔 0.54 秒。夹击编队也有猎手。粉色三线锁定预判方向后可以变向躲避，扇形弹每发扣约 18% 最大完整度。开局侧翼冲锋舰同样会提前瞄准。
- 标准生存和无尽深渊在前 146 秒安排 6 次夹击和 11 对冲锋舰，裂隙速攻在前 42 秒安排 4 次夹击和 3 对冲锋舰。第一次夹击在第 9 秒出现，速攻为第 7 秒。两条红线提前 1.35 秒锁定。后续夹击收窄角度，第二对起两舰的冲锋准备时间相差 0.9 秒。
- 标准生存和无尽深渊在 00:45 至 03:00 之间从 4 级开始补入侦察舰。每 2.4 秒最多 7 艘，附近 320 单位内已有 12 艘或前方有 8 艘就停止补充。从 7 级起，完整度高于一半时改为每秒最多 4 艘，附近达到 8 艘就停。这项增援不影响裂隙速攻，也不会改变首领登场时间。
- 第 4 至第 10 潮清场够快时，每次增援会从侧翼额外补入最多 3、7、12、16、20、24、28 艘轻型僚机。每艘携带 1 点质量，受附近敌舰数量和全场上限约束。
- 星门接力要求在 12 秒内依次穿过三道金色星门，奖励 1 次重骰和 5 秒 2.4 倍超频。标准生存与无尽深渊从 00:22 开始，裂隙速攻从 00:15 开始。无尽深渊在 11:26 后每隔 105 秒再出现一组，避开悬赏与异常信标。

### 实战与预警

- 可索敌的攻击优先选择敌舰，正在冲锋、蓄力冲锋或准备开火的敌人优先级提高。追踪弹失去目标时会在剩余射程内重新锁定。原本优先锁定首领和精英的技能保留该偏好。
- 脉冲星双束沿途截弹，并提供 0.65 秒无敌。磁星过载会清除 155 范围内的普通敌弹，让 310 范围内的射手至少 1.5 秒后才能再次开火。中子星星震半径由 180 提高至 210，清弹并吸引微粒 1.25 秒，直接击毁至少 4 艘敌舰修复 6 点。
- 远程舰开火前有 0.45 秒的粉红光圈提示。离开射程会打断蓄力，重新接近时不会立即开火。
- 近处的幽影会在现形前 0.55 秒亮起紫圈和叹号。远程舰、幽影、寄生者和爆裂体的预警显示在星爆与友方火力上方。修复幽影在碰撞边缘现形时可能立即扣血的问题，现形后一律留出 0.15 秒反应时间。幽影造成的致命撞击有单独的躲避提示。
- 脉冲星的虚线标出双束的实际射程。虫洞用菱形预告折跃落点，靠墙时按边界修正，完全受阻时显示叉号。提前按下技能键时，提示保留已锁定的方向。
- 修复已在超频时使用双子星技能或拾取超频信标会损失部分时长的问题。现在所有来源的超频时间都会累加，倍率保持 2.4 倍。
- 夹击时，红色准星跟随核心的实际大小和炮火位置。两道都躲开可延长 2 秒超频，挡伤不算闪避。修正了炮火刚发射时可能误伤发射点后方的问题。
- 裂隙速攻首领首次弹幕从登场后 5 秒提前至 3.6 秒，仍有 1.2 秒蓄力预警。蓄力时登场横幅让位给夹击等警报。白矮星蓄力和冲击波扩散时，相向的青色箭头标出两处安全缺口。
- 弹体按飞行路径依次判定命中，穿透弹先打中近处的目标。冲锋和白矮星冲击波的末段与预警范围对齐。幽影生成时立即遵循相位规则。
- 磁暴过载和质量虹吸能吸引远处的微粒。白洞贴墙释放排斥时也能甩开寄生者。奇点潮汐的说明修正为 1.2 秒内造成 2.1 倍绞碎伤害。坍缩耀斑、磁牵雷网和轨道轰炸矩阵的说明也已对齐实际效果。

### 界面、操作与存档

- 主菜单为八种星核换上独立的技能图标，突出当前星核、属性、航程和狂潮开关。升级时可展开星图，收起后仍能对照三条路线的进度选牌。
- 支持主键盘和小键盘选卡，修复部分浏览器中空格、P、R 等快捷键失效或重复触发的问题。按住方向键选卡后可接着移动，松键或切出窗口即清除输入。
- 选卡显示武器实际弹数、目标上限、半径、布雷上限或基础射速。连续选卡和重骰直接显示新牌。核心上方的冷却进度随核心变大而外移。暂停时同步剩余冷却、清除预按，并显示技能说明。无尽深渊满 10 分钟后，进度条改为追踪下一次事件。
- 结算页把重试、复制战报和奇点档案移到奖励下方。结算弹窗获得焦点时可按回车沿用星核、航程和难度再来一局。
- 失败结算标明致命一击并给出躲法，区分撞击、冲锋、普通敌弹、反射弹、精英反击、舰队夹击、陨石、爆裂体自爆和两种首领弹幕。
- 密集吞噬时优先保留技能和升级提示音，连吞音高跟随这一帧的最高连击。恢复游戏时保留已排好的节拍。连续按两次 M 会恢复此前的音乐和音效开关。
- 优化密集战斗判定和屏幕外绘制。菜单星空限为每秒 30 帧，打开弹窗后暂停重绘。WebGL 编译期间和失效时改用 Canvas 2D，缩小闲置画布。
- 修复部分浏览器存档等待不结束的问题。其他标签页消费暗物质后，已打开的档案会同步余额和等级，并保留滚动位置。用键盘购买后，若还能继续购买，焦点会留在当前强化上。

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

### 1.0.0 · Frontier Voyage Demo · 2026-12-16

**First flight**　Choose **Start → Campaign → Amber Belt**. Swallow three rich ore rocks and dodge the falling debris. The Gear Serpent arrives 44 seconds in. Cast on the gold reticle to interrupt it and finish the fight before the 80-second deadline. Try a quick build in Rift Blitz or develop a full set of fusions in Survival or Endless.

**Try a new build**　Fly Pulsar. Upgrade Sun Sickle at levels 3 and 6 and take Backcut at 5. Pick Drift at 7 and Slipstream at 8. With four levels between them, the two weapons unlock Return Lane. Retreat along the edge of the swarm, then sidestep to catch the sickles as they cut through the ships on your tail. [Starting gear and unlocks](./README.md#the-eight-stellar-cores) · [Routes and recipes](./README.md#five-sectors-and-fusion-recipes)

**Returning players**　Use the same browser and site to keep your selected core, dark matter, upgrades and records. The game checks past results for eligible unlocks. New challenges must be completed in a single run. The itch.io game, GitHub Pages and offline files store progress separately. Cross-site sync is unavailable.

#### Weapon balance and skill interactions

- Pulsar’s twin sickles hit small targets straight ahead and have more time to catch a retreating pilot. Catch one at least 70 units from launch to block a nearby shot, draw in motes and gain 0.18s of immunity, once per second. Light Run throws its extra sickle behind you. Backcut widens the return hit radius from 8 to 14.
- Wormhole clears shots along the blink path, deals the damage of two current-level shards to each ship crossed and attracts nearby motes for 1.15s on arrival. Shard Storm fires faster, turns faster and reaches 250 units, up from 200. Splinters travel only for the time left after impact.
- Spark Jet and Photon Lance make small aim corrections. Helix Cannon keeps its strands symmetric, raises damage per bolt from 30 to 44 and extends range from 220 to 270. Photon Lance fires faster. Burn trails and Kaleidoscope follow the actual beam.
- When more than 48 area effects overlap in time, the oldest burn trails deal their remaining damage to ships on the line and fade early. Mines, hostile warnings and pending fusion strikes stay intact.
- Chain Minefield arms in 0.28s, down from 0.5s. Trigger radius rises from 40 to 52 and blast radius grows by 26. Chains only detonate nearby armed mines with ships in range. Void Tether deals double damage to elites and bosses and stacks with Severance.
- Inward Tide stops short of contact. Pulled ships cannot deal contact damage for 0.25s. Magnetar’s Long Jump increases the first hit’s reach from 180 to 225. Eclipse triggers at most once per volley. Forbidden Twin respects the cooldown even when only the opposite mount fires. Reverb hits the original area and retains full Event Horizon Harvest drops. Bloom can no longer undo a lethal hit.
- Supernova Rain now lands all three comets on a crowded field. Sunfall waits a full 0.4s after the seed explodes. Super Collapse bolts share the 256-projectile limit.

#### Starting gear and in-flight retrofits

- All eight pilots start with distinct gear. Pulsar can sidestep to catch a returning sickle for brief immunity. Quasar banks mass for a larger corona and spends it to absorb half a regular bullet hit. Wormhole aims its shard fan, reloads on blink and gains longer immunity for crossing a ship. Binary chills foes for a stronger beam. Neutron Star sweeps incoming shots with Bastion. [Compare all eight loadouts](./docs/frontier-cores.png)
- Levels 3 and 6 favor starter upgrades. At level 5, choose one of three retrofits unique to your pilot, 24 in all. They last one flight and take no weapon slots. The HUD tracks Full Belly, Light Run and Capacitor.
- Bind a path at level 7 for an early Starpost, Gravity Seed or Slipstream offer at 8. Select the weapon in the path preview to open **Skill trees → Arsenal** for evolutions, resonances and fusion partners.
- All 18 weapons have evolutions. Choose six of 12 inner weapons and three of six outer weapons. Nine new resonances join five new fusions including Solar Rampart, Return Lane, Sunfall, Convergence and Frostwatch.
- Pin a pair in **Forms & fusions** during a draft or pause. The reroll button shows the next eligible part or upgrade. Route rewards grant a reroll if a new weapon cannot fit its ring.

#### Home, campaign and progression

- Start a run, unlock characters, preview skill trees, spend stars or open settings from the home screen. New saves start with Singularity and Pulsar. Existing saves keep the equipped core, unlocked roster, stars, ranks and records.
- Each of the six unlock challenges now takes a single run. Destroy eight ships with one collapse for White Hole or clear a relay without damage for Wormhole. Break all four docks and finish the carrier at 80% hull or higher for Neutron Star. Interrupt a phase-two guardian and defeat it within six seconds for Magnetar. Equip two fusions and evolve a weapon for Binary. Defeat a Death Pact boss and a regular sector guardian for Quasar.
- Track one challenge in Characters. Follow progress in flight, pause for tips and check the results screen for your best attempt, missed requirements and advice for the next run. Untracked challenges count too. Tracking Quasar guarantees a Death Pact offer at the first market.
- Five campaign stages have time limits of 80, 95, 110, 125 and 145 seconds. Earn up to three stars per stage and first-clear bonuses of 15, 25, 35, 50 and 75 DM. Earn the hull and challenge stars on separate victories. Each stage tracks its fastest clear independently of free flight.
- Try combinations in Skill trees. Bind a primary at 7, specialize for cooldown reduction or pair two skills at 14, then add Thunderfall, Star tide or Star step at 24. Each core has 24 route sequences. Drafts preview each effect and the HUD tracks your finisher. Copied reports include your skill combination, finisher activations and equipped seal.
- [Mastery seals](./README.md#mastery-seals) add three trials per character. Share one earned seal with any core. It activates after your level 7 pick. Choose a pilot from the trials screen. Check progress in pause and equip from results. Previous unlocks and upgrades carry over.
- Ship trails, elite explosions and blast afterglows now draw in batches. Merging drops takes less work when the mote pool is full. Large clears pause for less time and a rim highlights your hitbox. In dense minefields, distant outlines fade while nearby warnings and every countdown remain visible.
- Fixed a case where pausing and quitting immediately after the active skill defeated the last guardian could cost you the victory rewards.
- Survey, Survival and Assault now offer 18 talents in nine pairs. Choose one per pair. Switch or refund for free between runs. [Campaign goals and talent values](./README.md#campaign-and-talents)
- Follow the third star in flight. Devour three rich ore rocks in Amber Belt or dodge four complete beam grids in Prism Rift.
- The title screen now looks out from a pixel art observatory. The roster shows progress toward your next unlock. Preview each stage, guardian and star goal before launching. In landscape on phones, Launch sits below the stage list. Select a skill to see its effects.
- Regular upgrades appear in rows. The draft, equipment bar and recap share 37 item icons. Use the arrow keys and Enter to navigate menus and pick an upgrade, or keep using the number keys, R to reroll and T to take all.
- Results now show rewards, Run Again and the campaign stage selector above the detailed stats. Scroll down to review your records and equipment.

#### Decisions in flight

- Preview your first two sectors in Free flight. On phones, the preview sits below the mode and launch buttons. Choose a course at 00:32 in Survival and Endless, or 00:14 in Rift Blitz. Each route grants gear and biases the next four regular drafts toward a fusion. Press 3 to bypass.
- Removed the experimental Shift slingshot, grabs, throws, touch button and associated tasks from the playtest. Nearby targets still feed the core automatically. Use your active skill on the gold reticle to interrupt the nearest casting guardian and stagger it for 1.1 seconds. Gravitic Compass sends four homing shards on every cast.
- First Strike and Thread the Needle replace the two related playtest badges. Previously earned slots stay lit.
- Devour marked prey to develop five forms at 3, 15 and 45 samples. Each of the ten fusions needs both weapons at a combined level of four. Switch forms or refit fusions during a draft or pause.
- The Amber Belt, Fleet Graveyard, Binary Drift, Crimson Nest and Prism Rift each have a two-phase guardian. Strip the Serpent's 20 plates, break four carrier docks, escape the twin beam, deny the Ravager a meal or dodge copies of your own weapons.
- Accept or decline five possible black-market contracts. Free flight guardians offer run-specific relics, including legendary rewards from Death Pact. The six relics include a one-time revival, permanent escorts and a third fusion slot. Results track routes, relays, collapse kills, interrupts and discoveries. The logbook holds 45 entries including nine badges.

#### Pacing and controls

- The first rock still grants 12 mass. Each following rock in the opening trail yields five. The first six picks become available at 3, 4.7, 6.4, 8.1, 9.8 and 11.5 seconds. All excess XP carries over. Take All spends two extra levels, requires room for every item and cannot skip a retrofit or mutation.
- Wings, patrols and reinforcements approach from a distance, then brake. Incoming formations count toward local limits. Ships launched at close range from splitters or carrier docks have a half-second contact grace period.
- Interceptors predict your course, heavy ships flank and ranged ships strafe. Hunters lock their fans and charges when the warnings appear. Change direction to dodge. Pink, four-pointed shots stand out from ordinary round projectiles even with motion trails disabled.
- Insatiable doubles shred, disables regeneration and drains 1.8% of max hull each second. Each devour repairs 4%. Dodge both beams of the crossing grid to bank one Prism Ward. It blocks a hit before Shell and does not stack.
- Small screens get a tighter draft, a refit panel that scrolls into view and more room to bypass a sector in landscape. Refits list missing weapons, current levels and which fusion will be replaced.
- If frames still stall at the lowest automatic detail level, only the WebGL layer temporarily renders at a lower resolution. Warnings and the HUD stay sharp. Full resolution returns when the frame rate recovers.

#### Playtest fixes

- New discoveries appear in the logbook as soon as you return to the menu. An open logbook in another tab also updates when it receives the save.
- The results screen names the guardian, part or sector hazard behind the final hit. Timeouts show a stage tip. Tracked objectives wrap on narrow character screens.
- Choosing a route or bypassing a sector clears falling debris and beam grids from the previous sector. Guardians still in pursuit keep their attacks.
- An interrupt that takes a guardian to half health keeps it staggered through the phase change. Defeated guardians immediately lose their markers. Regular ships pulled by Tidal Surge cannot deal contact damage until the skill expires.
- If one volley defeats several guardians, the next reward excludes any relic you just took. Collecting every relic in a tier skips empty reward screens.
- Outer-ring weapons earned early from sectors now qualify for Focus. Until your first evolution, regular even-level drafts favor your highest-level equipped weapon.
- Equipped fusions now appear on the HUD and in the flight log even before you unlock a form. Copied summaries include your route, relays, collapse kills, interrupts, form, fusions, contracts and relics.

#### Fleet guide and combat feedback

- Open **How to Play → Fleet guide** from the menu or pause screen to inspect 20 battlefield targets and 18 weapons. Drag to change the view or use the rotation slider. Each entry includes tactics or evolution details. Auto-rotation is off by default.
- Each of the eight stellar cores has its own animated surface or light pattern. New ship models catch light from the core. Boss armor reacts to windup and damage. Canvas 2D keeps the illustrated cores and uses the new ships.
- Quick key taps and stick flicks register for one step. When opposite keys overlap, the last key pressed wins until released. Fine movement and turns are smoother on high-refresh displays. Blinks cut the old trail.
- Tap a direction just before casting to aim a blink or Pulsar beam. Pressing Space again while a skill is queued still lets you tap to dodge.
- Mounts recoil from the launch point, impacts throw directional sparks, and broken armor separates into pieces. Heavy hits, armored targets and multi-kills have distinct sounds. Delayed arc kills play their sound when the bolt lands.
- Simultaneous Volatile explosions share a danger outline. Staggered blasts keep their own warnings. Softer flashes and fewer overlapping numbers keep incoming fire and important warnings visible.
- A red circle with an exclamation point marks the damage radius of incoming meteors. An inner arc counts down to impact. Your own comets use a diamond reticle.

### 0.9.0 · Constellation demo · December 13, 2026

#### Paths and training

- Choose Storm, Tide or Drift at level 7 during the run. Reroll to swap all three mutations while keeping each path on the same key. Your next regular draft offers a matching weapon. You can still take other paths’ mutations at levels 14 and 24.
- Explore nine nodes on an interactive star map. Illustrated path cards preview point gains and actual hull repair. Inspect any node to check owned parts, unmet requirements and which cards unlock it now. Rerolls preserve your place on the map.
- Each weapon, passive or mutation adds one point. Unlock a passive at 3 points and an attack at 5. The first path with 5 points and a matching mutation restores about 18% of max hull once and halves hunter fan damage. Only the first path with 8 points and a matching mutation awakens. Take all resolves in card order and previews the awakening.
- The Archive keeps training ranks. Your level 7 choice activates the matching training for this run. Reach level 7 to claim the first path free. Others cost 40 DM each. Rank I extends matching weapon offers to two regular drafts. At level 14, spend 180 DM to gain an extra point when choosing that path. At level 24, spend 450 DM for 25% more damage from its awakened skill. Existing records and purchased ranks carry over.
- At levels 7, 14 and 24, a core mutation replaces the regular draft. Mix three of six mutations for 20 possible builds. Rerolls favor fresh options. Review your picks in the pause and results screens.
- From level 8 until your first weapon evolution, regular even-level drafts offer your highest-level equipped weapon first. Look for Focus or Evolve + Starburst. Rerolls and mutation drafts are unchanged.
- Your first evolution grants a full Starburst. Your next successful skill cast clears ordinary enemy bullets and deals 105 base damage within 400 units. Destroy or devour 160 ships to recharge. The skill button shows your charge and the results screen counts blasts. Reduced motion keeps only the outer ring.
- A regular reroll can preview a guaranteed item that activates a resonance. Items that unlock two pairs take priority. From 10:00 in Endless, Emergency Feed adds 8 seconds of Overdrive. A lone feed is collected automatically.
- Press T or tap Take all to spend three consecutive regular picks on the three cards on screen. Rerolling first gives you the new hand. Core mutations still require a separate choice.

#### Routes, Overrun and gates

- All three routes now offer Overrun. Regular spawns increase by 35%. From wave 4, the nearby fleet target rises by 25% and reinforcement intervals shrink by 20%. Ordinary ships have 25% more health and bosses have 50% more. Asteroids and couriers keep their usual health.
- In Overrun, the first elite arrives at 01:00 or 00:18 in Rift Blitz. Each elite grants 2 extra DM. A destroyed elite warns for 1 second before firing along eight red lines. Devour it to prevent the volley. Overrun keeps separate records and shares your Dark Matter.
- Hunter squads now flank you 8 times from 6–140s in Survival, 11 times from 5–47s in Rift Blitz and 16 times from 6–152s in Endless. Two gunners arrive per squad, or three in Overrun, with opening shots staggered by 0.54s. Pincers also bring hunters. Change direction after the three pink lines lock. A fan shot costs about 18% of max hull. Early flanking Chargers also lead your movement.
- Survival and Endless now open with 6 pincers and 11 pairs of Chargers over 146 seconds. Rift Blitz sends 4 pincers and 3 pairs over 42 seconds. The first pincer arrives at 9 seconds, or 7 in Rift Blitz. Both red lanes lock 1.35 seconds before firing. Later pincers use a tighter angle. From the second pair on, the two Chargers start winding up 0.9 seconds apart.
- From 0:45 to 3:00 in Survival and Endless, level 4 pilots can meet up to 7 scouts every 2.4s, capped at 12 ships within 320 units or 8 ahead. At level 7 and above with more than half hull, smaller patrols arrive more often, up to 4 per second and 8 ships nearby. These patrols do not affect Rift Blitz or boss arrival times.
- Fast clears in waves 4 through 10 draw an extra wing from the flank. Its cap rises through 3, 7, 12, 16, 20, 24 and 28 light ships per formation. Each carries 1 mass. Local crowding and the total ship limit both restrict reinforcements.
- Gate Relay offers a reroll and 5 seconds of 2.4× Overdrive for crossing three gold gates in order within 12 seconds. The first relay starts at 00:22 in Survival and Endless, or 00:15 in Rift Blitz. In Endless, relays repeat every 105 seconds from 11:26, between bounties and anomaly beacons.

#### Combat and warnings

- Targeted attacks favor ships over rocks, giving priority to enemies preparing to fire or charge and those already dashing. Homing shards look for a new target within their remaining range when they lose a lock. Boss and elite priority still takes precedence where applicable.
- Pulsar intercepts shots along both beams and gains 0.65s of immunity. Magnetar clears shots within 155 units and delays gunners within 310 units for at least 1.5s. Neutron Star’s quake radius increased from 180 to 210. It clears nearby shots, attracts motes for 1.25s and repairs 6 hull for at least 4 direct ship kills.
- A pink ring gives 0.45 seconds of warning before a ranged ship fires. Leaving its range resets the warning so it cannot fire immediately when you return.
- Nearby Wraiths show a purple ring and an exclamation mark 0.55 seconds before reappearing. Wraith, gunner, Leech and Volatile warnings stay above Starburst and friendly fire. Wraiths now give you 0.15 seconds to react after reappearing, even if they cross the edge of your core on that same frame. A fatal Wraith hit has its own dodge tip.
- Pulsar’s dashed lines show the reach of both beams. Wormhole marks the landing point with a diamond, adjusts it near walls and shows an X when blocked. Both previews follow a queued cast’s direction.
- Casting Binary’s skill or collecting an Overdrive beacon now grants its full duration even during Overdrive. All sources extend the timer and keep the multiplier at 2.4×.
- A red sight tracks your core’s actual size and the incoming pincer shots. Dodge both for 2 seconds of Overdrive. Blocking a hit does not count. Shots can no longer hit behind the emitter at launch.
- Rift Blitz bosses fire their first barrage 3.6 seconds after arrival, down from 5 seconds. The 1.2-second warning stays intact. The entrance banner clears when the attack starts charging so other warnings can appear. Cyan arrows mark both safe gaps as the White Dwarf charges and its shockwave expands.
- Shots check the whole flight path and pierce targets in contact order. Dashes and White Dwarf shockwaves stop at their indicated reach. Wraiths respect their phase from the instant they spawn.
- Flux Overload and Siphon attract distant motes. White Hole can shake off leeches against a wall. Tidal Surge now correctly describes its 2.1× shred multiplier for 1.2 seconds. The descriptions for Super Collapse, Gravity Minefield and Orbital Matrix now match their effects.

#### Interface, controls and saves

- Each of the eight cores has a distinct skill icon. The main menu highlights the selected core, its stats, the route and the Overrun switch. Collapse the star map during a draft to compare all three paths above your cards.
- Draft with the number row or keypad. Space, P and R work on more keyboards and ignore held-key repeats. Hold a direction through a draft to keep moving afterward. Releasing the key or leaving the window clears movement.
- Weapon cards show shot counts, target limits, radius, mine capacity or base fire rate. Chained drafts and rerolls reveal cards immediately. The cooldown arc moves outward as the core grows. Pausing clears queued casts and shows the skill description and remaining cooldown. After ten minutes of Endless, the progress bar tracks the next event.
- Retry, Copy summary and Archive now sit below the rewards. Press Enter with the results dialog focused to play the same core, route and difficulty again.
- A defeat now shows the final hit and a tip for avoiding it. The game distinguishes collisions, charges, normal shots, reflections, elite volleys, pincers, meteors, Volatile blasts and both boss barrages.
- Dense swarms leave room for skill and level cues. The highest chain in each frame sets the swallow pitch. Resuming preserves queued beats. Pressing M twice restores the previous mix.
- Reduced work for dense combat and offscreen effects. Menu stars redraw at up to 30 fps and stop behind dialogs. Canvas 2D keeps the game running while WebGL loads or recovers, with a smaller idle surface.
- Fixed stalled saves in some browsers. The Archive updates balances and ranks after purchases in another tab and preserves the scroll position. Keyboard focus stays on the upgrade after purchase if another rank is affordable.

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
