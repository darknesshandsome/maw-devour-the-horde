// Combat choices that change the way a run plays. No DOM or rendering state.
const Orbit = ((book,disk) => {
  const tau=Math.PI*2;
  const ranks=[3,15,45];
  const recipes=Object.entries(book.recipes);
  const living=e=>!e.dead && !e.phased;
  const count=points=>points>=45 ? 3 : points>=15 ? 2 : points>=3 ? 1 : 0;

  class Orbit {
    static ranks=ranks;
    constructor() {
      this.escorts=[]; this.wells=[]; this.bursts=[];
      this.breaks=0; this.breakUntil=0;
      this.contracts=new Set(); this.relics=new Set(); this.found=new Set();
      this.genes={ swarm:0,shell:0,chain:0,veil:0,prism:0 };
      this.form=null; this.reflectAt=0; this.phaseTravel=0; this.phaseUntil=0;
      this.swarmAt=0; this.nextSwarmSample=0; this.burstDepth=0;
      this.fusions=[]; this.known=[]; this.links=[]; this.linkEnd=0; this.rainAt=0;
      this.surge=null;
      this.pinned=null;
    }

    get rank() { return count(this.genes[this.form] || 0); }
    get fusionCap() { return this.relics.has('crown') ? 3 : 2; }
    get amp() { return this.relics.has('crown') ? 1.5 : 1; }
    get escortsCount() { return this.form==='swarm' ? [0,1,2,4][this.rank] : 0; }
    compassVolley(run) {
      const target=disk.nearest(run,run.x,run.y,500,null,true);
      const aim=target ? Math.atan2(target.y-run.y,target.x-run.x) : Math.atan2(run.facingY,run.facingX);
      for (const offset of [-.6,-.2,.2,.6]) {
        const shot=disk.projectile(run,run.x,run.y,aim+offset,430,555,24,'shard','#88d5ff');
        shot.target=target;
      }
    }
    has(id) { return this.fusions.includes(id); }
    notify(run,id) {
      this.surge={ id, until:run.time+3.2 };
      run.signal('synergy');
    }
    sample(run,id,amount) {
      if (!id || this.genes[id]>=45) return;
      const prev=count(this.genes[id]);
      this.genes[id]=Math.min(45,this.genes[id]+amount);
      const tier=count(this.genes[id]);
      if (tier===prev) return;
      this.found.add(id);
      if (tier===3) this.found.add('naturalist');
      if (!this.form) this.form=id;
      if (tier===1 || id===this.form) this.notify(run,id);
    }
    selectForm(id) {
      if (!book.own(book.forms,id) || !count(this.genes[id]) || this.form===id) return false;
      this.form=id;
      this.phaseTravel=0;
      return true;
    }
    // Only the two most recently fitted combinations are powered. An
    // unlocked recipe can be fitted again without discarding either weapon.
    equip(id) {
      if (!this.known.includes(id) || this.has(id)) return false;
      if (this.fusions.length===this.fusionCap) {
        if (this.fusions.shift()==='circuit') this.links.length=0;
      }
      this.fusions.push(id);
      if (this.fusions.length>=2) this.found.add('smith');
      return true;
    }
    // A pin spends the same reroll as any other target. It cannot create a
    // slot, unlock the outer ring or repeat a card the player is passing up.
    canPin(run,id) {
      if (!book.own(book.recipes,id) || this.known.includes(id)) return false;
      const pair=book.recipes[id].pair;
      return pair.some(k=>run.hasOwned(k)) && pair.every(k=>run.hasOwned(k) || run.canImprove(k));
    }
    pin(run,id) {
      if (!this.canPin(run,id)) return false;
      this.pinned=this.pinned===id ? null : id;
      return true;
    }
    pinnedTarget(run,available) {
      if (!this.pinned || !this.canPin(run,this.pinned)) return null;
      const keys=book.recipes[this.pinned].pair;
      const missing=keys.find(k=>!run.hasOwned(k));
      const eligible=k=>available.includes(k) && !run.choices.some(c=>c.id===k);
      if (missing) return eligible(missing) ? missing : null;
      const level=k=>run.weapons.find(w=>w.id===k).level;
      return keys.filter(eligible).sort((a,b)=>level(a)-level(b))[0] || null;
    }
    static fusionProgress(run,id,pick='') {
      const [a,b]=book.recipes[id].pair;
      let first=pick===a ? 1 : 0, second=pick===b ? 1 : 0;
      for (const w of run.weapons) {
        if (w.id===a) first+=w.level;
        if (w.id===b) second+=w.level;
      }
      return first && second ? Math.min(4,first+second) : Math.min(3,first+second);
    }
    updateFusions(run) {
      for (const [id] of recipes) {
        if (this.known.includes(id) || Orbit.fusionProgress(run,id)<4) continue;
        this.known.push(id);
        this.found.add(id);
        if (this.fusions.length<this.fusionCap) this.equip(id);
        this.notify(run,id);
      }
      if (this.pinned && !this.canPin(run,this.pinned)) this.pinned=null;
    }
    onKill(run,e,swallowed) {
      if (swallowed) {
        const id=book.strain[e.type];
        // Early scout wings come in dozens. A handful of weightless
        // wingmen should not decide an entire build before the first hunt.
        if (id==='swarm' && !e.sample && !e.elite) {
          if (run.time>=this.nextSwarmSample) {
            this.sample(run,id,1);
            this.nextSwarmSample=run.time+(e.mass===1 ? 4 : 2.6);
          }
        } else if (id) this.sample(run,id,e.elite ? 9 : e.sample ? 4 : id==='swarm' ? 1 : 3);
        if (run.hp>0) {
          const bonus=(this.contracts.has('hunger') ? run.maxHp*.04 : 0) +
            (this.region==='maw' && e.type==='volatile' ? 6 : 0);
          if (bonus) run.hp=Math.min(run.maxHp,run.hp+bonus);
        }
      } else if (this.form==='chain' && e.type!=='asteroid' && this.burstDepth<this.rank && this.bursts.length<16) {
        this.bursts.push({x:e.x, y:e.y, at:run.time+.095, depth:this.burstDepth+1});
      }
    }
    // Fusion attacks originate at the actual point of impact, not the core.
    split(run,first,damage) {
      const used=new Set([first.id]);
      for (let i=0;i<3;i++) {
        const e=disk.nearest(run,first.x,first.y,230,used,true);
        if (!e) break;
        used.add(e.id);
        run.fx('lance',first.x,first.y,{x2:e.x,y2:e.y,life:.23,color:'#9cdcff'});
        run.hit(e,damage*.84*this.amp,'fusion',Math.atan2(e.y-first.y,e.x-first.x));
      }
    }
    lightning(run,z) {
      const used=new Set();
      let {x,y}=z;
      for (let i=0;i<6;i++) {
        const e=disk.nearest(run,x,y,i ? 142 : 206,used);
        if (!e) break;
        used.add(e.id);
        run.arcHit(x,y,e,z.damage*.54*this.amp,'#7bdfff',i);
        x=e.x; y=e.y;
      }
    }
    connect(run,e) {
      this.links.length=0;
      if (!living(e)) return;
      const used=new Set([e.id]);
      this.links.push(e);
      for (let i=0;i<3;i++) {
        const other=disk.nearest(run,e.x,e.y,195,used);
        if (!other) break;
        used.add(other.id); this.links.push(other);
      }
      this.linkEnd=run.time+.56;
    }
    conduct(run,e,amount) {
      if (run.time>=this.linkEnd || !this.links.includes(e)) return;
      for (const target of this.links) {
        if (e===target || !living(target)) continue;
        run.hit(target,Math.min(52,amount*.33*this.amp),'shared',Math.atan2(target.y-e.y,target.x-e.x));
      }
    }
    shower(run,first,damage) {
      if (run.time<this.rainAt) return;
      this.rainAt=run.time+1.55;
      const used=new Set();
      // A shower lasts at most .76s and cannot overlap its 1.55s cooldown.
      // Unrelated mines and burn trails must not consume its three strikes.
      for (let i=0;i<3;i++) {
        const target=disk.nearest(run,first.x,first.y,270,used) || first;
        used.add(target.id);
        run.zones.push({kind:'comet',x:target.x,y:target.y,radius:76,damage:damage*2*this.amp,
          life:.46+i*.15,color:'#ffa776',followup:true});
      }
    }
    well(run,x,y,duration=2.15) {
      if (this.wells.length>=5) this.wells.shift();
      this.wells.push({x,y,until:run.time+duration,tick:run.time});
    }
    pullWells(run,dt) {
      let active=0;
      for (const z of this.wells) {
        if (z.until<=run.time) continue;
        this.wells[active++]=z;
        const fire=run.time>=z.tick;
        if (fire) z.tick+=.22;
        const n=run.enemies.length;
        for (let j=0;j<n;j++) {
          const e=run.enemies[j], dx=z.x-e.x,dy=z.y-e.y,d2=dx*dx+dy*dy;
          if (!living(e) || d2>145*145) continue;
          if (d2>1 && !e.boss && !e.module) {
            const pull=Math.min(1,158*e.pullScale*dt/Math.sqrt(d2));
            e.x+=dx*pull; e.y+=dy*pull;
          }
          if (fire && d2<92*92) run.hit(e,9*this.amp,'fusion');
        }
      }
      this.wells.length=active;
    }
    triggerBursts(run) {
      // Breadth first, with independent fuses and bounded work per tick.
      for (let n=0;n<4 && this.bursts.length && this.bursts[0].at<=run.time;n++) {
        const z=this.bursts.shift();
        this.burstDepth=z.depth;
        disk.blast(run,z.x,z.y,58+10*this.rank,13+7*this.rank,'#ff9068');
        this.burstDepth=0;
      }
    }
    drone(run,index,count,heavy) {
      const a=(heavy ? -1.25 : 1.8)*run.time+index*tau/count;
      const d=run.coreRadius+(heavy ? 98 : 67);
      const x=run.x+Math.cos(a)*d,y=run.y+Math.sin(a)*d;
      const target=disk.nearest(run,x,y,300,null,heavy);
      if (!target) return;
      const p=disk.projectile(run,x,y,Math.atan2(target.y-y,target.x-x),405,325,heavy ? 30 : [0,8,11,15][this.rank],'shard',heavy?'#ffd992':'#bcff90');
      p.target=target;
    }
    reflect(run,radius) {
      let n=[0,1,2,4][this.rank];
      for (const p of run.hostile) {
        if (p.life<=0 || (p.x-run.x)**2+(p.y-run.y)**2>(radius+61)**2) continue;
        const e=disk.nearest(run,p.x,p.y,395,null,true);
        const heading=e ? Math.atan2(e.y-p.y,e.x-p.x) : Math.atan2(-p.vy,-p.vx);
        p.life=0;
        const shot=disk.projectile(run,p.x,p.y,heading,720,570,p.damage*2+12,'shard','#92f4ff');
        shot.pierce=1;
        this.reflectAt=run.time+[0,1.75,1.17,.7][this.rank];
        if (!--n) break;
      }
    }
    advance(run,dt,distance) {
      if (this.wells.length) this.pullWells(run,dt);
      if (this.bursts.length) this.triggerBursts(run);
      if (this.form==='prism' && run.time>=this.reflectAt) this.reflect(run,run.coreRadius);
      if (this.form==='veil') {
        this.phaseTravel+=distance;
        const length=[0,245,190,145][this.rank];
        if (this.phaseTravel>=length) {
          this.phaseTravel%=length;
          const duration=.14+this.rank*.09;
          this.phaseUntil=run.time+duration;
          run.invulnerable=Math.max(run.invulnerable,duration);
          disk.blast(run,run.x,run.y,105,12+this.rank*9,'#c3aaff','pulse');
        }
      }
      if (this.form==='swarm' && run.time>=this.swarmAt) {
        const n=this.escortsCount;
        for (let i=0;i<n;i++) this.drone(run,i,n,false);
        this.swarmAt=run.time+[0,1.05,.84,.66][this.rank];
      }
      for (let i=this.escorts.length-1;i>=0;i--) {
        const e=this.escorts[i];
        if (e.until<=run.time) { this.escorts.splice(i,1); continue; }
        if (e.next<=run.time) {
          this.drone(run,i,this.escorts.length,true);
          e.next=run.time+.54;
        }
      }
    }
  }
  return Orbit;
})(typeof module==='undefined' ? Frontier : require('./frontier.js'),
   typeof module==='undefined' ? Disk : require('./disk.js'));
if (typeof module!=='undefined') module.exports=Orbit;
