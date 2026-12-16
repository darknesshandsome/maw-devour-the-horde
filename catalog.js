/* All distances are world pixels and all times are seconds. */
const Catalog = (() => {
  // Keep in step with package.json and the ?v= tags in index.html.
  const version = '1.0.0';
  const modes = {
    survival: { name:'标准生存', duration:600, xp:1, bossHealth:1 },
    rift: { name:'裂隙速攻', duration:180, xp:2, bossHealth:.55 },
    endless: { name:'无尽深渊', duration:Infinity, xp:1.35, bossHealth:1, endless:true }
  };
  const cores = {
    singularity: {
      name:'奇点', en:'Singularity', role:'均衡', color:'#ffbf66', mass:100, speed:1, pull:1, rotation:1, evaporation:1, starters:['spark'], mods:['cinder','flank','feast'],
      detail:'初始质量 100，兼顾移速、引力与续航。',
      active:{ name:'奇点潮汐', cd:6, desc:'吸入附近敌人和微粒，绞碎伤害提升至 2.1 倍，持续 1.2 秒。' }
    },
    pulsar: {
      name:'脉冲星', en:'Pulsar', role:'机动', color:'#78dfff', mass:80, speed:1.25, pull:.8, rotation:1.3, evaporation:1, starters:['sickle'], mods:['forked','returning','runner'],
      detail:'移速提高 25%，盘速提高 30%，引力半径缩小 20%。',
      active:{ name:'极轴双束', cd:5, reach:350, desc:'沿虚线向两侧各发射 350 单位穿透光束，拦截沿途敌弹。短暂加速并无敌 0.65 秒。' }
    },
    quasar: {
      name:'类星体', en:'Quasar', role:'吞噬', color:'#d5a1ff', mass:150, speed:.75, pull:1.4, rotation:1, evaporation:1.1, starters:['corona'], mods:['redshift','eddy','prominence'],
      detail:'带着 150 质量出发，引力半径扩大 40%，移速降低 25%。',
      active:{ name:'耀变喷发', cd:7, desc:'消耗最多 14 点质量，引爆大范围震波，重创敌群并清除附近敌弹。' }
    },
    wormhole: {
      name:'虫洞', en:'Wormhole', role:'折跃', color:'#66f0dc', mass:90, speed:1.05, pull:.85, rotation:1, evaporation:1, starters:['shard'], mods:['gateway','barbs','splinters'],
      detail:'轻巧灵活，擅长瞬移脱险与穿插收割。',
      active:{ name:'空间折跃', cd:3, desc:'折跃最远 120，沿途清弹。穿过敌舰造成两枚碎晶的伤害，无敌从 0.18 秒延长至 0.6 秒。叉号表示受阻。' }
    },
    magnetar: {
      name:'磁星', en:'Magnetar', role:'磁吸', color:'#98fca7', mass:95, speed:1, pull:1, rotation:1, evaporation:1, starters:['arc'], mods:['longjump','ground','battery'], magnet:1.8,
      detail:'微粒拾取半径扩大 80%，用连锁闪电击破敌群，再从远处收取质量。',
      active:{ name:'磁暴过载', cd:6, desc:'雷击最多 8 个目标，打断附近射手蓄力，清除 155 范围内的敌弹，吸引全场微粒 3 秒。' }
    },
    binary: {
      name:'双子星', en:'Binary', role:'双持', color:'#ffa885', mass:70, speed:1.06, pull:.94, rotation:1, evaporation:1.2, starters:['needle','rime'], mods:['highnoon','winter','umbra'],
      detail:'两门武器在吸积盘两侧开火。初始质量 70，蒸发速率提高 20%。',
      active:{ name:'潮汐超频', cd:5.5, desc:'增加 2.6 秒超频时间，吸积盘转速和全武器射速达到 2.4 倍。' }
    },
    whitehole: {
      name:'白洞', en:'White Hole', role:'修复', color:'#fff1c9', mass:100, speed:1, pull:1, rotation:1, evaporation:1, starters:['pulse'], mods:['breakwater','mend','reverb'],
      detail:'每次引力坍缩恢复 12 点完整度。连续进食可维持防线。',
      active:{ name:'逆向排斥', cd:6.5, desc:'击退周围非首领敌群、清空范围内敌弹，并恢复 8 点完整度与短暂无敌。' }
    },
    neutron: {
      name:'中子星', en:'Neutron Star', role:'反震', color:'#ff8679', mass:120, speed:.9, pull:.95, rotation:1, evaporation:1, starters:['aegis'], mods:['ram','refract','wheel'], hull:25,
      detail:'额外获得 25 点完整度。受击反震对附近敌人造成 16 伤害，冷却 1.6 秒。',
      active:{ name:'铁壳星震', cd:5.5, desc:'星震重创并减速 210 范围内的敌群，清弹并吸引微粒。伤害随最大完整度提高。一次击毁 4 艘敌舰修复 6 点。' }
    }
  };

  const slots = { inner:6, outer:3 }, modLevel = 5;
  const modGoals = { feast:4, runner:120, battery:8 };
  function mountAngle(run,w) {
    const outer=weapons[w.id].outer;
    return (outer?run.outerAngle:run.angle)+w.slot*2*Math.PI/(outer?slots.outer:slots.inner);
  }
  const modMarks = {
    cinder:'mark-burst', flank:'mark-fork', feast:'mark-teeth',
    forked:'mark-moons', returning:'mark-turn', runner:'mark-trail',
    redshift:'mark-mass', eddy:'mark-whorl', prominence:'mark-flares',
    gateway:'mark-gates', barbs:'mark-pierce', splinters:'mark-split',
    longjump:'mark-bolt', ground:'mark-target', battery:'mark-charge',
    highnoon:'mark-twin', winter:'mark-snow', umbra:'mark-eclipse',
    breakwater:'mark-guard', mend:'mark-heart', reverb:'mark-echo',
    ram:'mark-plate', refract:'mark-mirror', wheel:'mark-orbit'
  };
  // Each array ends with the evolved form, after five inner or three outer levels.
  const weapons = {
    spark: { name: '火花喷流', en: 'Spark Jet', evo: '螺旋炮', color: '#ffc570', description: '向外发射高速等离子弹，小幅修正准星。', evolved: '双股螺旋弹，每枚最多命中三个目标。', shots: [1,1,2,2,3,2], damage: [12,16,20,26,34,44], rate: [1.2,1.4,1.6,1.8,2,2.4] },
    shard: { name: '碎晶风暴', en: 'Shard Storm', evo: '碎片新星', color: '#8cecff', description: '扇形射出追踪碎晶，射程 250。', evolved: '向整圈发射十二枚制导碎片。', shots: [3,4,5,6,6,12], damage: [8,9,10,11,12,14], rate: [1.06,1.16,1.25,1.35,1.47,1.55] },
    lance: { name: '光子长矛', en: 'Photon Lance', evo: '轨道光矛', color: '#d2adff', description: '沿吸积盘切线微调瞄准，光束贯穿敌群。', evolved: '灼烧轨迹持续最多 3 秒。战场拥挤时提前结算余下伤害。', damage: [22,26,30,35,40,65], rate: [.78,.9,1.04,1.22,1.42,1.68] },
    arc: { name: '等离子电弧', en: 'Plasma Arc', evo: '风暴之冠', color: '#79dbff', description: '闪电在相邻目标间连续跳跃。', evolved: '一道闪电最多串联十个目标。', targets: [3,3,4,5,6,10], damage: [14,16,18,20,22,30], rate: [1,1,1.1,1.1,1.2,1.2] },
    pulse: { name: '引力脉冲', en: 'Graviton Pulse', evo: '视界震击', color: '#b6a1ff', description: '释放震波，打击并减速周围敌群。', evolved: '大范围震波将幸存者拖向核心。', radius: [160,160,190,190,220,300], damage: [18,21,24,27,30,55], rate: [.8,.8,.8,.8,.8,.8] },
    nova: { name: '新星耀斑', en: 'Nova Flare', evo: '超新星', color: '#ff92bb', description: '向四周释放一整圈灼热星弹。', evolved: '二十枚星弹命中后再次爆炸。', shots: [8,10,11,12,14,20], damage: [10,11,13,14,16,24], rate: [1.1,1.1,1.1,1.1,1.1,1.1] },
    comet: { name: '彗星轰击', en: 'Comet', evo: '流星群', outer: true, color: '#ffab72', description: '锁定目标位置，降下延迟范围轰击。', evolved: '一次召来三颗彗星。', radius: [90,105,120,120], shots: [1,1,1,3], damage: [45,55,70,70], rate: [.5,.5,.6,.6] },
    tether: { name: '虚空系链', en: 'Void Tether', evo: '奇点锁链', outer: true, color: '#96ffe0', description: '持续汲取并减速。优先锁定精英和首领，对它们造成双倍伤害。', evolved: '同时连接三个目标。', targets: [1,1,1,3], damage: [12,16,20,20], rate: [4,4,4,4] },
    mine: { name: '暗物质雷', en: 'Dark Matter Mines', evo: '连锁雷区', outer: true, color: '#ee99ff', description: '在外环轨迹布设感应引爆暗雷。', evolved: '爆炸半径增加 26，连锁引爆附近有敌舰的已就绪暗雷。', limit: [6,8,10,10], damage: [35,42,50,50], rate: [.9,.96,1.08,1.32] },
    sickle: { name:'回旋光镰', en:'Sun Sickle', evo:'双月轮', color:'#74edff', description:'飞向近敌再追随你折返，去回各可命中一次。', evolved:'同时掷出两道光镰，移动可改变回程路径。', shots:[1,1,1,1,1,2], damage:[13,17,21,26,32,37], rate:[.82,.88,.96,1.05,1.15,1.25] },
    corona: { name:'日冕熔炉', en:'Corona', evo:'赤巨星', color:'#ff986d', description:'灼烧近敌，核心质量越高，范围越大。', evolved:'灼烧后原地再爆一次，造成等量伤害。', radius:[87,96,106,114,122,145], damage:[16,20,24,29,34,39], rate:[.86,.89,.94,1,1.05,1.15] },
    aegis: { name:'星垒重盾', en:'Bastion', evo:'环城铁幕', color:'#ffac8f', description:'朝近敌挥盾，扫击前方扇区并拦下一枚普通敌弹。', evolved:'盾击范围扩至半圆，最多拦截三枚普通敌弹。', radius:[112,118,126,133,145,174], damage:[26,32,40,49,61,83], rate:[.95,1,1.06,1.12,1.2,1.36] },
    needle: { name:'日针', en:'Sun Needle', evo:'日贯长虹', color:'#ffda77', description:'优先狙击精英与首领，贯穿目标身后的敌舰。', evolved:'第二道光线瞄准另一个目标，优先打击强敌。', targets:[1,1,1,1,1,2], damage:[14,19,24,30,37,54], rate:[.82,.9,.98,1.05,1.12,1.18] },
    rime: { name:'月霜', en:'Moonfrost', evo:'寒潮', color:'#90c9ff', description:'锁定附近敌舰，霜晶命中后减速一片敌人。', evolved:'霜爆扩大，同时发射三颗追踪霜晶。', shots:[1,1,1,1,1,3], damage:[11,14,18,23,29,40], rate:[.88,.93,1,1.09,1.2,1.26] },
    prism: { name:'折光棱镜', en:'Prism', evo:'三相光网', color:'#b7a1ff', description:'在两艘敌舰间架起光桥，切过沿途目标。', evolved:'锁定三艘敌舰，闭合为三角光网。', targets:[2,2,2,2,2,3], damage:[17,22,27,34,41,58], rate:[.78,.8,.9,1,1.08,1.2] },
    sentry: { name:'巡星哨塔', en:'Starpost', evo:'蜂群灯塔', outer:true, color:'#72f1bd', description:'在当前位置留下哨塔，连续点射附近敌舰。', evolved:'哨塔同时点射两个目标，持续六轮。', shots:[3,4,5,6], damage:[14,19,24,32], rate:[.45,.5,.58,.67] },
    seed: { name:'引力星种', en:'Gravity Seed', evo:'坍星之核', outer:true, color:'#f293ec', description:'在目标处种下星种，短暂聚拢敌群后引爆。', evolved:'爆裂后原地再生一枚星种，再次聚拢引爆。', radius:[86,100,116,130], damage:[38,51,68,85], rate:[.55,.63,.72,.84] },
    wake: { name:'尾迹裂缝', en:'Slipstream', evo:'折叠航迹', outer:true, color:'#86d6ff', description:'向身后铺出伤害带，边撤退边切开追兵。', evolved:'同时在前后铺开裂缝，延长持续时间。', damage:[8,12,17,25], rate:[.7,.78,.86,1] }
  };

  const passives = {
    horizon: { name: '事件视界', en: 'Event Horizon', color: '#ffc570', description: '每级扩大 12% 引力半径。' },
    grip: { name: '引力束缚', en: 'Gravitational Grip', color: '#d5a1ff', description: '每级提升 15% 牵引强度。' },
    speed: { name: '暗物质核心', en: 'Dark Matter Core', color: '#8cecff', description: '每级提升 8% 移动速度。' },
    shield: { name: '霍金护盾', en: 'Hawking Shield', color: '#b6a1ff', description: '每级降低 12% 蒸发速率。' },
    rotation: { name: '轨道加速', en: 'Orbital Velocity', color: '#ffb1d1', description: '每级提升 15% 盘速和武器射频。' },
    magnet: { name: '磁吸核心', en: 'Magnetism', color: '#96ffe0', description: '每级扩大 25% 质量微粒拾取半径。' },
    regen: { name: '吸积再生', en: 'Accretion Regen', color: '#a9efa6', description: '每级每秒额外恢复 0.6 点完整度。' },
    efficiency: { name: '质量效率', en: 'Mass Efficiency', color: '#ffca86', description: '每级额外获得 10% 吞噬质量。' },
    collapseAmplifier: { name: '坍缩增幅', en: 'Collapse Amplifier', color: '#f1b879', description: '每级提高 18% 引力坍缩伤害并扩大 10% 坍缩半径。' },
    chainKeeper: { name: '连吞维系', en: 'Chain Keeper', color: '#b2e88f', description: '每级延长 0.35 秒连吞间隔。' },
    horizonEdge: { name: '视界锋刃', en: 'Horizon Edge', color: '#ff9aa8', description: '每级提高 20% 引力圈内的绞碎伤害。' }
  };

  // A synergy switches on as soon as both of its items are held.
  const synergies = {
    ionStorm: { name: '离子风暴', req: ['spark', 'arc'], color: '#8ce8ff', description: '火花喷流命中时有 35% 几率溅射连锁电弧。' },
    crystalWell: { name: '晶簇引力井', req: ['shard', 'pulse'], color: '#a8d5ff', description: '每次引力脉冲向外迸射 6 枚追踪碎晶。' },
    scorchHorizon: { name: '焦土视界', req: ['lance', 'horizon'], color: '#e4b8ff', description: '光子长矛射程延长 40%，并始终留下灼烧轨迹。' },
    superCollapse: { name: '坍缩耀斑', req: ['nova', 'efficiency'], color: '#ffaac9', description: '每次引力坍缩额外喷射 12 枚灼热星弹。' },
    gravityMine: { name: '磁牵雷网', req: ['mine', 'grip'], color: '#f0a6ff', description: '暗雷牵引附近敌舰，爆炸半径增加 25，可与进化叠加。' },
    meteorMatrix: { name: '轨道轰炸矩阵', req: ['comet', 'rotation'], color: '#ffc288', description: '彗星轰击冷却缩短 22%，每个落点额外掉落总计 10 点质量的微粒。' },
    eventHorizonHarvest: { name: '视界收割', req: ['pulse', 'horizon'], color: '#f5ce91', description: '引力脉冲和绞碎击破敌舰时掉落全额质量微粒。' },
    fireline: { name:'烈焰回路', req:['corona','efficiency'], color:'#ff986d', description:'日冕在 300 质量时达到最大范围，通常需要 600。' },
    lunar: { name:'新月轨道', req:['sickle','speed'], color:'#74edff', description:'光镰射程从 210 提升至 280，去程和回程提速。' },
    parapet: { name:'叠盾', req:['aegis','shield'], color:'#ffac8f', description:'每次盾击多拦截两枚普通敌弹。' },
    equinox: { name:'交食', req:['needle','rime'], color:'#ffda77', description:'日针对减速目标额外造成 60% 伤害。' },
    refraction: { name:'偏光', req:['prism','rotation'], color:'#b7a1ff', description:'光网多连接一艘敌舰，进化后构成四边形。' },
    beacons: { name:'常明灯', req:['sentry','magnet'], color:'#72f1bd', description:'每座哨塔额外点射两轮。' },
    singing: { name:'潮心', req:['seed','grip'], color:'#f293ec', description:'星种聚拢范围扩大 50%，非首领敌舰更难逃离。' },
    slip: { name:'剪影', req:['wake','chainKeeper'], color:'#86d6ff', description:'裂缝宽度翻倍，命中的敌舰减速。' },
    siphonEdge: { name:'断流', req:['tether','horizonEdge'], color:'#8fead1', description:'虚空系链对引力圈内的敌舰造成双倍伤害。' }
  };

  const mutationLevels = [7, 14, 24];
  const paths = {
    storm: { color:'#76dfff', outer:'sentry', cards:['spark','arc','comet','needle','prism','sentry','rotation','efficiency','magnet'], traits:['echo','polaris'] },
    tide: { color:'#74edbb', outer:'seed', cards:['pulse','nova','mine','corona','aegis','seed','horizon','grip','collapseAmplifier','horizonEdge'], traits:['blades','dynamo'] },
    drift: { color:'#ffb375', outer:'wake', cards:['shard','lance','tether','sickle','rime','wake','speed','regen','shield','chainKeeper'], traits:['startrail','shell'] }
  };
  const pathOf = {};
  const training = [{cost:40,level:7},{cost:180,level:14},{cost:450,level:24}];
  for (const [path, def] of Object.entries(paths)) {
    for (const id of [...def.cards,...def.traits]) pathOf[id]=path;
  }
  const mutations = {
    blades: { name: '双星刃', color: '#74dcff' },
    startrail: { name: '彗尾追击', color: '#ffa365' },
    echo: { name: '脉冲回响', color: '#d1a0ff' },
    dynamo: { name: '坍缩回流', color: '#7fe7b5' },
    polaris: { name: '极星猎手', color: '#ff89ab' },
    shell: { name: '相位护甲', color: '#ffda7b' }
  };

  const emergency = {
    snack: { name: '应急进食', en: 'Snack', color: '#ffca86', amount: 40, description: '立即补充 40 质量。' },
    repair: { name: '核心修复', en: 'Repair', color: '#a9efa6', amount: 30, description: '立即恢复 30 点完整度。' }
  };
  const archive = {
    mass: { name: '原初质量', description: '每级增加 25 初始质量', costs: [10,20,35,55,80] },
    hull: { name: '核心加固', description: '每级增加 25 最大完整度', costs: [15,30,50,75,100] },
    horizon: { name: '宽广视界', description: '每级扩大 8% 基础引力半径', costs: [15,30,50,75,110] },
    reroll: { name: '命运重骰', description: '每级增加 1 次开局强化重骰', costs: [20,45,80] }
  };
  // HP, speed, mass, contact damage, radius, color, optional gravity pull multiplier.
  const enemies = {
    asteroid: [40,15,12,0,11,'#c7a98d'], drifter: [22,36,6,9,9,'#79d5ff'],
    swarmer: [10,64,3,6,6,'#a5f882'], splitter: [28,40,8,9,10,'#b29aff'],
    spitter: [24,34,9,10,10,'#ff83b3'], husk: [60,26,20,16,14,'#ff9a59'],
    leech: [34,52,12,10,9,'#c8ec79'], mirror: [32,45,10,10,10,'#c5f7ff'],
    charger: [52,46,15,18,12,'#ff776a'], wraith: [42,66,14,13,10,'#c8b5ff'],
    courier: [250,78,35,10,17,'#7cf5d6'],
    anchor: [140,22,30,20,16,'#c3ae7b',.08], volatile: [26,48,16,8,11,'#ff6585'],
    knight: [900,50,150,24,29,'#ff885c'], dwarf: [3000,40,500,30,36,'#ddfaff']
  };
  const waves = [
    { asteroid: 26, drifter: 52, swarmer: 22 },
    { asteroid: 16, drifter: 34, swarmer: 32, splitter: 10, spitter: 8 },
    { asteroid: 12, drifter: 26, swarmer: 28, splitter: 11, spitter: 11, husk: 6, charger: 6 },
    { asteroid: 10, drifter: 20, swarmer: 24, splitter: 10, spitter: 11, husk: 9, leech: 8, charger: 8 },
    { asteroid: 9, drifter: 17, swarmer: 22, splitter: 9, spitter: 10, husk: 9, leech: 8, charger: 8, mirror: 8, anchor: 3, volatile: 4 },
    { asteroid: 8, drifter: 14, swarmer: 20, splitter: 9, spitter: 9, husk: 10, leech: 7, charger: 8, mirror: 7, wraith: 8, anchor: 4, volatile: 5 },
    { asteroid: 7, drifter: 12, swarmer: 20, splitter: 9, spitter: 9, husk: 11, leech: 7, charger: 9, mirror: 8, wraith: 8, anchor: 4, volatile: 6 },
    { asteroid: 6, drifter: 11, swarmer: 20, splitter: 10, spitter: 9, husk: 12, leech: 7, charger: 10, mirror: 7, wraith: 8, anchor: 5, volatile: 7 }
  ];
  const rates = [60,96,136,185,240,300,360,430,500,570];
  const nearbyTargets = [0,0,0,24,38,54,78,104,132,160];
  return { version, modes, cores, slots, mountAngle, modLevel, modGoals, modMarks, weapons, passives, synergies, mutationLevels, mutations, paths, pathOf, training, emergency, archive, enemies, waves, rates, nearbyTargets };
})();
if (typeof module !== 'undefined') module.exports = Catalog;
