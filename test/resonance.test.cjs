const test=require('node:test');
const assert=require('node:assert/strict');
const {Run,voyages}=require('../engine.js');
const Catalog=require('../catalog.js');
const Career=require('../career.js');
const Signatures=require('../signatures.js');
const I18n=require('../i18n.js');

function create(core='singularity',imprint,rank=3,mode='survival') {
  const r=new Run(core,{imprint:{id:imprint,rank}},()=>.35,mode);
  r.enemies=[]; r.time=10;
  return r;
}
function profile(raw) {
  const save={dm:0,logbook:[],overrunRecords:{}};
  save.career=Career.normalize(raw,save);
  return save;
}
function pick(r,...ids) {
  for (const path of ids) {
    r.level=Catalog.mutationLevels[r.mutations.size];
    r.phase='draft';
    r.choices=r.makeDraft();
    const match=r.choices.findIndex(card=>Catalog.pathOf[card.id]===path);
    assert.notEqual(match,-1,[r.coreId,r.attuned,r.secondPath,path].join('/'));
    assert.ok(r.choose(match));
  }
}
const foe=(r,x,y=0,hp=1,type='drifter')=>{
  const e=r.spawn(type,r.x+x,r.y+y);
  e.hp=e.maxHp=hp;
  return e;
};
function detonate(r,x=r.x) {
  r.collapse={x,y:r.y,radius:200,age:0,fired:false};
  r.updateCollapse(.46,r.stats());
  r.updateCollapse(.04,r.stats());
}
function boss(r) {
  const e=voyages.guardians.summon(r,'echo');
  r.kill(e,false);
}

test('all eight pilots can draft every legal three-pick route, with no fourth trait or duplicate cast',()=>{
  for (const id of Object.keys(Catalog.cores)) {
    let routes=0;
    for (const main of Career.paths) for (const second of Career.paths) for (const end of Career.paths) {
      const r=create(id);
      pick(r,main,second);
      if (main===second && second===end) {
        assert.ok(r.makeDraft(null,24).every(card=>Catalog.pathOf[card.id]!==end));
        continue;
      }
      pick(r,end);
      routes++;
      assert.deepEqual([r.attuned,r.secondPath,r.finisher],[main,second,end]);
      assert.equal(r.mutations.size,3);
      const cooldown=Catalog.cores[id].active.cd*(main===second ? .8:1);
      assert.equal(r.activeCooldown,cooldown);
      assert.ok(r.triggerActive(1,0));
      assert.ok(!r.triggerActive(1,0));
      assert.equal(r.skillCasts,1);
      assert.ok(Math.abs(r.activeRemaining-cooldown)<1e-8);
    }
    assert.equal(routes,24);
  }
});

test('dual casting upgrades both effects with one cost and no duplicate guardian interrupt',()=>{
  const r=create('quasar');
  r.mass=200;
  pick(r,'storm','tide');
  const e=voyages.guardians.summon(r,'echo');
  e.x=r.x+165; e.y=r.y;
  voyages.guardians.mark(r,e,'lane',e.x,e.y,0,320,14,1,10);
  assert.ok(r.triggerActive());
  assert.equal(r.voyage.breaks,1);
  assert.equal(r.shots.length,14);
  assert.equal(r.mass,200-14*.55);
  pick(r,'drift');
  r.shots.length=0;
  r.time+=8;
  assert.ok(r.triggerActive());
  assert.equal(r.shots.length,22);
  assert.equal(r.mass,200-14*(.55+.25));
  const mono=create('quasar');
  pick(mono,'storm','storm');
  assert.ok(mono.triggerActive());
  assert.equal(mono.shots.length,14);
});

test('Thunderfall charges from real ships and discharges outside the kill loop with a cooldown',()=>{
  const r=create();
  pick(r,'tide','drift','storm');
  r.kill(foe(r,40,0,1,'asteroid'),false);
  r.kill(Object.assign(foe(r,80),{module:true}),false);
  assert.equal(r.finishCharge,0);
  for (let i=0;i<36;i++) r.kill(foe(r,35),false);
  Signatures.step(r);
  assert.equal(r.finishes,0);
  const targets=Array.from({length:8},(_,i)=>foe(r,90+i));
  Signatures.step(r);
  assert.equal(targets.filter(e=>e.dead).length,6);
  assert.equal(r.finishCharge,0);
  assert.equal(r.finishes,1);
  for (let i=0;i<40;i++) r.kill(foe(r,80),false);
  Signatures.step(r);
  assert.equal(r.finishes,1);
  r.time+=1.51;
  Signatures.step(r);
  assert.equal(r.finishes,2);
});

test('Star tide fires once at the collapse centre, while Star step counts actual distance including blinks',()=>{
  const r=create();
  pick(r,'tide','drift','tide');
  detonate(r,r.x-60);
  assert.equal(r.finishes,1);
  assert.equal(r.shots.length,16);
  assert.ok(r.shots.every(p=>p.x===r.x-60 && p.pierce===1 && p.damage===28));
  const jump=create('wormhole');
  jump.trackTravel(400,0);
  pick(jump,'tide','storm','drift');
  assert.equal(jump.finishCharge,0);
  jump.trackTravel(179,0);
  assert.ok(jump.triggerActive(1,0));
  const close=foe(jump,40,0,100);
  Signatures.step(jump);
  assert.equal(jump.finishes,0);
  jump.trackTravel(0,1.25); Signatures.step(jump);
  assert.equal(jump.finishes,1);
  assert.equal(close.hp,45);
  assert.equal(jump.invulnerable,.35);
  assert.ok(Math.abs(jump.finishCharge-.25)<1e-8);
});

test('three different path victories merge across profiles without adding partial feats or erasing the equipped seal',()=>{
  const first=create(), second=create(), third=create();
  boss(first);
  pick(first,'storm');
  assert.equal(Career.proof(first).paths,0);
  pick(second,'tide'); pick(third,'drift');
  first.skillCasts=3; second.skillCasts=1; first.feat=3; second.feat=5;
  for (const r of [first,second,third]) boss(r);
  const a=Career.ticket(first), b=Career.ticket(second), c=Career.ticket(third);
  const init=profile();
  const starter=Career.settle(init,a);
  const equipped=Career.equip(starter,'singularity');
  assert.deepEqual(Career.equipped(equipped),{id:'singularity',rank:1});
  const saved=Career.settle(Career.settle(equipped,b),b);
  assert.deepEqual(saved.career.mastery.singularity,{casts:3,feat:5,paths:3});
  assert.equal(Career.equipped(saved).rank,1);
  assert.equal(Career.equip(saved,'pulsar'),saved);
  const final=Career.settle(saved,c);
  assert.equal(Career.equipped(final).rank,2);
  assert.deepEqual(Career.settle(Career.settle(equipped,c),b).career,final.career);
  assert.deepEqual(profile(final.career).career,final.career);
  assert.equal(Career.equipped(Career.equip(final,null)),null);
  assert.deepEqual(init.career.mastery.singularity,{casts:0,feat:0,paths:0});
  const delta=Career.delta(saved,final,c);
  assert.ok(delta.mastery.advanced);
  assert.deepEqual([delta.mastery.was,delta.mastery.rank],[1,2]);
  third.feat=8;
  assert.equal(Career.equipped(Career.settle(final,Career.ticket(third))).rank,3);
});

test('old and malformed mastery fields cannot grant unearned seals or inject arbitrary power',()=>{
  for (const id of ['quasar','__proto__','toString','singularity',{},null]) {
    const save=profile({schema:2,imprint:id,mastery:{
      singularity:{casts:Infinity,feat:-5,paths:9},quasar:{casts:99,feat:99,paths:7}
    }});
    assert.equal(Career.equipped(save),null);
    assert.equal(save.career.imprint,null);
    assert.deepEqual(save.career.mastery.singularity,{casts:0,feat:0,paths:0});
    assert.deepEqual(save.career.mastery.quasar,{casts:0,feat:0,paths:0});
    assert.equal(Career.equip(save,id),save);
  }
  for (const rank of [0,1.1,4,'2',null]) assert.equal(Career.powerOf({id:'binary',rank,power:999}),0);
  assert.equal(Career.powerOf({id:'binary',rank:2,power:999}),.55);
  assert.equal(Career.powerOf({id:'constructor',rank:2}),0);
});

test('personal goals count only the correct resource, direction, targets and timing',()=>{
  const pull=create();
  for (let i=0;i<8;i++) foe(pull,35+i,30);
  foe(pull,65,0,1,'asteroid');
  assert.ok(pull.triggerActive());
  assert.equal(pull.feat,8);
  assert.equal(pull.skillCasts,0);
  const beam=create('pulsar');
  for (let i=0;i<4;i++) foe(beam,150+i);
  assert.ok(beam.triggerActive());
  assert.equal(beam.feat,0);
  beam.time+=6;
  for (const x of [-140,-120,100,145]) foe(beam,x);
  foe(beam,96,0,1,'asteroid');
  assert.ok(beam.triggerActive());
  assert.equal(beam.feat,4);
  const eruption=create('quasar');
  for (const mass of [63,64]) {
    eruption.time+=8; eruption.mass=mass;
    for (let i=0;i<10;i++) foe(eruption,135,i*4);
    assert.ok(eruption.triggerActive());
    assert.equal(eruption.feat,mass===64?10:0);
  }
  const jump=create('wormhole');
  for (const x of [-15,25,97,130]) foe(jump,x);
  foe(jump,29,70); foe(jump,50,0,1,'asteroid'); foe(jump,71).phased=true;
  assert.ok(jump.triggerActive(1,0));
  assert.equal(jump.feat,2);
  const zap=create('magnetar');
  for (let i=0;i<8;i++) foe(zap,125+i*12);
  assert.ok(zap.triggerActive());
  assert.equal(zap.feat,8);
  const pair=create('binary');
  pair.kill(foe(pair,40),true);
  assert.equal(pair.feat,0);
  assert.ok(pair.triggerActive());
  pair.time+=2.59;
  for (let i=0;i<35;i++) pair.kill(foe(pair,50),false);
  pair.time+=.02; pair.kill(foe(pair,90),true);
  assert.equal(pair.feat,35);
  pair.time+=6; assert.ok(pair.triggerActive());
  pair.kill(foe(pair,50),true);
  assert.equal(pair.feat,35);
  const repulse=create('whitehole');
  for (let i=0;i<7;i++) repulse.hostileOrb(repulse.x+i*5,repulse.y,0,140,9);
  repulse.hostile[0].life=0;
  repulse.hostileOrb(repulse.x+230,repulse.y,0,140,9);
  assert.ok(repulse.triggerActive());
  assert.equal(repulse.feat,6);
  const iron=create('neutron');
  foe(iron,70,0,1,'asteroid');
  iron.hurt(2);
  assert.equal(iron.feat,0);
  foe(iron,75,0,500); foe(iron,80,0,500);
  for (let i=0;i<3;i++) {
    iron.time+=2; iron.invulnerable=0; iron.hurt(2);
  }
  assert.equal(iron.feat,3);
  for (const r of [pull,beam,eruption,jump,zap,pair,repulse,iron]) {
    const id=r.coreId;
    const initial=profile({schema:2,kept:[id]});
    const after=Career.settle(initial,Career.ticket(r));
    assert.equal(after.career.mastery[id].feat,Career.imprints[id].goal);
    assert.equal(Career.equipped(Career.equip(after,id)).rank,1);
  }
});

test('seals remain dormant through the opening and can transfer to a different character in every mode',()=>{
  for (const mode of Object.keys(Catalog.modes)) for (const id of Object.keys(Career.imprints)) {
    const r=create(id==='pulsar'?'singularity':'pulsar',id,2,mode);
    r.level=7;
    assert.equal(r.seal,null);
    r.trackTravel(320,0); r.hurt(5);
    assert.equal(r.sealDistance,0);
    assert.equal(r.sealAt,0);
    assert.equal(r.invulnerable,.6);
    pick(r,'storm');
    assert.equal(r.seal,id);
    assert.equal(r.sealPower,Career.imprints[id].values[1]);
  }
});

test('Renewal needs five ships and Light trail holds at most one volley without a live target',()=>{
  const r=create('pulsar','singularity',2);
  r.hp=30; pick(r,'storm');
  for (const total of [4,5]) {
    for (let i=0;i<total;i++) foe(r,50+i);
    foe(r,48,0,1,'asteroid');
    detonate(r);
    assert.equal(r.hp,total===5?33:30);
  }
  const p=create('singularity','pulsar');
  pick(p,'tide'); p.trackTravel(600,0);
  Signatures.step(p);
  assert.equal(p.shots.length,0);
  const target=foe(p,120); Signatures.step(p); Signatures.step(p);
  assert.equal(p.shots.length,5);
  assert.ok(p.shots.every(s=>s.target===target && s.damage===22));
});

test('Starfire only charges for a valid target and Rewind refunds exactly one successful interruption',()=>{
  const r=create('binary','quasar');
  pick(r,'drift'); r.mass=165;
  r.triggerActive(); assert.equal(r.mass,165);
  const e=foe(r,305,0,360); r.time+=8; r.mass=149;
  r.triggerActive(); assert.equal(e.hp,360);
  r.time+=8; r.mass=150;
  r.triggerActive(); assert.equal(r.mass,142); assert.equal(e.hp,290);
  const jump=create('wormhole','wormhole',1);
  pick(jump,'tide');
  jump.triggerActive(); assert.equal(jump.activeRemaining,3);
  jump.time+=5;
  const guard=voyages.guardians.summon(jump,'echo');
  guard.x=jump.x+155;guard.y=jump.y;
  voyages.guardians.mark(jump,guard,'lane',guard.x,guard.y,0,320,14,1,10);
  jump.triggerActive();
  assert.equal(jump.voyage.breaks,1);
  assert.equal(jump.activeRemaining,2);
  assert.equal(jump.activeReady,jump.blinkReady);
});

test('Polarity and Conjunction trigger on elite kills and equipped fusions only',()=>{
  const magnet=create('singularity','magnetar',2);
  pick(magnet,'drift');
  magnet.kill(foe(magnet,30),false);
  assert.equal(magnet.magnetBoostUntil,0);
  magnet.kill(Object.assign(foe(magnet,50),{elite:true}),false);
  assert.equal(magnet.magnetBoostUntil,12);
  magnet.time+=4; boss(magnet);
  assert.equal(magnet.magnetBoostUntil,16);
  const pair=create('pulsar','binary');
  pick(pair,'tide');
  pair.triggerActive(); assert.equal(pair.overdriveUntil,0);
  pair.time+=8;
  pair.voyage.fusions.push('a','b');
  pair.triggerActive(); assert.equal(pair.overdriveUntil,pair.time+1.5);
});

test('Afterglow postpones its one heal on a second hit and Iron veil respects blocks and cooldown',()=>{
  const r=create('pulsar','whitehole');
  pick(r,'drift');
  r.hurt(18); r.time+=3; r.invulnerable=0; r.hurt(18);
  r.time+=4;
  Signatures.step(r); assert.equal(r.hp,r.maxHp-36);
  r.time+=1; Signatures.step(r); Signatures.step(r);
  assert.equal(r.hp,r.maxHp-24);
  r.invulnerable=0; r.hurt(999);
  r.time+=5; Signatures.step(r); assert.equal(r.hp,0);
  const iron=create('pulsar','neutron',2);
  pick(iron,'tide'); iron.voyage.gridWard=true;
  iron.hurt(4); assert.equal(iron.sealAt,0);
  iron.invulnerable=0; iron.hurt(4); assert.equal(iron.invulnerable,1.1);
  iron.time+=2; iron.invulnerable=0; iron.hurt(4); assert.equal(iron.invulnerable,.6);
  iron.time+=2; iron.invulnerable=0; iron.hurt(4); assert.equal(iron.invulnerable,1.1);
});

test('seal and finisher copy changes language at display time and exposes every rank',()=>{
  try {
    for (const lang of ['en','zh']) {
      I18n.setLang(lang);
      for (const def of Object.values(Career.imprints)) {
        const labels=[1,2,3].map(i=>def.text(i));
        assert.equal(new Set(labels).size,3);
        for (const t of [def.name,def.trial,...labels]) assert.equal(/[\u4e00-\u9fff]/.test(t),lang==='zh',t);
      }
      for (const def of Object.values(Signatures.finishers)) assert.equal(/[\u4e00-\u9fff]/.test(def.text),lang==='zh');
    }
  } finally { I18n.setLang('zh'); }
});
