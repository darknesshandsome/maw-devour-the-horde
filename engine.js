const MAW = ((catalog, disk, i18n) => {
  const tr = (key, vars) => i18n ? i18n.t(key, vars) : key;
  const noticeText = (key, vars) => () => tr(key, vars);
  const WIDTH = 2400, HEIGHT = 1800, DURATION = 600, TAU = Math.PI*2;
  const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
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
  const MILESTONES = { swarm:OPENING_DURATION, secondSwarm:115, fleet:180, knight:270, outer:360, dwarf:510, shrink:540 };
  const DASH = { knight:{ speed:440, duration:.62, warning:.75 }, charger:{ speed:305, duration:.62, warning:.65 } };
  const NOVA = { warning:1.2, gap:.49, speed:215, width:7, reach:365, damage:18 };
  const SLAM_RADIUS=315;
  const BEACON_RADIUS=36;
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
  const importantSound=s => s==='inversion' || s==='impact' || s==='warning' || s==='boss' || s==='bossDown' || s==='hurt';
  const inNovaGap=(angle,opening) => Math.abs(Math.sin(angle-opening))<=Math.sin(NOVA.gap);

  class Run {
    constructor(coreId='singularity', upgrades={}, random=Math.random, modeId='survival') {
      this.coreId=coreId; this.core=catalog.cores[coreId]; this.upgrades=upgrades; this.random=random;
      this.modeId=modeId; this.mode=catalog.modes[modeId];
      this.x=WIDTH/2; this.y=HEIGHT/2; this.time=0; this.timeError=0; this.phase='running';
      this.mass=this.core.mass+25*(upgrades.mass || 0);
      this.maxHp=100+(this.core.hull||0)+25*(upgrades.hull||0); this.hp=this.maxHp;
      this.level=1; this.xp=0; this.consumed=0; this.consumedError=0; this.kills=0; this.bossKills=0;
      this.metrics={ massDevoured:0, enemiesDevoured:0, enemiesDestroyed:0, longestChain:0, damageTaken:0 };
      this.angle=0; this.outerAngle=0; this.weapons=[]; this.passives={}; this.choices=[];
      this.synergies=new Set(); this.rerolls=2+(upgrades.reroll||0);
      this.enemies=[]; this.shots=[]; this.hostile=[]; this.motes=[]; this.zones=[];
      this.effects=[]; this.sounds=[]; this.sequence=0; this.invulnerable=0;
      this.effectCounts={ hitLabel:0, infall:0, burst:0 };
      this.stepStats={}; this.worldBounds={};
      this.impactCount=0; this.impactDamage=0; this.eliteKills=0;
      this.impactPoint={ x:0,y:0,angle:0,color:'' };
      this.damageFx={ time:-Infinity, strength:0, angle:0, contact:false, directed:false };
      this.chain=0; this.chainUntil=0; this.lastSwallowAt=0; this.collapse=null; this.collapseReady=0; this.collapses=0;
      this.bossWaves=[]; this.volatileFuses=[];
      this.facingX=1; this.facingY=0; this.blinkReady=0; this.activeReady=0; this.recoilReady=0;
      this.bufferedActive=null;
      this.shredBoostUntil=0; this.speedBoostUntil=0; this.overdriveUntil=0; this.siphonUntil=0; this.magnetBoostUntil=0; this.frenzyUntil=0;
      this.anomaly=null; this.nextAnomaly=95; this.nextEndlessBoss=ENDLESS_BOSS_START; this.nextEndlessBreach=630;
      this.massRain=null; this.gravityTideUntil=0;
      this.spawnCredit=0; this.nextElite=150; this.nextPulse=165;
      this.surgeEnd=0; this.surgeFactor=1; this.meteorsLeft=0; this.nextMeteor=360;
      this.nextFleet=3; this.fronts=[]; this.breach=null; this.bountyDM=0; this.salvageUntil=0;
      this.bestVolley=0; this.volleyUntil=0; this.intakeMass=0; this.intakeGain=0; this.intakeUntil=0; this.intakeAt=-Infinity;
      this.shake=0; this.banner=null; this.bossWarning=null; this.fleetWarning=null; this.sectorWarning=null;
      this.core.starters.forEach((id,i) => this.addWeapon(id,i*3));
      this.syncSynergies(true);
      // Leave the asteroid trail to the right open between the two nearest wings.
      for (const [dx,dy] of [[52,-16],[113,-38],[168,-50],[216,-39],[253,-10],[269,34],[-145,85]]) this.spawn('asteroid',this.x+dx,this.y+dy);
      for (let i=0; i<22; i++) this.spawn(i%5===0 ? 'asteroid' : 'drifter');
      for (const [angle,distance,count] of [[-1.35,150,9],[1.4,170,11],[3.05,195,14]]) {
        this.launchFleet(this.entry(angle+(this.random()-.5)*.24,distance,85),count,false);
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
      out.magnet=70*(this.core.magnet||1)*(1+.25*(p.magnet||0))*magMult;
      out.regen=.25+.6*(p.regen||0);
      if (this.gravityTideActive) {
        out.pull*=GRAVITY_TIDE.pull;
        out.evaporation*=GRAVITY_TIDE.evaporation;
      }
      return out;
    }

    get waveTime() { return this.mode.endless ? this.time : this.time*DURATION/this.mode.duration; }
    get elapsedSeconds() {
      const whole=Math.floor(this.time);
      return reached(this.time,whole+1) ? whole+1 : whole;
    }
    get outerUnlocked() { return this.waveTime>=MILESTONES.outer; }
    get coreRadius() { return bodyRadius((this.mass/100)**.33); }
    get gravityTideActive() { return this.time<this.gravityTideUntil; }
    get chainGoal() { return reached(this.time,this.frenzyUntil) ? CHAIN.goal : 3; }
    get chainWindow() { return CHAIN.window+CHAIN.keeperBonus*(this.passives.chainKeeper||0); }
    get chainLive() { return this.chain>0 && !reached(this.time,this.chainUntil); }
    get chainExpiring() {
      return this.chainLive && !this.collapse && this.chainUntil-this.time<=CHAIN.warning;
    }
    get lowHull() { return this.hp/this.maxHp<LOW_HULL; }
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
      let event=null, at=Infinity;
      for (const [id,mark] of Object.entries(MILESTONES)) {
        if (waveTime>=mark) continue;
        event=id; at=mode.endless ? mark : mark*mode.duration/DURATION;
        break;
      }
      for (const [id,mark] of [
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

    syncSynergies(silent=false) {
      const unlocked=[];
      for (const [sid, def] of Object.entries(catalog.synergies || {})) {
        if (this.synergies.has(sid)) continue;
        if (this.hasOwned(def.req[0]) && this.hasOwned(def.req[1])) {
          this.synergies.add(sid);
          if (!silent) unlocked.push(sid);
        }
      }
      if (unlocked.length) {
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

    addWeapon(id,slot) {
      const outer=Boolean(catalog.weapons[id].outer);
      if (slot===undefined) {
        slot=0;
        while (this.weapons.some(w => w.slot===slot && Boolean(catalog.weapons[w.id].outer)===outer)) slot++;
      }
      this.weapons.push({ id, slot, level:1, evolved:false, cooldown:.35, fired:0, shownFires:0, recoil:0 });
    }

    blink(mx=this.facingX,my=this.facingY) {
      if (this.coreId!=='wormhole' || this.phase!=='running' || this.hp<=0 || this.time<this.blinkReady) return false;
      if (!Number.isFinite(mx) || !Number.isFinite(my)) return false;
      const scale=Math.max(Math.abs(mx),Math.abs(my));
      if (!scale) return false;
      mx/=scale; my/=scale;
      const length=Math.hypot(mx,my);
      const b=this.bounds(this.worldBounds), r=this.coreRadius, oldX=this.x, oldY=this.y;
      const x=clamp(oldX+120*(mx/length),b.left+r,b.right-r), y=clamp(oldY+120*(my/length),b.top+r,b.bottom-r);
      if (Math.hypot(x-oldX,y-oldY)<1) return false;
      this.x=x; this.y=y;
      this.bufferedActive=null;
      this.blinkReady=this.time+3; this.activeReady=this.blinkReady;
      this.invulnerable=Math.max(this.invulnerable,.18);
      this.fx('warp',oldX,oldY,{ x2:this.x,y2:this.y,color:this.core.color,life:.36 });
      this.signal('warp'); return true;
    }

    activeStatus() {
      const cd = this.core.active?.cd || 3;
      const name = (i18n ? i18n.core(this.coreId)?.activeName : null) || this.core.active?.name || '折跃';
      return { name, remaining: this.activeRemaining, max: cd };
    }

    get acceptsActiveInput() {
      const readyAt=this.coreId==='wormhole' ? this.blinkReady : this.activeReady;
      return this.phase==='running' && this.hp>0 && !this.bufferedActive && this.time>=readyAt-ACTIVE_BUFFER;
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
      if (this.coreId==='wormhole') return this.blink(mx,my);
      const s=this.stats(), b=this.bounds(this.worldBounds), col=this.core.color, cd=this.core.active?.cd || 6, killsBefore=this.kills;
      this.activeReady=this.time+cd;
      switch (this.coreId) {
        case 'singularity': {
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
            }
            if (!e.boss) e.slow=Math.max(e.slow, 1.1);
            // Lethal hits on non-boss targets swallow cleanly; surviving heavies/bosses still flash & show damage
            const swallowKill=!e.boss && e.type!=='volatile' && e.hp<=dmg;
            this.hit(e,dmg,swallowKill ? 'swallow' : false);
          }
          this.shake=Math.max(this.shake,.22);
          break;
        }
        case 'pulsar': {
          const len=Math.hypot(mx,my)||1, dx=mx/len, dy=my/len, reach=350, dmg=42+s.shred*2.5;
          this.speedBoostUntil=this.time+1.1;
          const hitSet=new Set(), count=this.enemies.length;
          for (const dir of [1,-1]) {
            const bx=dx*dir, by=dy*dir;
            this.fx('lance',this.x,this.y,{ x2:this.x+bx*reach, y2:this.y+by*reach, color:col, life:.32 });
            for (let i=0; i<count; i++) {
              const e=this.enemies[i];
              if (e.dead || e.phased || hitSet.has(e.id)) continue;
              const ex=e.x-this.x, ey=e.y-this.y, along=ex*bx+ey*by;
              if (along>=0 && along<=reach && Math.abs(ex*by-ey*bx)<e.r+14) { hitSet.add(e.id); this.hit(e,dmg,false,Math.atan2(by,bx)); }
            }
          }
          this.shake=Math.max(this.shake,.24);
          break;
        }
        case 'quasar': {
          const reach=235, cost=Math.min(14,Math.max(0,this.mass-50));
          this.mass-=cost;
          const dmg=38+this.mass*.08, count=this.enemies.length;
          this.fx('pulse',this.x,this.y,{ radius:reach, color:col, life:.52 });
          for (let i=0; i<count; i++) {
            const e=this.enemies[i];
            if (!e.dead && !e.phased && Math.hypot(e.x-this.x,e.y-this.y)<=reach+e.r) this.hit(e,dmg);
          }
          for (const p of this.hostile) if ((p.x-this.x)**2+(p.y-this.y)**2<=reach**2) p.life=0;
          this.shake=Math.max(this.shake,.3);
          break;
        }
        case 'magnetar': {
          this.magnetBoostUntil=Math.max(this.magnetBoostUntil,this.time+3);
          this.fx('ring',this.x,this.y,{ radius:310, color:col, life:.44 });
          const used=new Set(); let sx=this.x, sy=this.y;
          for (let n=0; n<8; n++) {
            const e=disk.nearest(this,sx,sy,n ? 175 : 310,used);
            if (!e) break;
            used.add(e.id);
            this.arcHit(sx,sy,e,26+s.shred*1.5,col,n,.24);
            sx=e.x; sy=e.y;
          }
          this.shake=Math.max(this.shake,.18);
          break;
        }
        case 'binary': {
          this.overdriveUntil=Math.max(this.overdriveUntil,this.time+2.6);
          for (const w of this.weapons) w.cooldown=Math.min(w.cooldown,.14);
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
            }
            e.slow=Math.max(e.slow,1.4);
            this.hit(e,20+s.shred);
          }
          for (const p of this.hostile) if ((p.x-this.x)**2+(p.y-this.y)**2<=reach**2) p.life=0;
          this.shake=Math.max(this.shake,.22);
          break;
        }
        case 'neutron': {
          const reach=180, dmg=48+this.maxHp*.25, count=this.enemies.length;
          this.fx('pulse',this.x,this.y,{ radius:reach, color:col, life:.46 });
          for (let i=0; i<count; i++) {
            const e=this.enemies[i];
            if (!e.dead && !e.phased && Math.hypot(e.x-this.x,e.y-this.y)<=reach+e.r) {
              e.slow=Math.max(e.slow,2);
              this.hit(e,dmg);
            }
          }
          this.shake=Math.max(this.shake,.32);
          break;
        }
      }
      this.signal('active');
      this.recordVolley(killsBefore,s.core);
      return true;
    }

    signal(sound) {
      if (this.sounds.length>=24) {
        if (!importantSound(sound)) return;
        const expendable=this.sounds.findIndex(s => !importantSound(s));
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
      const boss=type === 'knight' || type === 'dwarf';
      if (!boss && type!=='courier' && this.enemies.length >= 400) return;
      const [hp,speed,mass,damage,r,color,pullScale=1]=catalog.enemies[type];
      const a=this.random()*TAU;
      const b=this.bounds(this.worldBounds);
      if (x === undefined) {
        const distance=(boss ? 270 : 190)+this.random()*(boss ? 60 : 240);
        // Reflect spawns back into the arena instead of piling them on a wall.
        x=this.x+Math.cos(a)*distance; y=this.y+Math.sin(a)*distance;
        if (x < b.left+r || x > b.right-r) x=this.x-Math.cos(a)*distance;
        if (y < b.top+r || y > b.bottom-r) y=this.y-Math.sin(a)*distance;
      }
      const endlessExtra=this.mode.endless ? Math.max(0,(this.time-600)/180) : 0;
      const hpScale=1+endlessExtra*.65, spdScale=1+Math.min(.42,endlessExtra*.14);
      const maxHp=hp*(elite ? 4 : 1)*(boss ? this.mode.bossHealth : 1)*hpScale;
      const e={ type, id:++this.sequence, x:clamp(x,b.left+r,b.right-r), y:clamp(y,b.top+r,b.bottom-r),
        hp:maxHp, maxHp, speed:speed*(elite ? 1.25 : 1)*spdScale, mass:mass*(elite ? 5 : 1),
        damage:damage*(elite ? 2 : 1), r:r*(elite ? 1.35 : 1), color, pullScale, elite, boss, angle:a,
        drift:this.random()*TAU, seed:this.random()*100, age:0, slow:0, flash:0, dead:false, phased:false,
        shotTimer:boss ? 5 : 1+this.random()*2, abilityTimer:boss ? 4 : 2+this.random()*2,
        summonTimer:type === 'knight' ? 20 : 25, windup:0, dash:0, locked:0, ringAim:null, attached:false };
      this.enemies.push(e);
      return e;
    }

    spawnGroup(type,count,x,y,spread=28) {
      const first=this.spawn(type,x,y);
      if (!first) return;
      for (let i=1; i<count; i++) this.spawn(type,first.x+(this.random()-.5)*spread,first.y+(this.random()-.5)*spread);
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

    launchFleet(front,count,assault) {
      const dx=Math.cos(front.a), dy=Math.sin(front.a), columns=assault ? 7 : 10;
      const armed=this.waveTime>=300;
      const scouts=!assault && this.time<OPENING_DURATION;
      for (let i=0;i<count;i++) {
        const row=Math.floor(i/columns), width=Math.min(columns,count-row*columns);
        const side=(i%columns-(width-1)/2)*18, depth=row*21+(assault ? Math.abs(side)*.60 : -side*side*.002);
        const x=front.x+dx*depth-dy*side, y=front.y+dy*depth+dx*side;
        const head=assault && i%columns===3;
        let type=i%4===1 ? 'drifter' : 'swarmer';
        if (head) type=row%2 ? 'husk' : 'charger';
        else if (armed && i%11===7) type=row%2 ? 'spitter' : 'husk';
        else if (armed && i%13===4) type='wraith';
        const e=this.spawn(type,x,y);
        if (!e) break;
        e.speed*=1.16;
        if (scouts) e.damage/=3;
        if (type==='swarmer' || type==='drifter') e.mass=1;
      }
    }

    pincer(count) {
      if (this.fronts.length) return false;
      const a=Math.atan2(this.facingY,this.facingX)+(this.random()-.5);
      const leftHeading=a-1.16, initialLeft=this.entry(leftHeading,322,85);
      const right=this.entry(a+1.16,322,85,initialLeft);
      const left=this.entry(leftHeading,322,85,right);
      for (const entry of [left,right]) this.fronts.push({...entry,count,at:this.time+FLEET.warning,launched:false,hit:false});
      return true;
    }

    fleets(minute,dt) {
      let active=0;
      for (const f of this.fronts) {
        const age=this.time-f.at;
        const distance=age*FLEET.speed;
        if (distance<FLEET.reach) this.fronts[active++]=f;
        if (age<0) continue;
        if (!f.launched) { this.launchFleet(f,f.count,true); f.launched=true; }
        const dx=f.x-this.x, dy=f.y-this.y, cos=Math.cos(f.a), sin=Math.sin(f.a);
        const along=dx*cos+dy*sin, side=Math.abs(dy*cos-dx*sin), core=this.coreRadius;
        if (!f.hit && along>=distance-FLEET.speed*dt-core && along<=Math.min(distance,FLEET.reach)+core && side<=FLEET.width+core) {
          f.hit=true; this.hurt(FLEET.damage,0,f.a);
        }
      }
      this.fronts.length=active;
      const opening=this.time<OPENING_DURATION && minute<3;
      if ((!opening && minute<3) || this.time<this.nextFleet) return;
      this.nextFleet=this.time+(opening ? 1.6 : minute>=6 ? .7 : .85);
      const radius=opening ? 280 : 425;
      let nearby=0, ahead=0, crowdX=0, crowdY=0;
      for (const e of this.enemies) {
        const dx=e.x-this.x, dy=e.y-this.y;
        if (e.dead || e.type==='asteroid' || dx*dx+dy*dy>=radius*radius) continue;
        nearby++; crowdX+=dx; crowdY+=dy;
        if (opening && dx*this.facingX+dy*this.facingY>=0) ahead++;
      }
      if (opening) {
        const count=Math.min(10,34-nearby,18-ahead);
        if (count<=0) return;
        const side=this.random()<.5 ? -1 : 1;
        const heading=Math.atan2(this.facingY,this.facingX)+side*(.65+this.random()*.65);
        this.launchFleet(this.entry(heading,225+this.random()*25,85),count,false);
        return;
      }
      const target=catalog.nearbyTargets[minute]+(this.waveTime>=570 ? 20 : 0);
      const count=Math.min(12+minute*2+(minute>=7 ? 8 : 0),target-nearby);
      if (count<=0) return;
      const angle=Math.hypot(crowdX,crowdY)>nearby*125 ? Math.atan2(-crowdY,-crowdX)+(this.random()-.5) : this.random()*TAU;
      const first=this.entry(angle,323+this.random()*38,90);
      const flank=count>=18 ? Math.floor(count*.42) : 0;
      this.launchFleet(first,count-flank,false);
      if (flank) this.launchFleet(this.entry(first.a+2.3,338,90,first),flank,false);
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
        const front=this.entry(Math.atan2(this.facingY,this.facingX),184,38);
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

    updateAnomaly(now) {
      if (!this.anomaly && now >= this.nextAnomaly && this.spawnCredit > -500) {
        this.nextAnomaly += this.mode.endless ? 105 : 145;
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
          this.overdriveUntil=Math.max(this.overdriveUntil,this.time+9);
          for (const w of this.weapons) w.cooldown=Math.min(w.cooldown,.14);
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
      for (let side=-1; side<=1 && this.motes.length<MOTE_CAP; side+=2) {
        this.motes.push({ x:x+side*9,y:y+side*12,vx:direction*MASS_RAIN.speed,vy:0,value:MASS_RAIN.moteValue,age:0,stream:true });
      }
    }

    director(dt, before) {
      const now=this.waveTime, previous=this.mode.endless ? before : before*DURATION/this.mode.duration;
      const minute=Math.min(9,Math.floor(now/60));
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
      if (crossed(previous,now,MILESTONES.outer)) this.announce(noticeText('bannerOuterTitle'), noticeText('bannerOuterSub'));
      if (crossed(previous,now,MILESTONES.shrink)) this.warn(noticeText('bannerShrinkTitle'), noticeText('bannerShrinkSub'));
      if (crossed(previous,now,MILESTONES.knight) || crossed(previous,now,MILESTONES.dwarf)) {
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
        this.nextElite+=minute >= 8 ? 20 : (minute >= 6 ? 30 : 60);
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
      this.spawnCredit+=dt*catalog.rates[minute]/60*(now < this.surgeEnd ? this.surgeFactor : 1);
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
      this.xp+=value*this.mode.xp;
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
      const radius=clamp(this.stats().pull*1.48,150,350)*(1+.1*(this.passives.collapseAmplifier||0));
      this.collapse={ x:this.x, y:this.y, radius, age:0, fired:false };
      this.signal('inversion');
    }

    updateCollapse(dt,s) {
      if (this.chain && !this.chainLive) this.chain=0;
      const c=this.collapse;
      if (!c) return;
      c.age+=dt;
      if (!c.fired) {
        const fire=reached(c.age,CHAIN.charge);
        const damage=fire ? (22+s.shred*1.2)*(1+.18*(this.passives.collapseAmplifier||0)) : 0;
        const count=this.enemies.length;
        for (let i=0; i<count; i++) {
          const e=this.enemies[i];
          if (e.dead || e.phased) continue;
          const dx=e.x-c.x, dy=e.y-c.y, d=Math.hypot(dx,dy);
          if (d>c.radius) continue;
          if (d>=1) {
            const shift=Math.min(d,(e.boss ? 24 : e.type==='husk' ? 72 : 195)*dt)*e.pullScale/d;
            e.x-=dx*shift; e.y-=dy*shift;
          }
          if (fire) {
            e.slow=Math.max(e.slow,.75);
            this.hit(e,damage,false,Math.atan2(dy,dx));
          }
        }
        if (fire) {
          c.fired=true; this.shake=Math.max(this.shake,.28); this.signal('impact');
          if (this.coreId==='whitehole' && this.hp>0) this.hp=Math.min(this.maxHp,this.hp+12);
          for (const p of this.hostile) if ((p.x-c.x)**2+(p.y-c.y)**2<=c.radius**2) p.life=0;
          // Synergy: Super Collapse launches 12 Nova stars outward (inherits evolved splash)
          if (this.hasSynergy('superCollapse')) {
            const novaEvo = Boolean(this.weapons.find(w => w.id==='nova')?.evolved);
            for (let n=0; n<12; n++) {
              this.shots.push({ x:c.x, y:c.y, angle:n*TAU/12, speed:275, life:.72, damage:16+s.shred, pierce:0, kind:'nova', color:'#ff92bb', splash:novaEvo });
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
        // Siblings are adjacent in drop order. Fold the closest adjacent pair in one pass.
        let small, neighbor, nearest=Infinity;
        for (let i=1; i<this.motes.length; i++) {
          const a=this.motes[i-1], b=this.motes[i];
          const d2=(a.x-b.x)**2+(a.y-b.y)**2;
          if (d2<nearest) {
            nearest=d2; small=a.value<=b.value ? a : b; neighbor=small===a ? b : a;
            if (!d2) break;
          }
        }
        const total=neighbor.value+small.value;
        const carry=(neighbor.residue ?? 0)+(small.residue ?? 0)+additionError(neighbor.value,small.value,total);
        neighbor.value=total+carry;
        neighbor.residue=(total-neighbor.value)+carry;
        neighbor.age=Math.min(neighbor.age,small.age);
        Object.assign(small,{ x,y,vx:0,vy:0,value,residue:0,age:0,stream:false });
        return;
      }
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
        if (swallowed && !e.boss) this.metrics.enemiesDevoured++;
        else this.metrics.enemiesDestroyed++;
      }
      if (e.type==='volatile' && !swallowed) this.volatileFuses.push({ x:e.x, y:e.y, until:this.time+VOLATILE.fuse });
      if (e===this.breach?.target) {
        this.bountyDM+=this.breach.bounty; this.salvageUntil=this.time+4;
        this.announce(noticeText('bannerBountyWinTitle', { dm: this.breach.bounty }), noticeText('bannerBountyWinSub'));
        this.fx('pulse',e.x,e.y,{radius:125,color:e.color,life:.65});
        this.signal('bossDown'); this.breach=null;
      }
      if (e.elite) this.eliteKills++;
      const major=e.boss || e.elite;
      if (major || (!swallowed && this.effectCounts.burst<FX_LIMITS.burst)) {
        this.fx('burst',e.x,e.y,{ color:e.elite ? '#ffcc7f' : e.color, life:major ? .67 : .45,
          age:-delay,victim:e,angle,delayed:delay>0 },major ? '' : 'burst');
      }
      if (e.boss) {
        this.bossKills++; this.rerolls++;
        this.drop(e.x,e.y,e.mass+(e.type === 'knight' ? xpNeeded(this.level) : 0));
        if (this.bossWarning && !this.enemies.some(other => other.boss && !other.dead && other.id>=this.bossWarning.firstBoss)) this.bossWarning=null;
        this.announce(noticeText('bannerBossDownTitle'), noticeText(e.type === 'knight' ? 'bossKnight' : 'bossDwarf'));
        this.shake=.45; this.signal('bossDown');
      } else if (swallowed) {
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
      if (e.hp>0) {
        this.impactCount++;
        if (amount>this.impactDamage) {
          this.impactDamage=amount;
          const point=this.impactPoint;
          point.x=e.x-Math.cos(impact.angle)*e.r;
          point.y=e.y-Math.sin(impact.angle)*e.r;
          point.angle=impact.angle; point.color=e.color;
        }
      }
    }

    arcHit(x,y,e,amount,color,hop=0,life=.19) {
      const delay=hop*.03, angle=Math.atan2(e.y-y,e.x-x);
      this.fx('bolt',x,y,{ x2:e.x, y2:e.y, color, life, age:-delay, target:e, amount, angle });
      this.hit(e,amount,false,angle,delay);
    }

    hit(e,amount,source=false,angle,delay=0) {
      if (e.dead || e.phased || !Number.isFinite(amount) || amount<=0) return;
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
        if (dx*dx+dy*dy<=radius2) this.hurt(VOLATILE.hullDamage,0,Math.atan2(dy,dx));
      }
      fuses.length=active;
    }

    hurt(amount,knock=0,angle=null,contact=null) {
      if (!Number.isFinite(amount) || amount<=0 || this.hp<=0 || this.invulnerable>0) return;
      const directed=Boolean(contact) || Number.isFinite(angle);
      if (!Number.isFinite(angle)) angle=0;
      const before=this.hp;
      this.hp=Math.max(0,this.hp-amount); this.invulnerable=.6;
      this.metrics.damageTaken+=before-this.hp;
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
      this.fx('label',this.x,this.y+18,{ text:tr('damageNumber',{ n:amount }),color:'#ff827f',life:.65 });
      this.signal('hurt');
      if (this.coreId==='neutron' && this.time>=this.recoilReady) {
        this.recoilReady=this.time+1.6;
        this.fx('pulse',this.x,this.y,{ radius:95,color:this.core.color,life:.38 });
        const count=this.enemies.length;
        for (let i=0; i<count; i++) {
          const e=this.enemies[i];
          if (e===contact && !e.boss && e.type!=='husk' && e.type!=='courier') continue;
          if ((e.x-this.x)**2+(e.y-this.y)**2<=95**2) this.hit(e,16);
        }
      }
    }

    hostileOrb(x,y,angle,speed,damage) {
      if (this.hostile.length < 220) this.hostile.push({ x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,damage,life:4 });
    }

    bossAction(e,dt,dx,dy,d) {
      const final=e.type === 'dwarf';
      e.shotTimer-=dt; e.summonTimer-=dt;
      if (e.ringAim===null && (e.windup>0 || e.dash>0)) e.shotTimer=Math.max(e.shotTimer,NOVA.warning+.05);
      if (e.ringAim===null && e.shotTimer<=NOVA.warning) {
        e.ringAim=Math.atan2(dy,dx)+(final ? (e.seed%2<1 ? -.77 : .77) : 0);
        this.signal('warning');
      }
      if (e.shotTimer <= 0) {
        e.shotTimer+=final && e.hp>=e.maxHp/2 ? 8 : 6;
        if (final) this.bossWaves.push({ x:e.x,y:e.y,radius:e.r,opening:e.ringAim,hit:false });
        else for (let n=0;n<12;n++) this.hostileOrb(e.x,e.y,e.ringAim+n*TAU/12,128,13);
        e.ringAim=null;
      }
      if (e.summonTimer <= 0) {
        e.summonTimer+=final ? 25 : 20;
        if (final) { this.spawn('husk',e.x+32,e.y,true); this.spawn('charger',e.x-32,e.y,true); }
        else this.spawnGroup('swarmer',6,e.x,e.y,65);
      }
      if (final && d < 200) { this.x-=dx*60*dt; this.y-=dy*60*dt; }
    }

    updateBossWaves(dt,core) {
      let active=0;
      for (const w of this.bossWaves) {
        const previous=w.radius; w.radius+=NOVA.speed*dt;
        const dx=this.x-w.x, dy=this.y-w.y, d=Math.hypot(dx,dy);
        if (!w.hit && d>=previous-NOVA.width-core && d<=w.radius+NOVA.width+core &&
            !inNovaGap(Math.atan2(dy,dx),w.opening)) { this.hurt(NOVA.damage,0,Math.atan2(-dy,-dx)); w.hit=true; }
        if (w.radius<NOVA.reach) this.bossWaves[active++]=w;
      }
      this.bossWaves.length=active;
    }

    updateEnemy(e,dt,s) {
      if (e.dead) return;
      e.age+=dt; e.flash=Math.max(0,e.flash-dt); e.slow=Math.max(0,e.slow-dt);
      const ex=this.x-e.x, ey=this.y-e.y, d=Math.max(.001,Math.hypot(ex,ey)), dx=ex/d, dy=ey/d;
      let vx=dx*e.speed, vy=dy*e.speed;
      const contactRadius=s.core+e.r*.55;
      if (e.type==='wraith') {
        e.phaseLeft=1.5-(e.age+e.seed)%4;
        if (e.phased && e.phaseLeft<=0 && d<contactRadius) e.contactAt=e.age+.15;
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
        const direction=clamp((d-195)/32,-1,1); vx*=direction; vy*=direction;
        e.shotTimer-=dt;
        if (e.shotTimer <= 0 && d < 300) {
          this.hostileOrb(e.x,e.y,Math.atan2(ey,ex),130,10); e.shotTimer=1.75;
        }
      }
      if (e.type === 'charger' || e.boss) {
        e.abilityTimer-=dt;
        if (e.windup > 0) {
          e.windup-=dt; vx=0; vy=0;
          if (e.windup <= 0) {
            if (e.type === 'dwarf') {
              if (d < SLAM_RADIUS) { const pull=Math.min(150,d); this.x-=dx*pull; this.y-=dy*pull; }
              this.fx('ring',e.x,e.y,{ radius:SLAM_RADIUS,color:e.color,life:.45 });
            } else e.dash=DASH[e.type].duration;
          }
        } else if (e.dash > 0) {
          e.dash-=dt;
          const speed=DASH[e.type].speed;
          vx=Math.cos(e.locked)*speed; vy=Math.sin(e.locked)*speed;
        } else if (e.abilityTimer<=0 && d<330 && (!e.boss || (e.ringAim===null && e.shotTimer>NOVA.warning+.8)) &&
                   (e.type!=='dwarf' || !this.bossWaves.length)) {
          e.windup=e.type === 'dwarf' ? .95 : DASH[e.type].warning;
          e.locked=Math.atan2(ey,ex); e.abilityTimer=e.boss ? 6.2 : 3.4;
        }
      }
      if (e.type === 'leech' && (e.attached || d < s.core+20)) {
        if (!e.attached) this.signal('leech');
        e.attached=true; this.mass=Math.max(.001,this.mass-LEECH_DRAIN*dt);
        const a=this.angle+e.seed;
        e.x=this.x+Math.cos(a)*(s.core+15); e.y=this.y+Math.sin(a)*(s.core+15);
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
      e.x+=vx*dt; e.y+=vy*dt;
      e.angle=e.windup > 0 || e.dash > 0 ? e.locked : Math.atan2(vy,vx);
      const contactX=e.x-this.x, contactY=e.y-this.y;
      const touching=contactX*contactX+contactY*contactY<contactRadius*contactRadius || (volatile && d<contactRadius);
      if (touching && !e.phased && reached(e.age,e.contactAt||0)) {
        this.hurt(e.damage,e.dash > 0 ? (e.boss ? 200 : 120) : 0,Math.atan2(ey,ex),e);
        if (!e.boss && e.type !== 'husk' && e.type!=='courier') this.kill(e,true);
        else { e.x=this.x-dx*(s.core+e.r+2); e.y=this.y-dy*(s.core+e.r+2); }
      } else if (volatile && shredding) this.hit(e,s.shredDps*dt,'shred');
    }

    pickups(dt,s) {
      if (!this.motes.length) return;
      const dwarfs=this.dwarfs ??= [];
      dwarfs.length=0;
      for (const e of this.enemies) {
        if (e.type==='dwarf' && !e.dead) dwarfs.push(e);
      }
      const vacuum = this.time<this.salvageUntil || this.time<this.siphonUntil || this.time<this.magnetBoostUntil;
      const drag=Math.max(0,1-3*dt);
      const b=this.worldBounds;
      let active=0;
      for (const m of this.motes) {
        m.age+=dt;
        let dwarf, nearest=200**2;
        for (const e of dwarfs) {
          const d2=(m.x-e.x)**2+(m.y-e.y)**2;
          if (d2<nearest) { dwarf=e; nearest=d2; }
        }
        const target=dwarf || this, dx=target.x-m.x, dy=target.y-m.y, d2=dx*dx+dy*dy;
        if (d2 < (dwarf ? dwarf.r : s.core+5)**2) {
          if (!dwarf) this.feed(m.value,m.residue);
          m.taken=true;
        } else if (dwarf || d2<s.magnet**2 || (vacuum && d2<540**2)) {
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
        if (!m.taken && m.age<50) this.motes[active++]=m;
      }
      this.motes.length=active;
    }

    draftPools() {
      const weaponIds=Object.keys(catalog.weapons).filter(id => {
        const def=catalog.weapons[id], owned=this.weapons.find(w => w.id === id);
        return !(def.outer && !this.outerUnlocked) && !owned?.evolved;
      });
      return {
        weapon: weaponIds,
        passive: Object.keys(catalog.passives).filter(id => (this.passives[id]||0) < 5),
        emergency: Object.keys(catalog.emergency).filter(id => id!=='repair' || Math.ceil(this.hp)<this.maxHp)
      };
    }

    canReroll() {
      if (this.phase!=='draft' || this.rerolls<=0) return false;
      const p = this.draftPools();
      const total = p.weapon.length + p.passive.length + p.emergency.length;
      return total > this.choices.length;
    }

    makeDraft(avoid=null) {
      const all = this.draftPools();
      const pools = { weapon:[...all.weapon], passive:[...all.passive], emergency:[...all.emergency] };
      const fallback = { weapon:[], passive:[], emergency:[] };
      if (avoid?.size) {
        for (const k of ['weapon','passive','emergency']) {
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
          if (!forceWeaponFirst || cards.length || !bucket.weapon.length) {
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
      return cards;
    }

    rerollDraft() {
      if (!this.canReroll()) return false;
      this.rerolls--;
      const prev = new Set(this.choices.map(c => c.kind+':'+c.id));
      this.choices = this.makeDraft(prev);
      this.signal('reroll');
      return true;
    }

    checkDraft() {
      // Let the first orbit play out. Every point earned during the opening is kept.
      if (this.time<3 || this.xp<xpNeeded(this.level)) return;
      const choices=this.makeDraft();
      if (!choices.length) return;
      this.xp-=xpNeeded(this.level); this.level++; this.phase='draft';
      this.bufferedActive=null;
      this.choices=choices; this.signal('level');
    }

    choose(index) {
      if (this.phase !== 'draft' || !Number.isInteger(index)) return false;
      const card=this.choices[index];
      if (!card) return false;
      if (card.kind === 'weapon') {
        const w=this.weapons.find(item => item.id === card.id);
        if (!w) this.addWeapon(card.id);
        else if (w.level === catalog.weapons[w.id].damage.length-1) w.evolved=true;
        else w.level++;
      } else if (card.kind === 'passive') {
        this.passives[card.id]=(this.passives[card.id]||0)+1;
        if (card.id==='chainKeeper' && this.chainLive) this.chainUntil=this.lastSwallowAt+this.chainWindow;
      }
      else if (card.id === 'repair') this.hp=Math.min(this.maxHp,this.hp+catalog.emergency.repair.amount);
      else this.mass+=catalog.emergency.snack.amount;
      this.syncSynergies(false);
      this.choices=[]; this.phase='running'; this.checkDraft();
      return true;
    }

    step(dt,mx=0,my=0) {
      if (this.phase !== 'running') { this.bufferedActive=null; return; }
      // The frame loop advances the simulation in short steps.
      if (!Number.isFinite(dt) || dt<=0 || dt>MAX_STEP) return;
      if (this.hp<=0) { this.phase='lost'; return; }
      if (this.time>=this.mode.duration) { this.phase='won'; this.signal('win'); return; }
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
      this.x=clamp(this.x+mx/n*s.speed*dt,b.left+s.core,b.right-s.core);
      this.y=clamp(this.y+my/n*s.speed*dt,b.top+s.core,b.bottom-s.core);
      this.mass=Math.max(.001,this.mass*Math.exp(-s.evaporation*dt));
      this.hp=Math.min(this.maxHp,this.hp+s.regen*dt);
      this.invulnerable=Math.max(0,this.invulnerable-dt); this.shake=Math.max(0,this.shake-dt);
      this.director(dt,before);
      disk.step(this,dt,s);
      this.updateCollapse(dt,s);
      const count=this.enemies.length;
      for (let i=0; i<count; i++) this.updateEnemy(this.enemies[i],dt,s);
      let active=0;
      const contactRadius2=(s.core+3)**2;
      for (const p of this.hostile) {
        if (p.life<=0) continue;
        const travel=Math.min(dt,p.life);
        p.life-=dt; p.x+=p.vx*travel; p.y+=p.vy*travel;
        if ((p.x-this.x)**2+(p.y-this.y)**2<contactRadius2) {
          this.hurt(p.damage,0,Math.atan2(-p.vy,-p.vx)); p.life=0;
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
        if (!e.dead && (e.boss || e.elite || e.type==='courier' || e.age<12 ||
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
      if (this.hp <= 0) this.phase='lost';
      else if (!this.mode.endless && this.time >= this.mode.duration) { this.phase='won'; this.signal('win'); }
      else this.checkDraft();
    }

    massReward() {
      const remainder=this.consumed%100;
      const whole=Math.round(this.consumed/100-remainder/100);
      // Bound the allowance for divided motes well below the smallest fraction of legal drops.
      const dropRoundoff=Math.min(this.consumed*Number.EPSILON,1e-7);
      return whole+Math.floor((remainder+this.consumedError+dropRoundoff)/100);
    }

    reward() { return this.bountyDM+this.massReward()+5*this.bossKills+2*Math.floor(this.elapsedSeconds/60); }
  }
  return { Run, WIDTH, HEIGHT, DURATION, CHAIN, DASH, NOVA, SLAM_RADIUS, BEACON_RADIUS, FLEET, VOLATILE, INTAKE_MERGE, LEECH_DRAIN, xpNeeded, clamp };
})(typeof module === 'undefined' ? Catalog : require('./catalog.js'),
   typeof module === 'undefined' ? Disk : require('./disk.js'),
   typeof module === 'undefined' ? (typeof I18n !== 'undefined' ? I18n : null) : require('./i18n.js'));
if (typeof module !== 'undefined') module.exports=MAW;
