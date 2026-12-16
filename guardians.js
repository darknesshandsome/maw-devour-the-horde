// Sector encounters. The exact frozen geometry of each hostile attack is
// both its warning and its hit test. No screen coordinates enter the simulation.
const Guardians = ((book, disk) => {
  const tau=2*Math.PI, maxWarnings=20;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const body=id=>book.guardians[id]?.body ?? book.parts[id];
  const owner=(run,id)=>run.enemies.find(e=>e.id===id && !e.dead);
  const inside=(p,x,y)=> {
    const dx=x-p.x,dy=y-p.y;
    if (p.kind==='disc') return dx*dx+dy*dy<p.r*p.r;
    const along=dx*p.ux+dy*p.uy;
    return along>=0 && along<=p.length && Math.abs(dx*p.uy-dy*p.ux)<p.r;
  };
  function mark(run,boss,kind,x,y,a,length,r,delay,damage,extra={}) {
    const list=run.voyage.warnings;
    if (list.length>=maxWarnings) return;
    list.push({kind,source:boss?.type || 'grid',owner:boss?.id || 0,x,y,
      ux:Math.cos(a),uy:Math.sin(a),length,r,at:run.time+delay,delay,damage,...extra});
  }
  function grid(run,x,y,dir) {
    if (run.voyage.warnings.length+2>maxWarnings) return;
    for (const a of [dir,dir+tau/4]) {
      mark(run,null,'lane',x-330*Math.cos(a),y-330*Math.sin(a),a,660,14,1.34,16);
    }
  }
  function resolve(run) {
    const list=run.voyage.warnings;
    let n=0, gridArms=0, clipped=false;
    for (const p of list) {
      const e=p.owner && owner(run,p.owner);
      if (p.owner && !e) continue;
      if (p.at-run.time>1e-8) { list[n++]=p; continue; }
      const a=Math.atan2(p.uy,p.ux);
      if (p.kind==='fan') {
        for (let i=-p.count;i<=p.count;i++) run.hostileOrb(p.x,p.y,a+.24*i,181,p.damage,p.source);
      } else if (p.kind==='dash') {
        e.dash=.52;
        e.locked=a;
        e.travel=p.length;
        e.rest=run.time+.8;
      } else {
        const hit=inside(p,run.x,run.y);
        if (hit) run.hurt(p.damage,0,a,null,p.source);
        if (p.kind==='lane' && p.source==='grid') {
          gridArms++;
          if (hit) clipped=true;
        }
        if (p.kind==='disc') run.fx('ring',p.x,p.y,{radius:p.r,color:'#ff756d',life:.35});
        else run.fx('lance',p.x,p.y,{x2:p.x+p.ux*p.length,y2:p.y+p.uy*p.length,life:.24,color:'#ff9179'});
      }
    }
    list.length=n;
    // Both arms fire on one tick. A shielded hit is still not a clean dodge.
    if (gridArms===2 && !clipped && run.hp>0) {
      run.voyage.cleanGrids++;
      run.voyage.gridWard=true;
      run.fx('ring',run.x,run.y,{radius:run.coreRadius+43,color:book.regions.glass.color,life:.42});
      run.signal('evade');
    }
  }
  function moduleAt(run,boss,kind,x,y,index) {
    const part=run.spawn(kind,x,y);
    part.owner=boss.id; part.index=index; part.module=true;
    if (kind==='satellite') part.hp=part.maxHp=boss.maxHp;
    boss.parts.push(part);
    return part;
  }
  function summon(run,id,pact=false) {
    if (!book.own(book.guardians,id)) return null;
    const entry=run.arrival(Math.atan2(run.facingY,run.facingX)+1.1,null,id==='twins'?50:0);
    const e=run.spawn(id,entry.x,entry.y);
    const scale=run.mission && !pact ? run.mission.health : run.waveTime<210 ? .67 : run.waveTime<580 ? 1.75 : 2.35;
    e.maxHp=e.hp=Math.round(e.hp*scale*(pact?1.1:1));
    e.inbound=true; e.pact=pact; e.stage=1; e.next=run.time+2.25; e.parts=[]; e.meals=0;
    e.rest=run.time+.95; e.volley=0; e.guardUntil=run.time+.55;
    e.attack=0; e.orbit=entry.a; e.centerX=e.x; e.centerY=e.y;
    if (id==='serpent') {
      // Coil away from the pilot before unwinding into a following chain.
      for (let i=0;i<20;i++) {
        const a=entry.a+(i+1)*.25;
        moduleAt(run,e,'segment',e.x+80*(Math.cos(a)-Math.cos(entry.a)),e.y+80*(Math.sin(a)-Math.sin(entry.a)),i);
      }
    } else if (id==='carrier') {
      for (let i=0;i<4;i++) moduleAt(run,e,'dock',e.x+82*Math.cos(i*tau/4),e.y+82*Math.sin(i*tau/4),i);
    } else if (id==='twins') {
      const dx=88*Math.cos(e.orbit),dy=88*Math.sin(e.orbit);
      e.x+=dx; e.y+=dy;
      moduleAt(run,e,'satellite',e.centerX-dx,e.centerY-dy,0);
    } else if (id==='echo') {
      e.mimic=run.weapons.slice().sort((a,b)=>Number(b.evolved)-Number(a.evolved) || b.level-a.level)
        .slice(0,3).map(w=>w.id);
      if (!e.mimic.length) e.mimic.push('spark');
    }
    run.warn(()=>book.guardians[id].name,()=>book.guardians[id].detail,{boss:id,firstBoss:e.id});
    return e;
  }
  function armor(e) {
    if ((e.type==='carrier' || e.type==='serpent') && e.parts) {
      let plates=0;
      for (const part of e.parts) if (!part.dead) plates++;
      return plates*(e.type==='carrier' ? .205 : .031);
    }
    return 0;
  }
  function damage(run,e,amount) {
    if ((e.guardUntil||0)>run.time) return 0;
    amount*=1-armor(e);
    // Large volleys cannot skip the phase change. Only the transition has immunity.
    if (e.stage===1 && e.hp-amount<=e.maxHp*.5) {
      // An active skill can break the windup and cross half health in one hit.
      // Keep the stagger without extending the transition shield.
      e.stage=2; e.guardUntil=run.time+1.18; e.next=Math.max(run.time,e.staggerUntil || 0);
      if (e.type==='serpent') e.volley=0;
      e.dash=0; e.rest=run.time+.5;
      run.voyage.warnings=run.voyage.warnings.filter(p=>p.owner!==e.id);
      run.fx('ring',e.x,e.y,{radius:142,color:e.color,life:.55});
      run.signal('warning');
      return Math.max(0,e.hp-e.maxHp*.5);
    }
    return amount;
  }

  function mimic(run,e,id,delay) {
    const a=Math.atan2(run.y-e.y,run.x-e.x);
    if (id==='lance' || id==='tether' || id==='arc' || id==='needle' || id==='prism' || id==='wake') {
      mark(run,e,'lane',e.x,e.y,a,530,18,delay,17);
    } else if (id==='mine' || id==='comet' || id==='pulse' || id==='seed' || id==='corona' || id==='aegis') {
      const near=id==='pulse' || id==='corona' || id==='aegis';
      mark(run,e,'disc',near ? e.x : run.x,near ? e.y : run.y,a,0,near ? 150 : 69,delay,17);
    } else {
      const n=id==='nova' ? 6 : id==='shard' ? 3 : 2;
      mark(run,e,'fan',e.x,e.y,a,124,0,delay,12,{count:n});
    }
  }
  function attack(run,e,dx,dy,d) {
    const hard=e.stage===2, a=Math.atan2(dy,dx);
    if (e.type==='twins') {
      const other=e.parts[0], x=other.x-e.x,y=other.y-e.y;
      mark(run,e,'lane',e.x,e.y,Math.atan2(y,x),Math.hypot(x,y),22,1.02,18);
      if (hard) {
        for (const p of [e,other]) mark(run,e,'fan',p.x,p.y,Math.atan2(run.y-p.y,run.x-p.x),105,0,1.08,11,{count:2});
      }
      e.rest=run.time+1.05; e.next=run.time+(hard ? 2.95 : 3.8);
    } else if (e.type==='serpent') {
      mark(run,e,'dash',e.x,e.y,a,Math.max(270,Math.min(430,d+110)),e.r+run.coreRadius,.84,0);
      e.rest=run.time+.85;
      e.next=run.time+(hard && e.volley%2===0 ? 1.69 : 3.65);
    } else if (e.type==='carrier') {
      for (const pod of e.parts) if (!pod.dead) {
        run.spawnGroup('swarmer',hard ? 4 : 2,pod.x,pod.y,18);
      }
      if (hard || armor(e)===0) {
        for (let i=-1;i<=1;i++) mark(run,e,'lane',e.x-i*74*Math.sin(a),e.y+i*74*Math.cos(a),a,558,13,1.05,16);
      } else mark(run,e,'fan',e.x,e.y,a,148,0,.89,12,{count:3});
      e.rest=run.time+1.05; e.next=run.time+(hard ? 3.2 : 4.45);
    } else if (e.type==='ravager') {
      mark(run,e,'lane',e.x,e.y,a,472,42,1.07,19);
      if (hard) mark(run,e,'fan',e.x,e.y,a,140,0,1.38,11,{count:4});
      e.rest=run.time+1.12; e.next=run.time+(hard ? 3.1 : 4);
    } else if (e.type==='echo') {
      const n=e.mimic.length;
      e.attack=e.volley%n;
      mimic(run,e,e.mimic[e.attack],.94);
      if (hard) mimic(run,e,e.mimic[(e.attack+1)%n],1.46);
      e.rest=run.time+.94; e.next=run.time+(hard ? 2.8 : 3.35);
    }
    e.volley++;
  }
  function feed(run,e) {
    if (run.time<(e.mealAt||0)) return;
    const reaches=(f,r)=>(e.x-f.x)**2+(e.y-f.y)**2<r*r;
    let nearest=null, best=225*225;
    for (const f of run.enemies) {
      if (f.dead || f.boss || f.module || f.elite || f.phased || f.type==='courier') continue;
      const d=(e.x-f.x)**2+(e.y-f.y)**2;
      if (d<best) { best=d; nearest=f; }
    }
    e.food=nearest;
    if (nearest && reaches(nearest,e.r+nearest.r)) {
      // This is the rival's meal. No player credit, children or chain reaction.
      nearest.dead=true; e.food=null;
    } else {
      const m=run.motes.findIndex(p=>reaches(p,e.r+26));
      if (m<0) return;
      run.motes.splice(m,1);
    }
    e.meals++;
    e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.012);
    e.r=Math.min(53,32+e.meals);
    e.mealAt=run.time+.72;
    run.fx('pulse',e.x,e.y,{radius:e.r*1.8,life:.27,color:e.color});
  }

  function step(run,e,dt,stats) {
    const time=run.time, beforeX=e.x,beforeY=e.y,b=run.worldBounds;
    const dx=run.x-e.x,dy=run.y-e.y,d=Math.max(1,Math.hypot(dx,dy));
    const hard=e.stage===2;
    let dash=false;
    if (e.module) {
      const parent=owner(run,e.owner);
      if (!parent) { e.dead=true; return; }
      if (e.type==='dock') {
        // Integrate angular velocity across phases so an accelerating dock
        // never teleports through a pilot standing between two modules.
        const a=(e.visualAngle ?? e.index*tau/4)+dt*(parent.stage===2 ? .97 : .58);
        e.x=parent.x+Math.cos(a)*82; e.y=parent.y+Math.sin(a)*82;
        e.visualAngle=a;
      } else if (e.type==='satellite') {
        e.x=2*parent.centerX-parent.x; e.y=2*parent.centerY-parent.y;
        e.hp=parent.hp;
      } else {
        let prev=parent;
        for (let j=e.index-1;j>=0;j--) if (!parent.parts[j].dead) { prev=parent.parts[j]; break; }
        const distance=Math.max(.01,Math.hypot(prev.x-e.x,prev.y-e.y));
        e.visualAngle=Math.atan2(prev.y-e.y,prev.x-e.x);
        const gap=prev===parent ? 33 : 21;
        const k=clamp((distance-gap)/distance,0,Math.min(1,dt*29));
        e.x+=(prev.x-e.x)*k; e.y+=(prev.y-e.y)*k;
      }
    } else if (!(time<e.staggerUntil)) {
      if (e.type==='ravager') feed(run,e);
      if (time>=e.next && d<490) attack(run,e,dx,dy,d);
      if (e.type==='twins') {
        if (time>=e.rest) {
          const x=run.x-e.centerX,y=run.y-e.centerY,n=Math.max(1,Math.hypot(x,y));
          if (n<=286 || e.age>=4) e.inbound=false;
          const arrival=e.inbound ? 165*clamp((n-286)/120,0,1) : 0;
          const speed=dt*(e.speed+arrival)*clamp((n-115)/80,-.4,1);
          e.centerX=clamp(e.centerX+x/n*speed,b.left+132,b.right-132);
          e.centerY=clamp(e.centerY+y/n*speed,b.top+132,b.bottom-132);
          e.orbit+=dt*(hard ? -1.33 : .84);
          e.x=e.centerX+Math.cos(e.orbit)*112; e.y=e.centerY+Math.sin(e.orbit)*112;
        }
        const other=e.parts[0], focus=Math.floor(e.age/1.6)%2 ? other : e;
        const x=focus.x-run.x,y=focus.y-run.y,n=Math.max(1,Math.hypot(x,y));
        if (n<365) {
          const pull=(hard ? 37 : 26)*dt/n;
          run.x+=x*pull; run.y+=y*pull;
        }
      } else if (e.dash>0) {
        dash=true;
        const step=e.travel*Math.min(1,dt/e.dash);
        e.travel-=step; e.dash=Math.max(0,e.dash-dt);
        e.x+=Math.cos(e.locked)*step; e.y+=Math.sin(e.locked)*step;
      } else if (time>=e.rest) {
        const range=e.type==='carrier' ? 201 : e.type==='echo' ? 162 : 0;
        if (d<=278 || e.age>=4) e.inbound=false;
        const arrival=e.inbound ? 165*clamp((d-278)/120,0,1) : 0;
        const speed=dt*(e.speed*(hard ? 1.25 : 1)+arrival)*(e.slow>0 ? .66 : 1);
        const strafe=e.type==='echo' ? .72 : e.type==='serpent' ? .55*Math.sin(e.age*2.7) : 0;
        const approach=clamp((d-range)/68,-.65,1);
        let x=(dx*approach-dy*strafe)/d,y=(dy*approach+dx*strafe)/d;
        if (e.food && !e.food.dead && d<350) {
          const fx=e.food.x-e.x,fy=e.food.y-e.y,r=Math.max(1,Math.hypot(fx,fy));
          x=fx/r; y=fy/r;
        }
        e.x+=x*speed; e.y+=y*speed;
      } else if (e.type==='ravager' && d<380 && e.age>1) {
        const pull=Math.min(d,dt*(hard ? 62 : 44));
        run.x-=dx/d*pull;run.y-=dy/d*pull;
      }
    }
    e.x=clamp(e.x,b.left+e.r,b.right-e.r); e.y=clamp(e.y,b.top+e.r,b.bottom-e.r);
    e.vx=(e.x-beforeX)/dt; e.vy=(e.y-beforeY)/dt;
    e.angle=dash ? e.locked : Math.atan2(dy,dx);
    if (d<stats.pull) run.hit(e,stats.shredDps*dt,'shred');
    if (e.dead || e.age<.85) return;
    const radius=e.r+stats.core;
    if (disk.contactTime(dx,dy,e.x-beforeX,e.y-beforeY,radius)<=1) {
      run.hurt(e.damage,dash ? 65 : 0,e.angle,e,e.type);
      if (!e.dead && e.type==='segment') run.kill(e,true);
    }
  }
  return { body, owner, inside, mark, grid, resolve, summon, armor, damage, step };
})(typeof module==='undefined' ? Frontier : require('./frontier.js'),
   typeof module==='undefined' ? Disk : require('./disk.js'));
if (typeof module!=='undefined') module.exports=Guardians;
