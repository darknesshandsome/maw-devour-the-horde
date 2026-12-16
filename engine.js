const MAW = ((catalog, disk, i18n, voyages, career, signatures) => {
  const {guardians,book}=voyages;
  const tr = (key, vars) => i18n ? i18n.t(key, vars) : key;
  const noticeText = (key, vars) => () => tr(key, vars);
  const WIDTH = 2400, HEIGHT = 1800, DURATION = 600, TAU = Math.PI*2;
  const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
  const ship = e => !e.module && e.type!=='asteroid';
  const additionError = (a,b,total) => a>=b ? (a-total)+b : (b-total)+a;
  const xpNeeded = level => 10+5*level+level*level;
  const CHAIN = { goal:6, window:3.2, charge:.45, cooldown:3, warning:.8, keeperBonus:.35 };
  const INTAKE_MERGE = .26;
  const LOW_HULL = .3;
  const LEECH_DRAIN = 2;
  const FX_LIMITS = { hitLabel:18, infall:14, burst:32 };
  const BUFFS = [
    { id:'overdrive', until:'overdriveUntil', key:'buffOverdrive', color:'#e29d48' },
    { id:'siphon', until:'siphonUntil', key:'buffSiphon', color:'#6cc9c0' },
    { id:'frenzy', until:'frenzyUntil', key:'buffFrenzy', color:'#c99ae6' },
    { id:'magnetBoost', until:'magnetBoostUntil', key:'buffMagnet', color:'#82d98e' },
    { id:'shredBoost', until:'shredBoostUntil', key:'buffShred', color:'#e29d48' },
    { id:'speedBoost', until:'speedBoostUntil', key:'buffSpeed', color:'#79c9dc' }
  ];
  const bodyRadius = size => 10+6*size;
  const ACTIVE_BUFFER = .08;
  const MAX_STEP = .1;
  const OPENING_DURATION = 45;
  const FIRST_MAIN_PINCER = 165;
  // One world-space approach on every display. A formation has room to fan
  // out before braking, even when the pilot is against the shrinking wall.
  const ARRIVAL={ radius:540, brake:210, cutoff:4.5, speed:165 };
  // Real seconds. Leave gaps between locked lanes for the close-range attacks.
  const HUNT = {
    standard:{ pincers:[9,33,57,82,109,134], charges:[16,25,41,50,67,76,92,101,119,127,146] },
    rift:{ pincers:[7,20,32,42], charges:[12,25,37] },
    volleys:{
      survival:[6,21,38,55,75,94,116,140],
      rift:[5,10,14,18,23,27,31,35,39,43,47],
      endless:[6,14,21,30,38,47,55,65,75,85,94,105,116,130,140,152]
    }
  };
  const LIGHT_WING = [0,0,0,3,7,12,16,20,24,28];
  const STARBURST = { charge:160, radius:400, damage:105 };
  const MILESTONES = { swarm:OPENING_DURATION, secondSwarm:115, fleet:180, knight:270, outer:360, dwarf:510, shrink:540 };
  const DASH = { knight:{ speed:440, duration:.62, warning:.75 }, charger:{ speed:305, duration:.62, warning:.65 } };
  const SPITTER = { range:300, warning:.45, fan:[-.36,0,.36], fanDamage:.18 };
  const NOVA = { warning:1.2, gap:.49, speed:215, width:7, reach:365, damage:18 };
  const SLAM_RADIUS=315;
  const BEACON_RADIUS=36;
  const ENDLESS_ANOMALY_INTERVAL=105;
  const RELAY={ radius:38, duration:12, standard:[22,150,330,465,566], rift:[15,45,99,140], endlessStart:686 };
  const FLEET={ warning:1.35, speed:445, reach:615, width:13, damage:23 };
  const VOLATILE={ fuse:.6, radius:90, hullDamage:18, enemyDamage:40, devourBonus:8 };
  const MOTE_CAP=260;
  const ENDLESS_BOSS_START=660, ENDLESS_BOSS_INTERVAL=150;
  // Sector events use elapsed run time, including in Rift Blitz.
  const MASS_RAIN={ start:132, riftStart:92, endlessOffset:15, duration:15, cadence:1.5, distance:245, speed:120, moteValue:2 };
  const GRAVITY_TIDE={ start:303, riftStart:123, endlessOffset:51, duration:20, pull:1.35, evaporation:1.5 };
  const waves=catalog.waves.map(wave => {
    const entries=Object.entries(wave);
    return { entries, total:entries.reduce((sum, entry) => sum+entry[1],0) };
  });
  const crossed=(before,now,mark) => before<mark && now>=mark;
  const wraithPhase=e => 1.5-(e.age+e.seed)%4;
  // Fixed steps and duration literals may put the same deadline a float apart.
  const reached=(now,mark) => now>=mark || (Number.isFinite(mark) && mark-now<=mark*Number.EPSILON);
  function sectorEventMark(event,mode,now) {
    if (mode==='rift') return event.riftStart;
    const firstRepeat=ENDLESS_BOSS_START+event.endlessOffset;
    if (mode==='endless' && now>=firstRepeat) {
      return firstRepeat+Math.floor((now-firstRepeat)/ENDLESS_BOSS_INTERVAL)*ENDLESS_BOSS_INTERVAL;
    }
    return event.start;
  }
  function nextSectorEventMark(event,mode,now) {
    const mark=sectorEventMark(event,mode,now);
    if (mark>now) return mark;
    if (mode==='endless') return Math.max(ENDLESS_BOSS_START+event.endlessOffset,mark+ENDLESS_BOSS_INTERVAL);
    return Infinity;
  }
  const prioritySounds=new Set(['inversion','impact','warning','boss','bossDown','hurt','active','warp','ready','level','win','synergy','anomaly','gate','evade','mutation','shield','echo','starburst']);
  const inNovaGap=(angle,opening) => Math.abs(Math.sin(angle-opening))<=Math.sin(NOVA.gap);

  // Motes move together during pickups. During a volley, only a recycled
  // slot moves, changing at most two adjacent distances. Keep the minimum
  // for each 16 pairs, preserving the first pair on exact ties.
  class MotePairs {
    constructor() {
      const count=Math.ceil((MOTE_CAP-1)/16);
      this.best=new Float64Array(count);
      this.left=new Uint16Array(count);
      this.invalidate();
    }
    invalidate() { this.best.fill(-1); }
    recycle(motes) {
      let min=Infinity, left=0;
      for (let block=0; block<this.best.length; block++) {
        if (this.best[block]<0) {
          const start=block*16, end=Math.min(start+16,motes.length-1);
          let d=Infinity, index=start;
          for (let i=start; i<end; i++) {
            const a=motes[i], b=motes[i+1];
            const d2=(a.x-b.x)**2+(a.y-b.y)**2;
            if (d2<d) {
              d=d2; index=i;
              if (!d) break;
            }
          }
          this.best[block]=d; this.left[block]=index;
        }
        if (this.best[block]<min) {
          min=this.best[block]; left=this.left[block];
          if (!min) break;
        }
      }
      const slot=motes[left].value<=motes[left+1].value ? left : left+1;
      this.best[slot>>4]=-1;
      if (slot) this.best[(slot-1)>>4]=-1;
      const small=motes[slot], neighbor=motes[slot===left ? left+1 : left];
      const total=neighbor.value+small.value;
      const carry=(neighbor.residue ?? 0)+(small.residue ?? 0)+additionError(neighbor.value,small.value,total);
      neighbor.value=total+carry;
      neighbor.residue=(total-neighbor.value)+carry;
      neighbor.age=Math.min(neighbor.age,small.age);
      return small;
    }
  }

  // Keep only the strongest contact on each of four different hulls.
  // A late area attack can resolve hundreds of hits before the next draw.
  class ImpactBatch {
    constructor() {
      this.points=Array.from({length:4},()=>({}));
      this.hits=0; this.count=0;
    }

    record(e,amount,angle) {
      this.hits++;
      const points=this.points;
      let i=0;
      while (i<this.count && points[i].id!==e.id) i++;
      if (i<this.count && points[i].amount>=amount) return;
      if (i===points.length) {
        if (points[i-1].amount>=amount) return;
        i--;
      } else if (i===this.count) this.count++;
      const p=points[i];
      while (i>0 && points[i-1].amount<amount) {
        points[i]=points[i-1]; i--;
      }
      points[i]=p;
      p.x=e.x-Math.cos(angle)*e.r; p.y=e.y-Math.sin(angle)*e.r;
      p.id=e.id; p.color=e.color; p.angle=angle; p.amount=amount;
      p.armored=e.boss || e.elite || e.type==='husk' || e.type==='anchor';
    }

    clear() { this.hits=0; this.count=0; }
  }

  class Run {
    constructor(coreId='singularity', upgrades={}, random=Math.random, modeId='survival', overrun=false) {
      this.coreId=coreId; this.core=catalog.cores[coreId]; this.upgrades=upgrades; this.random=random;
      this.mission=career.mission(upgrades.mission);
      this.missionCleared=false;
      if (this.mission) modeId='rift';
      this.modeId=modeId;
      this.mode=this.mission ? {...catalog.modes.rift,duration:this.mission.limit} : catalog.modes[modeId];
      this.overrun=overrun;
      this.talents=upgrades.talents || {};
      this.perks=career.perks(this.talents,upgrades.alternates);
      this.rescueUsed=false;
      this.hunt=modeId==='rift' ? HUNT.rift : HUNT.standard;
      this.x=WIDTH/2; this.y=HEIGHT/2; this.time=0; this.timeError=0; this.phase='running';
      this.mass=this.core.mass+25*(upgrades.mass || 0);
      this.maxHp=100+(this.core.hull||0)+25*(upgrades.hull||0)+(this.perks.hull ? 10:0); this.hp=this.maxHp;
      this.level=1; this.xp=0; this.consumed=0; this.consumedError=0; this.kills=0; this.bossKills=0;
      this.metrics={ massDevoured:0, enemiesDevoured:0, enemiesDestroyed:0, longestChain:0, damageTaken:0 };
      this.angle=0; this.outerAngle=0; this.weapons=[]; this.passives={}; this.choices=[];
      this.synergies=new Set(); this.rerolls=2+(upgrades.reroll||0)+(this.perks.redraft ? 1:0);
      this.mutations=new Set();
      this.catchAt=0; this.mod=null; this.modCharge=0; this.modReady=0;
      this.pathPoints={ storm:0,tide:0,drift:0 };
      this.trainingRanks={};
      for (const path of Object.keys(catalog.paths)) {
        const rank=upgrades.training?.[path];
        this.trainingRanks[path]=Number.isInteger(rank) && catalog.training[rank-1] ? rank : 0;
      }
      this.attuned=null; this.training=0; this.pathOffers=0;
      this.secondPath=null; this.finisher=null;
      this.finishCharge=0; this.finishReady=0; this.finishes=0;
      this.skillCasts=0; this.feat=0; this.pathBoss=false; this.overdriveKills=0;
      this.sealPower=career.powerOf(upgrades.imprint);
      this.imprint=this.sealPower ? {id:upgrades.imprint.id,rank:upgrades.imprint.rank} : null;
      this.seal=null; this.sealAt=0; this.sealDistance=0;
      this.guardPath=null; this.awakened=null;
      this.stormAt=0; this.tideAt=0; this.pathDistance=0;
      this.starburst=null; this.starbursts=0;
      this.trailDistance=0; this.echoAt=0; this.polarisAt=0; this.shellAt=0;
      this.enemies=[]; this.shots=[]; this.hostile=[]; this.motes=[]; this.zones=[];
      this.effects=[]; this.sounds=[]; this.sequence=0; this.invulnerable=0;
      this.effectCounts={ hitLabel:0, infall:0, burst:0 };
      this.stepStats={}; this.worldBounds={};
      this.impacts=new ImpactBatch(); this.eliteKills=0;
      this.cast={ time:-Infinity, x:this.x, y:this.y };
      this.damageFx={ time:-Infinity, strength:0, angle:0, contact:false, directed:false };
      this.defeatCause=null;
      this.chain=0; this.chainUntil=0; this.lastSwallowAt=0; this.collapse=null; this.collapseReady=0; this.collapses=0;
      this.bossWaves=[]; this.volatileFuses=[];
      this.bestCollapse=0; this.cleanGates=0; this.oreDevoured=0;
      this.facingX=1; this.facingY=0; this.blinkReady=0; this.activeReady=0; this.recoilReady=0;
      this.courseX=0; this.courseY=0;
      this.vx=0; this.vy=0;
      this.bufferedActive=null;
      this.shredBoostUntil=0; this.speedBoostUntil=0; this.overdriveUntil=0; this.siphonUntil=0; this.magnetBoostUntil=0; this.frenzyUntil=0;
      this.anomaly=null; this.nextAnomaly=95; this.nextEndlessBoss=ENDLESS_BOSS_START; this.nextEndlessBreach=630;
      this.massRain=null; this.gravityTideUntil=0;
      this.spawnCredit=0; this.nextElite=overrun ? 60 : 150; this.nextPulse=FIRST_MAIN_PINCER;
      this.surgeEnd=0; this.surgeFactor=1; this.meteorsLeft=0; this.nextMeteor=360;
      this.nextFleet=3; this.fronts=[]; this.breach=null; this.bountyDM=0; this.salvageUntil=0;
      this.relay=null; this.relays=0;
      this.bestVolley=0; this.volleyUntil=0; this.intakeMass=0; this.intakeGain=0; this.intakeUntil=0; this.intakeAt=-Infinity;
      this.shake=0; this.banner=null; this.bossWarning=null; this.fleetWarning=null; this.sectorWarning=null;
      this.voyage=new voyages.Flight(0);
      this.voyage.gridWard=!!this.perks.prism;
      this.core.starters.forEach((id,i) => this.addWeapon(id,i*3));
      if (this.perks.refine) this.weapons[0].level++;
      this.syncSynergies(true);
      // A rich first rock still teaches feeding. The following fragments
      // and light escorts leave room to fight between the first upgrades.
      for (const [dx,dy] of [[52,-16],[113,-38],[168,-50],[216,-39],[253,-10],[269,34],[-145,85]]) {
        const rock=this.spawn('asteroid',this.x+dx,this.y+dy);
        if (dx!==52) rock.mass=5;
      }
      for (let i=0; i<22; i++) {
        const scout=this.spawn(i%5===0 ? 'asteroid' : 'drifter');
        scout.mass=scout.type==='asteroid' ? 6 : 2;
      }
      for (const [angle,count] of [[-1.35,9],[1.4,11],[3.05,14]]) {
        this.launchFleet(this.arrival(angle+(this.random()-.5)*.24),count,false);
      }
      this.voyage.seed=(this.enemies[0].seed*42949672)>>>0;
      if (this.mission) {
        this.voyage.stage=1;
        this.voyage.guardianAt=this.mission.bossAt;
        this.voyage.found.add(this.mission.id);
        this.voyage.enter(this,this.mission.id);
      }
    }

    stats(out={}) {
      const p=this.passives, m=this.mass, size=(m/100)**.33;
      const spdMult=this.time<this.speedBoostUntil ? 1.38 : 1;
      const rotMult=this.time<this.overdriveUntil ? 2.4 : 1;
      const shredMult=this.time<this.shredBoostUntil ? 2.1 : 1;
      const magMult=(this.time<this.siphonUntil || this.time<this.magnetBoostUntil) ? 4.5 : 1;
      out.pull=Math.min(320,90*size*this.core.pull*(1+.12*(p.horizon||0))*(1+.08*(this.upgrades.horizon||0)));
      out.core=bodyRadius(size);
      out.speed=Math.max(95,150-.03*m)*this.core.speed*(1+.08*(p.speed||0))*spdMult;
      out.evaporation=Math.min(.02,.008+.000004*m)*this.core.evaporation*(1-.12*(p.shield||0));
      out.shred=(4+m/100)*shredMult;
      out.shredDps=out.shred*(1+.2*(p.horizonEdge||0));
      out.grip=1+.15*(p.grip||0);
      out.rotation=this.core.rotation*(1+.15*(p.rotation||0))*rotMult;
      if (this.pathPoints.storm>=3) out.rotation*=1.14;
      if (this.pathPoints.tide>=3) out.shredDps*=1.35;
      if (this.pathPoints.drift>=3) out.speed*=1.1;
      out.magnet=70*(this.core.magnet||1)*(1+.25*(p.magnet||0))*magMult*(this.perks.tractor ? 1.15:1);
      out.regen=.25+.6*(p.regen||0)+(this.perks.repair ? .35:0);
      if (this.perks.thrust) out.speed*=1.08;
      if (this.voyage.contracts.has('hunger')) { out.regen=0; out.shredDps*=2; }
      if (this.gravityTideActive) {
        out.pull*=GRAVITY_TIDE.pull;
        out.evaporation*=GRAVITY_TIDE.evaporation;
      }
      return out;
    }

    waveAt(time) { return this.mode.endless ? time : time*(this.mission?.wave || DURATION)/this.mode.duration; }
    get waveTime() { return this.waveAt(this.time); }
    get activeCooldown() {
      const focused=this.attuned && this.secondPath===this.attuned;
      return (this.core.active?.cd || 3)*(this.perks.recharge ? .92:1)*(focused ? .8:1);
    }
    get elapsedSeconds() {
      const whole=Math.floor(this.time);
      return reached(this.time,whole+1) ? whole+1 : whole;
    }
    get outerUnlocked() { return this.waveTime>=MILESTONES.outer; }
    get pathWeapon() { return catalog.paths[this.attuned]?.outer; }
    outerAvailable(id) { return this.outerUnlocked || this.pathWeapon===id || this.voyage.licensed(id); }
    get coreRadius() { return bodyRadius((this.mass/100)**.33); }
    get gravityTideActive() { return this.time<this.gravityTideUntil; }
    get chainGoal() { return reached(this.time,this.frenzyUntil) ? CHAIN.goal : 3; }
    get chainWindow() { return CHAIN.window+CHAIN.keeperBonus*(this.passives.chainKeeper||0); }
    get chainLive() { return this.chain>0 && !reached(this.time,this.chainUntil); }
    get chainExpiring() {
      return this.chainLive && !this.collapse && this.chainUntil-this.time<=CHAIN.warning;
    }
    get lowHull() { return this.hp/this.maxHp<LOW_HULL; }
    get shielded() { return this.mutations.has('shell') && reached(this.time,this.shellAt); }
    get starburstReady() { return this.starburst===this.starburstGoal; }
    get starburstGoal() { return this.perks.flare ? 100 : STARBURST.charge; }
    chooseCourse(index) { return this.voyage.choose(this,index); }
    get visibleBanner() {
      if (this.bossWarning?.until>this.time) return this.bossWarning;
      if (this.fleetWarning?.until>this.time) return this.fleetWarning;
      if (this.sectorWarning?.until>this.time) return this.sectorWarning;
      return this.banner?.until>this.time ? this.banner : null;
    }
    get activeRemaining() {
      const readyAt=this.coreId==='wormhole' ? this.blinkReady : this.activeReady;
      return Math.max(0,readyAt-this.time);
    }

    nextEvent() {
      const { time, mode, modeId, waveTime }=this;
      if (this.mission) {
        if (time<this.mission.marketAt) return {id:'market',at:this.mission.marketAt};
        if (time<this.mission.bossAt) return {id:'guardian',at:this.mission.bossAt};
        return {id:'deadline',at:this.mission.limit};
      }
      let event=null, at=Infinity;
      for (const [id,mark] of Object.entries(MILESTONES)) {
        if (waveTime>=mark) continue;
        event=id; at=mode.endless ? mark : mark*mode.duration/DURATION;
        break;
      }
      for (const [id,mark] of [
        ['pincer',this.hunt.pincers.find(t => t>time)],
        ['massRain',nextSectorEventMark(MASS_RAIN,modeId,time)],
        ['gravityTide',nextSectorEventMark(GRAVITY_TIDE,modeId,time)],
        mode.endless ? ['abyssBoss',this.nextEndlessBoss] : ['finish',mode.duration]
      ]) {
        if (mark>time && mark<at) { event=id; at=mark; }
      }
      return event ? { id:event, at } : null;
    }

    hasOwned(id) { return this.weapons.some(w => w.id===id) || (this.passives[id]||0)>0; }
    hasSynergy(id) { return this.synergies.has(id); }

    previewSynergies(id) {
      const matches=[];
      for (const [sid, def] of Object.entries(catalog.synergies || {})) {
        if (this.synergies.has(sid)) continue;
        const [a, b]=def.req;
        if ((a===id && this.hasOwned(b)) || (b===id && this.hasOwned(a))) matches.push({ id:sid, ...def });
      }
      return matches;
    }

    previewSynergy(id) { return this.previewSynergies(id)[0] || null; }

    syncSynergies(silent=false,awakening=false) {
      const unlocked=[];
      for (const [sid, def] of Object.entries(catalog.synergies || {})) {
        if (this.synergies.has(sid)) continue;
        if (this.hasOwned(def.req[0]) && this.hasOwned(def.req[1])) {
          this.synergies.add(sid);
          if (!silent) unlocked.push(sid);
        }
      }
      if (awakening) {
        const path=this.awakened;
        this.announce(() => tr('pathAwake',{name:tr('pathInfo')[path].name}),
          () => [tr('pathInfo')[path].nodes[2],...unlocked.map(id => i18n.synergy(id).name)].join(' · '));
        this.signal('synergy');
      } else if (unlocked.length) {
        const entries=field => unlocked.map(sid => (i18n ? i18n.synergy(sid) : catalog.synergies[sid])[field]);
        this.announce(() => tr('bannerSynergyTitle', { name:entries('name').join(' / ') }),
          () => entries('description').join(' '));
        this.signal('synergy');
      }
    }

    activeBuff() {
      const buffs = [];
      for (const b of BUFFS) {
        const rem=this[b.until]-this.time;
        if (!reached(this.time,this[b.until]) && (b.id!=='magnetBoost' || this.time>=this.siphonUntil)) {
          buffs.push({ id:b.id, name:tr(b.key), color:b.color, rem });
        }
      }
      return buffs;
    }
    get activeAura() {
      for (const b of BUFFS) if (!reached(this.time,this[b.until])) return b.color;
      return '';
    }

    bounds(out={}) {
      const inset=clamp((this.waveTime-540)/60,0,1)*.05;
      out.left=WIDTH*inset; out.right=WIDTH*(1-inset); out.top=HEIGHT*inset; out.bottom=HEIGHT*(1-inset);
      return out;
    }

    freeSlots(outer) {
      let remaining=outer ? catalog.slots.outer : catalog.slots.inner;
      for (const w of this.weapons) if (Boolean(catalog.weapons[w.id].outer)===outer) remaining--;
      return remaining;
    }

    canImprove(id) {
      if (!Object.hasOwn(catalog.weapons,id)) return false;
      const w=this.weapons.find(item => item.id===id);
      return w ? !w.evolved : this.freeSlots(!!catalog.weapons[id].outer)>0;
    }

    addWeapon(id,slot) {
      if (!Object.hasOwn(catalog.weapons,id) || this.weapons.some(item=>item.id===id)) return false;
      const outer=Boolean(catalog.weapons[id].outer);
      const limit=outer ? catalog.slots.outer : catalog.slots.inner;
      if (slot===undefined) {
        slot=0;
        while (this.weapons.some(w => w.slot===slot && Boolean(catalog.weapons[w.id].outer)===outer)) slot++;
      }
      if (!Number.isInteger(slot) || slot<0 || slot>=limit ||
          this.weapons.some(w=>w.slot===slot && !!catalog.weapons[w.id].outer===outer)) return false;
      this.weapons.push({ id, slot, level:1, evolved:false, cooldown:.35, fired:0, shownFires:0, recoil:0 });
      return true;
    }

    blinkTarget(mx,my) {
      if (!Number.isFinite(mx) || !Number.isFinite(my)) return null;
      const scale=Math.max(Math.abs(mx),Math.abs(my));
      if (!scale) return null;
      mx/=scale; my/=scale;
      const length=Math.hypot(mx,my), b=this.bounds(), r=this.coreRadius;
      const x=clamp(this.x+120*(mx/length),b.left+r,b.right-r), y=clamp(this.y+120*(my/length),b.top+r,b.bottom-r);
      return Math.hypot(x-this.x,y-this.y)<1 ? null : {x,y};
    }

    trackTravel(dx,dy) {
      const distance=Math.hypot(dx,dy);
      if (this.mutations.has('startrail')) this.trailDistance+=distance;
      if (this.pathPoints.drift>=5) this.pathDistance+=distance;
      if (this.finisher==='drift') this.finishCharge+=distance;
      if (this.seal==='pulsar') this.sealDistance=Math.min(300,this.sealDistance+distance);
      if (this.mod==='runner') this.modCharge=Math.min(catalog.modGoals.runner,this.modCharge+distance);
      return distance;
    }

    blink(mx=this.facingX,my=this.facingY,cast=null) {
      if (this.coreId!=='wormhole' || this.phase!=='running' || this.hp<=0 || this.time<this.blinkReady) return false;
      const target=this.blinkTarget(mx,my);
      if (!target) return false;
      const {x,y}=target, oldX=this.x, oldY=this.y;
      const dx=x-oldX, dy=y-oldY, span2=dx*dx+dy*dy, radius=this.coreRadius;
      const fan=this.weapons.find(w=>w.id==='shard'), damage=catalog.weapons.shard.damage;
      const cut=2*damage[fan?.evolved ? damage.length-1 : (fan?.level||1)-1];
      const count=this.enemies.length, angle=Math.atan2(dy,dx);
      let crossed=0;
      for (let i=0;i<count;i++) {
        const e=this.enemies[i];
        if (e.dead || e.phased || !ship(e)) continue;
        const a=e.x-oldX, b=e.y-oldY, along=a*dx+b*dy;
        if (along<=0 || along>=span2 || disk.contactTime(a,b,dx,dy,radius+e.r)>1) continue;
        crossed++;
        this.hit(e,cut,false,angle);
      }
      // Only the trail is clear. Phase Step still protects the wider exit.
      for (const p of this.hostile) {
        if (p.life>0 && disk.contactTime(p.x-oldX,p.y-oldY,dx,dy,radius+3)<=1) p.life=0;
      }
      this.feat=Math.max(this.feat,crossed);
      this.trackTravel(x-oldX,y-oldY);
      this.x=x; this.y=y;
      this.bufferedActive=null;
      if (fan) fan.cooldown=0;
      this.salvageUntil=Math.max(this.salvageUntil,this.time+1.15);
      this.blinkReady=this.time+this.activeCooldown; this.activeReady=this.blinkReady;
      const bonus=crossed ? .42 : 0;
      if (cast) cast.blinkBonus=bonus;
      this.invulnerable=Math.max(this.invulnerable,.18+bonus);
      if (crossed) this.fx('ring',x,y,{color:this.core.color,radius:72,life:.35});
      this.fx('warp',oldX,oldY,{ x2:this.x,y2:this.y,color:this.core.color,life:.36 });
      if (this.mod==='gateway') {
        disk.crystalFan(this,oldX,oldY,6,13);
        disk.crystalFan(this,x,y,6,13);
      }
      this.signal('warp'); return true;
    }

    activeStatus() {
      const cd = this.activeCooldown;
      const name = (i18n ? i18n.core(this.coreId)?.activeName : null) || this.core.active?.name || '折跃';
      return { name, remaining: this.activeRemaining, max: cd };
    }

    get acceptsActiveInput() {
      const readyAt=this.coreId==='wormhole' ? this.blinkReady : this.activeReady;
      return this.phase==='running' && this.hp>0 && !this.bufferedActive && this.time>=readyAt-ACTIVE_BUFFER;
    }

    clearShots(radius) {
      let cleared=0;
      for (const p of this.hostile) {
        if (p.life>0 && (p.x-this.x)**2+(p.y-this.y)**2<=radius**2) { p.life=0; cleared++; }
      }
      return cleared;
    }

    triggerActive(mx=this.facingX,my=this.facingY) {
      if (!this.acceptsActiveInput) return false;
      if (!Number.isFinite(mx) || !Number.isFinite(my)) return false;
      const scale = Math.max(Math.abs(mx), Math.abs(my));
      if (scale > 1) { mx /= scale; my /= scale; }
      if (Math.hypot(mx, my) < .001) { mx = this.facingX; my = this.facingY; }
      if (Math.hypot(mx, my) < .001) { mx = 1; my = 0; }
      if (this.activeRemaining>0) {
        this.bufferedActive={ mx, my };
        return false;
      }
      const jump=this.coreId==='wormhole', killsBefore=this.kills, charged=this.starburstReady;
      const origin={x:this.x,y:this.y,mass:this.mass,angle:Math.atan2(my,mx)};
      if (jump && !this.blink(mx,my,origin)) return false;
      if (this.mutations.has('echo')) this.echoAt=this.time+.6;
      const s=this.stats(), b=this.bounds(this.worldBounds), col=this.core.color, cd=this.activeCooldown;
      this.activeReady=this.time+cd;
      this.cast.time=this.time; this.cast.x=this.x; this.cast.y=this.y;
      // Resolve against the pre-cast position, including a successful blink.
      const counter=this.voyage.counterTarget(this,origin);
      if (counter && this.voyage.interrupt(this,counter) && this.seal==='wormhole') {
        this.activeReady=Math.max(this.time,this.activeReady-this.sealPower);
        if (jump) this.blinkReady=this.activeReady;
      }
      switch (this.coreId) {
        case 'singularity': {
          const before=this.metrics.enemiesDevoured;
          const reach=Math.min(420,s.pull*2.2), dmg=22+s.shred*1.5;
          this.shredBoostUntil=this.time+1.2;
          this.salvageUntil=Math.max(this.salvageUntil,this.time+1.6);
          this.invulnerable=Math.max(this.invulnerable,.65);
          this.fx('pulse',this.x,this.y,{ radius:reach, color:col, life:.48 });
          const count=this.enemies.length;
          for (let i=0; i<count; i++) {
            const e=this.enemies[i];
            if (e.dead || e.phased) continue;
            const dx=this.x-e.x, dy=this.y-e.y, d=Math.hypot(dx,dy);
            if (d<1 || d>reach) continue;
            // Keep damaging targets outside contact hitbox so Space never hurts the player (harmless rocks pull right in)
            const safeGap=e.damage ? s.core+e.r+20 : 0;
            const pullDist=Math.max(0, d-safeGap);
            const shift=Math.min(pullDist, e.boss ? 28 : e.type==='husk' ? 68 : 145)*e.pullScale/d;
            if (shift>0) {
              e.x=clamp(e.x+dx*shift, b.left+e.r, b.right-e.r);
              e.y=clamp(e.y+dy*shift, b.top+e.r, b.bottom-e.r);
              // Pulled hulls may make contact more than once during Tidal Surge.
              // Only their own contact is safe. Unrelated attacks still hit.
              if (e.damage && !e.boss && !e.module) e.tidalUntil=e.age+1.2;
            }
            if (!e.boss) e.slow=Math.max(e.slow, 1.1);
            // Lethal hits on non-boss targets swallow cleanly; surviving heavies/bosses still flash & show damage
            const swallowKill=!e.boss && e.type!=='volatile' && e.hp<=dmg;
            this.hit(e,dmg,swallowKill ? 'swallow' : false);
          }
          this.feat=Math.max(this.feat,this.metrics.enemiesDevoured-before);
          this.shake=Math.max(this.shake,.22);
          break;
        }
        case 'pulsar': {
          const len=Math.hypot(mx,my)||1, dx=mx/len, dy=my/len, reach=this.core.active.reach, dmg=42+s.shred*2.5;
          this.speedBoostUntil=this.time+1.1;
          this.invulnerable=Math.max(this.invulnerable,.65);
          for (const p of this.hostile) {
            const ex=p.x-this.x, ey=p.y-this.y;
            if (Math.abs(ex*dx+ey*dy)<=reach && Math.abs(ex*dy-ey*dx)<17) p.life=0;
          }
          const hitSet=new Set(), count=this.enemies.length;
          let front=0, rear=0;
          for (const dir of [1,-1]) {
            const bx=dx*dir, by=dy*dir;
            this.fx('lance',this.x,this.y,{ x2:this.x+bx*reach, y2:this.y+by*reach, color:col, life:.32 });
            for (let i=0; i<count; i++) {
              const e=this.enemies[i];
              if (e.dead || e.phased || hitSet.has(e.id)) continue;
              const ex=e.x-this.x, ey=e.y-this.y, along=ex*bx+ey*by;
              if (along>=0 && along<=reach && Math.abs(ex*by-ey*bx)<e.r+14) {
                if (ship(e) && along>0) { if (dir===1) front++; else rear++; }
                hitSet.add(e.id);
                this.hit(e,dmg,false,Math.atan2(by,bx));
              }
            }
          }
          if (front && rear) this.feat=Math.max(this.feat,front+rear);
          this.shake=Math.max(this.shake,.24);
          break;
        }
        case 'quasar': {
          const reach=235, cost=Math.min(14,Math.max(0,this.mass-50));
          this.mass-=cost;
          const dmg=38+this.mass*.08, count=this.enemies.length;
          let destroyed=0;
          this.fx('pulse',this.x,this.y,{ radius:reach, color:col, life:.52 });
          for (let i=0; i<count; i++) {
            const e=this.enemies[i];
            if (!e.dead && !e.phased && Math.hypot(e.x-this.x,e.y-this.y)<=reach+e.r) {
              this.hit(e,dmg);
              if (e.dead && ship(e)) destroyed++;
            }
          }
          if (cost===14) this.feat=Math.max(this.feat,destroyed);
          this.clearShots(reach);
          this.shake=Math.max(this.shake,.3);
          break;
        }
        case 'magnetar': {
          this.magnetBoostUntil=Math.max(this.magnetBoostUntil,this.time+3);
          this.fx('ring',this.x,this.y,{ radius:310, color:col, life:.44 });
          this.clearShots(155);
          for (const e of this.enemies) {
            if (e.type!=='spitter' || e.dead || (e.x-this.x)**2+(e.y-this.y)**2>310**2) continue;
            e.shotTimer=Math.max(e.shotTimer,1.5); e.fanAim=null;
          }
          const used=new Set(); let sx=this.x, sy=this.y;
          let linked=0;
          for (let n=0; n<8; n++) {
            const e=disk.nearest(this,sx,sy,n ? 175 : 310,used);
            if (!e) break;
            used.add(e.id);
            if (ship(e)) linked++;
            this.arcHit(sx,sy,e,26+s.shred*1.5,col,n,.24);
            sx=e.x; sy=e.y;
          }
          this.feat=Math.max(this.feat,linked);
          this.shake=Math.max(this.shake,.18);
          break;
        }
        case 'binary': {
          this.overdriveKills=0;
          this.extendOverdrive(2.6);
          this.fx('ring',this.x,this.y,{ radius:120, color:col, life:.38 });
          this.shake=Math.max(this.shake,.14);
          break;
        }
        case 'whitehole': {
          const reach=215, count=this.enemies.length;
          this.hp=Math.min(this.maxHp,this.hp+8);
          this.invulnerable=Math.max(this.invulnerable,.7);
          this.fx('pulse',this.x,this.y,{ radius:reach, color:col, life:.48 });
          for (let i=0; i<count; i++) {
            const e=this.enemies[i];
            if (e.dead || e.phased) continue;
            const dx=e.x-this.x, dy=e.y-this.y, d=Math.max(1,Math.hypot(dx,dy));
            if (d>reach) continue;
            if (!e.boss) {
              const push=e.type==='husk' ? 75 : 155;
              e.attached=false;
              e.x=clamp(e.x+dx/d*push, b.left+e.r, b.right-e.r);
              e.y=clamp(e.y+dy/d*push, b.top+e.r, b.bottom-e.r);
              // A wall can pin a repelled leech inside its attachment radius.
              if ((e.x-this.x)**2+(e.y-this.y)**2 < (s.core+(e.type==='leech' ? 20 : e.r*.55))**2) {
                const open=this.entry(Math.atan2(dy,dx),s.core+push,e.r);
                if (open) { e.x=open.x; e.y=open.y; }
              }
            }
            e.slow=Math.max(e.slow,1.4);
            this.hit(e,20+s.shred);
          }
          this.feat=Math.max(this.feat,this.clearShots(reach));
          this.shake=Math.max(this.shake,.22);
          break;
        }
        case 'neutron': {
          const reach=210, dmg=48+this.maxHp*.25, count=this.enemies.length;
          const before=this.metrics.enemiesDestroyed;
          this.clearShots(reach);
          this.salvageUntil=Math.max(this.salvageUntil,this.time+1.25);
          this.fx('pulse',this.x,this.y,{ radius:reach, color:col, life:.46 });
          for (let i=0; i<count; i++) {
            const e=this.enemies[i];
            if (!e.dead && !e.phased && Math.hypot(e.x-this.x,e.y-this.y)<=reach+e.r) {
              e.slow=Math.max(e.slow,2);
              this.hit(e,dmg);
            }
          }
          if (this.metrics.enemiesDestroyed-before>=4) this.hp=Math.min(this.maxHp,this.hp+6);
          this.shake=Math.max(this.shake,.32);
          break;
        }
      }
      if (!jump) this.signal('active');
      this.voyage.afterCast(this);
      if (this.perks.haste) this.extendOverdrive(1);
      signatures.cast(this,origin);
      if (charged) {
        disk.blast(this,this.x,this.y,STARBURST.radius,STARBURST.damage,'#ffcd65','starburst');
        this.clearShots(STARBURST.radius);
        // Spend the charge after resolving the blast so it cannot recharge itself.
        this.starburst=0; this.starbursts++;
        this.signal('starburst');
      }
      this.recordVolley(killsBefore,s.core);
      return true;
    }

    signal(sound) {
      if (this.sounds.length>=24) {
        if (!prioritySounds.has(sound.id || sound)) return;
        const expendable=this.sounds.findIndex(s => !prioritySounds.has(s.id || s));
        if (expendable<0) return;
        this.sounds.splice(expendable,1);
      }
      this.sounds.push(sound);
    }
    announce(title, sub='', boss='', warning='') {
      this.banner={
        get title() { return typeof title==='function' ? title() : title; },
        get sub() { return typeof sub==='function' ? sub() : sub; },
        boss, warning, until:this.time+(boss ? 5 : 3.4)
      };
    }
    warn(title, sub, { boss='', firstBoss=0, sector=false }={}) {
      this.announce(title, sub, boss, boss ? 'boss' : sector ? 'sector' : 'fleet');
      if (boss) {
        this.bossWarning=this.banner;
        this.bossWarning.firstBoss=firstBoss;
      } else if (sector) this.sectorWarning=this.banner;
      else this.fleetWarning=this.banner;
      this.signal(boss ? 'boss' : 'warning');
    }
    fx(kind,x,y,options,budget='') {
      if (this.effects.length>=180) {
        const old=this.effects.shift();
        if (old.budget) this.effectCounts[old.budget]--;
      }
      if (budget) this.effectCounts[budget]++;
      this.effects.push({ kind,x,y,age:0,...options,budget });
    }

    spawn(type,x,y,elite=false) {
      const guardian=book.own(book.guardians,type);
      const boss=type==='knight' || type==='dwarf' || guardian;
      if (!boss && !book.own(book.parts,type) && type!=='courier' && this.enemies.length>=400) return;
      const [hp,speed,mass,damage,r,color,pullScale=1]=catalog.enemies[type] || guardians.body(type);
      const a=this.random()*TAU;
      const b=this.bounds(this.worldBounds), radius=r*(elite ? 1.35 : 1);
      if (x===undefined) {
        const distance=type==='asteroid' ? 190+this.random()*240 : ARRIVAL.radius+this.random()*72;
        const point=this.entry(a,distance,Math.max(32,radius+8));
        x=point.x; y=point.y;
      }
      const endlessExtra=this.mode.endless ? Math.max(0,(this.time-600)/180) : 0;
      const hpScale=1+endlessExtra*.65, spdScale=1+Math.min(.42,endlessExtra*.14);
      const armor=this.overrun && type!=='asteroid' && type!=='courier' ? (boss ? 1.5 : 1.25) : 1;
      const maxHp=hp*(elite ? 4 : 1)*(boss ? this.mode.bossHealth : 1)*hpScale*armor;
      const e={ type, id:++this.sequence, x:clamp(x,b.left+radius,b.right-radius), y:clamp(y,b.top+radius,b.bottom-radius),
        hp:maxHp, maxHp, speed:speed*(elite ? 1.25 : 1)*spdScale, mass:mass*(elite ? 5 : 1),
        damage:damage*(elite ? 2 : 1), r:radius, color, pullScale, elite, boss, angle:a, vx:0, vy:0,
        drift:this.random()*TAU, seed:this.random()*100, age:0, slow:0, flash:0, dead:false, phased:false,
        shotTimer:boss ? (this.modeId==='rift' ? 3.6 : 5) : 1+this.random()*2, abilityTimer:boss ? 4 : 2+this.random()*2,
        summonTimer:type === 'knight' ? 20 : 25, windup:0, dash:0, locked:0, ringAim:null, attached:false };
      e.inbound=!guardian && !book.own(book.parts,type) && type!=='courier' && type!=='asteroid' &&
        (e.x-this.x)**2+(e.y-this.y)**2>=480**2;
      if (guardian) e.guardian=true;
      if (type==='wraith') {
        e.phaseLeft=wraithPhase(e);
        e.phased=e.phaseLeft>0;
      }
      this.enemies.push(e);
      return e;
    }

    spawnGroup(type,count,x,y,spread=28) {
      const launch=(px,py)=>{
        const ship=this.spawn(type,px,py);
        // A splitter can break at point-blank range. Give its children
        // time to separate before they can deal contact damage.
        if (ship && (ship.x-this.x)**2+(ship.y-this.y)**2<110**2) ship.contactAt=.5;
        return ship;
      };
      const first=launch(x,y);
      if (!first) return;
      for (let i=1; i<count; i++) launch(first.x+(this.random()-.5)*spread,first.y+(this.random()-.5)*spread);
    }

    arrival(heading,other=null,extra=0) {
      return this.entry(heading,ARRIVAL.radius+extra,110,other);
    }

    // Count approaching reinforcements before admitting the next wave.
    committed(e,d2,radius) {
      return d2<radius*radius || (e.inbound && d2<720*720);
    }

    entry(heading,distance,margin,other) {
      const b=this.bounds(this.worldBounds);
      let best=-Infinity, point;
      for (let i=0;i<24;i++) {
        const a=heading+i*TAU/24, x=this.x+Math.cos(a)*distance, y=this.y+Math.sin(a)*distance;
        if (x<b.left+margin || x>b.right-margin || y<b.top+margin || y>b.bottom-margin) continue;
        const crowding=other ? Math.max(0,210-Math.hypot(x-other.x,y-other.y))/24 : 0;
        const score=Math.cos(a-heading)-crowding;
        if (score>best) { best=score; point={x,y,a}; }
      }
      return point;
    }

    launchFleet(front,count,assault,light=false) {
      // The warning and its damage stay on the announced lane. Its escorts
      // still enter at range if the player raced straight to the beacon.
      if (assault) front=this.arrival(front.a);
      const dx=Math.cos(front.a), dy=Math.sin(front.a), columns=assault ? 7 : 10;
      const armed=!light && this.waveTime>=300;
      const scouts=!assault && this.waveTime<MILESTONES.fleet;
      for (let i=0;i<count;i++) {
        const row=Math.floor(i/columns), width=Math.min(columns,count-row*columns);
        const side=(i%columns-(width-1)/2)*18, depth=row*21+(assault ? Math.abs(side)*.60 : -side*side*.002);
        const x=front.x+dx*depth-dy*side, y=front.y+dy*depth+dx*side;
        const head=assault && i%columns===3;
        const gunner=assault && this.waveTime<FIRST_MAIN_PINCER && i===columns;
        let type=!light && i%4===1 ? 'drifter' : 'swarmer';
        if (head) type=row%2 ? 'husk' : 'charger';
        else if (gunner) type='spitter';
        else if (armed && i%11===7) type=row%2 ? 'spitter' : 'husk';
        else if (armed && i%13===4) type='wraith';
        const e=this.spawn(type,x,y);
        if (!e) break;
        e.speed*=light ? 1.32 : gunner ? 1.3 : 1.16;
        if (gunner) { e.shotTimer=.9; e.hunter=true; }
        if (scouts || light) e.damage/=3;
        if (type==='swarmer' || type==='drifter') e.mass=1;
      }
    }

    openingHunt(before) {
      const { pincers, charges }=this.hunt;
      const volley=HUNT.volleys[this.modeId].findIndex(t => crossed(before,this.time,t));
      if (volley>=0) {
        const heading=Math.atan2(this.facingY,this.facingX)+(volley%2 ? -.48 : .48);
        let flank;
        for (let i=0;i<(this.overrun ? 3 : 2);i++) {
          flank=this.arrival(heading+[-1.18,1.18,3.1][i],flank);
          const gunner=this.spawn('spitter',flank.x,flank.y);
          if (!gunner) break;
          gunner.hunter=true; gunner.speed*=1.8; gunner.shotTimer=.7+.54*i;
        }
      }
      if (pincers.some(t => crossed(before,this.time,t)) && this.pincer(8)) {
        this.warn(noticeText('bannerPincerTitle'),noticeText('bannerPincerSub'));
      }
      const pair=charges.findIndex(t => crossed(before,this.time,t));
      if (pair<0) return;
      const heading=Math.atan2(this.facingY,this.facingX)+(pair%2 ? -1 : 1)*.45;
      let wing;
      for (const side of [-1,1]) {
        wing=this.arrival(heading+side,wing);
        const charger=this.spawn('charger',wing.x,wing.y);
        if (charger) {
          charger.abilityTimer=pair>0 && side===1 ? 1.38 : .48;
          charger.hunter=true;
          charger.speed*=1.35;
        }
      }
    }

    pincer(count) {
      if (this.fronts.length) return false;
      // The first crossfire teaches the dodge. Tighter angles then intercept long turns.
      const tight=this.time>=this.hunt.pincers[1] && this.waveTime<FIRST_MAIN_PINCER;
      const a=Math.atan2(this.facingY,this.facingX)+(this.random()-.5)*(tight ? .48 : 1);
      const spread=tight ? .78 : 1.16;
      const leftHeading=a-spread, initialLeft=this.entry(leftHeading,322,85);
      const right=this.entry(a+spread,322,85,initialLeft);
      const left=this.entry(leftHeading,322,85,right);
      for (const entry of [left,right]) this.fronts.push({...entry,count,at:this.time+FLEET.warning,launched:false,hit:false});
      return true;
    }

    inFleetLane(f,from,to) {
      const dx=f.x-this.x, dy=f.y-this.y, cos=Math.cos(f.a), sin=Math.sin(f.a);
      const along=dx*cos+dy*sin, side=Math.abs(dy*cos-dx*sin), core=this.coreRadius;
      return !f.hit && along>=Math.max(0,from)-core && along<=Math.min(to,FLEET.reach)+core && side<=FLEET.width+core;
    }

    get inPincer() {
      for (const f of this.fronts) {
        if (this.inFleetLane(f,(this.time-f.at)*FLEET.speed,FLEET.reach)) return true;
      }
      return false;
    }

    fleets(minute,dt) {
      let active=0;
      for (const f of this.fronts) {
        const age=this.time-f.at;
        const distance=age*FLEET.speed;
        if (distance<FLEET.reach) this.fronts[active++]=f;
        if (age<0) continue;
        if (!f.launched) { this.launchFleet(f,f.count,true); f.launched=true; }
        if (this.inFleetLane(f,distance-FLEET.speed*dt,distance)) {
          f.hit=true; this.hurt(FLEET.damage,0,f.a,null,'pincer');
        }
      }
      // Both lanes expire together. A blocked hit still counts as contact.
      if (!active && this.fronts.length===2 && this.hp>0 && this.fronts.every(f => !f.hit)) {
        this.extendOverdrive(2);
        this.fx('evade',this.x,this.y+this.coreRadius+32,{text:tr('evadeText'),color:'#94ffe0',life:.95});
        this.signal('evade');
      }
      this.fronts.length=active;
      const early=minute<3, opening=early && this.time<OPENING_DURATION;
      if (this.time<this.nextFleet) return;
      // After the first surge, leave room for new pilots and Rift's compressed waves.
      if (early && !opening && (this.level<4 || this.modeId==='rift')) return;
      const smallPatrol=early && !opening && this.level>=catalog.mutationLevels[0] && this.hp>this.maxHp*.5;
      const interval=opening ? 1.6 : smallPatrol ? 1 : early ? 2.4 : minute>=6 ? .7 : .85;
      this.nextFleet=this.time+interval*(this.overrun && !early ? .8 : 1);
      const radius=opening ? 280 : early ? 320 : 425;
      let nearby=0, ahead=0, crowdX=0, crowdY=0;
      for (const e of this.enemies) {
        const dx=e.x-this.x, dy=e.y-this.y;
        if (e.dead || e.type==='asteroid' || !this.committed(e,dx*dx+dy*dy,radius)) continue;
        nearby++; crowdX+=dx; crowdY+=dy;
        if (early && dx*this.facingX+dy*this.facingY>=0) ahead++;
      }
      if (early) {
        const count=opening ? Math.min(10,34-nearby,18-ahead) :
          smallPatrol ? Math.min(4,8-nearby) : Math.min(7,12-nearby,8-ahead);
        if (count<=0) return;
        const side=this.random()<.5 ? -1 : 1;
        const heading=Math.atan2(this.facingY,this.facingX)+side*(.65+this.random()*.65);
        this.launchFleet(this.arrival(heading,null,this.random()*25),count,false);
        return;
      }
      const target=Math.ceil((catalog.nearbyTargets[minute]+(this.waveTime>=570 ? 20 : 0))*(this.overrun ? 1.25 : 1));
      const limit=12+minute*2+(minute>=7 ? 8 : 0);
      const count=Math.min(limit,target-nearby);
      if (count<=0) return;
      const angle=Math.hypot(crowdX,crowdY)>nearby*125 ? Math.atan2(-crowdY,-crowdX)+(this.random()-.5) : this.random()*TAU;
      const first=this.arrival(angle,null,this.random()*38);
      const flank=count>=18 ? Math.floor(count*.42) : 0;
      this.launchFleet(first,count-flank,false);
      if (flank) this.launchFleet(this.arrival(first.a+2.3,first),flank,false);
      // Reward fast clears with fragile formations. A crowded field gets no extra wing.
      if (count===limit) {
        const extra=Math.min(LIGHT_WING[minute],Math.floor(target*1.3)-nearby-count);
        const side=this.sequence%2 ? 1 : -1;
        this.launchFleet(this.arrival(Math.atan2(this.facingY,this.facingX)+side*1.3,first),extra,false,true);
      }
    }

    updateBreach() {
      const b=this.breach;
      if (!b) return;
      if (this.time>=b.until) {
        if (b.target) {
          b.target.dead=true;
          this.fx('ring',b.target.x,b.target.y,{radius:45,color:'#7cf5d6',life:.45});
          this.announce(noticeText('bannerCourierEscapedTitle'), noticeText('bannerCourierEscapedSub'));
        }
        this.breach=null;
      } else if (!b.target && Math.hypot(this.x-b.x,this.y-b.y)<=BEACON_RADIUS) {
        const front=this.arrival(Math.atan2(this.facingY,this.facingX));
        const e=this.spawn('courier',front.x,front.y);
        const bounds=this.bounds(this.worldBounds);
        e.exitX=e.x<WIDTH/2 ? bounds.right-50 : bounds.left+50;
        e.exitY=e.y<HEIGHT/2 ? bounds.bottom-50 : bounds.top+50;
        e.hp=e.maxHp=Math.round(e.maxHp*(b.bounty===14 ? 1.6 : 1)*(this.modeId==='rift' ? .82 : 1));
        b.target=e; b.until=this.time+(this.modeId==='rift' ? 16 : 20);
        this.pincer(b.bounty===14 ? 24 : 16);
        this.warn(noticeText('bannerEscortTitle'), noticeText('bannerEscortSub'));
      }
    }

    extendOverdrive(seconds) {
      this.overdriveUntil=Math.max(this.overdriveUntil,this.time)+seconds;
      for (const w of this.weapons) w.cooldown=Math.min(w.cooldown,.14);
    }

    updateRelay(before) {
      if (!this.relay) {
        if (this.mode.endless && this.time>=RELAY.endlessStart) {
          // Stay between anomaly prompts and the bounties that arrive every other cycle.
          const cycle=Math.floor((this.time-RELAY.endlessStart)/ENDLESS_ANOMALY_INTERVAL);
          if (before>=RELAY.endlessStart+cycle*ENDLESS_ANOMALY_INTERVAL) return;
        } else {
          const marks=this.modeId==='rift' ? RELAY.rift : RELAY.standard;
          if (!marks.some(mark => crossed(before,this.time,mark))) return;
        }
        if (this.breach || this.anomaly) return;
        // Reserve a corridor facing into the arena, even when flying into a corner.
        const a=this.entry(Math.atan2(this.facingY,this.facingX),450,235).a;
        const dx=Math.cos(a), dy=Math.sin(a), b=this.bounds(this.worldBounds);
        const turn=this.sequence%2 ? 1 : -1;
        const gate=(d,side) => ({
          x:clamp(this.x+dx*d-dy*side*turn,b.left+100,b.right-100),
          y:clamp(this.y+dy*d+dx*side*turn,b.top+100,b.bottom-100)
        });
        this.relay={ points:[gate(165,52),gate(310,-80),gate(450,34)], index:0, until:this.time+RELAY.duration };
        this.signal('beacon');
      }
      const relay=this.relay;
      if (reached(this.time,relay.until)) { this.relay=null; return; }
      const point=relay.points[relay.index];
      if ((this.x-point.x)**2+(this.y-point.y)**2>RELAY.radius**2) return;
      this.fx('ring',point.x,point.y,{radius:88,color:'#ffda7b',life:.38});
      if (!relay.index) relay.startDamage=this.metrics.damageTaken;
      relay.index++;
      if (relay.startDamage===this.metrics.damageTaken) {
        this.cleanGates=Math.max(this.cleanGates,relay.index);
        if (relay.index===relay.points.length) this.voyage.found.add('crossing');
      }
      this.signal({ id:'gate', step:relay.index });
      if (relay.index===relay.points.length) {
        const n=this.perks.relay ? 3:1;
        this.relay=null; this.relays++; this.rerolls+=n;
        this.extendOverdrive(5);
        this.announce(noticeText('bannerRelayTitle'),noticeText(n===1 ? 'bannerRelaySub':'bannerRelayBonus'));
      }
    }

    updateAnomaly(now) {
      if (!this.anomaly && now >= this.nextAnomaly && this.spawnCredit > -500) {
        this.nextAnomaly += this.mode.endless ? ENDLESS_ANOMALY_INTERVAL : 145;
        const point = this.entry(Math.atan2(this.facingY,this.facingX)+(this.random()-.5)*2.2, 235, 60);
        if (point) {
          const kinds = ['overdrive','siphon','frenzy'];
          const kind = kinds[Math.floor(this.random()*kinds.length)];
          this.anomaly = { x:point.x, y:point.y, kind, until:this.time+(this.modeId==='rift' ? 15 : 22) };
          this.signal('beacon');
        }
      }
      const a = this.anomaly;
      if (!a) return;
      if (this.time >= a.until) { this.anomaly = null; return; }
      if (Math.hypot(this.x-a.x, this.y-a.y) <= BEACON_RADIUS + 4) {
        this.anomaly = null;
        if (a.kind==='overdrive') {
          this.extendOverdrive(9);
          this.announce(noticeText('bannerOverdriveTitle'), noticeText('bannerOverdriveSub'));
        } else if (a.kind==='siphon') {
          this.siphonUntil=Math.max(this.siphonUntil,this.time+9);
          this.announce(noticeText('bannerSiphonTitle'), noticeText('bannerSiphonSub'));
        } else {
          this.frenzyUntil=Math.max(this.frenzyUntil,this.time+10);
          this.announce(noticeText('bannerFrenzyTitle'), noticeText('bannerFrenzySub'));
          if (this.chain >= 3 && this.chainLive) {
            if (reached(this.time,this.collapseReady)) {
              this.beginCollapse();
            } else {
              this.chain=2;
            }
          }
        }
        this.fx('pulse',a.x,a.y,{ radius:150, color:'#e4b0ff', life:.5 });
        this.shake=Math.max(this.shake,.22);
        this.signal('anomaly');
      }
    }

    updateSectorEvents(before) {
      const now=this.time;
      if (crossed(before,now,sectorEventMark(MASS_RAIN,this.modeId,now))) {
        this.massRain={ until:now+MASS_RAIN.duration, nextDrop:now, batch:0,
          direction:this.facingX<0 ? 1 : -1, side:this.facingY>0 ? 1 : -1 };
        this.warn(noticeText('bannerMassRainTitle'),noticeText('bannerMassRainSub',{ s:MASS_RAIN.duration }),{ sector:true });
      }
      const rain=this.massRain;
      if (rain && now>=rain.until) this.massRain=null;
      else if (rain && now>=rain.nextDrop) {
        this.spawnMassRain(rain);
        rain.nextDrop+=MASS_RAIN.cadence;
      }
      if (crossed(before,now,sectorEventMark(GRAVITY_TIDE,this.modeId,now))) {
        this.gravityTideUntil=now+GRAVITY_TIDE.duration;
        this.warn(noticeText('bannerGravityTideTitle'),noticeText('bannerGravityTideSub',{ s:GRAVITY_TIDE.duration }),{ sector:true });
      } else if (crossed(before,now,this.gravityTideUntil)) {
        this.warn(noticeText('bannerGravityTideEndTitle'),noticeText('bannerGravityTideEndSub'),{ sector:true });
      }
    }

    spawnMassRain(rain) {
      const b=this.bounds(this.worldBounds), distance=MASS_RAIN.distance;
      let direction=rain.direction, x=this.x-direction*distance;
      if (x<b.left+24 || x>b.right-24) {
        direction=-direction;
        x=this.x-direction*distance;
      }
      const offset=52+16*(rain.batch++%3);
      let y=this.y+rain.side*offset;
      if (y<b.top+24 || y>b.bottom-24) y=this.y-rain.side*offset;
      const rock=this.spawn('asteroid',x,y);
      if (rock) {
        rock.drift=direction>0 ? 0 : Math.PI;
        rock.speed=MASS_RAIN.speed;
      }
      if (this.motes.length<MOTE_CAP) this.motePairs?.invalidate();
      for (let side=-1; side<=1 && this.motes.length<MOTE_CAP; side+=2) {
        this.motes.push({ x:x+side*9,y:y+side*12,vx:direction*MASS_RAIN.speed,vy:0,value:MASS_RAIN.moteValue,age:0,stream:true });
      }
    }

    director(dt, before) {
      const now=this.waveTime, previous=this.waveAt(before);
      const minute=Math.min(9,Math.floor(now/60));
      this.voyage.post(this,before);
      if (now<FIRST_MAIN_PINCER && Number.isFinite(this.nextPulse)) this.openingHunt(before);
      if (crossed(previous,now,MILESTONES.swarm) || crossed(previous,now,MILESTONES.secondSwarm)) {
        this.surgeEnd=now+16; this.surgeFactor=1.7; this.warn(noticeText('bannerSwarmTitle'), noticeText('bannerSwarmSub'));
      }
      if (now >= this.nextPulse) {
        this.nextPulse+=minute>=8 ? (this.modeId==='rift' ? 30 : 21) : minute>=5 ? 32 : 42;
        this.surgeEnd=now+10; this.surgeFactor=2.1;
        if (this.pincer(13+minute*2)) this.warn(noticeText('bannerPincerTitle'), noticeText('bannerPincerSub'));
      }
      if (crossed(previous,now,MILESTONES.fleet)) this.warn(noticeText('bannerFleetTitle'), noticeText('bannerFleetSub'));
      if (crossed(previous,now,210) || crossed(previous,now,420)) {
        const point=this.entry(Math.atan2(this.facingY,this.facingX)+(this.random()-.5)*1.7,155,45);
        this.breach={x:point.x,y:point.y,bounty:now>=420 ? 14 : 8,until:this.time+(this.modeId==='rift' ? 10 : 16),target:null};
        this.signal('beacon');
      }
      if (this.mode.endless && now >= this.nextEndlessBreach) {
        this.nextEndlessBreach += 210;
        if (!this.breach) {
          const point=this.entry(Math.atan2(this.facingY,this.facingX)+(this.random()-.5)*1.7,155,45);
          if (point) {
            this.breach={x:point.x,y:point.y,bounty:14,until:this.time+16,target:null};
            this.signal('beacon');
          }
        }
      }
      this.updateBreach();
      this.updateAnomaly(now);
      this.updateRelay(before);
      if (crossed(previous,now,MILESTONES.outer)) this.announce(noticeText('bannerOuterTitle'), noticeText('bannerOuterSub'));
      if (crossed(previous,now,MILESTONES.shrink)) this.warn(noticeText('bannerShrinkTitle'), noticeText('bannerShrinkSub'));
      if (!this.mission && (crossed(previous,now,MILESTONES.knight) || crossed(previous,now,MILESTONES.dwarf))) {
        const final=crossed(previous,now,MILESTONES.dwarf);
        const boss=this.spawn(final ? 'dwarf' : 'knight');
        const dwarfSub = noticeText(this.mode.endless ? 'bannerDwarfEndlessSub' : 'bannerDwarfSub');
        this.warn(noticeText(final ? 'bossDwarf' : 'bossKnight'), final ? dwarfSub : noticeText('bannerKnightSub'), { boss:boss.type, firstBoss:boss.id });
      }
      if (this.mode.endless && now >= this.nextEndlessBoss) {
        const tier = Math.floor((this.nextEndlessBoss - ENDLESS_BOSS_START) / ENDLESS_BOSS_INTERVAL);
        this.nextEndlessBoss += ENDLESS_BOSS_INTERVAL;
        const boss=this.spawn(tier % 2 === 0 ? 'knight' : 'dwarf');
        if (tier >= 2) this.spawn('knight');
        this.warn(noticeText('bannerEndlessBossTitle'), noticeText('bannerEndlessBossSub'), { boss:boss.type, firstBoss:boss.id });
      }
      if (now >= this.nextElite) {
        const interval=minute >= 8 ? 20 : (minute >= 6 ? 30 : 60);
        this.nextElite+=this.overrun ? Math.ceil(interval*.6) : interval;
        const kinds=['husk','charger','splitter','spitter'];
        this.spawn(kinds[Math.floor(this.random()*kinds.length)],undefined,undefined,true);
      }
      const rawMinute = Math.floor(now/60);
      if (this.outerUnlocked && crossed(previous,now,rawMinute*60)) {
        this.meteorsLeft=this.modeId==='rift' ? 6 : 10; this.nextMeteor=this.time;
      }
      if (this.meteorsLeft && this.time >= this.nextMeteor) {
        this.meteorsLeft--; this.nextMeteor=this.time+.8;
        this.zones.push({ kind:'meteor',x:this.x+(this.random()-.5)*220,y:this.y+(this.random()-.5)*220,
          radius:37,life:1.2,color:'#ff7a65' });
      }
      this.spawnCredit+=dt*catalog.rates[minute]/60*(now < this.surgeEnd ? this.surgeFactor : 1)*(this.overrun ? 1.35 : 1);
      const composition=waves[Math.min(minute,waves.length-1)];
      while (this.spawnCredit >= 1) {
        let roll=this.random()*composition.total, type='drifter';
        for (const [kind,weight] of composition.entries) {
          roll-=weight;
          if (roll < 0) { type=kind; break; }
        }
        const count=type === 'swarmer' ? 6+Math.floor(this.random()*7) : 1;
        this.spawnGroup(type,count);
        this.spawnCredit-=count;
      }
      this.fleets(minute,dt);
    }

    feed(value, residue=0) {
      if (!Number.isFinite(value) || value<=0 || !Number.isFinite(residue)) return 0;
      const siphonBonus=this.time<this.siphonUntil ? 1.4 : 1;
      const gain=value*(1+.1*(this.passives.efficiency||0))*siphonBonus;
      this.mass+=gain;
      // Recover the low part of the sum even when the new pickup is the larger addend.
      const raw=this.consumed, total=raw+value;
      const carry=this.consumedError+residue+additionError(raw,value,total);
      this.consumed=total+carry;
      this.consumedError=(total-this.consumed)+carry;
      const bonus=this.time<60 ? (this.perks.headstart ? 1.1:1) : (this.perks.expedition ? 1.18:1);
      this.xp+=value*this.mode.xp*bonus;
      return gain;
    }

    chainSwallow() {
      if (!reached(this.time,this.collapseReady)) return false;
      this.chain=this.chainLive ? this.chain+1 : 1;
      this.metrics.longestChain=Math.max(this.metrics.longestChain,this.chain);
      this.lastSwallowAt=this.time;
      this.chainUntil=this.time+this.chainWindow;
      if (this.chain<this.chainGoal) return false;
      this.beginCollapse();
      return true;
    }

    beginCollapse() {
      this.chain=0; this.collapses++; this.collapseReady=this.time+CHAIN.cooldown;
      const dynamo=this.mutations.has('dynamo');
      if (this.hp>0 && (dynamo || this.perks.reflux)) {
        if (dynamo) this.hp=Math.min(this.maxHp,this.hp+3);
        if (this.activeRemaining>0) {
          const refund=(dynamo ? 2:0)+(this.perks.reflux ? 1.2:0);
          this.activeReady=Math.max(this.time,this.activeReady-refund);
          if (this.coreId==='wormhole') this.blinkReady=this.activeReady;
          if (!this.activeRemaining && !this.bufferedActive) this.signal('ready');
        }
      }
      const radius=clamp(this.stats().pull*1.48,150,350)*(1+.1*(this.passives.collapseAmplifier||0));
      this.collapse={ x:this.x, y:this.y, radius, age:0, fired:false };
      this.voyage.collapse(this);
      this.signal('inversion');
    }

    updateCollapse(dt,s) {
      if (this.chain && !this.chainLive) this.chain=0;
      const c=this.collapse;
      if (!c) return;
      c.age+=dt;
      if (!c.fired) {
        const fire=reached(c.age,CHAIN.charge);
        const damage=fire ? (22+s.shred*1.2)*(1+.18*(this.passives.collapseAmplifier||0))*(this.perks.rupture ? 1.3:1) : 0;
        const count=this.enemies.length;
        let broken=0;
        for (let i=0; i<count; i++) {
          const e=this.enemies[i];
          if (e.dead || e.phased) continue;
          const dx=e.x-c.x, dy=e.y-c.y;
          if (dx*dx+dy*dy>c.radius*c.radius) continue;
          const d=Math.hypot(dx,dy);
          if (d>=1) {
            const shift=Math.min(d,(e.boss ? 24 : e.type==='husk' ? 72 : 195)*dt)*e.pullScale/d;
            e.x-=dx*shift; e.y-=dy*shift;
          }
          if (fire) {
            e.slow=Math.max(e.slow,.75);
            this.hit(e,damage,false,Math.atan2(dy,dx));
            if (e.dead && !e.module && !e.boss && e.type!=='asteroid') broken++;
          }
        }
        if (fire) {
          this.bestCollapse=Math.max(this.bestCollapse,broken);
          signatures.collapse(this,c,broken);
          c.fired=true; this.shake=Math.max(this.shake,.28); this.signal('impact');
          if (this.coreId==='whitehole' && this.hp>0) this.hp=Math.min(this.maxHp,this.hp+12);
          for (const p of this.hostile) if ((p.x-c.x)**2+(p.y-c.y)**2<=c.radius**2) p.life=0;
          // Synergy: Super Collapse launches 12 Nova stars outward (inherits evolved splash)
          if (this.hasSynergy('superCollapse')) {
            const novaEvo=Boolean(this.weapons.find(w=>w.id==='nova')?.evolved), speed=275;
            for (let n=0;n<12;n++) {
              disk.projectile(this,c.x,c.y,n*TAU/12,speed,speed*.72,16+s.shred,'nova','#ff92bb').splash=novaEvo;
            }
          }
        }
      }
      if (reached(c.age,CHAIN.charge+.5)) this.collapse=null;
    }

    drop(x,y,value) {
      if (!Number.isFinite(value) || value<=0) return;
      const slots=MOTE_CAP-this.motes.length;
      if (slots <= 0) {
        const pairs=this.motePairs ??= new MotePairs();
        const small=pairs.recycle(this.motes);
        small.x=x; small.y=y; small.vx=small.vy=small.driftX=small.driftY=0;
        small.value=value; small.residue=0; small.age=0; small.stream=false;
        return;
      }
      this.motePairs?.invalidate();
      const count=Math.min(slots,14,Math.max(1,Math.ceil(value/5)));
      let divided=0;
      for (let n=1; n<=count; n++) {
        // Successive differences add up to the original drop value.
        const share=value*(n/count)-divided;
        divided+=share;
        const a=this.random()*TAU, v=15+this.random()*48;
        this.motes.push({ x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,value:share,age:0 });
      }
    }

    kill(e, swallowed, delay=0, fullMotes=false, angle) {
      if (e.dead) return;
      e.dead=true; this.kills++;
      if (e.type!=='asteroid') {
        if (!e.module) {
          if (this.finisher==='storm' && this.finishCharge<signatures.finishers.storm.goal) this.finishCharge++;
          if (swallowed && !e.boss && this.mod==='feast') this.modCharge=Math.min(catalog.modGoals.feast,this.modCharge+1);
          if (this.coreId==='binary' && this.time-this.cast.time<2.6) this.feat=Math.max(this.feat,++this.overdriveKills);
          if (this.seal==='magnetar' && (e.elite || e.boss)) this.magnetBoostUntil=Math.max(this.magnetBoostUntil,this.time+this.sealPower);
        }
        if (this.starburst!==null && !this.starburstReady) this.starburst++;
        if (swallowed && !e.boss) this.metrics.enemiesDevoured++;
        else this.metrics.enemiesDestroyed++;
      }
      if (!e.boss) this.voyage.onKill(this,e,swallowed);
      if (e.type==='dock') {
        const carrier=guardians.owner(this,e.owner);
        if (carrier) this.voyage.siege=Math.max(this.voyage.siege,carrier.parts.filter(p=>p.dead).length);
      }
      if (e.type==='volatile' && !swallowed) this.volatileFuses.push({ x:e.x, y:e.y, until:this.time+VOLATILE.fuse });
      if (e===this.breach?.target) {
        this.bountyDM+=this.breach.bounty; this.salvageUntil=this.time+4;
        this.announce(noticeText('bannerBountyWinTitle', { dm: this.breach.bounty }), noticeText('bannerBountyWinSub'));
        this.fx('pulse',e.x,e.y,{radius:125,color:e.color,life:.65});
        this.signal('bossDown'); this.breach=null;
      }
      if (e.elite) {
        this.eliteKills++;
        if (this.overrun && !swallowed) {
          this.zones.push({kind:'retaliation',x:e.x,y:e.y,angle:Math.atan2(this.y-e.y,this.x-e.x),
            until:this.time+1,life:1,color:'#ff8272'});
        }
      }
      const major=e.boss || e.elite;
      if (major || (!swallowed && this.effectCounts.burst<FX_LIMITS.burst)) {
        this.fx('burst',e.x,e.y,{ color:e.elite ? '#ffcc7f' : e.color, life:major ? .67 : .45,
          age:-delay,victim:e,angle,delayed:delay>0 },major ? '' : 'burst');
      }
      if (e.boss) {
        this.bossKills++; this.rerolls++;
        if (this.attuned) this.pathBoss=true;
        this.drop(e.x,e.y,e.mass+(e.type === 'knight' ? xpNeeded(this.level) : 0));
        if (this.bossWarning && !this.enemies.some(other => other.boss && !other.dead && other.id>=this.bossWarning.firstBoss)) this.bossWarning=null;
        if (e.guardian) this.voyage.bossDown(this,e);
        this.announce(noticeText('bannerBossDownTitle'), e.guardian ? ()=>book.guardians[e.type].name :
          noticeText(e.type === 'knight' ? 'bossKnight' : 'bossDwarf'));
        this.shake=.45; this.signal('bossDown');
      } else if (swallowed) {
        if (e.ore) this.oreDevoured++;
        const value=e.mass+(e.type==='volatile' ? VOLATILE.devourBonus : 0);
        const gain=this.feed(value);
        this.metrics.massDevoured+=gain;
        const collapsed=this.chainSwallow();
        if (this.effectCounts.infall<FX_LIMITS.infall || collapsed) {
          const dx=e.x-this.x, dy=e.y-this.y;
          this.fx('infall',e.x,e.y,{ color:e.color,victim:e, angle:dx || dy ? Math.atan2(dy,dx) : e.angle,
            distance:Math.hypot(dx,dy), anchor:collapsed ? this.collapse : null, life:.28 },collapsed ? '' : 'infall');
        }
        if (this.time>=this.intakeUntil) {
          this.intakeMass=0; this.intakeGain=0; this.intakeUntil=this.time+INTAKE_MERGE;
        }
        this.intakeMass+=value;
        this.intakeGain+=gain; this.intakeAt=this.time;
        this.shake=Math.max(this.shake,.045);
        if (!collapsed) this.signal({ id:'eat', chain:this.chain });
      } else this.drop(e.x,e.y,e.mass*(fullMotes ? 1 : .5));
      if (e.elite) this.drop(e.x,e.y,10);
      if (e.type === 'splitter') this.spawnGroup('swarmer',3,e.x,e.y,32);
    }

    recordVolley(killsBefore,core) {
      const volley=this.kills-killsBefore;
      this.bestVolley=Math.max(this.bestVolley,volley);
      if (volley>=6 && this.time>=this.volleyUntil) {
        this.fx('volley',this.x,this.y-core-20,{text:tr('volleyText', { n: volley }),count:volley,color:'#ffe0a0',life:.82});
        this.volleyUntil=this.time+.85;
      }
    }

    flashHit(e,amount,angle) {
      e.flash=.12;
      const impact=e.impact ??= { amount:0, angle:0 };
      impact.amount=amount;
      impact.angle=angle ?? Math.atan2(e.y-this.y,e.x-this.x);
      if (e.hp>0) this.impacts.record(e,amount,impact.angle);
    }

    arcHit(x,y,e,amount,color,hop=0,life=.19) {
      const delay=hop*.03, angle=Math.atan2(e.y-y,e.x-x);
      this.fx('bolt',x,y,{ x2:e.x, y2:e.y, color, life, age:-delay, target:e, amount, angle });
      this.hit(e,amount,false,angle,delay);
    }

    hit(e,amount,source=false,angle,delay=0) {
      if (e.dead || e.phased || !Number.isFinite(amount) || amount<=0) return;
      if (e.type==='satellite') {
        const other=guardians.owner(this,e.owner);
        if (!other) return;
        this.flashHit(e,amount,angle);
        e=other;
      }
      if (source!=='shared' && this.voyage.contracts.has('glassHull')) amount*=3;
      if (e.guardian) amount=guardians.damage(this,e,amount);
      if (amount<=0) return;
      e.hp-=amount;
      const shred=source==='shred', swallowed=source==='swallow' || source===true;
      if (!shred && !swallowed) {
        if (!delay) this.flashHit(e,amount,angle);
        if (amount>=3 && e.hp>0 && this.time>=(e.nextLabel||0)) {
          if (this.effectCounts.hitLabel<FX_LIMITS.hitLabel) {
            this.fx('label',e.x,e.y-e.r,{ text:String(Math.round(amount)),color:'#e0eafd',life:.38,age:-delay },'hitLabel');
          }
          e.nextLabel=this.time+.3;
        }
      }
      if (e.hp <= 0) {
        const harvest=(source==='pulse' || shred) && this.hasSynergy('eventHorizonHarvest');
        // Existing enemies are credited as devoured when the well shreds them to death.
        // Volatiles can only be devoured on contact.
        this.kill(e,e.type!=='volatile' && (swallowed || (shred && !harvest)),delay,harvest,angle);
      }
      if (source!=='shared' && this.voyage.links.length) this.voyage.conduct(this,e,amount);
    }

    updateVolatileFuses() {
      const fuses=this.volatileFuses, radius2=VOLATILE.radius**2;
      let active=0;
      // A blast can arm more fuses, whose deadlines are later than this step.
      for (let i=0; i<fuses.length; i++) {
        const f=fuses[i];
        if (this.time<f.until) { fuses[active++]=f; continue; }
        this.fx('volatileBlast',f.x,f.y,{ radius:VOLATILE.radius,color:catalog.enemies.volatile[5],life:.38 });
        const count=this.enemies.length;
        for (let j=0; j<count; j++) {
          const e=this.enemies[j];
          if ((e.x-f.x)**2+(e.y-f.y)**2<=radius2) this.hit(e,VOLATILE.enemyDamage);
        }
        const dx=f.x-this.x, dy=f.y-this.y;
        if (dx*dx+dy*dy<=radius2) this.hurt(VOLATILE.hullDamage,0,Math.atan2(dy,dx),null,'volatile');
      }
      fuses.length=active;
    }

    hurt(amount,knock=0,angle=null,contact=null,source=null) {
      if (!Number.isFinite(amount) || amount<=0 || this.hp<=0 || this.invulnerable>0) return;
      // A clean crossing banks one block. Spend it before starting Shell's cooldown.
      if (this.voyage.gridWard || this.shielded) {
        const ward=this.voyage.gridWard;
        if (ward) this.voyage.gridWard=false;
        else this.shellAt=this.time+14;
        this.invulnerable=.65;
        this.fx('pulse',this.x,this.y,{radius:95,color:ward ? book.regions.glass.color : catalog.mutations.shell.color,life:.42});
        this.signal('shield');
        return;
      }
      const directed=Boolean(contact) || Number.isFinite(angle);
      if (!Number.isFinite(angle)) angle=0;
      const ram=contact && this.voyage.form==='shell' ? this.voyage.rank : 0;
      if (ram) amount=Math.max(1,Math.round(amount*[1,.75,.6,.45][ram]));
      if (contact && this.perks.buffer) amount*=.85;
      if (this.coreId==='quasar' && this.mass>=150 &&
          (source==='fan' || source==='orb' || source==='mirror')) {
        this.mass-=8; amount*=.5;
        this.fx('ring',this.x,this.y,{color:'#ffc873',radius:64,life:.28});
      }
      const before=this.hp;
      this.hp=Math.max(0,this.hp-amount); this.invulnerable=.6;
      if (this.hp===0) this.defeatCause=source;
      this.metrics.damageTaken+=before-this.hp;
      if (this.seal==='whitehole') this.sealAt=this.time+5;
      if (this.seal==='neutron' && this.time>=this.sealAt) {
        this.invulnerable+=this.sealPower; this.sealAt=this.time+4;
      }
      this.voyage.survive(this);
      const damage=this.damageFx;
      damage.time=this.time;
      damage.strength=clamp(.25+(before-this.hp)/34,0,1);
      damage.contact=Boolean(contact);
      damage.directed=directed;
      damage.angle=contact ? Math.atan2(contact.y-this.y,contact.x-this.x) : angle;
      this.shake=Math.max(this.shake,.08+damage.strength*.14);
      if (Number.isFinite(knock) && knock>0) {
        this.x+=Math.cos(angle)*knock; this.y+=Math.sin(angle)*knock;
      }
      this.fx('label',this.x,this.y+18,{ text:tr('damageNumber',{ n:+amount.toFixed(2) }),color:'#ff827f',life:.65 });
      this.signal('hurt');
      if (this.perks.rescue && !this.rescueUsed && this.hp>0 && this.hp<this.maxHp*.3) {
        this.rescueUsed=true;
        this.hp+=this.maxHp*.25;
        this.fx('ring',this.x,this.y,{radius:80,color:'#79e6bb',life:.55});
        this.fx('label',this.x,this.y-28,{text:tr('rescue'),color:'#79e6bb',life:1});
        this.signal('shield');
      }
      if (ram && (contact.boss || contact.module || contact.type==='husk' || contact.type==='courier')) {
        this.hit(contact,24*ram,'ram',angle);
      }
      if (this.coreId==='neutron' && this.time>=this.recoilReady) {
        this.recoilReady=this.time+1.6;
        this.fx('pulse',this.x,this.y,{ radius:95,color:this.core.color,life:.38 });
        const count=this.enemies.length;
        let struck=false;
        for (let i=0; i<count; i++) {
          const e=this.enemies[i];
          if (e===contact && !e.boss && e.type!=='husk' && e.type!=='courier') continue;
          if (e.dead || e.phased || (e.x-this.x)**2+(e.y-this.y)**2>95**2) continue;
          if (ship(e)) struck=true;
          this.hit(e,16);
        }
        if (struck) this.feat++;
      }
    }

    hostileOrb(x,y,angle,speed,damage,source='orb') {
      if (this.hostile.length < 220) this.hostile.push({ x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,damage,life:4,source });
    }

    bossAction(e,dt,dx,dy,d) {
      const final=e.type === 'dwarf';
      e.shotTimer-=dt; e.summonTimer-=dt;
      if (e.ringAim===null && (e.windup>0 || e.dash>0)) e.shotTimer=Math.max(e.shotTimer,NOVA.warning+.05);
      if (e.ringAim===null && e.shotTimer<=NOVA.warning) {
        e.ringAim=Math.atan2(dy,dx)+(final ? (e.seed%2<1 ? -.77 : .77) : 0);
        // The boss bar now shows the attack. Leave the banner free for incoming pincers.
        if (this.bossWarning?.firstBoss===e.id && this.bossWarning.until>this.time) this.bossWarning.until=this.time;
        this.signal('warning');
      }
      if (e.shotTimer <= 0) {
        e.shotTimer+=final && e.hp>=e.maxHp/2 ? 8 : 6;
        if (final) this.bossWaves.push({ x:e.x,y:e.y,radius:e.r,opening:e.ringAim,hit:false });
        else for (let n=0;n<12;n++) this.hostileOrb(e.x,e.y,e.ringAim+n*TAU/12,128,13,'ring');
        e.ringAim=null;
      }
      if (e.summonTimer <= 0) {
        e.summonTimer+=final ? 25 : 20;
        const heading=Math.atan2(-dy,-dx);
        const wing=this.arrival(heading+.85);
        if (final) {
          const flank=this.arrival(heading-.85,wing);
          this.spawn('husk',wing.x,wing.y,true);
          this.spawn('charger',flank.x,flank.y,true);
        } else this.spawnGroup('swarmer',6,wing.x,wing.y,65);
      }
      if (final && d < 200) { this.x-=dx*60*dt; this.y-=dy*60*dt; }
    }

    updateBossWaves(dt,core) {
      let active=0;
      for (const w of this.bossWaves) {
        const previous=w.radius; w.radius=Math.min(NOVA.reach,w.radius+NOVA.speed*dt);
        const dx=this.x-w.x, dy=this.y-w.y, d=Math.hypot(dx,dy);
        if (!w.hit && d>=previous-NOVA.width-core && d<=w.radius+NOVA.width+core &&
            !inNovaGap(Math.atan2(dy,dx),w.opening)) { this.hurt(NOVA.damage,0,Math.atan2(-dy,-dx),null,'nova'); w.hit=true; }
        if (w.radius<NOVA.reach) this.bossWaves[active++]=w;
      }
      this.bossWaves.length=active;
    }

    updateEnemy(e,dt,s) {
      if (e.dead) return;
      e.age+=dt; e.flash=Math.max(0,e.flash-dt); e.slow=Math.max(0,e.slow-dt);
      if (e.guardian || e.module) { guardians.step(this,e,dt,s); return; }
      const ex=this.x-e.x, ey=this.y-e.y, d=Math.max(.001,Math.sqrt(ex*ex+ey*ey)), dx=ex/d, dy=ey/d;
      // Fast ships lead the pilot, heavy ships take the shoulders, and a
      // rear group keeps chasing. Inside the pull field, gravity wins.
      let speed=e.speed;
      if (e.inbound) {
        if (e.age>=ARRIVAL.cutoff || d<=ARRIVAL.brake || e.dash>0 || e.windup>0 || e.fanAim!=null) e.inbound=false;
        else speed+=ARRIVAL.speed*clamp((d-ARRIVAL.brake)/105,0,1);
      }
      let vx=dx*speed, vy=dy*speed;
      if (d>Math.max(78,s.pull) && !e.boss && e.type!=='asteroid' && e.type!=='courier' && e.type!=='spitter') {
        const fast=e.type==='leech' || e.type==='wraith' || e.type==='charger';
        const heavy=e.type==='husk' || e.type==='anchor' || e.type==='volatile';
        const lead=fast ? (e.hunter ? 1.28 : 1) : heavy ? 1.12 : e.id%3===0 ? .48 : 0;
        const lane=heavy ? (e.id%2 ? 81:-81)*Math.min(1,(Math.abs(this.courseX)+Math.abs(this.courseY))/90) : e.type==='swarmer' ? (e.id%5-2)*19 : 0;
        if (lead || lane) {
          const strength=clamp((d-78)/(fast || heavy ? 135:222),0,1);
          const b=this.worldBounds;
          const ax=clamp(this.x+(this.courseX*lead-dy*lane)*strength,b.left+e.r,b.right-e.r)-e.x;
          const ay=clamp(this.y+(this.courseY*lead+dx*lane)*strength,b.top+e.r,b.bottom-e.r)-e.y;
          const factor=speed/Math.max(1,Math.sqrt(ax*ax+ay*ay));
          vx=ax*factor; vy=ay*factor;
        }
      }
      const contactRadius=s.core+e.r*.55, dashing=e.dash>0;
      if (e.type==='wraith') {
        e.phaseLeft=wraithPhase(e);
        if (e.phased && e.phaseLeft<=0) e.contactAt=e.age+.15;
        e.phased=e.phaseLeft>0;
      }
      if (e.boss) this.bossAction(e,dt,dx,dy,d);
      if (e.type === 'asteroid') { vx=Math.cos(e.drift)*e.speed; vy=Math.sin(e.drift)*e.speed; }
      if (e.type === 'courier') {
        const tx=e.exitX-e.x, ty=e.exitY-e.y, length=Math.max(1,Math.hypot(tx,ty));
        vx=tx/length*e.speed; vy=ty/length*e.speed;
      }
      if (e.type === 'swarmer') { const side=22*Math.sin(e.age*4+e.seed); vx-=dy*side; vy+=dx*side; }
      if (e.type === 'spitter') {
        const direction=clamp((d-195)/32,-1,1);
        const strafe=(e.id%2 ? 1 : -1)*e.speed*.76*(1-Math.abs(direction));
        vx=vx*direction-dy*strafe; vy=vy*direction+dx*strafe;
        if (!e.inbound || d<SPITTER.range) e.shotTimer-=dt;
        if (d >= SPITTER.range) {
          e.shotTimer=Math.max(e.shotTimer,SPITTER.warning);
          e.fanAim=null;
        } else if (e.hunter && e.shotTimer<SPITTER.warning) {
          e.inbound=false;
          // Read the movement once. The three painted lanes never track a dodge.
          vx=0; vy=0;
          if (e.fanAim==null) {
            const lead=Math.min(1.45,.35+d/190);
            e.fanAim=Math.atan2(ey+this.vy*lead,ex+this.vx*lead);
          }
          if (e.shotTimer<=0) {
            for (const offset of SPITTER.fan) this.hostileOrb(e.x,e.y,e.fanAim+offset,175,Math.round(this.maxHp*SPITTER.fanDamage),'fan');
            e.shotTimer=2.2; e.fanAim=null;
          }
        } else if (e.shotTimer <= 0) {
          this.hostileOrb(e.x,e.y,Math.atan2(ey,ex),130,10); e.shotTimer=1.75;
        }
      }
      if (e.type === 'charger' || e.boss) {
        if (!e.inbound || d<330) e.abilityTimer-=dt;
        if (e.windup > 0) {
          e.windup-=dt; vx=0; vy=0;
          if (e.windup <= 0) {
            if (e.type === 'dwarf') {
              if (d < SLAM_RADIUS) { const pull=Math.min(150,d); this.x-=dx*pull; this.y-=dy*pull; }
              this.fx('ring',e.x,e.y,{ radius:SLAM_RADIUS,color:e.color,life:.45 });
            } else e.dash=DASH[e.type].duration;
          }
        } else if (dashing) {
          const speed=DASH[e.type].speed*Math.min(1,e.dash/dt);
          e.dash=Math.max(0,e.dash-dt);
          vx=Math.cos(e.locked)*speed; vy=Math.sin(e.locked)*speed;
        } else if (e.abilityTimer<=0 && d<(e.hunter ? 232:330) && (!e.boss || (e.ringAim===null && e.shotTimer>NOVA.warning+.8)) &&
                   (e.type!=='dwarf' || !this.bossWaves.length)) {
          e.windup=e.type === 'dwarf' ? .95 : DASH[e.type].warning;
          e.locked=e.hunter ? Math.atan2(ey+this.vy*.96,ex+this.vx*.96) : Math.atan2(ey,ex);
          e.abilityTimer=e.boss ? 6.2 : 3.4;
        }
      }
      if (e.type === 'leech' && (e.attached || d < s.core+20)) {
        if (!e.attached) this.signal('leech');
        e.attached=true; this.mass=Math.max(.001,this.mass-LEECH_DRAIN*dt);
        const a=this.angle+e.seed;
        e.x=this.x+Math.cos(a)*(s.core+15); e.y=this.y+Math.sin(a)*(s.core+15);
        e.vx=this.vx; e.vy=this.vy;
        return;
      }
      if (e.slow > 0) { vx*=.6; vy*=.6; }
      const volatile=e.type==='volatile', shredding=!e.phased && d<s.pull;
      if (shredding) {
        const depth=1-d/s.pull, resistance=(e.boss ? .05 : e.type==='husk' || e.type==='courier' ? .2 : 1)*e.pullScale;
        const inward=(34+105*depth)*s.grip*resistance, orbit=(76+145*depth)*resistance;
        vx+=dx*inward-dy*orbit; vy+=dy*inward+dx*orbit;
        if (!volatile) this.hit(e,s.shredDps*dt,'shred');
        if (!e.dead && !e.boss && e.age>=(e.nextTrail||0)) {
          if (!e.trail) e.trail=new Float32Array(16);
          e.trailHead=((e.trailHead||0)+2)%16; e.trail[e.trailHead]=e.x; e.trail[e.trailHead+1]=e.y;
          e.trailCount=Math.min(8,(e.trailCount||0)+1); e.nextTrail=e.age+.035;
        }
      } else e.trailCount=0;
      if (e.dead) return;
      e.vx=vx; e.vy=vy;
      e.x+=vx*dt; e.y+=vy*dt;
      if (!e.boss && e.type!=='asteroid' && e.type!=='courier' && !dashing) {
        const b=this.worldBounds;
        e.x=clamp(e.x,b.left+e.r,b.right-e.r);
        e.y=clamp(e.y,b.top+e.r,b.bottom-e.r);
      }
      e.angle=e.type==='spitter' ? (e.fanAim ?? Math.atan2(ey,ex)) : e.windup > 0 || e.dash > 0 ? e.locked : Math.atan2(vy,vx);
      const contactX=e.x-this.x, contactY=e.y-this.y;
      const touching=contactX*contactX+contactY*contactY<contactRadius*contactRadius || (volatile && d<contactRadius) ||
        (dashing && disk.contactTime(ex,ey,vx*dt,vy*dt,contactRadius)<=1);
      if (touching && !e.phased && reached(e.age,e.contactAt||0)) {
        const source=dashing ? 'dash' : e.type==='wraith' ? 'wraith' : 'collision';
        if (reached(e.age,e.tidalUntil||0)) {
          this.hurt(e.damage,dashing ? (e.boss ? 200 : 120) : 0,Math.atan2(ey,ex),e,source);
        }
        if (!e.boss && e.type !== 'husk' && e.type!=='courier') this.kill(e,true);
        else { e.vx=0; e.vy=0; e.x=this.x-dx*(s.core+e.r+2); e.y=this.y-dy*(s.core+e.r+2); }
      } else if (volatile && shredding) this.hit(e,s.shredDps*dt,'shred');
    }

    pickups(dt,s) {
      if (!this.motes.length) return;
      this.motePairs?.invalidate();
      const dwarfs=this.dwarfs ??= [];
      dwarfs.length=0;
      for (const e of this.enemies) {
        if (e.type==='dwarf' && !e.dead) dwarfs.push(e);
      }
      const fieldWide=this.time<this.siphonUntil || this.time<this.magnetBoostUntil;
      const vacuum=fieldWide || this.time<this.salvageUntil;
      const drag=Math.max(0,1-3*dt);
      const b=this.worldBounds;
      let active=0;
      for (const m of this.motes) {
        const oldX=m.x, oldY=m.y;
        m.age+=dt;
        let dwarf, nearest=200**2;
        for (const e of dwarfs) {
          const d2=(m.x-e.x)**2+(m.y-e.y)**2;
          if (d2<nearest) { dwarf=e; nearest=d2; }
        }
        const target=dwarf || this, dx=target.x-m.x, dy=target.y-m.y, d2=dx*dx+dy*dy;
        if (d2 < (dwarf ? dwarf.r : s.core+5)**2) {
          if (!dwarf) {
            this.feed(m.value,m.residue);
            if (this.mod==='battery') this.modCharge=Math.min(catalog.modGoals.battery,this.modCharge+1);
          }
          m.taken=true;
        } else if (dwarf || fieldWide || d2<s.magnet**2 || (vacuum && d2<540**2)) {
          const d=Math.sqrt(d2);
          const speed=!dwarf && vacuum ? 410 : 140+90*(1-Math.min(d/s.magnet,1));
          const shift=Math.min(1,speed*dt/d);
          m.x+=dx*shift; m.y+=dy*shift;
        } else if (m.stream) {
          m.x=clamp(m.x+m.vx*dt,b.left+5,b.right-5);
        } else {
          m.x+=m.vx*dt; m.y+=m.vy*dt;
          m.vx*=drag; m.vy*=drag;
        }
        if (!m.taken && m.age<50) {
          m.driftX=(m.x-oldX)/dt; m.driftY=(m.y-oldY)/dt;
          this.motes[active++]=m;
        }
      }
      this.motes.length=active;
    }

    draftPools(level=this.level) {
      if (level===catalog.modLevel && !this.mod) return { mod:[...this.core.mods] };
      if (catalog.mutationLevels.includes(level)) {
        return { mutation:Object.keys(catalog.mutations).filter(id => !this.mutations.has(id)) };
      }
      const freeInner=this.freeSlots(false), freeOuter=this.freeSlots(true);
      const weaponIds=Object.keys(catalog.weapons).filter(id => {
        const def=catalog.weapons[id], owned=this.weapons.find(w => w.id===id);
        if (owned) return !owned.evolved;
        return def.outer ? freeOuter>0 && this.outerAvailable(id) : freeInner>0;
      });
      return {
        weapon: weaponIds,
        passive: Object.keys(catalog.passives).filter(id => (this.passives[id]||0) < 5),
        emergency: Object.keys(catalog.emergency).filter(id => id!=='repair' || Math.ceil(this.hp)<this.maxHp)
      };
    }

    canReroll() {
      if (this.phase!=='draft' || this.rerolls<=0) return false;
      const total = Object.values(this.draftPools()).reduce((n,ids) => n+ids.length,0);
      return total > this.choices.length;
    }

    makeDraft(avoid=null,level=this.level) {
      if (level===catalog.modLevel && !this.mod) return this.core.mods.map(id=>({kind:'mod',id}));
      // Reroll the two traits within each lane without moving its key.
      if (level===catalog.mutationLevels[0] && !this.mutations.size) {
        return Object.values(catalog.paths).map(({traits}) => {
          const options=traits.filter(id => !avoid?.has('mutation:'+id));
          return {kind:'mutation', id:options[Math.floor(this.random()*options.length)]};
        });
      }
      const pools = this.draftPools(level), fallback = {};
      if (avoid?.size) {
        for (const k of Object.keys(pools)) {
          const fresh=[], kept=[];
          for (const id of pools[k]) (avoid.has(k+':'+id) ? kept : fresh).push(id);
          pools[k]=fresh; fallback[k]=kept;
        }
      }
      const cards=[];
      const drawFrom = (bucket, forceWeaponFirst) => {
        while (cards.length < 3) {
          const groups=Object.keys(bucket).filter(k => bucket[k].length);
          if (!groups.length) break;
          let kind=groups[0];
          if (!bucket.mutation && (!forceWeaponFirst || cards.length || !bucket.weapon.length)) {
            const weights={ weapon:.5,passive:.3,emergency:.2 };
            let roll=this.random()*groups.reduce((n,k) => n+weights[k],0);
            for (const k of groups) { roll-=weights[k]; if (roll <= 0) { kind=k; break; } }
          }
          const ids=bucket[kind], i=Math.floor(this.random()*ids.length);
          cards.push({ kind,id:ids.splice(i,1)[0] });
        }
      };
      drawFrom(pools, true);
      if (cards.length < 3) drawFrom(fallback, false);
      // Keep a matching mutation available without sacrificing fresh rerolls.
      if (!avoid && pools.mutation) {
        const offered=new Set(cards.map(c => catalog.pathOf[c.id]));
        for (const path of Object.keys(catalog.paths)) {
          if (offered.has(path)) continue;
          const options=pools.mutation.filter(id => catalog.pathOf[id]===path);
          if (!options.length) continue;
          const duplicate=cards.find((c,i) => cards.some((other,j) => j<i && catalog.pathOf[other.id]===catalog.pathOf[c.id]));
          if (duplicate) duplicate.id=options[Math.floor(this.random()*options.length)];
        }
      }
      // An early upgrade with the pilot's own equipment helps offset the larger pool.
      // Keep the other two rolls free for new weapons, repairs and recipe pieces.
      if (!avoid && (level===3 || level===6)) {
        const starters=this.core.starters.filter(key=>this.hasOwned(key) && this.canImprove(key));
        if (starters.length) {
          const id=starters[level===6 ? starters.length-1 : 0];
          const prior=cards.find(c=>c.id===id);
          if (prior) prior.starter=true;
          else cards[0]={kind:'weapon',id,starter:true};
        }
      }
      // Offer a path to the first evolution. Rerolls still draw a fresh hand.
      if (!avoid && level>=8 && level%2===0 && !pools.mutation && this.starburst===null) {
        let focus;
        for (const w of this.weapons) {
          // Route gear can be equipped before the rest of the outer ring unlocks.
          if (w.evolved) continue;
          if (!focus || w.level>focus.level) focus=w;
        }
        if (focus) {
          const slot=cards.findIndex(c => c.id===focus.id);
          if (slot>0) cards[slot]=cards[0];
          cards[0]={ kind:'weapon', id:focus.id, focus:true };
        }
      }
      // Short campaigns can end before the full outer ring opens.
      // The first path admits one outer weapon and puts it beside the evolution pick.
      if (!avoid && level===8 && this.pathWeapon && !this.hasOwned(this.pathWeapon) && this.canImprove(this.pathWeapon)) {
        const id=this.pathWeapon, prior=cards.find(c=>c.id===id);
        if (prior) prior.pathGear=true;
        else {
          const slot=cards.findIndex(c=>!c.focus && c.id!=='repair');
          if (slot>=0) cards[slot]={kind:'weapon',id,pathGear:true};
        }
      }
      if (this.pathOffers && !avoid && !pools.mutation &&
          !cards.some(c => c.kind==='weapon' && catalog.pathOf[c.id]===this.attuned)) {
        const matching=this.draftPools(level).weapon.filter(id => catalog.pathOf[id]===this.attuned);
        const slot=cards.findIndex(c => !c.focus && !c.starter && c.id!=='repair');
        if (matching.length && slot>=0) cards[slot]={kind:'weapon',id:matching[Math.floor(this.random()*matching.length)]};
      }
      if (!avoid && !pools.mutation) this.voyage.guideDraft(this,cards);
      return cards;
    }

    rerollTarget() {
      if (this.phase!=='draft' || this.rerolls<=0) return null;
      const pools=this.draftPools();
      if (pools.mutation || pools.mod) return null;
      const pinned=this.voyage.pinnedTarget(this,pools.weapon);
      if (pinned) return {kind:'weapon',id:pinned,pinned:true};
      let target=null, best=0;
      for (const kind of ['weapon','passive']) for (const id of pools[kind]) {
        if (this.hasOwned(id) || this.choices.some(card => card.id===id)) continue;
        const count=this.previewSynergies(id).length;
        if (count>best) { target={kind,id}; best=count; }
      }
      return target;
    }

    rerollDraft() {
      if (!this.canReroll()) return false;
      const target=this.rerollTarget();
      this.rerolls--;
      const prev = new Set(this.choices.map(c => c.kind+':'+c.id));
      this.choices = this.makeDraft(prev);
      if (target && !this.choices.some(card => card.id===target.id)) {
        // Keep the first weapon offer when the promised part is a passive.
        this.choices[target.kind==='weapon' ? 0 : 1]=target;
      }
      this.signal('reroll');
      return true;
    }

    get snackOverdrive() { return this.mode.endless && this.time>=DURATION ? 8 : 0; }

    eatSnack() {
      this.mass+=catalog.emergency.snack.amount;
      if (this.snackOverdrive) this.extendOverdrive(this.snackOverdrive);
    }
    // The first six picks have a short runway. A fast opener keeps every
    // point and can still spend two banked levels with Take All.
    get draftAt() { return Math.min(115,30+17*(this.level-1))/10; }

    checkDraft() {
      if (this.time<this.draftAt) return;
      if (this.time<3) return;
      while (this.xp>=xpNeeded(this.level)) {
        const choices=this.makeDraft(null,this.level+1);
        if (!choices.length) return;
        this.xp-=xpNeeded(this.level); this.level++;
        this.signal('level');
        if (this.snackOverdrive && choices.length===1 && choices[0].id==='snack') {
          this.eatSnack();
          continue;
        }
        this.phase='draft'; this.bufferedActive=null; this.choices=choices;
        return;
      }
    }

    handFits() {
      let inner=this.freeSlots(false), outer=this.freeSlots(true);
      for (const card of this.choices) {
        if (card.kind!=='weapon' || this.hasOwned(card.id)) continue;
        if (catalog.weapons[card.id].outer) outer--;
        else inner--;
      }
      return inner>=0 && outer>=0;
    }

    canTakeAll() {
      return this.phase==='draft' && this.choices.length===3 &&
        this.xp>=xpNeeded(this.level)+xpNeeded(this.level+1) &&
        !(this.level<=catalog.modLevel && this.level+2>=catalog.modLevel) &&
        !catalog.mutationLevels.some(n => n>=this.level && n<=this.level+2) && this.handFits();
    }

    takeAllAwakening() {
      if (this.awakened || !this.canTakeAll()) return null;
      const counts={...this.pathPoints};
      for (const card of this.choices) {
        const next=this.pathPreview(card.id,counts);
        if (next?.awakens) return next.path;
        if (next) counts[next.path]=next.points;
      }
      return null;
    }

    takeAll() {
      if (!this.canTakeAll()) return false;
      // The current pick was paid for when the draft opened.
      this.xp-=xpNeeded(this.level)+xpNeeded(this.level+1);
      this.level+=2;
      return this.finishDraft(this.choices);
    }

    choose(index) {
      if (this.phase !== 'draft' || !Number.isInteger(index) || !this.choices[index]) return false;
      const card=this.choices[index];
      if (card.kind==='weapon' && !this.canImprove(card.id)) return false;
      if (card.kind==='mod' && (this.level!==catalog.modLevel || this.mod || !this.core.mods.includes(card.id))) return false;
      return this.finishDraft([card]);
    }

    pathPreview(id,counts=this.pathPoints) {
      const path=catalog.pathOf[id];
      if (!path) return null;
      const choosing=catalog.mutations[id] && this.level===catalog.mutationLevels[0] && !this.mutations.size;
      const rank=choosing ? this.trainingRanks[path] : 0;
      const offers=choosing ? (rank ? 2 : 1) : 0;
      const points=Math.min(8,counts[path]+(rank>=2 ? 2 : 1));
      const matched=catalog.paths[path].traits.some(trait => trait===id || this.mutations.has(trait));
      const guards=!this.guardPath && points>=5 && matched;
      const repair=guards ? Math.min(this.maxHp-this.hp,Math.round(this.maxHp*SPITTER.fanDamage)) : 0;
      return {path,points,matched,rank,offers,guards,repair,awakens:!this.awakened && points===8 && matched};
    }

    applyCard(card) {
      if (card.kind==='mod') {
        if (this.level!==catalog.modLevel || this.mod || !this.core.mods.includes(card.id)) return false;
        this.mod=card.id;
        this.signal('mutation');
        return true;
      }
      if (card.kind==='weapon' && !this.canImprove(card.id)) return false;
      const next=this.pathPreview(card.id);
      if (next) {
        if (next.offers) {
          this.attuned=next.path;
          this.seal=this.imprint?.id || null;
          this.training=next.rank;
          this.pathOffers=next.offers;
        }
        this.pathPoints[next.path]=next.points;
        if (next.guards) {
          this.guardPath=next.path;
          this.hp+=next.repair;
          this.fx('pulse',this.x,this.y,{radius:110,color:catalog.paths[next.path].color,life:.45});
          this.signal('shield');
        }
        if (next.awakens) this.awakened=next.path;
      }
      if (card.kind === 'mutation') {
        this.mutations.add(card.id);
        if (this.mutations.size===2) this.secondPath=next.path;
        if (this.mutations.size===3) this.finisher=next.path;
        this.signal('mutation');
      } else if (card.kind === 'weapon') {
        const w=this.weapons.find(item => item.id === card.id);
        if (!w) this.addWeapon(card.id);
        else if (w.level === catalog.weapons[w.id].damage.length-1) {
          w.evolved=true;
          this.starburst??=this.starburstGoal;
        }
        else w.level++;
        this.voyage.updateFusions(this);
      } else if (card.kind === 'passive') {
        this.passives[card.id]=(this.passives[card.id]||0)+1;
        if (card.id==='chainKeeper' && this.chainLive) this.chainUntil=this.lastSwallowAt+this.chainWindow;
      }
      else if (card.id === 'repair') this.hp=Math.min(this.maxHp,this.hp+catalog.emergency.repair.amount);
      else this.eatSnack();
    }

    finishDraft(cards) {
      const before=this.awakened;
      if (cards[0].kind!=='mutation' && cards[0].kind!=='mod') {
        if (this.pathOffers) this.pathOffers--;
        if (this.voyage.blueprints) this.voyage.blueprints--;
      }
      for (const card of cards) this.applyCard(card);
      this.syncSynergies(false,this.awakened!==before);
      this.choices=[]; this.phase='running'; this.checkDraft();
      return true;
    }

    step(dt,mx=0,my=0) {
      if (this.phase !== 'running') { this.bufferedActive=null; return; }
      // The frame loop advances the simulation in short steps.
      if (!Number.isFinite(dt) || dt<=0 || dt>MAX_STEP) return;
      if (this.hp<=0) { this.phase='lost'; return; }
      if (this.missionCleared || this.time>=this.mode.duration) { this.finishClock(); return; }
      if (!Number.isFinite(mx)) mx=0;
      if (!Number.isFinite(my)) my=0;
      const before=this.time;
      // Carry rounding error so complete fixed-step minutes reach their deadlines.
      const elapsedStep=dt-this.timeError, elapsed=before+elapsedStep;
      this.timeError=(elapsed-before)-elapsedStep;
      this.time=reached(elapsed,this.mode.duration) ? this.mode.duration : elapsed;
      if (this.time===this.mode.duration) dt=Math.min(dt,this.time-before);
      if (this.bufferedActive && !this.activeRemaining) {
        const aim=this.bufferedActive;
        this.bufferedActive=null;
        this.triggerActive(aim.mx,aim.my);
      }
      if (before<this.activeReady && this.time>=this.activeReady) this.signal('ready');
      const killsBefore=this.kills;
      // Apply Gravity Tide before sampling stats for this step.
      this.updateSectorEvents(before);
      const s=this.stats(this.stepStats), b=this.bounds(this.worldBounds);
      let n=Math.max(1,Math.hypot(mx,my));
      if (!Number.isFinite(n)) {
        const scale=Math.max(Math.abs(mx),Math.abs(my));
        mx/=scale; my/=scale; n=Math.hypot(mx,my);
      }
      if (mx || my) { this.facingX=mx/n; this.facingY=my/n; }
      const oldX=this.x, oldY=this.y;
      this.x=clamp(this.x+mx/n*s.speed*dt,b.left+s.core,b.right-s.core);
      this.y=clamp(this.y+my/n*s.speed*dt,b.top+s.core,b.bottom-s.core);
      this.vx=(this.x-oldX)/dt; this.vy=(this.y-oldY)/dt;
      // Measure actual travel, never raw input, so pushing into a wall,
      // blinking or flicking the stick cannot send a squad after a false lead.
      const turn=1-Math.exp(-dt*7);
      this.courseX+=(clamp(this.vx,-185,185)-this.courseX)*turn;
      this.courseY+=(clamp(this.vy,-185,185)-this.courseY)*turn;
      const distance=this.trackTravel(this.x-oldX,this.y-oldY);
      this.mass=Math.max(.001,this.mass*Math.exp(-s.evaporation*dt));
      this.hp=Math.min(this.maxHp,this.hp+s.regen*dt);
      this.invulnerable=Math.max(0,this.invulnerable-dt); this.shake=Math.max(0,this.shake-dt);
      this.director(dt,before);
      this.voyage.advance(this,dt,distance);
      if (this.finisher || this.seal) signatures.step(this);
      if (this.voyage.fields.length) this.voyage.geography(this,dt);
      if (this.voyage.warnings.length) guardians.resolve(this);
      disk.step(this,dt,s);
      this.updateCollapse(dt,s);
      const count=this.enemies.length;
      for (let i=0; i<count; i++) this.updateEnemy(this.enemies[i],dt,s);
      let active=0;
      for (const p of this.hostile) {
        if (p.life<=0) continue;
        const travel=Math.min(dt,p.life);
        const dx=p.vx*travel, dy=p.vy*travel;
        const hit=disk.contactTime(this.x-p.x,this.y-p.y,dx,dy,s.core+3)<=1;
        p.life-=dt; p.x+=dx; p.y+=dy;
        if (hit) {
          const damage=p.source==='fan' && this.guardPath ? p.damage*.5 : p.damage;
          this.hurt(damage*(this.perks.screen ? .78:1),0,Math.atan2(-p.vy,-p.vx),null,p.source); p.life=0;
        }
        if (p.life>0) this.hostile[active++]=p;
      }
      this.hostile.length=active;
      this.updateBossWaves(dt,s.core);
      this.x=clamp(this.x,b.left+s.core,b.right-s.core); this.y=clamp(this.y,b.top+s.core,b.bottom-s.core);
      if (this.volatileFuses.length) this.updateVolatileFuses();
      this.pickups(dt,s);
      active=0;
      for (const e of this.enemies) {
        if (!e.dead && (e.boss || e.module || e.elite || e.type==='courier' || e.age<12 ||
            (e.x-this.x)**2+(e.y-this.y)**2<820**2)) this.enemies[active++]=e;
      }
      this.enemies.length=active;
      this.recordVolley(killsBefore,s.core);
      active=0;
      for (const f of this.effects) {
        const beforeAge=f.age;
        f.age+=dt;
        if (f.kind==='bolt' && beforeAge<0 && f.age>=0 && !f.target.dead) this.flashHit(f.target,f.amount,f.angle);
        if (f.age<f.life) this.effects[active++]=f;
        else if (f.budget) this.effectCounts[f.budget]--;
      }
      this.effects.length=active;
      this.voyage.drain(this,dt);
      if (this.hp <= 0) this.phase='lost';
      else if (this.missionCleared || this.time>=this.mode.duration) this.finishClock();
      else if (this.voyage.offer) { this.phase='course'; this.bufferedActive=null; }
      else this.checkDraft();
    }

    finishClock() {
      if (this.mission && !this.missionCleared) {
        this.defeatCause='deadline'; this.phase='lost';
      } else {
        this.phase='won'; this.signal('win');
      }
    }

    massReward() {
      const remainder=this.consumed%100;
      const whole=Math.round(this.consumed/100-remainder/100);
      // Bound the allowance for divided motes well below the smallest fraction of legal drops.
      const dropRoundoff=Math.min(this.consumed*Number.EPSILON,1e-7);
      return whole+Math.floor((remainder+this.consumedError+dropRoundoff)/100);
    }

    get overrunDM() { return this.overrun ? 2*this.eliteKills : 0; }

    reward() { return this.bountyDM+this.overrunDM+this.massReward()+5*this.bossKills+2*Math.floor(this.elapsedSeconds/60); }
  }
  return { Run, voyages, WIDTH, HEIGHT, DURATION, CHAIN, DASH, SPITTER, NOVA, SLAM_RADIUS, BEACON_RADIUS, RELAY, FLEET, STARBURST, VOLATILE, INTAKE_MERGE, LEECH_DRAIN, xpNeeded, clamp };
})(typeof module === 'undefined' ? Catalog : require('./catalog.js'),
   typeof module === 'undefined' ? Disk : require('./disk.js'),
   typeof module === 'undefined' ? (typeof I18n !== 'undefined' ? I18n : null) : require('./i18n.js'),
   typeof module === 'undefined' ? Voyage : require('./voyage.js'),
   typeof module === 'undefined' ? Career : require('./career.js'),
   typeof module === 'undefined' ? Signatures : require('./signatures.js'));
if (typeof module !== 'undefined') module.exports=MAW;
