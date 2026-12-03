/* All distances are world pixels and all times are seconds. */
const Catalog = (() => {
  const modes = {
    survival: { name:'标准生存', duration:600, xp:1, bossHealth:1 },
    rift: { name:'裂隙速攻', duration:180, xp:2, bossHealth:.55 }
  };
  const cores = {
    singularity: { name:'奇点', en:'Singularity', role:'均衡', color:'#ffbf66', mass:100, speed:1, pull:1, rotation:1, evaporation:1, starters:['spark'], detail:'初始质量 100，兼顾移速、引力与续航。' },
    pulsar: { name:'脉冲星', en:'Pulsar', role:'机动', color:'#78dfff', mass:80, speed:1.25, pull:.8, rotation:1.3, evaporation:1, starters:['spark'], detail:'移速提高 25%，盘速提高 30%，引力半径缩小 20%。' },
    quasar: { name:'类星体', en:'Quasar', role:'吞噬', color:'#d5a1ff', mass:150, speed:.75, pull:1.4, rotation:1, evaporation:1.1, starters:['spark'], detail:'带着 150 质量出发，引力半径扩大 40%，移速降低 25%。' },
    wormhole: { name:'虫洞', en:'Wormhole', role:'折跃', color:'#66f0dc', mass:90, speed:1.05, pull:.85, rotation:1, evaporation:1, starters:['shard'], detail:'沿移动方向短距跃迁，冷却 3 秒。按空格或轻触折跃键发动。' },
    magnetar: { name:'磁星', en:'Magnetar', role:'磁吸', color:'#98fca7', mass:95, speed:1, pull:1, rotation:1, evaporation:1, starters:['arc'], magnet:1.8, detail:'微粒拾取半径扩大 80%，用连锁闪电击破敌群，再从远处收取质量。' },
    binary: { name:'双子星', en:'Binary', role:'双持', color:'#ffa885', mass:70, speed:1.06, pull:.94, rotation:1, evaporation:1.2, starters:['spark','shard'], detail:'两门武器在吸积盘两侧开火。初始质量 70，蒸发速率提高 20%。' },
    whitehole: { name:'白洞', en:'White Hole', role:'修复', color:'#fff1c9', mass:100, speed:1, pull:1, rotation:1, evaporation:1, starters:['pulse'], detail:'每次引力坍缩恢复 12 点完整度。连续进食可维持防线。' },
    neutron: { name:'中子星', en:'Neutron Star', role:'反震', color:'#ff8679', mass:120, speed:.9, pull:.95, rotation:1, evaporation:1, starters:['lance'], hull:25, detail:'额外获得 25 点完整度。受击反震对附近敌人造成 16 伤害，冷却 1.6 秒。' }
  };

  // Each array ends with the evolved form, after five inner or three outer levels.
  const weapons = {
    spark: { name: '火花喷流', en: 'Spark Jet', evo: '螺旋炮', color: '#ffc570', description: '沿盘面射出高速等离子弹。', evolved: '双股螺旋弹穿透敌群。', damage: [12,16,20,26,34,30], rate: [1.2,1.4,1.6,1.8,2,2.4] },
    shard: { name: '碎晶风暴', en: 'Shard Storm', evo: '碎片新星', color: '#8cecff', description: '扇形散射的晶片会微微追踪目标。', evolved: '向整圈发射十二枚制导碎片。', damage: [8,9,10,11,12,14], rate: [.9,.9,1,1,1.1,1.1] },
    lance: { name: '光子长矛', en: 'Photon Lance', evo: '轨道光矛', color: '#d2adff', description: '沿盘面切线释放穿透光束。', evolved: '高能光矛留下三秒灼烧轨迹。', damage: [22,26,30,35,40,65], rate: [.7,.7,.8,.8,.9,1] },
    arc: { name: '等离子电弧', en: 'Plasma Arc', evo: '风暴之冠', color: '#79dbff', description: '闪电在相邻目标间连续跳跃。', evolved: '一道闪电最多串联十个目标。', damage: [14,16,18,20,22,30], rate: [1,1,1.1,1.1,1.2,1.2] },
    pulse: { name: '引力脉冲', en: 'Graviton Pulse', evo: '视界震击', color: '#b6a1ff', description: '震波打击并减速引力井周围的敌人。', evolved: '大范围震波将幸存者拖向核心。', damage: [18,21,24,27,30,55], rate: [.8,.8,.8,.8,.8,.8] },
    nova: { name: '新星耀斑', en: 'Nova Flare', evo: '超新星', color: '#ff92bb', description: '向四周释放一整圈灼热星弹。', evolved: '二十枚星弹命中后再次爆炸。', damage: [10,11,13,14,16,24], rate: [1.1,1.1,1.1,1.1,1.1,1.1] },
    comet: { name: '彗星轰击', en: 'Comet', evo: '流星群', outer: true, color: '#ffab72', description: '在目标位置标记一次延迟的范围轰击。', evolved: '一次召来三颗彗星。', damage: [45,55,70,70], rate: [.5,.5,.6,.6] },
    tether: { name: '虚空系链', en: 'Void Tether', evo: '奇点锁链', outer: true, color: '#96ffe0', description: '持续汲取并减速目标，优先锁定首领。', evolved: '同时连接三个目标。', damage: [12,16,20,20], rate: [4,4,4,4] },
    mine: { name: '暗物质雷', en: 'Dark Matter Mines', evo: '连锁雷区', outer: true, color: '#ee99ff', description: '在外环轨迹留下接近引爆的暗雷。', evolved: '爆炸会引爆附近的暗雷。', damage: [35,42,50,50], rate: [.9,.9,1,1] }
  };

  const passives = {
    horizon: { name: '事件视界', en: 'Event Horizon', color: '#ffc570', description: '每级扩大 12% 引力半径。' },
    grip: { name: '引力束缚', en: 'Gravitational Grip', color: '#d5a1ff', description: '每级提升 15% 牵引强度。' },
    speed: { name: '暗物质核心', en: 'Dark Matter Core', color: '#8cecff', description: '每级提升 8% 移动速度。' },
    shield: { name: '霍金护盾', en: 'Hawking Shield', color: '#b6a1ff', description: '每级降低 12% 蒸发速率。' },
    rotation: { name: '轨道加速', en: 'Orbital Velocity', color: '#ffb1d1', description: '每级提升 15% 盘速和武器射频。' },
    magnet: { name: '磁吸核心', en: 'Magnetism', color: '#96ffe0', description: '每级扩大 25% 质量微粒拾取半径。' },
    regen: { name: '吸积再生', en: 'Accretion Regen', color: '#a9efa6', description: '每级每秒额外恢复 0.6 点完整度。' },
    efficiency: { name: '质量效率', en: 'Mass Efficiency', color: '#ffca86', description: '每级额外获得 10% 吞噬质量。' }
  };
  const emergency = {
    snack: { name: '应急进食', en: 'Snack', color: '#ffca86', description: '立即补充 40 质量。' },
    repair: { name: '核心修复', en: 'Repair', color: '#a9efa6', description: '立即恢复 30 点完整度。' }
  };
  const archive = {
    mass: { name: '原初质量', description: '每级增加 25 初始质量', costs: [10,20,35,55,80] },
    hull: { name: '核心加固', description: '每级增加 25 最大完整度', costs: [15,30,50,75,100] },
    horizon: { name: '宽广视界', description: '每级扩大 8% 基础引力半径', costs: [15,30,50,75,110] }
  };
  // HP, speed, mass, contact damage, radius, color.
  const enemies = {
    asteroid: [40,15,12,0,11,'#c7a98d'], drifter: [18,28,6,6,9,'#79d5ff'],
    swarmer: [8,55,3,4,6,'#a5f882'], splitter: [24,35,8,6,10,'#b29aff'],
    spitter: [20,30,9,8,10,'#ff83b3'], husk: [60,22,20,12,14,'#ff9a59'],
    leech: [30,45,12,8,9,'#c8ec79'], mirror: [26,40,10,8,10,'#c5f7ff'],
    charger: [45,40,15,14,12,'#ff776a'], wraith: [35,60,14,10,10,'#c8b5ff'],
    courier: [230,76,35,8,17,'#7cf5d6'],
    knight: [900,45,150,20,29,'#ff885c'], dwarf: [2600,35,500,25,36,'#ddfaff']
  };
  const waves = [
    { asteroid: 40, drifter: 60 },
    { asteroid: 20, drifter: 40, swarmer: 40 },
    { asteroid: 16, drifter: 34, swarmer: 30, splitter: 10, spitter: 10 },
    { asteroid: 14, drifter: 26, swarmer: 25, splitter: 10, spitter: 9, husk: 8, leech: 8 },
    { asteroid: 12, drifter: 19, swarmer: 20, splitter: 9, spitter: 8, husk: 8, leech: 8, charger: 8, mirror: 8 },
    { asteroid: 10, drifter: 15, swarmer: 18, splitter: 9, spitter: 8, husk: 9, leech: 7, charger: 8, mirror: 8, wraith: 8 },
    { asteroid: 10, drifter: 13, swarmer: 18, splitter: 9, spitter: 8, husk: 10, leech: 7, charger: 9, mirror: 8, wraith: 8 },
    { asteroid: 8, drifter: 12, swarmer: 18, splitter: 10, spitter: 8, husk: 12, leech: 7, charger: 10, mirror: 7, wraith: 8 }
  ];
  const rates = [40,70,100,150,205,265,325,395,460,520];
  const nearbyTargets = [0,0,0,18,30,44,66,90,116,144];
  return { modes, cores, weapons, passives, emergency, archive, enemies, waves, rates, nearbyTargets };
})();
if (typeof module !== 'undefined') module.exports = Catalog;
