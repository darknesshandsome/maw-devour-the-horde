// A single field guide for route previews, combat, the logbook and saves.
// Persist only the stable ids. Read labels at display time when the language changes.
const Frontier = ((lang) => {
  const say = (zh,en) => lang.getLang()==='en' ? en : zh;
  function entry(color,zh,en,detail,english,extra={}) {
    return { ...extra, color, get name() { return say(zh,en); }, get detail() { return say(detail,english); } };
  }
  const forms = {
    swarm: entry('#b8f483','蜂群母巢','Hive Mind',
      '吞漂流舰、蜂群机或分裂舰。1 / 2 / 4 架护卫绕行并射出追踪碎晶。',
      'Feed on Drifters, Swarmers or Splitters. Orbit with 1 / 2 / 4 escorts firing homing shards.'),
    shell: entry('#ffc57a','铁甲星体','Iron Mantle',
      '吞冲锋舰，或绞碎重甲舰、锚舰。碰撞减伤 25 / 40 / 55%，反震撞击者。',
      'Eat Chargers or shred Husks and Anchors. Ram damage falls by 25 / 40 / 55%. Hits recoil into attackers.'),
    chain: entry('#ff8875','殉爆星核','Chain Reaction',
      '吞炮击舰或爆裂体。击毁的敌舰会引发最多 1 / 2 / 3 轮连爆。',
      'Feed on Spitters or Volatiles. Destroyed ships trigger up to 1 / 2 / 3 waves of explosions.'),
    veil: entry('#c8afff','相位幽灵','Phase Walker',
      '吞幽影或寄生舰。每移动 245 / 190 / 145 距离，短暂无敌并留下杀伤残影。',
      'Feed on Wraiths or Leeches. Every 245 / 190 / 145 units flown, slip through attacks and leave a damaging echo.'),
    prism: entry('#84ebf6','镜面星环','Mirror Crown',
      '吞噬镜面舰获取样本。每轮反弹 1 / 2 / 4 发普通敌弹。',
      'Devour Mirrors. Reflect 1 / 2 / 4 hostile orbs per cycle.')
  };
  const strain = { drifter:'swarm', swarmer:'swarm', splitter:'swarm', husk:'shell', anchor:'shell',
    charger:'shell', segment:'shell', spitter:'chain', volatile:'chain', wraith:'veil', leech:'veil', mirror:'prism' };
  const recipes = {
    thunder:entry('#80daff','天罚雷暴','Thunderfall','彗星落地时引出最多六道连锁电弧。',
      'Comet strikes fork into up to six chain-lightning hits.',{pair:['arc','comet']}),
    kaleido:entry('#c4baff','万花镜','Kaleidoscope','光矛击中第一个目标后折射出三道追敌光束。',
      'A lance splits at its first impact into three beams seeking other targets.',{pair:['lance','shard']}),
    well:entry('#e2a2ff','微型黑洞','Pocket Singularity','暗雷引爆后留下引力井，吸附并绞碎敌舰。',
      'Detonating mines leave wells that draw in and shred ships.',{pair:['mine','pulse']}),
    circuit:entry('#8ef5dc','雷霆领域','Live Circuit','系链连接至多四个目标。一个受击，其余分摊额外电伤。',
      'Tether up to four enemies. Hitting one sends bonus damage through the others.',{pair:['tether','arc']}),
    rain:entry('#ffb382','超新星爆发','Supernova Rain','新星弹命中后标记密集区域，落下三颗追击彗星。',
      'Nova impacts mark nearby groups for a follow-up shower of three comets.',{pair:['nova','comet']}),
    sunwall:entry('#ffc875','熔光壁垒','Solar Rampart','盾击射出 3 枚火花。每挡一发再追加 1 枚。',
      'Each shield sweep fires 3 sparks, plus one per shot blocked.',{pair:['aegis','spark']}),
    perigee:entry('#80e5ff','折返长廊','Return Lane','铺开裂缝时，两把光镰从尾迹两侧飞回星核。',
      'A pair of crescents flies back to your core from the edges of each Slipstream.',{pair:['sickle','wake']}),
    sunfall:entry('#ff9673','坠日','Sunfall','每次星种引爆后，原地再炸出一圈更大的日冕。',
      'Each seed detonation triggers a wider solar blast a moment later.',{pair:['corona','seed']}),
    aperture:entry('#d8b2ff','群星聚焦','Convergence','光网的每个顶点再发射一道射线，集火附近的强敌。',
      'Each vertex of the prism fires a ray at the same priority target.',{pair:['prism','needle']}),
    cryonet:entry('#8fdefa','霜卫哨所','Frostwatch','哨塔每射击 3 轮，在首个目标处引发一次范围霜爆。',
      'Every third sentry volley bursts into frost around its first target.',{pair:['sentry','rime']})
  };
  const regions = {
    quarry:entry('#ffc17a','陨石矿区','Amber Belt','富矿成排掠过，吞噬可得双倍质量。看到红圈就避开坠石。',
      'Ore streams yield double mass. Leave the red circles to dodge falling debris.',
      {boss:'serpent',recipe:'well',gear:'mine',prey:'charger'}),
    yard:entry('#92d5ff','锈海舰坟','Fleet Graveyard','残骸能修复外壳。敌方船坞周期性派出护航编队。',
      'Salvage wrecks for repairs. Carrier patrols defend the shipyards.',
      {boss:'carrier',recipe:'circuit',gear:'tether',prey:'swarmer'}),
    binary:entry('#bf9aff','双星潮汐','Binary Drift','两口引力井交替牵引。外缘的流光带能让你超频。',
      'Twin wells trade their grip on your course. Skim their bright rims to overdrive.',
      {boss:'twins',recipe:'thunder',gear:'arc',prey:'leech'}),
    maw:entry('#ff837b','赤焰巢穴','Crimson Nest','爆裂体成群孵化。吞下它们会修复完整度。别给吞噬者留食物。',
      'Volatiles hatch in clusters. Devour them to repair your hull and starve the Ravager.',
      {boss:'ravager',recipe:'rain',gear:'comet',prey:'volatile'}),
    glass:entry('#7ceada','镜光裂谷','Prism Rift','躲过十字光阵可获得能挡一次伤害的镜盾。不可叠加。',
      'Dodge both beams to gain a single-hit Prism Ward. Does not stack.',
      {boss:'echo',recipe:'kaleido',gear:'shard',prey:'mirror'})
  };
  // HP, speed, mass, contact damage, radius, tint, pull factor. Modules have their own hitboxes.
  const guardians = {
    serpent:entry('#ffc17a','机械巨蛇','Gear Serpent','逐节击破或吞掉尾甲来瓦解减伤。转阶段后小心连续直冲。',
      'Break or eat its segments to weaken armor. Watch for chained charges in phase two.',
      {body:[1750,92,150,16,25,'#ffc17a',.03]}),
    carrier:entry('#92d5ff','星际母舰','Ark Carrier','先拆四座船坞，削弱护盾并阻止增援。破盾后躲开平行炮道。',
      'Break four docks to weaken shields and stop reinforcements. Dodge parallel broadsides after the break.',
      {body:[1550,36,150,18,32,'#92d5ff',.03]}),
    twins:entry('#c7a2ff','双生黑洞','Binary Abyss','两个核心共用血量。连线亮起时远离两者之间，半血后会反向旋转。',
      'Both bodies share health. Leave the bright line between them. Their orbit reverses below half health.',
      {body:[2400,40,150,18,21,'#c7a2ff',.03]}),
    ravager:entry('#ff837b','虚空吞噬者','Void Ravager','拦截它追逐的食物，否则它会长大回血。沿侧面躲开吸入口。',
      'Intercept its meals or it grows and heals. Sidestep the feeding lane.',
      {body:[2250,60,150,21,32,'#ff837b',.03]}),
    echo:entry('#77f9de','镜像星核','Mirror Core','复制你的武器。看准光束、落点和弹扇，半血后会连用两招。',
      'Copies your weapons. Watch the beams, marked impacts and volleys. Below half health it chains two attacks.',
      {body:[2050,53,150,16,24,'#77f9de',.03]})
  };
  const parts = { segment:[43,0,4,7,11,'#ffbc71',.12], dock:[145,0,9,9,14,'#8fcdff',0], satellite:[1,0,0,18,21,'#ffa582',0] };
  const contracts = {
    glassHull:entry('#ff927e','玻璃星核','Glass Core','伤害变为 3 倍。当前和最大完整度降至 35%。',
      'Deal triple damage. Current and maximum hull fall to 35%.'),
    hunger:entry('#ffaa78','永恒饥饿','Insatiable','绞碎伤害翻倍。停用自愈，每秒损失 1.8% 最大完整度。每次吞噬恢复 4% 完整度。',
      'Double shred. No regen, lose 1.8% hull/s. Devours heal 4%.'),
    copies:entry('#ccaeff','禁忌复制','Forbidden Twin','所有武器在对侧复制一份。两份都延长 60% 开火间隔。',
      'Duplicate each weapon on the opposite side. Each pair fires at 1.6× its usual interval.'),
    pact:entry('#ff798b','死亡契约','Death Pact','立刻召来额外首领。击破它，挑选一件传说遗物。',
      'An extra guardian arrives now. Defeat it to choose a legendary relic.'),
    tithe:entry('#ffce86','质量献祭','Mass Offering','支付当前一半质量，让指定武器直接进化，首次进化同时解锁星爆。',
      'Pay half your mass to evolve the named weapon immediately. Your first evolution also unlocks Starburst.')
  };
  const relics = {
    feather:entry('#82ffe0','不死鸟余烬','Phoenix Ember','本局首次致命伤害改为恢复 40% 完整度并无敌 2 秒。每局一次。',
      'Once per run, survive a lethal hit with 40% hull and two seconds of immunity.'),
    compass:entry('#88d5ff','引力罗盘','Gravitic Compass','每次施放主动技，额外发射 4 枚追踪碎晶，优先攻击首领与精英。',
      'Each active skill releases four homing shards that favor bosses and elites.'),
    tideglass:entry('#ffda87','凝时沙漏','Stasis Glass','每次坍缩使周围敌舰迟缓，清除普通敌弹，并额外获得 2 秒超频。',
      'Each collapse slows nearby ships, clears orbs and grants two seconds of overdrive.'),
    crown:entry('#ffbc74','万有王冠','Crown of Gravity','传说 · 三个融合槽位，已有融合效果伤害提高 50%。',
      'Legendary · A third fusion slot. Fusion damage rises by 50%.',{legend:true}),
    singular:entry('#ce9eff','逆生奇点','Second Sun','传说 · 每次施放主动技都会留下持续吸附敌人的微型黑洞。',
      'Legendary · Every active skill leaves behind a persistent gravity well.',{legend:true}),
    pack:entry('#94fa9a','永恒舰队','Eternal Armada','传说 · 获得两名永久精英护卫，助战至本局结束。',
      'Legendary · Two elite escorts fight for the rest of this run.',{legend:true})
  };
  const badges = {
    counter:entry('#83f0da','先发制人','First Strike','首次用主动技打断星域守卫。','Interrupt a guardian with your active skill.'),
    crossing:entry('#9de7ff','穿针引线','Thread the Needle','一次中继挑战中无伤穿过三道星门。','Pass all three gates of a relay without taking damage.'),
    naturalist:entry('#abf288','终极形态','Apex','任一形态达到第三阶。','Reach tier III in a form.'),
    smith:entry('#d4aaff','双重融合','Double Fusion','同时装备两组武器融合。','Equip two fusions at once.'),
    sailor:entry('#99d5ff','深空领航','Navigator','探索全部五片星域。','Visit all five sectors.'),
    reaper:entry('#ff9992','群星猎人','Star Hunter','击败五种星域首领。','Defeat all five sector guardians.'),
    debtor:entry('#ffb585','与死神交易','Against the Odds','战胜死亡契约召来的首领。','Defeat the Death Pact guardian.'),
    ace:entry('#ffe187','突破封锁','Breakthrough','在进入过新星域的航程中胜利或在深渊生存满十分钟。',
      'Visit a new sector and win or last ten minutes in Endless.'),
    veteran:entry('#ff869b','逆潮','Against the Tide','开启狂潮，在一局中击败两名星域首领。','Defeat two sector guardians on one Overrun flight.')
  };
  const entries={...forms,...recipes,...regions,...guardians,...contracts,...relics,...badges};
  const categories={regions,guardians,forms,recipes,contracts,relics,badges};
  const ids=Object.keys(entries);
  const own=(group,id)=>typeof id==='string' && Object.hasOwn(group,id);
  function merge(saved,found=[]) {
    const seen=new Set([...(Array.isArray(saved)?saved:[]),...found]);
    // Retired badges keep their slots in an existing collection.
    if (seen.has('thrower')) seen.add('counter');
    if (seen.has('piercer')) seen.add('crossing');
    if (Object.keys(regions).every(id=>seen.has(id))) seen.add('sailor');
    if (Object.keys(guardians).every(id=>seen.has(id))) seen.add('reaper');
    return ids.filter(id=>seen.has(id));
  }
  return { say, forms, strain, recipes, regions, guardians, parts, contracts, relics, badges, entries, categories, merge, own };
})(typeof module==='undefined' ? I18n : require('./i18n.js'));
if (typeof module!=='undefined') module.exports=Frontier;
