// The port shares one profile across campaign and free flight. Only stable ids
// and numbers are saved. Stage objectives and localized text live here.
const Career = ((catalog, book) => {
  const { say, own } = book;
  function stage(id, limit, bossAt, wave, health, bonus, zh, en, goal, value) {
    const region = book.regions[id];
    return { id, region, boss:book.guardians[region.boss], limit, bossAt, wave, health, bonus,
      marketAt:Math.floor(bossAt * .55), goal, value, check:run=>value(run)>=goal,
      get challenge() { return say(zh,en); } };
  }
  const stages = [
    stage('quarry', 80, 44, 230, 1.18, 15, '吞噬 3 块富矿','Devour 3 rich ore rocks', 3, r=>r.oreDevoured),
    stage('yard', 95, 56, 275, 1.12, 25, '完成 1 组武器融合','Equip a fusion', 1, r=>r.voyage.fusions.length),
    stage('binary', 110, 68, 330, 1.95, 35, '触发 3 次坍缩','Trigger 3 collapses', 3, r=>r.collapses),
    stage('maw', 125, 82, 400, 2.95, 50, '同时装备 2 组融合','Equip 2 fusions', 2, r=>r.voyage.fusions.length),
    stage('glass', 145, 100, 465, 3.5, 75, '完整躲过 4 次十字光阵','Dodge 4 complete beam grids', 4, r=>r.voyage.cleanGrids)
  ];
  const mission = id => stages.find(s=>s.id===id);
  const starters = ['singularity','pulsar'];
  const challenges = ['whitehole','wormhole','neutron','magnetar','binary','quasar'];
  const ids = Object.keys(catalog.cores);
  const number = v => Number.isFinite(v) ? Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.floor(v))) : 0;
  // Each challenge is measured in one run. Only personal bests carry over.
  function challenge(goal,read,zh,en,hint,help,short,brief) {
    return {goal,read,get label(){return say(zh,en);},get hint(){return say(hint,help);},
      get short(){return say(short,brief);} };
  }
  const trials={
    whitehole:challenge(8,r=>r.bestCollapse,
      '一次坍缩击破 8 艘敌舰','Destroy 8 ships with one collapse',
      '引一群轻舰靠近，连续吞噬触发坍缩。碎岩不计。','Group light ships, then chain devours to collapse. Rocks do not count.',
      '坍缩击破','Collapse kills'),
    wormhole:challenge(3,r=>r.cleanGates,
      '一次中继无伤穿过 3 道星门','Cross all 3 relay gates without damage',
      '按金环顺序穿过。从第一环到第三环不能受伤，护盾挡下的攻击不算。','Fly through the gold rings in order. Stay unharmed from the first to the last. Shields count as safe.',
      '无伤过门','Clean gates'),
    neutron:challenge(5,r=>r.voyage.siege,
      '拆掉 4 座船坞，再以至少 80% 完整度击败母舰','Break all 4 docks, then defeat the carrier at 80% hull or higher',
      '去锈海舰坟。先绕母舰外圈拆船坞，利用维修区回血。','Visit Fleet Graveyard. Circle the carrier to hit its docks and use the repair zones.',
      '船坞与母舰','Docks + carrier'),
    magnetar:challenge(2,r=>r.voyage.counterKill?2:r.voyage.lateBreak?1:0,
      '守卫进入二阶段后打断它，6 秒内击败','Interrupt a phase-two guardian and finish it within 6s',
      '半血后留好主动技，守卫残血且亮起金色准星时再出手。','Save your active skill after half health. Cast on the gold reticle when the guardian is low.',
      '打断后击败','Interrupt + finish'),
    binary:challenge(3,r=>Math.min(2,r.voyage.fusions.length)+Number(r.weapons.some(w=>w.evolved)),
      '同局装备 2 组融合并进化 1 件武器','Equip 2 fusions and evolve a weapon in one run',
      '每组配方需要两件武器合计 4 级。满级再选一次即可进化。','Each pair needs four levels in total. Pick a maxed weapon again to evolve it.',
      '融合与进化','Fusions + evolution'),
    quasar:challenge(2,r=>Number(r.voyage.pactWon)+Number(r.voyage.slain>Number(r.voyage.pactWon)),
      '同局击败死亡契约首领和常规星域守卫','Defeat a Death Pact boss and a regular guardian in one run',
      '追踪后首个黑市必定提供死亡契约。建议先击破契约首领，拿传说遗物。','Track this to guarantee Death Pact at the first market. Beat its boss first for a legendary relic.',
      '契约与守卫','Pact + guardian')
  };
  function progress(run,id) {
    if (!own(trials,id)) return 0;
    return Math.min(trials[id].goal,number(trials[id].read(run)));
  }
  function quest(save,id) {
    if (!own(catalog.cores,id)) return null;
    if (starters.includes(id)) return {id,value:1,goal:1,label:say('初始角色','Starter'),unlocked:true};
    const c=save.career, t=trials[id], value=c.bests[id];
    return {id,value,goal:t.goal,label:t.label,hint:t.hint,unlocked:c.kept.includes(id) || value===t.goal};
  }
  const unlocked = (save,id) => !!quest(save,id)?.unlocked;
  const available = save => ids.filter(id=>unlocked(save,id));
  function nextQuest(save) {
    if (save.career.tracked && !unlocked(save,save.career.tracked)) return quest(save,save.career.tracked);
    const options = challenges
      .map(id=>({id,...quest(save,id)})).filter(q=>!q.unlocked);
    return options.sort((a,b)=>b.value/b.goal-a.value/a.goal)[0];
  }

  function track(save,id) {
    if (id!==null && (!own(trials,id) || unlocked(save,id))) return save;
    if (save.career.tracked===id) return save;
    return {...save,career:{...save.career,tracked:id}};
  }

  // Each seal grows through three independent feats. Only the three boss
  // paths accumulate across runs. Casts and the core feat are single-run bests.
  const castGoal=3, paths=Object.keys(catalog.paths);
  function imprint(zh,en,goal,trial,proof,values,desc,detail) {
    return {goal,values,get name(){return say(zh,en);},get trial(){return say(trial,proof);},
      text:rank=>say(desc,detail).replace('{n}',values[rank-1])};
  }
  const imprints={
    singularity:imprint('回生','Renewal',8,'一次奇点潮汐吞噬 8 艘敌舰','Devour 8 ships in one Tidal Surge',[2,3,5],
      '一次坍缩击破至少 5 艘敌舰，修复 {n} 点。','Repair {n} hull when a collapse destroys 5 or more ships.'),
    pulsar:imprint('追光','Light trail',4,'一次双束前后都命中敌舰，合计 4 艘','Hit 4 ships with one beam cast, at least one on each side',[2,3,5],
      '每移动 300，向优先目标发射 {n} 枚追踪弹。','Every 300 units travelled, fire {n} homing shots at a priority target.'),
    quasar:imprint('燃星','Starfire',10,'一次消耗 14 质量的喷发击破 10 艘敌舰','Destroy 10 ships with one 14-mass eruption',[38,52,70],
      '施放时质量 ≥ 150，额外消耗 8 质量，在目标处爆炸造成 {n} 伤害。','Cast at 150+ mass to spend 8 extra mass on a {n}-damage blast at a target.'),
    wormhole:imprint('折返','Rewind',2,'一次折跃穿过 2 艘敌舰','Blink through 2 ships in a single jump',[1,1.5,2],
      '成功打断守卫蓄力，主动技冷却减少 {n} 秒。','Interrupt a guardian to refund {n}s of active cooldown.'),
    magnetar:imprint('极性','Polarity',8,'一次磁暴串联 8 艘敌舰','Chain one magnetic storm through 8 ships',[1.2,2,3],
      '击破精英或首领后，吸取全场微粒 {n} 秒。','Draw in all motes for {n}s after an elite or boss kill.'),
    binary:imprint('联星','Conjunction',35,'一次主动超频的前 2.6 秒内击破 35 艘敌舰','Defeat 35 ships within 2.6s of activating overdrive',[.35,.55,.75],
      '施放主动技时，每组武器融合额外提供 {n} 秒超频。','Gain {n}s of overdrive per equipped fusion on each cast.'),
    whitehole:imprint('余辉','Afterglow',6,'一次排斥清除 6 枚敌弹','Clear 6 enemy shots in one repulsion',[5,8,12],
      '受伤后连续 5 秒无伤，修复 {n} 点。','Repair {n} hull after staying safe for 5s following a hit.'),
    neutron:imprint('铁幕','Iron veil',3,'一局内触发 3 次命中敌舰的反震','Hit ships with 3 recoil bursts in one run',[.3,.5,.7],
      '受伤后无敌时间延长 {n} 秒，冷却 4 秒。','Extend protection after a hit by {n}s. Recharges in 4s.')
  };
  function best(id,m) {
    return {casts:Math.min(castGoal,number(m?.casts)),feat:Math.min(imprints[id].goal,number(m?.feat)),
      paths:Number.isInteger(m?.paths) && m.paths>=0 && m.paths<=7 ? m.paths : 0};
  }
  function masteryRank(id,m) {
    return Number(m.casts>=castGoal)+Number(m.feat>=imprints[id].goal)+Number(m.paths===7);
  }
  function powerOf(seal) {
    return own(imprints,seal?.id) && Number.isInteger(seal.rank) && seal.rank>=1 && seal.rank<=3
      ? imprints[seal.id].values[seal.rank-1] : 0;
  }
  function equipped(save) {
    const {imprint:id,mastery}=save.career;
    if (!own(imprints,id) || !unlocked(save,id)) return null;
    const rank=masteryRank(id,mastery[id]);
    return rank ? {id,rank} : null;
  }
  function equip(save,id) {
    if (save.career.imprint===id) return save;
    if (id!==null && (!own(imprints,id) || !unlocked(save,id) || !masteryRank(id,save.career.mastery[id]))) return save;
    return {...save,career:{...save.career,imprint:id}};
  }
  function proof(run) {
    const path=paths.indexOf(run.attuned);
    return best(run.coreId,{casts:run.skillCasts,feat:run.feat,paths:run.pathBoss && path>=0 ? 1<<path : 0});
  }
  function combine(a,b) {
    return {casts:Math.max(a.casts,b.casts),feat:Math.max(a.feat,b.feat),paths:a.paths|b.paths};
  }

  // Paying for a row unlocks both options. Only the selected one is applied.
  function perk(id,zh,en,description,detail) {
    return {id,get name(){return say(zh,en);},get detail(){return say(description,detail);} };
  }
  const talents = {
    scout: {color:'#7edfff',get name(){return say('勘探','Survey');},nodes:[
      [perk('tractor','收集','Collector','拾取半径 +15%','Pickup range +15%'),
       perk('thrust','推进','Thrusters','移动速度 +8%','Move speed +8%')],
      [perk('redraft','重构','Redraft','开局重骰 +1','Start with +1 reroll'),
       perk('relay','接力','Relay','中继奖励多 2 次重骰','+2 extra rerolls per relay')],
      [perk('headstart','抢跑','Head start','前 60 秒 经验 +10%','+10% XP for the first 60s'),
       perk('expedition','远征','Expedition','60 秒后 经验 +18%','+18% XP after 60s')]
    ]},
    armor: {color:'#79e6bb',get name(){return say('生存','Survival');},nodes:[
      [perk('hull','增厚','Hull','完整度上限 +10','Max hull +10'),
       perk('repair','自修','Repair','每秒回复 +0.35','Regenerate +0.35 hull/s')],
      [perk('buffer','缓冲','Buffer','碰撞伤害 −15%','Contact damage −15%'),
       perk('screen','偏光','Screen','普通敌弹伤害 −22%','Enemy orb damage −22%')],
      [perk('prism','棱镜','Prism','开局获得 1 次镜盾','Start with one ward'),
       perk('rescue','急救','Rescue','受击存活且不足 30% 时回 25%，每局一次','Heal 25% after surviving a hit below 30%, once')]
    ]},
    strike: {color:'#ffb775',get name(){return say('突袭','Assault');},nodes:[
      [perk('haste','点火','Ignition','施放后超频 1 秒','Gain 1s overdrive on cast'),
       perk('rupture','裂变','Rupture','坍缩伤害 +30%','Collapse damage +30%')],
      [perk('recharge','蓄能','Recharge','主动技冷却 −8%','Active cooldown −8%'),
       perk('reflux','回流','Reflux','坍缩减 1.2 秒主动技冷却','Collapse cuts cooldown by 1.2s')],
      [perk('refine','精炼','Refine','首件武器初始等级 +1','First weapon starts at +1'),
       perk('flare','耀斑','Flare','星爆充能 160 → 100 击破','Starburst in 100 kills, down from 160')]
    ]}
  };
  function perks(ranks={},alternates={}) {
    const active={};
    for (const [id,branch] of Object.entries(talents)) {
      for (let i=0;i<branch.nodes.length && i<ranks[id];i++) {
        active[branch.nodes[i][(alternates[id]>>i)&1].id]=true;
      }
    }
    return active;
  }
  function choose(save,id,rank,index,option) {
    const c=save.career;
    if (!own(talents,id) || c.talents[id]!==rank || !Number.isInteger(index) || index<0 || index>=rank ||
        (option!==0 && option!==1)) return save;
    const bit=1<<index,mask=option ? c.alternates[id]|bit : c.alternates[id]&~bit;
    if (mask===c.alternates[id]) return save;
    return {...save,career:{...c,alternates:{...c.alternates,[id]:mask}}};
  }
  const costs = [1,2,2];
  const count = mask => (mask&1)+((mask>>1)&1)+((mask>>2)&1);
  const stars = c => stages.reduce((sum,s)=>sum+count(c.records[s.id].mask),0);
  const spent = c => Object.keys(talents).reduce((sum,id)=>sum+costs.slice(0,c.talents[id]).reduce((a,b)=>a+b,0),0);
  const points = c => stars(c)-spent(c);
  const open = (c,id) => {
    const index = stages.findIndex(s=>s.id===id);
    return index===0 || (index>0 && !!c.records[stages[index-1].id].mask);
  };
  const recommend = c => stages.find(s=>!c.records[s.id].mask) || stages.find(s=>c.records[s.id].mask!==7) || stages[0];
  function refit(save,id,rank,delta) {
    const c=save.career;
    if (!own(talents,id) || !Number.isInteger(rank) || c.talents[id]!==rank ||
        (delta!==1 && delta!==-1) || rank+delta<0 || rank+delta>costs.length ||
        (delta>0 && costs[rank]>points(c))) return save;
    const alternates={...c.alternates,[id]:c.alternates[id]&((1<<(rank+delta))-1)};
    return { ...save, career:{ ...c, alternates, talents:{ ...c.talents, [id]:rank+delta } } };
  }
  function normalize(raw,profile,oldCore) {
    const legacy = !raw && own(catalog.cores,oldCore);
    const kept = legacy ? [oldCore] : Array.isArray(raw?.kept) ? ids.filter(id=>raw.kept.includes(id)) : [];
    const records = {};
    for (const s of stages) {
      const rec = raw?.records?.[s.id];
      // Stars two and three require a clear. A corrupted late record
      // cannot open a shortcut past an unplayed sector.
      const mask = open({records},s.id) && [1,3,5,7].includes(rec?.mask) ? rec.mask : 0;
      records[s.id] = { mask, fastest:mask ? Math.min(s.limit,number(rec.fastest)) : 0,
        bestTime:Math.min(s.limit,number(rec?.bestTime)), bestKills:number(rec?.bestKills), bestLevel:number(rec?.bestLevel) };
    }
    const scores = [profile,profile.riftRecord,profile.endlessRecord,...Object.values(profile.overrunRecords),...Object.values(records)];
    const c = { schema:2, kept, records, talents:{}, alternates:{}, bests:{}, tracked:null,
      mastery:{}, imprint:null,
      level:Math.max(number(raw?.level),...scores.map(r=>number(r?.bestLevel))) };
    // Migrate the previous rules once. A new run can never unlock through
    // the retired cumulative counters or a level recorded in a different run.
    if (raw?.schema!==2) {
      const seen=new Set(profile.logbook);
      const discoveries=group=>Object.keys(group).filter(id=>seen.has(id)).length;
      const earned={whitehole:c.level>=5,quasar:c.level>=20,wormhole:number(raw?.throws)>=4,
        magnetar:number(raw?.collapses)>=9,neutron:discoveries(book.guardians)>=2,binary:discoveries(book.recipes)>=3};
      c.kept=ids.filter(id=>kept.includes(id)||earned[id]);
    }
    for (const id of challenges) c.bests[id]=Math.min(trials[id].goal,number(raw?.bests?.[id]));
    const tracked=raw?.tracked;
    if (own(trials,tracked) && !c.kept.includes(tracked) && c.bests[tracked]<trials[tracked].goal) c.tracked=tracked;
    let budget=stars(c);
    for (const id of Object.keys(talents)) {
      let rank=0;
      while (rank<number(raw?.talents?.[id]) && rank<costs.length && budget>=costs[rank]) budget-=costs[rank++];
      c.talents[id]=rank;
      const mask=raw?.alternates?.[id];
      c.alternates[id]=Number.isInteger(mask) && mask>=0 && mask<=7 ? mask&((1<<rank)-1) : 0;
    }
    for (const id of ids) c.mastery[id]=best(id,unlocked({career:c},id) ? raw?.mastery?.[id] : null);
    const equippedId=raw?.imprint;
    if (own(imprints,equippedId) && masteryRank(equippedId,c.mastery[equippedId])) c.imprint=equippedId;
    return c;
  }

  // Capture once, before the save lock. A later tab may have cleared the
  // same stage or spent a star while this run was still in progress.
  function ticket(run) {
    const s=run.mission;
    const mask=s && run.phase==='won' && run.missionCleared ?
      1 | (run.hp>=run.maxHp*.5 ? 2:0) | (s.check(run)?4:0) : 0;
    const bests=Object.fromEntries(challenges.map(id=>[id,progress(run,id)]));
    return { id:s?.id, mask, level:run.level, bests, tracked:run.upgrades.target,
      core:run.coreId, proof:proof(run),
      time:run.elapsedSeconds, kills:run.kills, reward:run.reward(), found:run.voyage.unlocks(run) };
  }
  function firstBonus(c,t) {
    return t.id && t.mask && !c.records[t.id].mask ? mission(t.id).bonus : 0;
  }
  function settle(save,t) {
    const prev=save.career;
    const career={ ...prev, bests:{...prev.bests}, level:Math.max(prev.level,t.level) };
    for (const id of challenges) {
      career.bests[id]=Math.max(prev.bests[id],t.bests[id]);
      if (career.tracked===id && career.bests[id]===trials[id].goal) career.tracked=null;
    }
    if (own(imprints,t.core) && unlocked(save,t.core)) {
      career.mastery={...prev.mastery,[t.core]:combine(prev.mastery[t.core],t.proof)};
    }
    let dm=save.dm;
    if (t.id) {
      const r=prev.records[t.id];
      const next={ mask:r.mask|t.mask, fastest:t.mask ? Math.min(r.fastest || Infinity,t.time) : r.fastest,
        bestLevel:Math.max(t.level,r.bestLevel), bestTime:Math.max(t.time,r.bestTime), bestKills:Math.max(t.kills,r.bestKills) };
      career.records={...prev.records,[t.id]:next};
      dm=number(dm+t.reward+firstBonus(prev,t));
    }
    return { ...save, career, dm, logbook:book.merge(save.logbook,t.found) };
  }
  function delta(before,after,t) {
    const tracked=own(trials,t.tracked) ? {id:t.tracked,value:t.bests[t.tracked],best:after.career.bests[t.tracked]} : null;
    const id=t.core, prev=before.career.mastery[id], best=after.career.mastery[id];
    const mastery=best && {id,best,run:t.proof,rank:masteryRank(id,best),was:masteryRank(id,prev),
      advanced:best.casts>prev.casts || best.feat>prev.feat || best.paths!==prev.paths};
    return { mastery, tracked, bonus:firstBonus(before.career,t), stars:stars(after.career)-stars(before.career), mask:t.mask,
      unlocked:available(after).filter(id=>!unlocked(before,id)) };
  }
  return { stages, mission, starters, quest, unlocked, available, nextQuest, talents, costs, count, stars, points,
    castGoal, paths, imprints, masteryRank, powerOf, equipped, equip, proof, combine,
    open, recommend, refit, normalize, ticket, settle, delta, trials, progress, track, choose, perks };
})(typeof module==='undefined' ? Catalog : require('./catalog.js'),
   typeof module==='undefined' ? Frontier : require('./frontier.js'));
if (typeof module!=='undefined') module.exports=Career;
