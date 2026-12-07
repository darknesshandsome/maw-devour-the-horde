/* Complete bilingual localization (ZH / EN) for MAW — Gravity Survival. */
const I18n = (() => {
  'use strict';

  let lang = 'zh';

  const DICT = {
    zh: {
      htmlLang: 'zh-CN',
      pageTitle: 'MAW · 引力生存',
      pageDesc: '选择八种星核之一，在三分钟裂隙、十分钟星潮或无尽深渊中吞噬敌群、引爆引力坍缩、挑战首领。',
      canvasLabel: '黑洞生存游戏战场',
      canvasFallback: '请使用支持 Canvas 的浏览器游玩。',
      noscript: '此游戏需要启用 JavaScript。',

      subtitle: '引力生存',
      motto: '吞噬敌群 · 引爆坍缩',
      btnGuide: '玩法说明',
      btnArchive: '奇点档案',
      btnMusic: '音乐',
      btnMusicOff: '音乐关',
      btnSfx: '音效',
      btnSfxOff: '音效关',
      ariaMusicOn: '开启背景音乐',
      ariaMusicOff: '关闭背景音乐',
      ariaSfxOn: '开启战斗音效',
      ariaSfxOff: '关闭战斗音效',
      ariaPause: '暂停',
      ariaHud: '战斗状态',
      ariaFlight: '选择航程',
      ariaLoadout: '吸积盘装备',
      ariaPassives: '被动强化',
      ariaChain: '连吞进度',
      ariaCloseArchive: '关闭档案',
      ariaCloseGuide: '关闭说明',
      ariaLang: '切换语言',

      sectionCores: '星核编组',
      metricMass: '初始质量',
      metricSpeed: '移动速度',
      metricPull: '引力半径',
      metricRpm: '吸积盘速',
      activeCooldown: '冷却 {n} 秒',
      launch: '开始吞噬',
      bestPrefix: '最佳 {t}',
      noRecord: '未记录',
      archiveUpgradeReady: '{n} DM · 可强化',
      archiveDm: '{n} DM',

      hintMoveKey: 'WASD / 方向键',
      hintMove: '移动',
      hintActiveKey: '空格',
      hintActive: '主动技',
      hintDraftKey: '1–3 / R',
      hintDraft: '强化 / 重骰',
      hintPauseKey: 'P',
      hintPause: '暂停',
      hintMuteKey: 'M',
      hintMute: '静音',
      hintTouch: '拖动屏幕移动 · 轻触卡片强化',

      hudHull: '核心完整度',
      hudMass: '质量',
      hudChain: '连吞',
      hudBurst: '引爆',
      hudKills: '击破',
      hudDisk: '吸积盘',
      hudInner: '内环',
      hudOuter: '外环',
      hudPassives: '被动强化',
      hudBossTag: '首领',
      bossKnight: '脉冲骑士',
      bossDwarf: '白矮星',
      milestoneKnight: '脉冲骑士',
      milestoneOuter: '外环解锁',
      milestoneDwarf: '白矮星',
      waveFinite: '{mode} · 第 {w} / 10 潮',
      waveEndless: '{mode} · 第 {w} 潮',
      intentDwarfNova: '新星冲击 · 穿过青色缺口',
      intentKnightRing: '环形弹幕 · 错开射线',
      intentDwarfSlam: '引力猛击 · 撤出红圈',
      intentKnightDash: '冲锋锁定 · 横向规避',

      guideBountyTarget: '击破标记运输舰 · {dm} DM · {s}s',
      guideBountyBeacon: '飞入青色信标接悬赏 · {dm} DM · {s}s',
      guideAnomaly: '星域出现引力奇观 · 沿菱形箭头飞入获取强力增益 · {s}s',
      guideCollapse: '引 力 坍 缩',
      guideStartTouch: '拖动屏幕移动 · 靠近金色碎岩卷入引力圈进食',
      guideStartKey: 'WASD / 方向键移动 · 靠近金色碎岩卷入引力圈进食',
      guideActiveTouch: '轻触右下角发动「{name}」',
      guideActiveKey: '按空格键发动星核主动技「{name}」',
      guideChainTip: '3.2 秒内连吞 6 个目标可引爆「引力坍缩」并清除附近敌弹',
      guideFirstRun: '吸积盘武器会自动开火，靠近吸收金色微粒即可升级强化',

      buffOverdrive: '超频吸积',
      buffSiphon: '质量虹吸',
      buffFrenzy: '奇点狂潮',
      buffMagnet: '磁暴磁吸',
      buffShred: '视界绞碎',
      buffSpeed: '极轴加速',

      volleyText: '瞬灭 ×{n}',
      bannerSwarmTitle: '蜂群涌动',
      bannerSwarmSub: '敌群正在集结',
      bannerPincerTitle: '两翼夹击',
      bannerPincerSub: '离开两条红色炮线',
      bannerOuterTitle: '外环已解锁',
      bannerOuterSub: '升级时可获得外环武器',
      bannerShrinkTitle: '星域坍缩',
      bannerShrinkSub: '边界开始向内收拢',
      bannerKnightSub: '跃迁信号 · 首领接近',
      bannerDwarfSub: '引力异常 · 最终首领',
      bannerDwarfEndlessSub: '引力异常 · 深渊先驱',
      bannerEndlessBossTitle: '深渊首领潮',
      bannerEndlessBossSub: '无尽增压 · 强敌降临',
      bannerEscortTitle: '护航舰队入场',
      bannerEscortSub: '追击青色标记的运输舰',
      bannerCourierEscapedTitle: '运输舰已跃迁',
      bannerCourierEscapedSub: '悬赏结束',
      bannerBountyWinTitle: '悬赏 +{dm} DM',
      bannerBountyWinSub: '回收场启动 · 吸附周围微粒',
      bannerBossDownTitle: '首领已吞没 · 重骰 +1',
      bannerSynergyTitle: '星轨共鸣 · {name}',
      bannerOverdriveTitle: '超频吸积 · 9 秒',
      bannerOverdriveSub: '全武器射速与吸积盘转速飙升至 2.4 倍',
      bannerSiphonTitle: '质量虹吸 · 9 秒',
      bannerSiphonSub: '全场微粒吸附 · 吞噬质量 +40%',
      bannerFrenzyTitle: '奇点狂潮 · 10 秒',
      bannerFrenzySub: '仅需连吞 3 次即可引爆坍缩',

      draftTitle: '吸积强化',
      draftHintTouch: '轻触卡片装备或升级',
      draftHintKey: '按 1 / 2 / 3 选卡 · 按 R 重骰',
      tagEmergency: '应急补给',
      tagPassive: '被动强化',
      tagEvolve: '终极进化',
      tagUpgrade: '升级',
      tagNewWeapon: '新武器',
      statInstant: '立即生效',
      statDps: '每秒伤害 ',
      statDmg: '伤害 ',
      statAwakened: '形态觉醒 · {u}{v}',
      synergyCallout: '+ 激活共鸣 · {name}',
      stripHull: '核心完整度',
      stripMass: '当前质量',
      stripInner: '内环槽位',
      stripOuter: '外环槽位',
      stripLocked: '未解锁',
      rerollLabel: '重骰',
      rerollMaxed: '已全满',
      rerollMaxedTitle: '所有可用强化均已在当前卡池中',
      slotEvolved: '终极进化',

      pauseTitle: '已暂停',
      pauseMass: '质量',
      pauseLevel: '等级',
      pauseKills: '击破',
      pausePull: '引力半径',
      pauseBuild: '当前构筑',
      pauseBuildRes: '当前构筑 · 共鸣 {n}',
      optMusic: '背景音乐',
      optSfx: '战斗音效',
      optShake: '屏幕震动',
      optLang: '界面语言',
      stateOn: '开',
      stateOff: '关',
      btnResume: '继续战斗',
      btnRetire: '结束本局',

      archiveTitle: '奇点档案',
      archiveSubEndless: '{mode} · 10:00 后持续增压并轮番降临深渊首领',
      archiveSubFinite: '{mode} · 白矮星于 {t} 进入星域',
      archiveHeld: '持有暗物质',
      archiveBest: '{mode}最佳',
      archiveBestKills: '单局最高击破',
      archiveMaxed: '已满级',
      archiveCurrent: ' · 当前 {v}',
      archiveNote: '每吞噬 100 质量获得 1 DM，每生存一分钟获得 2 DM，每击破一名首领获得 5 DM，悬赏另计。',

      guideTitle: '新手指南 · 玩法说明',
      guideSub: '掌握专属主动技、星轨共鸣与六连坍缩，穿越终末星潮',
      btnBackPause: '返回暂停',
      btnBackMenu: '返回主界面',
      guideCtrlMove: '移动',
      guideCtrlActive: '星核主动技',
      guideCtrlDraft: '选卡 / 重骰',
      guideCtrlPause: '暂停',
      guideCtrlMute: '静音',
      guideCtrlTouchKey: '触屏',
      guideCtrlTouch: '拖动战场移动',
      guideCards: [
        {
          id: 'swallow', step: '01', title: '引力吞噬与质量', accent: '#e29d48',
          body: '靠近金色碎岩与敌群，将其卷入引力圈绞碎吞噬。吞噬让核心变大、引力更强，但质量会随时间缓慢蒸发，需要持续进食。',
          tip: '金色碎岩可安全直吞 · 敌机撞到核心会扣除完整度'
        },
        {
          id: 'disk', step: '02', title: '星轨共鸣与主动技', accent: '#79c9dc',
          body: '武器自动旋转开火，满级再抽可触发「终极进化」；凑齐指定武器与被动组合还会自动觉醒「星轨共鸣」获得质变特效。每种星核按空格均可施放专属主动技。',
          tip: '升级选卡支持按 R 重骰 · 留心卡片上的「+ 激活共鸣」提示'
        },
        {
          id: 'collapse', step: '03', title: '六连吞引爆坍缩', accent: '#f0cb7f',
          body: '在 3.2 秒间隔内连续吞噬 6 个目标，将蓄满并引爆「引力坍缩」：拉近周围敌群、造成范围重创并清除附近普通敌弹。',
          tip: '核心外圈充能弧满格即引爆，奇点狂潮期间仅需 3 连吞'
        },
        {
          id: 'events', step: '04', title: '奇观、悬赏与双首领', accent: '#6cc9c0',
          body: '横向躲开「两翼夹击」红线；飞入青色信标追击运输舰赚暗物质；拾取紫金「引力奇观」获得超频/虹吸/狂潮强力增益；迎战双首领或挑战无尽深渊。',
          tip: '击破首领额外补充 1 次重骰 · 暗物质可在「奇点档案」永久强化'
        }
      ],
      diagPlusMass: '+质量',
      diagAvoid: '勿直撞',
      diagEvolve: '★ 满级进化',
      diagCollapse6: '6/6 蓄满引爆',
      diagClearOrbs: '清除周围敌弹',
      diagDodgeLane: '红线横移躲避',
      diagBounty: '悬赏',
      diagSafeGap: '穿缺口',

      resultWinTitle: '穿越终末星潮',
      resultRetireTitle: '航行已结束',
      resultLostTitle: '核心已坍缩',
      resultWinBadge: '生存达成',
      resultRetireBadge: '主动撤离',
      resultLostBadge: '任务终结',
      resTime: '生存时间',
      resKills: '击破数量',
      resMass: '吞噬质量',
      resLevel: '最终等级',
      resCollapse: '引力坍缩',
      resBosses: '击破首领',
      resSynergy: '星轨共鸣',
      resVolley: '最高瞬灭',
      newRecord: '新纪录',
      rewardTotal: '本局收获暗物质',
      rewardMass: '吞噬 +{n}',
      rewardTime: '时长 +{n}',
      rewardBoss: '首领 +{n}',
      rewardBounty: '悬赏 +{n}',
      rewardHeld: '当前持有 {n} DM',
      btnRetry: '再次吞噬',
      btnArchiveReady: '奇点档案 · 可强化',

      modes: {
        survival: { name: '标准生存', sub: '完整星潮 · 双首领' },
        rift: { name: '裂隙速攻', sub: '双倍经验 · 快节奏' },
        endless: { name: '无尽深渊', sub: '无限增压 · 深渊' }
      },
      cores: {
        singularity: {
          name: '奇点', role: '均衡',
          detail: '初始质量 100，兼顾移速、引力与续航。',
          activeName: '奇点潮汐', activeDesc: '释放超强引力波将附近敌群与微粒瞬间拖向视界，绞碎翻倍 1.2 秒。'
        },
        pulsar: {
          name: '脉冲星', role: '机动',
          detail: '移速提高 25%，盘速提高 30%，引力半径缩小 20%。',
          activeName: '极轴双束', activeDesc: '沿航向与反方向喷射双道穿透相对论射线，造成高额伤害并短暂加速。'
        },
        quasar: {
          name: '类星体', role: '吞噬',
          detail: '带着 150 质量出发，引力半径扩大 40%，移速降低 25%。',
          activeName: '耀变喷发', activeDesc: '消耗少量质量引爆大范围紫罗兰辐射震波，重创敌群并清除附近敌弹。'
        },
        wormhole: {
          name: '虫洞', role: '折跃',
          detail: '轻巧灵活，擅长瞬移脱险与穿插收割。',
          activeName: '空间折跃', activeDesc: '沿移动方向短距跃迁 120 单位，并获得短暂无敌帧。'
        },
        magnetar: {
          name: '磁星', role: '磁吸',
          detail: '微粒拾取半径扩大 80%，用连锁闪电击破敌群，再从远处收取质量。',
          activeName: '磁暴过载', activeDesc: '释放多段高能连锁雷击，并开启 3 秒全场微粒磁吸。'
        },
        binary: {
          name: '双子星', role: '双持',
          detail: '两门武器在吸积盘两侧开火。初始质量 70，蒸发速率提高 20%。',
          activeName: '潮汐超频', activeDesc: '2.6 秒内吸积盘转速与全武器射速飙升至 2.4 倍。'
        },
        whitehole: {
          name: '白洞', role: '修复',
          detail: '每次引力坍缩恢复 12 点完整度。连续进食可维持防线。',
          activeName: '逆向排斥', activeDesc: '击退周围非首领敌群、清空范围内敌弹，并恢复 8 点完整度与短暂无敌。'
        },
        neutron: {
          name: '中子星', role: '反震',
          detail: '额外获得 25 点完整度。受击反震对附近敌人造成 16 伤害，冷却 1.6 秒。',
          activeName: '铁壳星震', activeDesc: '引爆致密星震重创并强减速附近敌群，完整度上限越高伤害越强。'
        }
      },
      weapons: {
        spark: { name: '火花喷流', evo: '螺旋炮', description: '沿盘面射出高速等离子弹。', evolved: '双股螺旋弹穿透敌群。' },
        shard: { name: '碎晶风暴', evo: '碎片新星', description: '扇形散射的晶片会微微追踪目标。', evolved: '向整圈发射十二枚制导碎片。' },
        lance: { name: '光子长矛', evo: '轨道光矛', description: '沿盘面切线释放穿透光束。', evolved: '高能光矛留下三秒灼烧轨迹。' },
        arc: { name: '等离子电弧', evo: '风暴之冠', description: '闪电在相邻目标间连续跳跃。', evolved: '一道闪电最多串联十个目标。' },
        pulse: { name: '引力脉冲', evo: '视界震击', description: '释放震波，打击并减速周围敌群。', evolved: '大范围震波将幸存者拖向核心。' },
        nova: { name: '新星耀斑', evo: '超新星', description: '向四周释放一整圈灼热星弹。', evolved: '二十枚星弹命中后再次爆炸。' },
        comet: { name: '彗星轰击', evo: '流星群', description: '锁定目标位置，降下延迟范围轰击。', evolved: '一次召来三颗彗星。' },
        tether: { name: '虚空系链', evo: '奇点锁链', description: '持续汲取并减速目标，优先锁定首领。', evolved: '同时连接三个目标。' },
        mine: { name: '暗物质雷', evo: '连锁雷区', description: '在外环轨迹布设感应引爆暗雷。', evolved: '爆炸会引爆附近的暗雷。' }
      },
      passives: {
        horizon: { name: '事件视界', description: '每级扩大 12% 引力半径。' },
        grip: { name: '引力束缚', description: '每级提升 15% 牵引强度。' },
        speed: { name: '暗物质核心', description: '每级提升 8% 移动速度。' },
        shield: { name: '霍金护盾', description: '每级降低 12% 蒸发速率。' },
        rotation: { name: '轨道加速', description: '每级提升 15% 盘速和武器射频。' },
        magnet: { name: '磁吸核心', description: '每级扩大 25% 质量微粒拾取半径。' },
        regen: { name: '吸积再生', description: '每级每秒额外恢复 0.6 点完整度。' },
        efficiency: { name: '质量效率', description: '每级额外获得 10% 吞噬质量。' }
      },
      synergies: {
        ionStorm: { name: '离子风暴', description: '火花喷流命中时有 35% 几率溅射连锁电弧。' },
        crystalWell: { name: '晶簇引力井', description: '每次引力脉冲向外迸射 6 枚追踪碎晶。' },
        scorchHorizon: { name: '焦土视界', description: '光子长矛射程延长 40%，并始终留下灼烧轨迹。' },
        superCollapse: { name: '坍缩耀斑', description: '每次六连吞引力坍缩额外喷射 12 枚灼热星弹。' },
        gravityMine: { name: '磁牵雷网', description: '暗物质雷主动牵引附近敌机，爆炸范围扩大 35%。' },
        meteorMatrix: { name: '轨道轰炸矩阵', description: '彗星轰击冷却缩短 22%，命中额外溅落质量微粒。' }
      },
      emergency: {
        snack: { name: '应急进食', description: '立即补充 40 质量。' },
        repair: { name: '核心修复', description: '立即恢复 30 点完整度。' }
      },
      archive: {
        mass: { name: '原初质量', description: '每级增加 25 初始质量', bonus: r => '+' + (r * 25) + ' 质量' },
        hull: { name: '核心加固', description: '每级增加 25 最大完整度', bonus: r => '+' + (r * 25) + ' 完整度' },
        horizon: { name: '宽广视界', description: '每级扩大 8% 基础引力半径', bonus: r => '+' + (r * 8) + '% 半径' },
        reroll: { name: '命运重骰', description: '每级增加 1 次开局强化重骰', bonus: r => '+' + r + ' 次重骰' }
      }
    },

    en: {
      htmlLang: 'en',
      pageTitle: 'MAW — Gravity Survival',
      pageDesc: 'Pilot one of eight stellar cores. Devour the horde, detonate gravity collapses, and survive Rift Blitz, Survival, or Endless Abyss.',
      canvasLabel: 'Black hole survival battlefield',
      canvasFallback: 'Please use a browser with Canvas support.',
      noscript: 'JavaScript is required to run this game.',

      subtitle: 'GRAVITY SURVIVAL',
      motto: 'DEVOUR · COLLAPSE',
      btnGuide: 'MANUAL',
      btnArchive: 'ARCHIVE',
      btnMusic: 'BGM',
      btnMusicOff: 'BGM OFF',
      btnSfx: 'SFX',
      btnSfxOff: 'SFX OFF',
      ariaMusicOn: 'Enable music',
      ariaMusicOff: 'Mute music',
      ariaSfxOn: 'Enable sound effects',
      ariaSfxOff: 'Mute sound effects',
      ariaPause: 'Pause',
      ariaHud: 'Combat HUD',
      ariaFlight: 'Select flight mode',
      ariaLoadout: 'Accretion disk weapons',
      ariaPassives: 'Passive modules',
      ariaChain: 'Swallow chain progress',
      ariaCloseArchive: 'Close archive',
      ariaCloseGuide: 'Close manual',
      ariaLang: 'Switch language',

      sectionCores: 'STELLAR CORES',
      metricMass: 'BASE MASS',
      metricSpeed: 'THRUST',
      metricPull: 'PULL WELL',
      metricRpm: 'DISK RPM',
      activeCooldown: '{n}s COOLDOWN',
      launch: 'LAUNCH RUN',
      bestPrefix: 'BEST {t}',
      noRecord: '--:--',
      archiveUpgradeReady: '{n} DM · READY',
      archiveDm: '{n} DM',

      hintMoveKey: 'WASD / ARROWS',
      hintMove: 'MOVE',
      hintActiveKey: 'SPACE',
      hintActive: 'ACTIVE',
      hintDraftKey: '1–3 / R',
      hintDraft: 'PICK / REROLL',
      hintPauseKey: 'P',
      hintPause: 'PAUSE',
      hintMuteKey: 'M',
      hintMute: 'MUTE',
      hintTouch: 'DRAG TO MOVE · TAP CARDS TO UPGRADE',

      hudHull: 'HULL',
      hudMass: 'MASS',
      hudChain: 'CHAIN',
      hudBurst: 'BURST',
      hudKills: 'KILLS',
      hudDisk: 'ACCRETION DISK',
      hudInner: 'INNER',
      hudOuter: 'OUTER',
      hudPassives: 'PASSIVES',
      hudBossTag: 'BOSS',
      bossKnight: 'PULSE KNIGHT',
      bossDwarf: 'WHITE DWARF',
      milestoneKnight: 'Pulse Knight',
      milestoneOuter: 'Outer Ring',
      milestoneDwarf: 'White Dwarf',
      waveFinite: '{mode} · WAVE {w} / 10',
      waveEndless: '{mode} · WAVE {w}',
      intentDwarfNova: 'NOVA WAVE · SLIP THROUGH CYAN GAP',
      intentKnightRing: 'RADIAL BARRAGE · WEAVE BEAMS',
      intentDwarfSlam: 'GRAVITY SLAM · EXIT RED ZONE',
      intentKnightDash: 'CHARGE LOCK · STRAFE LATERALLY',

      guideBountyTarget: 'DESTROY MARKED COURIER · {dm} DM · {s}s',
      guideBountyBeacon: 'ENTER CYAN BEACON FOR BOUNTY · {dm} DM · {s}s',
      guideAnomaly: 'ANOMALY DETECTED · FOLLOW DIAMOND MARKER · {s}s',
      guideCollapse: 'C O L L A P S E',
      guideStartTouch: 'DRAG TO STEER · PULL GOLDEN ROCKS INTO YOUR WELL',
      guideStartKey: 'WASD / ARROWS TO STEER · PULL GOLDEN ROCKS TO FEED',
      guideActiveTouch: 'TAP BOTTOM-RIGHT TO FIRE {name}',
      guideActiveKey: 'PRESS SPACE TO TRIGGER {name}',
      guideChainTip: 'SWALLOW 6 TARGETS WITHIN 3.2s TO DETONATE COLLAPSE & CLEAR ORBS',
      guideFirstRun: 'DISK WEAPONS AUTO-FIRE · COLLECT GOLDEN MOTES TO LEVEL UP',

      buffOverdrive: 'OVERDRIVE',
      buffSiphon: 'MASS SIPHON',
      buffFrenzy: 'FRENZY',
      buffMagnet: 'MAG-VACUUM',
      buffShred: 'SHRED ×2',
      buffSpeed: 'THRUST',

      volleyText: 'WIPE ×{n}',
      bannerSwarmTitle: 'SWARM SURGE',
      bannerSwarmSub: 'HOSTILES CONVERGING',
      bannerPincerTitle: 'PINCER ASSAULT',
      bannerPincerSub: 'CLEAR THE RED FIRE LANES',
      bannerOuterTitle: 'OUTER RING ONLINE',
      bannerOuterSub: 'OUTER WEAPONS ADDED TO DRAFT',
      bannerShrinkTitle: 'HORIZON SHRINKING',
      bannerShrinkSub: 'ARENA PERIMETER CLOSING IN',
      bannerKnightSub: 'WARP SIGNATURE · BOSS INBOUND',
      bannerDwarfSub: 'GRAVITY ANOMALY · FINAL BOSS',
      bannerDwarfEndlessSub: 'GRAVITY ANOMALY · ABYSS HERALD',
      bannerEndlessBossTitle: 'ABYSS BOSS WAVE',
      bannerEndlessBossSub: 'DEEP PRESSURE · APEX HOSTILES',
      bannerEscortTitle: 'ESCORT FLEET INBOUND',
      bannerEscortSub: 'HUNT THE MARKED CYAN COURIER',
      bannerCourierEscapedTitle: 'COURIER WARPED OUT',
      bannerCourierEscapedSub: 'BOUNTY EXPIRED',
      bannerBountyWinTitle: 'BOUNTY +{dm} DM',
      bannerBountyWinSub: 'SALVAGE FIELD ACTIVE · VACUUMING MOTES',
      bannerBossDownTitle: 'BOSS DEVOURED · +1 REROLL',
      bannerSynergyTitle: 'RESONANCE · {name}',
      bannerOverdriveTitle: 'OVERDRIVE · 9s',
      bannerOverdriveSub: 'DISK RPM & FIRE RATE BOOSTED TO 2.4×',
      bannerSiphonTitle: 'MASS SIPHON · 9s',
      bannerSiphonSub: 'WIDE MOTE VACUUM · +40% SWALLOWED MASS',
      bannerFrenzyTitle: 'SINGULARITY FRENZY · 10s',
      bannerFrenzySub: 'ONLY 3 CHAIN SWALLOWS NEEDED TO COLLAPSE',

      draftTitle: 'ACCRETION DRAFT',
      draftHintTouch: 'TAP A MODULE TO INSTALL OR UPGRADE',
      draftHintKey: 'PRESS 1 / 2 / 3 TO PICK · R TO REROLL',
      tagEmergency: 'EMERGENCY',
      tagPassive: 'PASSIVE',
      tagEvolve: 'EVOLVED',
      tagUpgrade: 'UPGRADE',
      tagNewWeapon: 'NEW',
      statInstant: 'INSTANT',
      statDps: 'DPS ',
      statDmg: 'DMG ',
      statAwakened: 'AWAKENED · {u}{v}',
      synergyCallout: '+ RESONANCE · {name}',
      stripHull: 'HULL',
      stripMass: 'MASS',
      stripInner: 'INNER',
      stripOuter: 'OUTER',
      stripLocked: 'LOCKED',
      rerollLabel: 'REROLL',
      rerollMaxed: 'MAXED',
      rerollMaxedTitle: 'All available upgrades are already shown',
      slotEvolved: 'EVOLVED',

      pauseTitle: 'PAUSED',
      pauseMass: 'MASS',
      pauseLevel: 'LEVEL',
      pauseKills: 'KILLS',
      pausePull: 'PULL RAD',
      pauseBuild: 'LOADOUT',
      pauseBuildRes: 'LOADOUT · RESONANCE {n}',
      optMusic: 'MUSIC',
      optSfx: 'SFX',
      optShake: 'SHAKE',
      optLang: 'LANGUAGE',
      stateOn: 'ON',
      stateOff: 'OFF',
      btnResume: 'RESUME',
      btnRetire: 'ABORT RUN',

      archiveTitle: 'SINGULARITY ARCHIVE',
      archiveSubEndless: '{mode} · Endless scaling & recurring Abyss bosses past 10:00',
      archiveSubFinite: '{mode} · White Dwarf enters sector at {t}',
      archiveHeld: 'DARK MATTER',
      archiveBest: '{mode} BEST',
      archiveBestKills: 'BEST KILLS',
      archiveMaxed: 'MAXED',
      archiveCurrent: ' · NOW {v}',
      archiveNote: 'Earn 1 DM per 100 mass devoured, 2 DM per minute survived, and 5 DM per boss killed, plus bounties.',

      guideTitle: 'FIELD MANUAL',
      guideSub: 'Master core actives, star resonances, and 6-chain collapses to survive the tide',
      btnBackPause: 'BACK TO PAUSE',
      btnBackMenu: 'MAIN MENU',
      guideCtrlMove: 'Move',
      guideCtrlActive: 'Core Active',
      guideCtrlDraft: 'Pick / Reroll',
      guideCtrlPause: 'Pause',
      guideCtrlMute: 'Mute',
      guideCtrlTouchKey: 'TOUCH',
      guideCtrlTouch: 'Drag field to steer',
      guideCards: [
        {
          id: 'swallow', step: '01', title: 'DEVOUR & MASS', accent: '#e29d48',
          body: 'Pull golden rocks and foes into your gravity well to shred and devour them. Mass grows your core and pull radius, but steadily evaporates—keep feeding.',
          tip: 'Golden rocks are safe to swallow · Enemy hull hits cost integrity'
        },
        {
          id: 'disk', step: '02', title: 'RESONANCE & ACTIVES', accent: '#79c9dc',
          body: 'Orbiting weapons fire automatically and Evolve past max level. Pairing specific weapons & passives unlocks Star Resonances. Every core has a SPACE active skill.',
          tip: 'Press R to reroll drafts · Watch for "+ RESONANCE" banners on cards'
        },
        {
          id: 'collapse', step: '03', title: '6-CHAIN COLLAPSE', accent: '#f0cb7f',
          body: 'Swallow 6 targets within 3.2s intervals to trigger a Gravity Collapse: dragging foes inward, dealing heavy AoE damage, and clearing nearby hostile orbs.',
          tip: 'Perimeter arc fills as you chain · Frenzy lowers the trigger to 3'
        },
        {
          id: 'events', step: '04', title: 'ANOMALIES & BOSSES', accent: '#6cc9c0',
          body: 'Strafe out of red pincer lanes; trigger cyan beacons to hunt bounty couriers for DM; grab violet-gold Anomalies for Overdrive/Siphon/Frenzy buffs.',
          tip: 'Boss kills grant +1 Reroll · Spend Dark Matter in Archive permanently'
        }
      ],
      diagPlusMass: '+MASS',
      diagAvoid: 'AVOID',
      diagEvolve: '★ EVOLVED',
      diagCollapse6: '6/6 COLLAPSE',
      diagClearOrbs: 'CLEARS ORBS',
      diagDodgeLane: 'DODGE LANE',
      diagBounty: 'BOUNTY',
      diagSafeGap: 'SAFE GAP',

      resultWinTitle: 'HORIZON CLEARED',
      resultRetireTitle: 'RUN ABORTED',
      resultLostTitle: 'CORE COLLAPSED',
      resultWinBadge: 'VICTORY',
      resultRetireBadge: 'RETIRED',
      resultLostBadge: 'DESTROYED',
      resTime: 'SURVIVED',
      resKills: 'HOSTILES',
      resMass: 'DEVOURED',
      resLevel: 'LEVEL',
      resCollapse: 'COLLAPSES',
      resBosses: 'BOSSES',
      resSynergy: 'RESONANCES',
      resVolley: 'BEST WIPE',
      newRecord: 'NEW',
      rewardTotal: 'DARK MATTER EARNED',
      rewardMass: 'Mass +{n}',
      rewardTime: 'Time +{n}',
      rewardBoss: 'Boss +{n}',
      rewardBounty: 'Bounty +{n}',
      rewardHeld: 'Bank {n} DM',
      btnRetry: 'RUN AGAIN',
      btnArchiveReady: 'ARCHIVE · READY',

      modes: {
        survival: { name: 'SURVIVAL', sub: '10m · 2 Bosses' },
        rift: { name: 'RIFT BLITZ', sub: '2× XP · Fast' },
        endless: { name: 'ENDLESS', sub: 'No Limit' }
      },
      cores: {
        singularity: {
          name: 'Singularity', role: 'BALANCED',
          detail: 'Starts with 100 mass. Balanced thrust, gravity well, and sustain.',
          activeName: 'Tidal Surge', activeDesc: 'Yanks nearby foes & motes toward the horizon, doubling shred for 1.2s.'
        },
        pulsar: {
          name: 'Pulsar', role: 'AGILE',
          detail: '+25% thrust, +30% disk RPM, and -20% gravity pull radius.',
          activeName: 'Polar Jets', activeDesc: 'Fires twin piercing relativistic beams fore & aft, granting a speed burst.'
        },
        quasar: {
          name: 'Quasar', role: 'DEVOURER',
          detail: 'Starts at 150 mass with +40% pull radius, -25% thrust, +10% evaporation.',
          activeName: 'Blazar Nova', activeDesc: 'Burns a sliver of mass to detonate a wide blast and clear enemy orbs.'
        },
        wormhole: {
          name: 'Wormhole', role: 'BLINK',
          detail: 'Nimble chassis built for instant phase-blinks and flanking runs.',
          activeName: 'Phase Blink', activeDesc: 'Warps 120 units along your heading with brief invulnerability frames.'
        },
        magnetar: {
          name: 'Magnetar', role: 'MAGNET',
          detail: '+80% mote pickup range. Shred packs with chain lightning, then vacuum drops.',
          activeName: 'Flux Overload', activeDesc: 'Strikes up to 8 chained targets and triggers a 3s wide-range mote vacuum.'
        },
        binary: {
          name: 'Binary', role: 'TWIN-DISK',
          detail: 'Dual starter weapons on opposing mounts. Starts at 70 mass, +20% evaporation.',
          activeName: 'Tidal Overdrive', activeDesc: 'Boosts disk RPM and all weapon fire rates to 2.4× for 2.6s.'
        },
        whitehole: {
          name: 'White Hole', role: 'REPAIR',
          detail: 'Restores 12 hull integrity on every Gravity Collapse. Feed to endure.',
          activeName: 'Repulsion Wave', activeDesc: 'Knocks back foes, clears enemy orbs, repairs 8 hull, and grants brief immunity.'
        },
        neutron: {
          name: 'Neutron Star', role: 'BULWARK',
          detail: '+25 max hull. Retaliates with a 16-damage shockwave when hit (1.6s CD).',
          activeName: 'Crust Quake', activeDesc: 'Crushes and slows nearby foes; damage scales with your max hull.'
        }
      },
      weapons: {
        spark: { name: 'Spark Jet', evo: 'Helix Cannon', description: 'Fires rapid plasma bolts along the disk.', evolved: 'Twin piercing helix streams.' },
        shard: { name: 'Shard Storm', evo: 'Shrapnel Nova', description: 'Fanned crystalline shards that gently home.', evolved: 'Fires 12 homing shards in a full ring.' },
        lance: { name: 'Photon Lance', evo: 'Orbital Lance', description: 'Piercing tangential beam along the disk.', evolved: 'Leaves a 3s searing burn line.' },
        arc: { name: 'Plasma Arc', evo: 'Storm Crown', description: 'Chain lightning leaping between foes.', evolved: 'Arcs across up to 10 targets.' },
        pulse: { name: 'Graviton Pulse', evo: 'Horizon Quake', description: 'Shockwave damaging and slowing foes.', evolved: 'Huge pulse drags survivors inward.' },
        nova: { name: 'Nova Flare', evo: 'Supernova', description: 'Radiates a ring of searing star bolts.', evolved: '20 bolts that detonate on impact.' },
        comet: { name: 'Comet', evo: 'Meteor Shower', description: 'Locks a hostile for delayed AoE impact.', evolved: 'Calls down 3 comets per volley.' },
        tether: { name: 'Void Tether', evo: 'Singularity Chains', description: 'Drains and slows targets, prioritizing bosses.', evolved: 'Links up to 3 targets simultaneously.' },
        mine: { name: 'Dark Mines', evo: 'Chain Minefield', description: 'Deploys proximity mines along the outer ring.', evolved: 'Detonations trigger nearby mines.' }
      },
      passives: {
        horizon: { name: 'Event Horizon', description: '+12% gravity pull radius per rank.' },
        grip: { name: 'Gravitational Grip', description: '+15% inward pull force per rank.' },
        speed: { name: 'Dark Core', description: '+8% movement speed per rank.' },
        shield: { name: 'Hawking Shield', description: '-12% mass evaporation rate per rank.' },
        rotation: { name: 'Orbital Velocity', description: '+15% disk spin & weapon fire rate per rank.' },
        magnet: { name: 'Magnetism', description: '+25% mote pickup radius per rank.' },
        regen: { name: 'Accretion Regen', description: '+0.6 hull repair per second per rank.' },
        efficiency: { name: 'Mass Efficiency', description: '+10% mass gained on swallow per rank.' }
      },
      synergies: {
        ionStorm: { name: 'Ion Storm', description: 'Spark Jet hits have a 35% chance to arc chain lightning.' },
        crystalWell: { name: 'Crystal Well', description: 'Every Graviton Pulse unleashes 6 homing crystal shards.' },
        scorchHorizon: { name: 'Scorch Horizon', description: 'Photon Lance gains +40% range and always leaves burn trails.' },
        superCollapse: { name: 'Super Collapse', description: 'Gravity Collapse fires 12 scorching Nova bolts outward.' },
        gravityMine: { name: 'Gravity Minefield', description: 'Dark Mines pull nearby foes inward with +35% blast radius.' },
        meteorMatrix: { name: 'Orbital Matrix', description: 'Comet cooldown -22% and impacts scatter extra mass motes.' }
      },
      emergency: {
        snack: { name: 'Emergency Feed', description: 'Instantly restore 40 mass.' },
        repair: { name: 'Hull Patch', description: 'Instantly repair 30 hull integrity.' }
      },
      archive: {
        mass: { name: 'Primordial Mass', description: '+25 starting mass per rank', bonus: r => '+' + (r * 25) + ' Mass' },
        hull: { name: 'Core Plating', description: '+25 max hull integrity per rank', bonus: r => '+' + (r * 25) + ' Hull' },
        horizon: { name: 'Wide Horizon', description: '+8% base pull radius per rank', bonus: r => '+' + (r * 8) + '% Radius' },
        reroll: { name: 'Fate Reroll', description: '+1 starting draft reroll per rank', bonus: r => '+' + r + ' Reroll' }
      }
    }
  };

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'zh';
    return lang;
  }
  function getLang() { return lang; }
  function pack() { return DICT[lang] || DICT.zh; }

  function t(key, vars) {
    let val = pack()[key];
    if (val === undefined) val = DICT.zh[key] ?? key;
    if (typeof val !== 'string' || !vars) return val;
    return val.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
  }

  return {
    setLang,
    getLang,
    t,
    mode: id => pack().modes[id] || DICT.zh.modes[id],
    core: id => pack().cores[id] || DICT.zh.cores[id],
    weapon: id => pack().weapons[id] || DICT.zh.weapons[id],
    passive: id => pack().passives[id] || DICT.zh.passives[id],
    synergy: id => pack().synergies[id] || DICT.zh.synergies[id],
    emergency: id => pack().emergency[id] || DICT.zh.emergency[id],
    archive: id => pack().archive[id] || DICT.zh.archive[id]
  };
})();
if (typeof module !== 'undefined') module.exports = I18n;
