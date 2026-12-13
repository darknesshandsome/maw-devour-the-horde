const Disk = ((catalog) => {
  const tau = Math.PI * 2;
  // Ignore floating-point residue after repeated fixed-step countdowns.
  const timeEpsilon = 1e-9;
  const viable = e => !e.dead && !e.phased;
  const syn = (run, id) => Boolean(run.hasSynergy?.(id));

  function nearest(run, x, y, radius, excluded, priority = false, excludedId = 0) {
    let found = null, best = Infinity;
    const reach2 = radius*radius;
    for (const e of run.enemies) {
      if (!viable(e) || e.id===excludedId || excluded?.has(e.id)) continue;
      const d2 = (e.x-x)**2 + (e.y-y)**2;
      if (d2 > reach2) continue;
      // Keep the real range. A winding-up attacker competes at half its distance.
      const urgent = e.dash>0 || e.windup>0 || (e.type==='spitter' && e.shotTimer<.45);
      const score = priority && (e.boss || e.elite) ? d2-2*reach2 :
        e.type==='asteroid' ? d2+2*reach2 : urgent ? d2*.25 : d2;
      if (score < best) { best = score; found = e; }
    }
    return found;
  }

  function blast(run, x, y, radius, damage, color, effect = 'ring') {
    run.fx(effect, x, y, { radius, color, life: .35 });
    const count = run.enemies.length;
    let ships=0;
    for (let i = 0; i < count; i++) {
      const e = run.enemies[i];
      if (!viable(e) || (e.x-x)**2 + (e.y-y)**2 > (radius+e.r)**2) continue;
      if (e.type!=='asteroid') ships++;
      run.hit(e,damage,false,Math.atan2(e.y-y,e.x-x));
    }
    return ships;
  }

  function projectile(run, x, y, angle, speed, range, damage, kind, color) {
    const shot = { x, y, angle, speed, life:range/speed, damage, kind, color,
      pierce:0, target:null, twist:0, splash:false, heading:NaN, vx:0, vy:0, hit:null };
    run.shots.push(shot);
    return shot;
  }

  function beamHits(e, x, y, dx, dy, length) {
    const ex = e.x-x, ey = e.y-y, along = ex*dx + ey*dy;
    return along >= 0 && along <= length && Math.abs(ex*dy-ey*dx) < e.r+7;
  }

  function fire(run, w, angle, stats) {
    const def = catalog.weapons[w.id], i = w.evolved ? def.damage.length-1 : w.level-1;
    const damage = def.damage[i], color = def.color;
    const radius = stats.core + (def.outer ? 37 : 12);
    const x = run.x+Math.cos(angle)*radius, y = run.y+Math.sin(angle)*radius;
    let cdMult = 1;
    switch (w.id) {
      case 'spark': {
        const count = def.shots[i];
        for (let n = 0; n < count; n++) {
          const shot = projectile(run, x, y, angle+(n-(count-1)/2)*.15, 420, 220, damage, 'spark', color);
          if (w.evolved) { shot.pierce=2; shot.twist=n ? 1 : -1; }
        }
        break;
      }
      case 'shard':
      case 'nova': {
        const shard = w.id === 'shard';
        const count = def.shots[i];
        const target = shard ? nearest(run,x,y,210) : null;
        for (let n = 0; n < count; n++) {
          const spread = shard && !w.evolved ? (n/(count-1)-.5)*Math.PI/3 : n*tau/count;
          const shot = projectile(run, x, y, angle+spread, shard ? 315 : 245, shard ? 200 : 180, damage, w.id, color);
          shot.target=target; shot.splash=!shard && w.evolved;
        }
        break;
      }
      case 'lance': {
        const scorch = syn(run,'scorchHorizon');
        const dx = -Math.sin(angle), dy = Math.cos(angle), length = scorch ? 420 : 300;
        run.fx('lance',x,y,{ x2: x+dx*length, y2: y+dy*length, color, life: .26 });
        const count = run.enemies.length;
        for (let i = 0; i < count; i++) {
          const e = run.enemies[i];
          if (viable(e) && beamHits(e,x,y,dx,dy,length)) run.hit(e,damage,false,angle+Math.PI/2);
        }
        if (w.evolved || scorch) run.zones.push({ kind: 'burn', x, y, dx, dy, length, color, life: w.evolved ? 3 : 2.1, tick: .25 });
        break;
      }
      case 'arc':
      case 'tether': {
        const tether = w.id === 'tether', used = run.diskTargets ??= new Set();
        used.clear();
        const count = def.targets[i];
        let sx=x, sy=y;
        for (let n = 0; n < count; n++) {
          const e = nearest(run,sx,sy,tether ? 260 : (n ? 120 : 180),used,tether);
          if (!e) break;
          used.add(e.id);
          if (tether) {
            run.fx('tether',sx,sy,{ x2:e.x, y2:e.y, color, life:.25 });
            e.slow = Math.max(e.slow,.4);
            run.hit(e,damage/4,false,Math.atan2(e.y-sy,e.x-sx));
          } else {
            run.arcHit(sx,sy,e,damage,color,n);
            sx=e.x; sy=e.y;
          }
        }
        if (!used.size) return .18;
        break;
      }
      case 'pulse': {
        const reach = def.radius[i];
        run.fx('pulse',run.x,run.y,{ radius: reach, color, life: .46 });
        const count = run.enemies.length;
        for (let i = 0; i < count; i++) {
          const e = run.enemies[i];
          if (!viable(e)) continue;
          const dx = run.x-e.x, dy = run.y-e.y, d2 = dx*dx+dy*dy;
          if (d2 > reach*reach) continue;
          e.slow = 1.5;
          if (w.evolved && !e.boss && d2 > 1) {
            const d = Math.hypot(dx,dy);
            const shift = Math.min(120,d-1)*e.pullScale/d;
            e.x += dx*shift; e.y += dy*shift;
          }
          run.hit(e,damage,'pulse');
        }
        // Synergy: Crystal Well fires 6 homing crystal shards on every pulse
        if (syn(run,'crystalWell')) {
          const target = nearest(run,run.x,run.y,260);
          const shardDamage = Math.round(damage*.45);
          for (let n = 0; n < 6; n++) {
            projectile(run, run.x, run.y, angle + n*tau/6, 330, 220, shardDamage, 'shard', '#8cecff').target=target;
          }
        }
        break;
      }
      case 'comet': {
        const used = run.diskTargets ??= new Set(), matrix = syn(run,'meteorMatrix');
        used.clear();
        for (let n=0; n<def.shots[i]; n++) {
          const e = nearest(run,run.x,run.y,400,used);
          if (!e) break;
          used.add(e.id);
          run.zones.push({ kind:'comet', x:e.x, y:e.y, radius:def.radius[i], damage, color, life:.8, matrix });
        }
        if (!used.size) return .2;
        if (matrix) cdMult = .78;
        break;
      }
      case 'mine': {
        let first, count=0;
        for (const z of run.zones) {
          if (z.kind==='mine' && z.life>0) { first ??= z; count++; }
        }
        if (count>=def.limit[i]) first.life=0;
        const pull = syn(run,'gravityMine');
        run.zones.push({ kind:'mine', x, y, radius:pull ? 95 : 70, damage, color, life:14, arm:.5, chain:w.evolved, pull });
        break;
      }
    }
    run.signal(w.id);
    w.fired = (w.fired || 0) + 1;
    return cdMult/(def.rate[i]*stats.rotation);
  }

  // First contact along the step, as a fraction of the actual distance travelled.
  function contactTime(x,y,dx,dy,r) {
    const gap=x*x+y*y-r*r;
    if (gap<=0) return 0;
    const toward=x*dx+y*dy;
    if (toward<=0) return Infinity;
    const disc=toward*toward-gap*(dx*dx+dy*dy);
    return disc<0 ? Infinity : gap/(toward+Math.sqrt(disc));
  }

  // Expand by half the longest step so each shot only needs its midpoint's cell.
  const cellSize=64, cellKey=(x,y) => (x<<16)^(y&65535);
  function indexEnemy(grid,e) {
    if (!viable(e)) return;
    const r=e.r+grid.padding;
    const left=Math.floor((e.x-r)/cellSize), right=Math.floor((e.x+r)/cellSize);
    const bottom=Math.floor((e.y+r)/cellSize);
    for (let y=Math.floor((e.y-r)/cellSize);y<=bottom;y++) {
      for (let x=left;x<=right;x++) {
        const key=cellKey(x,y);
        let bucket=grid.cells.get(key);
        if (!bucket) { bucket={ entries:[], length:0 }; grid.cells.set(key,bucket); }
        if (!bucket.length) grid.used[grid.usedCount++]=bucket;
        bucket.entries[bucket.length++]=e;
      }
    }
  }

  function moveShots(run, dt) {
    if (!run.shots.length) return;
    let grid=null, indexed=run.enemies.length;
    if (indexed*run.shots.length>=2400) {
      grid=run.shotGrid ??= { cells:new Map(), used:[], usedCount:0 };
      grid.padding=3;
      for (const p of run.shots) grid.padding=Math.max(grid.padding,3+p.speed*Math.min(p.life,dt)*.5);
      for (const e of run.enemies) indexEnemy(grid,e);
    }
    const ionStorm = Boolean(run.hasSynergy?.('ionStorm'));
    for (const p of run.shots) {
      if (p.life<=0) continue;
      const travel=Math.min(dt,p.life);
      if (p.target && !viable(p.target)) p.target=nearest(run,p.x,p.y,p.speed*p.life);
      if (p.target) {
        const desired = Math.atan2(p.target.y-p.y,p.target.x-p.x);
        const turn = Math.atan2(Math.sin(desired-p.angle),Math.cos(desired-p.angle));
        p.angle += Math.max(-2.5*travel,Math.min(2.5*travel,turn));
      }
      if (p.twist) p.angle += p.twist*Math.sin(p.life*25)*travel*4;
      p.life -= dt;
      if (p.heading!==p.angle) {
        p.heading=p.angle; p.vx=Math.cos(p.angle)*p.speed; p.vy=Math.sin(p.angle)*p.speed;
      }
      const x=p.x, y=p.y, dx=p.vx*travel, dy=p.vy*travel;
      p.x+=dx; p.y+=dy;
      const midX=x+dx*.5, midY=y+dy*.5;
      const bucket=grid && grid.cells.get(cellKey(Math.floor(midX/cellSize),Math.floor(midY/cellSize)));
      if (grid && !bucket) continue;
      const candidates=bucket ? bucket.entries : run.enemies;
      const halfW=3+Math.abs(dx)*.5, halfH=3+Math.abs(dy)*.5;
      for (;;) {
        let e, first=Infinity;
        for (let i=0; i<(bucket ? bucket.length : candidates.length); i++) {
          const target=candidates[i];
          if (Math.abs(target.x-midX)>halfW+target.r || Math.abs(target.y-midY)>halfH+target.r ||
              !viable(target) || p.hit?.has(target.id)) continue;
          const at=contactTime(target.x-x,target.y-y,dx,dy,target.r+3);
          if (at<=1 && at<first) { e=target; first=at; if (!at) break; }
        }
        if (!e) break;
        if (e.type === 'mirror' && run.random() < .3) {
          run.hostileOrb(e.x,e.y,Math.atan2(run.y-e.y,run.x-e.x),160,8,'mirror');
          p.life=0; break;
        }
        run.hit(e,p.damage,false,p.angle);
        if (p.splash) blast(run,x+dx*first,y+dy*first,40,12,p.color);
        // Synergy: Ion Storm arcs chain lightning from Spark Jet impacts
        if (ionStorm && p.kind === 'spark' && run.random() < .35) {
          const hop = nearest(run, e.x, e.y, 150, null, false, e.id);
          if (hop) {
            run.arcHit(e.x,e.y,hop,Math.max(8,Math.round(p.damage*.65)),'#79dbff',0,.18);
          }
        }
        // A splitter can add new targets during this very volley.
        if (grid) while (indexed<run.enemies.length) indexEnemy(grid,run.enemies[indexed++]);
        if (!(p.pierce>0)) { p.life=0; break; }
        p.pierce--;
        (p.hit ??= new Set()).add(e.id);
      }
    }
    if (grid) {
      // Release enemies without shrinking the bucket storage each step.
      for (let i=0; i<grid.usedCount; i++) {
        const bucket=grid.used[i];
        bucket.entries.fill(null,0,bucket.length);
        bucket.length=0;
      }
      grid.usedCount=0;
    }
    let active=0;
    for (const p of run.shots) if (p.life>0) run.shots[active++]=p;
    run.shots.length=active;
  }

  function updateZones(run, dt) {
    for (const z of run.zones) {
      if (z.life <= 0) continue;
      z.life = z.kind === 'retaliation' ? z.until-run.time : z.life-dt;
      if (z.life < timeEpsilon) z.life = 0;
      if (z.kind === 'burn') {
        z.tick -= dt;
        if (z.tick <= timeEpsilon) {
          z.tick += .25;
          const count=run.enemies.length, angle=Math.atan2(z.dy,z.dx);
          for (let i=0; i<count; i++) {
            const e=run.enemies[i];
            if (viable(e) && beamHits(e,z.x,z.y,z.dx,z.dy,z.length)) run.hit(e,2.5,false,angle);
          }
        }
      } else if (z.kind === 'mine') {
        if (z.life <= 0) continue;
        z.arm -= dt;
        if (z.arm > 0) continue;
        let triggered=false;
        for (const e of run.enemies) {
          if (!viable(e)) continue;
          const dx=z.x-e.x, dy=z.y-e.y;
          let d2=dx*dx+dy*dy;
          if (z.pull && !e.boss && d2>10**2 && d2<125**2) {
            const d=Math.hypot(dx,dy), speed=68*e.pullScale;
            e.x += dx / d * speed * dt; e.y += dy / d * speed * dt;
            d2=(z.x-e.x)**2+(z.y-e.y)**2;
          }
          if (d2<=40**2) {
            triggered=true;
            if (!z.pull) break;
          }
        }
        if (triggered) {
          z.life=0; blast(run,z.x,z.y,z.radius,z.damage,z.color);
          if (z.chain) for (const other of run.zones) {
            if (other.kind === 'mine' && other.life > 0 && Math.hypot(other.x-z.x,other.y-z.y) < 105) {
              other.life=0; blast(run,other.x,other.y,other.radius,other.damage*.5,other.color);
            }
          }
        }
      } else if (z.life <= 0) {
        if (z.kind === 'retaliation') {
          for (let i=0;i<8;i++) run.hostileOrb(z.x,z.y,z.angle+i*tau/8,145,10,'retaliation');
          run.fx('ring',z.x,z.y,{radius:46,color:z.color,life:.3});
        } else if (z.kind === 'meteor') {
          run.fx('ring',z.x,z.y,{ radius:z.radius, color:z.color, life:.45 });
          if (Math.hypot(z.x-run.x,z.y-run.y) < z.radius) run.hurt(15,0,Math.atan2(z.y-run.y,z.x-run.x),null,'meteor');
        } else {
          blast(run,z.x,z.y,z.radius,z.damage,z.color);
          if (z.matrix) run.drop(z.x, z.y, 10);
        }
      }
    }
    let active=0;
    for (const z of run.zones) if (z.life>0) run.zones[active++]=z;
    run.zones.length=active;
  }

  function touchesBlade(run, target, radius) {
    const dx=target.x-run.x, dy=target.y-run.y;
    const side=dx*run.bladeX+dy*run.bladeY<0 ? -1 : 1;
    return (dx-side*run.bladeX)**2+(dy-side*run.bladeY)**2<=(radius+13)**2;
  }

  function applyMutations(run, stats) {
    const { mutations, time, x, y }=run;
    if (mutations.has('blades')) {
      const radius=stats.core+68;
      run.bladeX=radius*Math.cos(time*2.35);
      run.bladeY=radius*Math.sin(time*2.35);
      const count=run.enemies.length;
      for (let i=0;i<count;i++) {
        const e=run.enemies[i];
        if (!viable(e) || e.bladeReady>time || !touchesBlade(run,e,e.r)) continue;
        e.bladeReady=time+.35;
        run.hit(e,30,false,Math.atan2(e.y-y,e.x-x));
      }
      for (const p of run.hostile) if (touchesBlade(run,p,3)) p.life=0;
    }
    if (run.trailDistance>=120-timeEpsilon) {
      run.trailDistance=Math.max(0,run.trailDistance-120);
      const target=nearest(run,x,y,340);
      const a=target ? Math.atan2(target.y-y,target.x-x) : Math.atan2(run.facingY,run.facingX);
      for (let i=-1;i<=1;i++) {
        const shot=projectile(run,x,y,a+i*.28,360,365,16,'shard',catalog.mutations.startrail.color);
        shot.target=target;
      }
    }
    if (run.echoAt && time+timeEpsilon>=run.echoAt) {
      run.echoAt=0;
      blast(run,x,y,180,48,catalog.mutations.echo.color);
      for (const p of run.hostile) if ((p.x-x)**2+(p.y-y)**2<=180**2) p.life=0;
      run.signal('echo');
    }
    if (mutations.has('polaris') && time>=run.polarisAt) {
      const e=nearest(run,x,y,400,null,true);
      run.polarisAt=time+(e ? 3 : .2);
      if (e) {
        const color=catalog.mutations.polaris.color;
        run.arcHit(x,y,e,e.boss || e.elite ? 120 : 60,color,0,.25);
        run.fx('ring',e.x,e.y,{radius:42,color,life:.32});
      }
    }
  }

  function applyPaths(run) {
    const { pathPoints:points, awakened, time, x, y }=run;
    const bonus=run.training===3 && awakened===run.attuned ? 1.25 : 1;
    if (points.storm>=5 && time>=run.stormAt) {
      const ultimate=awakened==='storm', used=run.diskTargets ??= new Set();
      used.clear();
      let sx=x, sy=y;
      for (let n=0;n<(ultimate ? 7 : 3);n++) {
        const e=nearest(run,sx,sy,n ? 140 : 290,used,ultimate && !n);
        if (!e || e.type==='asteroid') break;
        used.add(e.id);
        run.arcHit(sx,sy,e,ultimate ? 44*bonus : 24,catalog.paths.storm.color,n);
        sx=e.x; sy=e.y;
      }
      run.stormAt=time+(!used.size ? .18 : ultimate ? .75 : 1.65);
      if (used.size) run.signal('arc');
    }
    if (points.tide>=5 && time>=run.tideAt) {
      const ultimate=awakened==='tide', radius=ultimate ? 245 : 155;
      const hits=blast(run,x,y,radius,ultimate ? 65*bonus : 30,catalog.paths.tide.color,'pulse');
      run.clearShots(radius);
      if (ultimate && hits>=6 && run.hp>0) run.hp=Math.min(run.maxHp,run.hp+3);
      run.tideAt=time+(ultimate ? 1.45 : 2.4);
      if (hits) run.signal('pulse');
    }
    const cross=awakened==='drift', distance=cross ? 100 : 150;
    if (points.drift<5 || run.pathDistance+timeEpsilon<distance) return;
    run.pathDistance=Math.max(0,run.pathDistance-distance);
    const a=Math.atan2(run.facingY,run.facingX), dx=Math.cos(a), dy=Math.sin(a);
    const reach=cross ? 350 : 240, color=catalog.paths.drift.color;
    for (const side of [-reach,reach]) {
      run.fx('lance',x,y,{x2:x-dy*side,y2:y+dx*side,color,life:.2});
      if (cross) run.fx('lance',x,y,{x2:x+dx*side,y2:y+dy*side,color,life:.2});
    }
    // The two axes share a hit, including at the intersection.
    const count=run.enemies.length;
    for (let i=0;i<count;i++) {
      const e=run.enemies[i];
      if (!viable(e)) continue;
      const along=Math.abs((e.x-x)*dx+(e.y-y)*dy), side=Math.abs((e.y-y)*dx-(e.x-x)*dy);
      if ((along<=e.r+10 && side<=reach) || (cross && side<=e.r+10 && along<=reach)) run.hit(e,cross ? 66*bonus : 35);
    }
    if (cross) run.invulnerable=Math.max(run.invulnerable,.2);
    run.signal('lance');
  }

  function step(run, dt, stats) {
    if (run.pathPoints) applyPaths(run);
    if (run.mutations?.size) applyMutations(run,stats);
    run.angle = (run.angle + dt*Math.PI/2*stats.rotation) % tau;
    run.outerAngle = (run.outerAngle + dt*Math.PI/3*stats.rotation) % tau;
    for (const w of run.weapons) {
      w.cooldown -= dt;
      if (w.cooldown <= 0) {
        const angle = (catalog.weapons[w.id].outer ? run.outerAngle : run.angle) + w.slot*tau/6;
        w.cooldown += fire(run,w,angle,stats);
      }
    }
    moveShots(run,dt);
    updateZones(run,dt);
  }
  return { step, nearest, contactTime, blast };
})(typeof module === 'undefined' ? Catalog : require('./catalog.js'));
if (typeof module !== 'undefined') module.exports = Disk;
