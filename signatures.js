// The first mutation binds a primary, the second specializes or pairs it,
// and the third adds an automatic finisher. Neither extra spends a cast.
const Signatures = ((catalog,book,disk) => {
  const {say}=book;
  const tau=2*Math.PI;
  const skill=(zh,en,desc,detail,steps,apply)=>({
    get name(){ return say(zh,en); },
    text:rank=>say(desc,detail).replace('{n}',steps[rank-1]),
    cast:(run,rank,ctx)=>apply(run,steps[rank-1],ctx)
  });
  function volley(r,n,a,damage,x=r.x,y=r.y) {
    for (let i=0;i<n;i++) {
      const p=disk.projectile(r,x,y,a+tau*i/n,480,335,damage,'shard',r.core.color);
      p.pierce=1; p.hit=new Set();
    }
  }
  function blast(r,x,y,radius,damage) {
    disk.blast(r,x,y,radius,damage,r.core.color);
  }
  function arc(r,n,damage) {
    const used=new Set();
    for (let i=0;i<n;i++) {
      const target=disk.nearest(r,r.x,r.y,360,used,true);
      if (!target) break;
      used.add(target.id);
      r.arcHit(r.x,r.y,target,damage,r.core.color,i);
    }
    return used.size;
  }
  function cross(r,n,{angle}) {
    const dx=-Math.sin(angle), dy=Math.cos(angle);
    const x=r.x,y=r.y;
    r.fx('lance',x-dx*270,y-dy*270,{x2:x+dx*270,y2:y+dy*270,life:.34,color:r.core.color});
    for (const e of r.enemies.slice()) {
      const a=e.x-x,b=e.y-y;
      if (Math.abs(a*dx+b*dy)<=270 && Math.abs(a*dy-b*dx)<e.r+13) r.hit(e,n);
    }
  }
  function seal(r,n) {
    r.invulnerable=Math.max(r.invulnerable,n);
    r.fx('ring',r.x,r.y,{radius:75,color:r.core.color,life:.36});
  }
  function boost(r,key,n) { r[key]=Math.max(r[key],r.time+n); }
  const tree={
    singularity:{
      storm:skill('事件闪雷','Event arc','潮汐后追加 {n} 道雷击，优先首领。','Follow the pull with {n} arcs, prioritizing bosses.',
        [3,5,8],(r,n)=>arc(r,n,28)),
      tide:skill('深井','Gravity sink','在脚下留下持续 {n} 秒的引力井。','Leave a gravity well at your position for {n}s.',
        [1.5,2.5,4],(r,n)=>r.voyage.well(r,r.x,r.y,n)),
      drift:skill('越界','Slipstream','潮汐后加速并强化拾取 {n} 秒。','Boost speed and pickup range for {n}s after the pull.',
        [1.4,2.2,3],(r,n)=>{ boost(r,'speedBoostUntil',n); boost(r,'magnetBoostUntil',n); })
    },
    pulsar:{
      storm:skill('十字星芒','Crossfire','垂直于主光束再发一束，造成 {n} 伤害。','Fire a perpendicular beam for {n} damage.',
        [32,53,82],cross),
      tide:skill('磁极陷阱','Polar sink','在两束光的路径上各留一口 {n} 秒引力井。','Leave a well on each beam for {n}s.',
        [1,1.8,2.8],(r,n,{angle})=>{
          for (const d of [-128,128]) r.voyage.well(r,r.x+d*Math.cos(angle),r.y+d*Math.sin(angle),n);
        }),
      drift:skill('逐光','Light runner','极轴双束的加速延长至 {n} 秒。','Extend the beam speed boost to {n}s.',
        [1.9,2.7,3.6],(r,n)=>boost(r,'speedBoostUntil',n))
    },
    quasar:{
      storm:skill('日冕裂片','Corona','伴随震波向外射出 {n} 枚穿透碎片。','Launch {n} piercing shards with the eruption.',
        [8,14,22],(r,n,{angle})=>volley(r,n,angle,30)),
      tide:skill('回流','Reflux','喷发后返还本次消耗质量的 {n}%。','Recover {n}% of the mass spent on this eruption.',
        [45,75,100],(r,n,{mass})=>{ r.mass+=Math.min(14,Math.max(0,mass-50))*n/100; }),
      drift:skill('焰跃','Flare step','喷发时获得 {n} 秒无敌和加速。','Gain invulnerability and speed for {n}s when erupting.',
        [.5,.85,1.3],(r,n)=>{ seal(r,n); boost(r,'speedBoostUntil',n); })
    },
    wormhole:{
      storm:skill('穿界','Rift burst','落点引爆冲击波，造成 {n} 伤害。','Detonate at the exit for {n} damage.',
        [24,40,64],(r,n)=>blast(r,r.x,r.y,120,n)),
      tide:skill('坠门','Backdraft','在起点留下一口 {n} 秒引力井。','Leave a gravity well at the entrance for {n}s.',
        [1.2,2,2.8],(r,n,{x,y})=>r.voyage.well(r,x,y,n)),
      drift:skill('相位步','Phase step','折跃无敌 {n} 秒，穿过敌舰再加 0.42 秒。清除落点附近的敌弹。','Gain {n}s of immunity, plus 0.42s for blinking through a ship. Clear shots near the exit.',
        [.38,.58,.82],(r,n,ctx)=>{ seal(r,n+(ctx?.blinkBonus || 0)); r.clearShots(108); })
    },
    magnetar:{
      storm:skill('天罚','Thunderhead','磁暴后以 {n} 伤害再击一次首领或精英优先的目标。','Strike again for {n} damage, prioritizing a boss or elite.',
        [64,110,175],(r,n)=>arc(r,1,n)),
      tide:skill('捕星','Flux trap','在优先目标上形成持续 {n} 秒的引力井。','Open a well under a priority target for {n}s.',
        [1.8,3,4.5],(r,n)=>{
          const t=disk.nearest(r,r.x,r.y,360,null,true) || r;
          r.voyage.well(r,t.x,t.y,n);
        }),
      drift:skill('消磁','Degauss','磁暴清弹半径扩大至 {n}，加速 2 秒。','Clear shots within {n} and gain a 2s speed boost.',
        [220,300,400],(r,n)=>{ r.clearShots(n); r.speedBoostUntil=Math.max(r.speedBoostUntil,r.time+2); })
    },
    binary:{
      storm:skill('共振','Resonance','潮汐超频额外持续 {n} 秒。','Gain {n}s of extra overdrive.',
        [.45,.9,1.4],(r,n)=>r.extendOverdrive(n)),
      tide:skill('双潮','Twin tide','在两侧各引爆一次 {n} 伤害的震波。','Two shockwaves erupt on opposite sides for {n} damage each.',
        [26,43,68],(r,n,{angle})=>{
          for (const d of [-85,85]) blast(r,r.x+d*Math.cos(angle),r.y+d*Math.sin(angle),118,n);
        }),
      drift:skill('双星护航','Escort orbit','超频时清除近身敌弹并获得 {n} 秒无敌。','Clear nearby shots and become invulnerable for {n}s on overdrive.',
        [.5,.85,1.2],(r,n)=>{ r.clearShots(172); seal(r,n); })
    },
    whitehole:{
      storm:skill('反照','Albedo','击退后对 {n} 个远处目标放电。','After repulsion, arc to up to {n} targets in range.',
        [3,6,9],(r,n)=>arc(r,n,38)),
      tide:skill('白昼','First light','排斥额外修复 {n} 点完整度。','Restore {n} extra hull on repulsion.',
        [3,6,10],(r,n)=>{ r.hp=Math.min(r.maxHp,r.hp+n); }),
      drift:skill('星帆','Star sail','击退时投出 {n} 枚碎片并加速 1.8 秒。','Fire {n} shards and gain speed for 1.8s on repulsion.',
        [5,9,15],(r,n,{angle})=>{ volley(r,n,angle,23); boost(r,'speedBoostUntil',1.8); })
    },
    neutron:{
      storm:skill('碎甲','Fault line','星震后再造成相当于最大完整度 {n}% 的范围伤害。','Aftershock deals {n}% of max hull as area damage.',
        [20,35,55],(r,n)=>blast(r,r.x,r.y,210,r.maxHp*n/100)),
      tide:skill('地核','Iron core','星震后绞碎伤害提升至 2.1 倍，持续 {n} 秒。','Multiply shred damage by 2.1 for {n}s after the quake.',
        [1.5,2.5,3.8],(r,n)=>boost(r,'shredBoostUntil',n)),
      drift:skill('反冲','Afterburn','星震后立即重置反震并加速 {n} 秒。','Reset recoil and boost speed for {n}s after the quake.',
        [1.5,2.4,3.4],(r,n)=>{ r.recoilReady=r.time; boost(r,'speedBoostUntil',n); })
    }
  };
  function get(core,path) {
    return book.own(catalog.cores,core) && book.own(catalog.paths,path) ? tree[core][path] : null;
  }
  // Resolution is shared by the live draft and the port's route preview.
  // A path has two traits, so spending both locks it out of the last pick.
  const finisher=(zh,en,goal,desc,detail)=>({goal,get name(){return say(zh,en);},get text(){return say(desc,detail);}});
  const finishers={
    storm:finisher('万钧','Thunderfall',36,'每击破 36 艘敌舰，向最多 6 个目标各放电 44 伤害，冷却 1.5 秒。',
      'Every 36 ship kills, strike up to 6 targets for 44 each. Recharges in 1.5s.'),
    tide:finisher('碎星潮','Star tide',0,'每次坍缩引爆时，从中心射出 16 枚穿透碎片，每枚 28 伤害。',
      'Each collapse fires 16 piercing shards from its centre for 28 damage each.'),
    drift:finisher('踏星','Star step',300,'每移动 300，震击周围敌舰造成 55 伤害，获得 0.35 秒无敌。',
      'Every 300 units travelled, deal 55 damage nearby and gain 0.35s of protection.')
  };
  function link(core,primary,second,rank) {
    if (second===primary) return {name:say('专精','Specialize'),text:say('主动技冷却缩短 20%。','Reduce active cooldown by 20%.')};
    const node=get(core,second);
    return {name:say('双修','Pair')+' · '+node.name+' '+(rank===3?'II':'I'),text:node.text(rank===3 ? 2:1)};
  }
  function cast(run,ctx) {
    const node=get(run.coreId,run.attuned);
    if (!node || !run.mutations.size) return;
    const rank=Math.min(3,run.mutations.size);
    node.cast(run,rank,ctx);
    if (run.secondPath && run.secondPath!==run.attuned) get(run.coreId,run.secondPath).cast(run,rank-1,ctx);
    run.skillCasts++;
    if (run.seal==='binary' && run.voyage.fusions.length) run.extendOverdrive(run.voyage.fusions.length*run.sealPower);
    if (run.seal==='quasar' && ctx.mass>=150) {
      const target=disk.nearest(run,run.x,run.y,420,null,true);
      if (target && target.type!=='asteroid') {
        run.mass-=8;
        disk.blast(run,target.x,target.y,100,run.sealPower,catalog.cores.quasar.color);
      }
    }
  }
  function collapse(run,c,broken) {
    if (run.finisher==='tide') {
      volley(run,16,run.angle,28,c.x,c.y);
      run.fx('ring',c.x,c.y,{radius:c.radius,color:catalog.paths.tide.color,life:.47});
      run.finishes++;
    }
    if (run.seal==='singularity' && broken>=5) repair(run);
  }
  function repair(run) {
    if (run.hp<=0 || run.hp>=run.maxHp) return;
    const gain=Math.min(run.sealPower,run.maxHp-run.hp);
    run.hp+=gain;
    run.fx('label',run.x,run.y-32,{text:'+'+Math.ceil(gain),color:'#79e6bb',life:.7});
  }
  // Run outside the death loop so chain lightning cannot recursively fire.
  function step(run) {
    if (run.finisher==='storm' && run.finishCharge>=finishers.storm.goal && run.time>=run.finishReady) {
      if (arc(run,6,44)) {
        run.finishCharge=0;
        run.finishReady=run.time+1.5;
        run.finishes++;
      }
    } else if (run.finisher==='drift' && run.finishCharge>=finishers.drift.goal) {
      run.finishCharge-=finishers.drift.goal;
      run.finishes++;
      disk.blast(run,run.x,run.y,175,55,catalog.paths.drift.color,'pulse');
      seal(run,.35);
    }
    if (run.seal==='whitehole' && run.sealAt && run.time>=run.sealAt) {
      run.sealAt=0;
      repair(run);
    }
    if (run.seal==='pulsar' && run.sealDistance>=300) {
      const t=disk.nearest(run,run.x,run.y,420,null,true);
      if (!t || t.type==='asteroid') return;
      run.sealDistance-=300;
      const a=Math.atan2(t.y-run.y,t.x-run.x);
      for (let i=0;i<run.sealPower;i++) {
        const angle=a+(i-(run.sealPower-1)/2)*.16;
        disk.projectile(run,run.x,run.y,angle,510,480,22,'shard',catalog.cores.pulsar.color).target=t;
      }
    }
  }
  return {get,cast,link,finishers,step,collapse};
})(typeof module==='undefined' ? Catalog : require('./catalog.js'),
   typeof module==='undefined' ? Frontier : require('./frontier.js'),
   typeof module==='undefined' ? Disk : require('./disk.js'));
if (typeof module!=='undefined') module.exports=Signatures;
