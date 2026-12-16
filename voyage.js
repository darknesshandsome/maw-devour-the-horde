// One journey across all three clocks. The route deck uses a separate,
// seeded stream so looking at a chart can never reroll an upgrade hand.
const Voyage = ((book,Orbit,guardians,catalog) => {
  const { guardians: encounters }=book;
  const TAU=2*Math.PI;
  const crossed=(a,b,t)=>a<t && t<=b;
  const onMap=(b,x,y)=>x>b.left+18 && x<b.right-18 && y>b.top+18 && y<b.bottom-18;

  class Flight extends Orbit {
    constructor(seed) {
      super();
      this.seed=seed>>>0;
      this.seenRegions=new Set();
      this.offers=[]; this.warnings=[]; this.fields=[]; this.trail=[];
      this.region=null; this.stage=0; this.blueprints=0; this.guardianAt=0; this.nextField=0; this.rimAt=0;
      this.arrivals=0; this.slain=0; this.pactWon=false; this.featherSpent=false;
      this.nextPatrol=3.7; this.patrol=0;
      this.drained=0; this.usedDeals=new Set();
      this.gridWard=false;
      this.cleanGrids=0; this.siege=0; this.siegeHull=null;
      this.lateBreak=false; this.counterKill=false; this.finishDelay=null;
    }
    random() {
      return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296;
    }
    draw(ids,limit=2) {
      const pool=ids.slice(), picks=[];
      while (picks.length<limit && pool.length) picks.push(pool.splice(Math.floor(this.random()*pool.length),1)[0]);
      return picks;
    }
    // Reading the chart again cannot reroll the first fork.
    get opening() { return this.departure ??= this.draw(Object.keys(book.regions)); }
    get offer() { return this.offers[0] || null; }
    junction(run) {
      this.stage++;
      this.blueprints=0;
      this.region=null; this.fields.length=0;
      // Sector hazards expire at the fork. A pursuing guardian keeps its windup.
      this.warnings=this.warnings.filter(p=>p.owner);
      let ids=Object.keys(book.regions).filter(id=>!this.seenRegions.has(id));
      if (ids.length<2) {
        this.seenRegions.clear();
        ids=Object.keys(book.regions).filter(id=>id!==this.trail.at(-1));
      }
      const options=this.stage===1 ? this.opening.slice() : this.draw(ids);
      this.offers.push({kind:'route',options});
    }
    market(run) {
      const gear=run.weapons.filter(w=>!w.evolved).sort((a,b)=>b.level-a.level)[0];
      const ids=Object.keys(book.contracts).filter(id=>!this.contracts.has(id) && (id!=='tithe'||gear));
      if (!ids.length) return;
      const fresh=ids.filter(id=>!this.usedDeals.has(id));
      const options=this.draw(fresh.length>=2?fresh:ids);
      // A tracked challenge always offers its contract, never signs it for the player.
      if (run.upgrades.target==='quasar' && !this.usedDeals.size && ids.includes('pact') && !options.includes('pact')) options[0]='pact';
      for (const id of options) this.usedDeals.add(id);
      const pact=this.draw(Object.keys(encounters).filter(id=>id!==book.regions[this.region]?.boss),1)[0];
      this.offers.push({kind:'deal',options,weapon:gear?.id,pact});
    }
    relicChoices(legend) {
      return this.draw(Object.keys(book.relics).filter(id=>Boolean(book.relics[id].legend)===legend && !this.relics.has(id)));
    }
    treasury(legend) {
      const options=this.relicChoices(legend);
      if (options.length) this.offers.push({kind:legend?'legend':'relic',options});
    }
    enter(run,id) {
      this.region=id;
      this.seenRegions.add(id);
      this.blueprints=4;
      this.nextField=run.time+1;
      this.trail.push(id);
      if (this.trail.length>12) this.trail.shift();
      const weapon=book.regions[id].gear;
      if (!run.canImprove(weapon)) run.rerolls++;
      else {
        run.applyCard({kind:'weapon',id:weapon});
        run.syncSynergies();
      }
      run.fx('pulse',run.x,run.y,{radius:228,color:book.regions[id].color,life:.54});
    }
    get recipe() { return book.regions[this.region]?.recipe; }
    licensed(id) {
      return Boolean(this.recipe && book.recipes[this.recipe].pair.includes(id));
    }
    guideDraft(run,cards) {
      if (!this.blueprints || !this.recipe || this.known.includes(this.recipe)) return;
      const ids=book.recipes[this.recipe].pair;
      // Do not promise half a pair when its missing partner can no longer fit.
      if (ids.some(key=>!run.hasOwned(key) && !run.canImprove(key))) return;
      const level=id=>run.weapons.find(w=>w.id===id)?.level || 0;
      const ranked=level(ids[0])<=level(ids[1]) ? ids : [ids[1],ids[0]];
      const id=ranked.find(key=>run.canImprove(key));
      if (!id) return;
      const prior=cards.find(c=>c.id===id);
      if (prior) { prior.blueprint=true; return; }
      // Keep the specialization, the promised training pick and emergency repairs.
      const keep=run.pathOffers && cards.find(c=>c.kind==='weapon' && catalog.pathOf[c.id]===run.attuned);
      for (let i=cards.length-1;i>=0;i--) {
        const c=cards[i];
        if (!c.focus && !c.starter && !c.pathGear && c!==keep && c.id!=='repair') {
          cards[i]={kind:'weapon',id,blueprint:true};
          return;
        }
      }
    }
    accept(run,id,offer) {
      this.contracts.add(id);
      if (id==='glassHull') {
        run.maxHp=Math.ceil(run.maxHp*.35);
        run.hp=Math.min(run.maxHp,Math.max(1,run.hp*.35));
      } else if (id==='tithe') {
        const w=run.weapons.find(w=>w.id===offer.weapon);
        run.mass=Math.max(.001,run.mass*.5);
        w.level=catalog.weapons[w.id].damage.length-1;
        w.evolved=true;
        run.starburst??=run.starburstGoal;
        this.updateFusions(run);
      } else if (id==='pact') guardians.summon(run,offer.pact,true);
    }
    choose(run,index) {
      const offer=this.offer;
      if (run.phase!=='course' || !offer || !Number.isInteger(index)) return false;
      // Slot three is always the safe passage, never a purchase or a reroll.
      if (index!==2 && (index<0 || index>=offer.options.length)) return false;
      if (index!==2) {
        const id=offer.options[index], known=this.known.length;
        if (offer.kind==='route') this.enter(run,id);
        else if (offer.kind==='deal') {
          if (this.contracts.has(id) || (id==='tithe' && !run.weapons.some(w=>w.id===offer.weapon && !w.evolved))) return false;
          this.accept(run,id,offer);
        } else {
          this.relics.add(id);
          if (id==='pack') for (let i=0;i<2;i++) this.escorts.push({kind:'charger',until:Infinity,next:run.time+.18*i});
          if (id==='crown') {
            const next=this.known.find(key=>!this.has(key));
            if (next) this.equip(next);
          }
        }
        this.found.add(id);
        if (this.known.length===known) this.notify(run,id);
      }
      this.offers.shift();
      // Two guardians can fall in one volley. Only refresh an unseen hand
      // if an earlier reward made one of its options unavailable.
      while (this.offer && (this.offer.kind==='relic' || this.offer.kind==='legend') &&
          this.offer.options.some(id=>this.relics.has(id))) {
        this.offer.options=this.relicChoices(this.offer.kind==='legend');
        if (this.offer.options.length) break;
        this.offers.shift();
      }
      if (!this.offer) {
        run.phase='running';
        run.checkDraft();
      }
      return true;
    }
    // Diamond-marked prey yield a larger sample on direct devour.
    prey(run,type,angle) {
      const p=run.arrival(angle);
      const e=run.spawn(type,p.x,p.y);
      if (e) {
        e.sample=true;
        if (type==='leech') e.speed*=.84;
        if (type==='charger') e.abilityTimer=1.15;
      }
    }
    // Fill a cleared flank with light ships. Stagger the armored lead so
    // a stationary build faces an actual threat before its first fusion.
    patrols(run,rift) {
      const turn=this.patrol++, sign=turn%2 ? -1 : 1;
      this.nextPatrol=run.time+(rift?2.45:3.15);
      let nearby=0;
      for (const e of run.enemies) {
        if (!e.dead && e.type!=='asteroid' && run.committed(e,(e.x-run.x)**2+(e.y-run.y)**2,310)) nearby++;
      }
      if (nearby>=34) return;
      const a=Math.atan2(run.facingY,run.facingX)+sign*(1.17+turn%3*.46);
      const f=run.arrival(a,null,(turn%3)*17);
      run.launchFleet(f,Math.min(9,34-nearby),false,true);
      if (turn%2!==1 || nearby>=25) return;
      const type=turn%4===1?'charger':'husk';
      const lead=run.spawn(type,f.x,f.y);
      if (!lead) return;
      lead.mass=3; lead.speed*=type==='charger'?1.4:2.15;
      lead.hp=lead.maxHp*=1.52;
      lead.hunter=true;
      lead.abilityTimer=.74;
    }
    post(run,before) {
      const rift=run.modeId==='rift', period=rift ? 90 : 300;
      const t=run.time, offset=Math.floor(t/period)*period;
      if (t>=this.nextPatrol && t<(rift?42:86) && Number.isFinite(run.nextFleet) && Number.isFinite(run.nextPulse)) {
        this.patrols(run,rift);
      }
      if (Number.isFinite(run.nextPulse) && (crossed(before,t,rift?4.5:5.6) || crossed(before,t,rift?19:22))) {
        const prey=this.draw(['swarmer','charger','leech','mirror','spitter']);
        const a=Math.atan2(run.facingY,run.facingX);
        this.prey(run,prey[0],a+.76);
        this.prey(run,prey[1],a-.76);
      }
      const route=offset+(rift ? (offset ? 6:14) : (offset ? 22:32));
      if (!run.mission && crossed(before,t,route)) {
        this.guardianAt=offset+(!rift ? 150 : offset ? 48 : 54);
        this.junction(run);
      }
      const marketAt=run.mission ? run.mission.marketAt : offset+(rift ? 30:85);
      if (crossed(before,t,marketAt)) this.market(run);
      if (!this.region) return;
      if (crossed(before,t,this.guardianAt)) {
        this.arrivals++;
        const guardian=guardians.summon(run,book.regions[this.region].boss);
        if (run.mission) guardian.objective=true;
      }
      if (t<this.nextField) return;
      this.nextField=t+(rift?10 : run.overrun ? 13 : 16);
      const dir=Math.atan2(run.facingY,run.facingX)+(this.random()-.5)*1.3;
      const point=run.entry(dir,182,72);
      this.prey(run,book.regions[this.region].prey,dir+1.1);
      if (this.region==='quarry') {
        for (let i=-2;i<=2;i++) {
          const x=point.x+Math.cos(dir+TAU/4)*i*30,y=point.y+Math.sin(dir+TAU/4)*i*30;
          const ore=run.spawn('asteroid',x,y);
          if (ore) { ore.mass=24; ore.drift=dir+Math.PI; ore.speed=61; ore.ore=true; }
        }
        guardians.mark(run,null,'disc',run.x+run.vx*.28,run.y+run.vy*.28,dir,0,52,1.24,14,{source:'debris'});
      } else if (this.region==='yard') {
        this.fields.push({kind:'repair',x:point.x,y:point.y,until:t+10});
        run.launchFleet(run.arrival(dir+.55),run.overrun ? 12:8,false);
      } else if (this.region==='binary') {
        for (const side of [-1,1]) {
          const p=run.entry(dir+side*.83,172,56);
          this.fields.push({kind:'vortex',x:p.x,y:p.y,side,until:t+9});
        }
      } else if (this.region==='maw') {
        const wave=run.arrival(dir);
        run.spawnGroup('volatile',run.overrun ? 5:3,wave.x,wave.y,34);
      } else if (this.region==='glass') {
        guardians.grid(run,run.x+run.vx*.17,run.y+run.vy*.17,dir);
      }
    }
    geography(run,dt) {
      let n=0;
      for (const f of this.fields) {
        if (f.until<=run.time || !onMap(run.worldBounds,f.x,f.y)) continue;
        const dx=f.x-run.x,dy=f.y-run.y,d=Math.hypot(dx,dy);
        if (f.kind==='repair') {
          if (d<run.coreRadius+26) {
            run.hp=Math.min(run.maxHp,run.hp+14); run.signal('shield');
            run.fx('pulse',run.x,run.y,{radius:100,color:'#87fbdc',life:.35});
            continue;
          }
        } else {
          if (Math.abs(d-85)<12 && run.time>=this.rimAt) {
            run.extendOverdrive(1.4); this.rimAt=run.time+4; run.signal('evade');
          }
          if (d>1 && d<285 && Math.sin(run.time*2.25)*f.side>0) {
            const pull=dt*43/d;
            run.x+=pull*dx; run.y+=pull*dy;
          }
        }
        this.fields[n++]=f;
      }
      this.fields.length=n;
    }
    windingUp(run,id) {
      return this.warnings.some(p=>p.owner===id && p.at+1e-8>=run.time);
    }
    counterTarget(run,origin=run) {
      if (!this.warnings.length) return null;
      let nearest=null, best=340*340;
      for (const e of run.enemies) {
        if (!e.guardian || e.dead || !this.windingUp(run,e.id)) continue;
        const d=(origin.x-e.x)**2+(origin.y-e.y)**2;
        if (d<=best && (!nearest || d<best)) { best=d; nearest=e; }
      }
      return nearest;
    }
    interrupt(run,target) {
      const e=target.module ? guardians.owner(run,target.owner) : target;
      if (!e?.guardian || e.dead || !this.windingUp(run,e.id)) return false;
      this.warnings=this.warnings.filter(p=>p.owner!==e.id);
      e.guardUntil=run.time; e.dash=0;
      e.staggerUntil=e.rest=run.time+1.1;
      e.next=Math.max(e.next,run.time+1.55);
      this.breaks++; this.breakUntil=run.time+1.45;
      if (e.stage===2) {
        this.lateBreak=true;
        e.counterAt=run.time;
      }
      this.found.add('counter');
      run.fx('ring',e.x,e.y,{radius:110,color:'#ffda7c',life:.42});
      run.fx('pulse',target.x,target.y,{radius:72,color:'#affef4',life:.28});
      run.shake=Math.max(run.shake,.16);
      run.signal('shield');
      return true;
    }
    bossDown(run,e) {
      this.slain++;
      // Check the carrier before its remaining modules are removed.
      if (e.type==='carrier' && e.parts.length===4 && e.parts.every(p=>p.dead)) {
        this.siegeHull=Math.max(this.siegeHull ?? 0,100*run.hp/run.maxHp);
        if (run.hp>=run.maxHp*.8) this.siege=5;
      }
      if (e.counterAt!=null) {
        this.finishDelay=Math.min(this.finishDelay ?? Infinity,run.time-e.counterAt);
        if (this.finishDelay<=6+1e-8) this.counterKill=true;
      }
      this.warnings=this.warnings.filter(p=>p.owner!==e.id);
      this.found.add(e.type);
      if (run.overrun && this.slain>=2) this.found.add('veteran');
      for (const p of e.parts || []) p.dead=true;
      if (e.objective) { run.missionCleared=true; return; }
      if (e.pact) { this.pactWon=true; this.found.add('debtor'); }
      this.treasury(Boolean(e.pact));
    }
    afterCast(run) {
      if (this.relics.has('singular')) this.well(run,run.x,run.y,3.75);
      if (this.relics.has('compass')) this.compassVolley(run);
    }
    collapse(run) {
      if (!this.relics.has('tideglass')) return;
      for (const e of run.enemies) if ((e.x-run.x)**2+(e.y-run.y)**2<315**2) e.slow=Math.max(e.slow,2);
      run.clearShots(315); run.extendOverdrive(2);
    }
    survive(run) {
      if (run.hp>0 || this.featherSpent || !this.relics.has('feather')) return;
      this.featherSpent=true;
      run.hp=run.maxHp*.4; run.invulnerable=2; run.defeatCause=null;
      run.signal('shield'); run.clearShots(225);
      this.notify(run,'feather');
    }
    drain(run,dt) {
      if (!this.contracts.has('hunger') || run.hp<=0) return;
      const cost=Math.min(run.hp,dt*run.maxHp*.018);
      run.hp-=cost; this.drained+=cost;
      if (run.hp<=0) { run.defeatCause='hunger'; this.survive(run); }
    }
    unlocks(run) {
      const found=new Set(this.found);
      if (this.trail.length && (run.phase==='won' || (run.mode.endless && run.time>=600))) found.add('ace');
      return book.merge([],found);
    }
  }
  return {Flight,guardians,book};
})(typeof module==='undefined' ? Frontier : require('./frontier.js'),
   typeof module==='undefined' ? Orbit : require('./orbit.js'),
   typeof module==='undefined' ? Guardians : require('./guardians.js'),
   typeof module==='undefined' ? Catalog : require('./catalog.js'));
if (typeof module!=='undefined') module.exports=Voyage;
