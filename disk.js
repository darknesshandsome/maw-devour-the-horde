const Disk = ((catalog) => {
  const tau = Math.PI * 2;
  // Ignore floating-point residue after repeated fixed-step countdowns.
  const timeEpsilon = 1e-9;
  const splinterSpeed=360;
  const backcutRadius=14, zoneBudget=48, burnInterval=.25;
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

  function blast(run, x, y, radius, damage, color, effect = 'ring', source = false) {
    run.fx(effect, x, y, { radius, color, life: .35 });
    const count = run.enemies.length;
    let ships=0;
    for (let i = 0; i < count; i++) {
      const e = run.enemies[i];
      const reach=source==='pulse' ? radius : radius+e.r;
      if (!viable(e) || (e.x-x)**2 + (e.y-y)**2 > reach*reach) continue;
      if (e.type!=='asteroid') ships++;
      run.hit(e,damage,source,Math.atan2(e.y-y,e.x-x));
    }
    return ships;
  }

  function projectile(run, x, y, angle, speed, range, damage, kind, color) {
    const shot = { x, y, angle, speed, life:range/speed, damage, kind, color,
      pierce:0, target:null, twist:0, splash:false, heading:NaN, vx:0, vy:0, hit:null };
    if (run.shots.length<256) run.shots.push(shot);
    return shot;
  }

  // Keep the mount's radial or tangential firing arc. A small correction
  // avoids repeatedly shooting through the same gaps as the disk rotates.
  function assistAim(run,x,y,angle,reach) {
    const dx=Math.cos(angle), dy=Math.sin(angle);
    let best=Infinity, offset=0;
    for (const e of run.enemies) {
      if (!viable(e) || e.type==='asteroid') continue;
      const ex=e.x-x, ey=e.y-y, along=ex*dx+ey*dy;
      if (along<=0 || along>reach) continue;
      const side=ey*dx-ex*dy;
      if (Math.abs(side)>along*.32) continue;
      const d2=ex*ex+ey*ey;
      if (d2>reach*reach) continue;
      const score=e.boss || e.elite ? d2*.5 : d2;
      if (score<best) { best=score; offset=Math.atan2(side,along); }
    }
    return angle+offset;
  }

  function beamHits(e, x, y, dx, dy, length) {
    const ex = e.x-x, ey = e.y-y, along = ex*dx + ey*dy;
    return along >= 0 && along <= length && Math.abs(ex*dy-ey*dx) < e.r+7;
  }

  function crystalFan(run,x,y,count,damage) {
    const target=nearest(run,x,y,300);
    const aim=target ? Math.atan2(target.y-y,target.x-x) : run.angle;
    for (let n=0; n<count; n++) {
      projectile(run,x,y,aim+n*tau/count,360,288,damage,'shard','#8cecff').target=target;
    }
  }

  function sweepContains(run,p,reach,dx,dy,threshold) {
    const x=p.x-run.x, y=p.y-run.y, d2=x*x+y*y;
    return d2<=reach*reach && (threshold<=-1 || x*dx+y*dy>=threshold*Math.sqrt(d2));
  }

  function intercept(run,reach,limit,dx=0,dy=0,threshold=-1) {
    let stopped=0;
    for (const p of run.hostile) {
      if (p.life<=0 || !sweepContains(run,p,reach,dx,dy,threshold)) continue;
      p.life=0;
      run.fx('ring',p.x,p.y,{radius:19,color:'#fff3c1',life:.16});
      if (run.mod==='refract') {
        const t=nearest(run,p.x,p.y,370,null,true);
        const a=t ? Math.atan2(t.y-p.y,t.x-p.x) : Math.atan2(-p.vy,-p.vx);
        projectile(run,p.x,p.y,a,465,380,42,'shard','#8cecff').target=t;
      }
      if (++stopped>=limit) break;
    }
    return stopped;
  }

  // Each victim is counted once per polygon, including a ship at a vertex.
  function prism(run,x,y,count,damage,color) {
    const nodes=run.prismNodes ??= [], used=run.diskTargets ??= new Set();
    nodes.length=0;
    used.clear();
    for (let k=0;k<count;k++) {
      const target=nearest(run,x,y,268,used);
      if (!target) break;
      used.add(target.id);
      nodes.push(target);
    }
    if (!nodes.length) return null;
    const angle=Math.atan2(nodes[0].y-y,nodes[0].x-x);
    used.clear();
    const size=run.enemies.length;
    for (let k=0;k<(nodes.length<3?1:nodes.length);k++) {
      const from=nodes[k], to=nodes[(k+1)%nodes.length];
      const ax=nodes.length===1?x:from.x, ay=nodes.length===1?y:from.y;
      const vx=to.x-ax, vy=to.y-ay, span2=vx*vx+vy*vy;
      run.fx('tether',ax,ay,{x2:to.x,y2:to.y,color,life:.25});
      for (let i=0;i<size;i++) {
        const e=run.enemies[i];
        if (!viable(e) || used.has(e.id)) continue;
        const a=e.x-ax, b=e.y-ay;
        const t=span2 ? Math.min(1,Math.max(0,(a*vx+b*vy)/span2)) : 0;
        if ((a-t*vx)**2+(b-t*vy)**2>(e.r+6)**2) continue;
        used.add(e.id);
        run.hit(e,damage,false,Math.atan2(vy,vx));
      }
    }
    if (run.voyage?.has('aperture')) {
      const focus=nearest(run,x,y,365,null,true);
      if (focus) for (const node of nodes) {
        if (!viable(focus)) break;
        const ax=node===focus ? x : node.x, ay=node===focus ? y : node.y;
        run.fx('lance',ax,ay,{x2:focus.x,y2:focus.y,color:'#ffdf95',life:.22});
        run.hit(focus,damage*.36*run.voyage.amp,'fusion',Math.atan2(focus.y-ay,focus.x-ax));
      }
    }
    nodes.length=0;
    return angle;
  }

  function needle(run,w,x,y,count,damage,color) {
    const used=run.diskTargets ??= new Set();
    used.clear();
    const targets=run.enemies.length;
    let aim=null;
    for (let n=0;n<count;n++) {
      const t=nearest(run,x,y,334,used,true);
      if (!t) break;
      used.add(t.id);
      const angle=Math.atan2(t.y-y,t.x-x), dx=Math.cos(angle), dy=Math.sin(angle);
      aim ??= angle;
      run.fx('lance',x,y,{x2:x+dx*360,y2:y+dy*360,color,life:.17});
      for (let i=0;i<targets;i++) {
        const e=run.enemies[i];
        if (!viable(e) || !beamHits(e,x,y,dx,dy,360)) continue;
        const chilled=e.slow>0;
        run.hit(e,damage*(chilled && syn(run,'equinox') ? 1.6 : 1),false,angle);
        if (w.eclipseReady && chilled) {
          blast(run,e.x,e.y,76,damage,color);
          w.eclipseReady=false;
        }
      }
    }
    return aim;
  }

  function iceBurst(run,p,x,y) {
    const boosted=run.mod==='winter', radius=(p.frost || 46)+(boosted?35:0);
    run.fx('frost',x,y,{radius,color:p.color,life:.34});
    const count=run.enemies.length;
    for (let i=0;i<count;i++) {
      const e=run.enemies[i];
      if (!viable(e) || (e.x-x)**2+(e.y-y)**2>(radius+e.r)**2) continue;
      e.slow=Math.max(e.slow,boosted?2.2:1.2);
      run.hit(e,p.damage,false,Math.atan2(e.y-y,e.x-x));
    }
  }

  function sunburst(run,radius,damage,color) {
    run.fx('corona',run.x,run.y,{radius,color,life:.39});
    const count=run.enemies.length;
    for (let i=0;i<count;i++) {
      const e=run.enemies[i], x=run.x-e.x, y=run.y-e.y, d2=x*x+y*y;
      if (!viable(e) || d2>(radius+e.r)**2) continue;
      if (run.mod==='eddy' && !e.boss && !e.module && d2>1) {
        const d=Math.sqrt(d2), gap=Math.max(0,d-run.coreRadius-e.r-3);
        const step=Math.min(48,gap)*e.pullScale/d;
        e.x+=x*step; e.y+=y*step; e.slow=Math.max(e.slow,1);
        // Protect only against the hull the corona just pulled into our path.
        if (step>0 && e.damage) e.tidalUntil=Math.max(e.tidalUntil || 0,e.age+.25);
      }
      run.hit(e,damage,false,Math.atan2(-y,-x));
    }
  }

  function aftershock(run,radius,damage,color,source=false) {
    run.zones.push({kind:'aftershock',x:run.x,y:run.y,radius,damage,color,source,life:.4});
  }

  function fire(run, w, angle, stats) {
    const def = catalog.weapons[w.id], i = w.evolved ? def.damage.length-1 : w.level-1;
    const damage = def.damage[i], color = def.color;
    const radius = stats.core + (def.outer ? 37 : 12);
    const x = run.x+Math.cos(angle)*radius, y = run.y+Math.sin(angle)*radius;
    let cdMult = 1, direction = angle;
    switch (w.id) {
      case 'sickle': {
        const longer=syn(run,'lunar'), speed=longer?610:460, distance=longer?280:210;
        // Lead incoming ships only if there is nothing in cutting range.
        const t=nearest(run,run.x,run.y,distance) || (!longer && nearest(run,run.x,run.y,280));
        if (!t) return .12;
        direction=Math.atan2(t.y-run.y,t.x-run.x);
        const fork=run.mod==='forked', count=def.shots[i]+Number(fork);
        const extra=run.mod==='runner' && run.modCharge>=catalog.modGoals.runner;
        if (extra) run.modCharge=0;
        // Cap the outside blades at the locked hull's apparent width.
        // An even fan used to miss a small enemy right down the middle.
        const half=Math.atan2(t.r,Math.hypot(t.x-run.x,t.y-run.y));
        const spread=count>1 ? Math.min(.42,2*half/(count-1)) : 0;
        for (let n=0;n<count+Number(extra);n++) {
          const a=n===count ? Math.atan2(-run.facingY,-run.facingX) : direction+(n-(count-1)*.5)*spread;
          // The core can keep moving away throughout both legs. Leave
          // enough time for the return even while the pilot is boosted.
          const p=projectile(run,run.x,run.y,a,speed,speed*3,damage*(fork?.8:1),'sickle',color);
          p.outbound=distance/speed;
          if (run.coreId==='pulsar') { p.launchX=run.x; p.launchY=run.y; }
        }
        break;
      }
      case 'corona': {
        const amount=Math.min(1,run.mass/(syn(run,'fireline')?300:600));
        const reach=def.radius[i]+Math.round(68*amount);
        const heat=damage*(run.mod==='redshift'?1+.12*Math.min(5,Math.floor(run.mass/100)):1);
        sunburst(run,reach,heat,color);
        if (w.evolved) aftershock(run,reach,heat,color);
        if (run.mod==='prominence') for (let k=0;k<6;k++) {
          projectile(run,run.x,run.y,angle+k*tau/6,370,reach+125,damage*.5,'nova',color).pierce=1;
        }
        break;
      }
      case 'aegis': {
        const reach=def.radius[i], target=nearest(run,run.x,run.y,reach+36);
        direction=target ? Math.atan2(target.y-run.y,target.x-run.x) : Math.atan2(run.facingY,run.facingX);
        const dx=Math.cos(direction), dy=Math.sin(direction);
        const width=run.mod==='wheel' ? Math.PI : w.evolved ? Math.PI/2 : Math.PI*.345;
        const threshold=Math.cos(width);
        const dmg=run.mod==='ram'?damage+.12*run.maxHp : run.mod==='wheel'?damage*.85:damage;
        run.fx('sweep',run.x,run.y,{radius:reach,color,angle:direction,width,life:.3});
        const size=run.enemies.length;
        for (let n=0;n<size;n++) {
          const e=run.enemies[n];
          if (viable(e) && sweepContains(run,e,reach+e.r,dx,dy,threshold)) run.hit(e,dmg,false,direction);
        }
        const stopped=intercept(run,reach,(w.evolved?3:1)+(syn(run,'parapet')?2:0),dx,dy,threshold);
        if (run.voyage?.has('sunwall')) {
          const count=3+stopped;
          for (let k=0;k<count;k++) {
            const a=direction+(k-(count-1)*.5)*.26;
            projectile(run,run.x,run.y,a,420,315,damage*.52*run.voyage.amp,'spark','#ffd774');
          }
        }
        break;
      }
      case 'needle':
        direction=needle(run,w,x,y,def.targets[i]+Number(run.mod==='highnoon'),damage,color);
        if (direction===null) return .15;
        break;
      case 'prism':
        direction=prism(run,x,y,def.targets[i]+Number(syn(run,'refraction')),damage,color);
        if (direction===null) return .15;
        break;
      case 'rime': {
        const t=nearest(run,x,y,290);
        if (!t) return .15;
        direction=Math.atan2(t.y-y,t.x-x);
        for (let j=0;j<def.shots[i];j++) {
          const a=direction+(j-(def.shots[i]-1)/2)*.54;
          const p=projectile(run,x,y,a,352,330,damage,'rime',color);
          p.target=t; p.frost=w.evolved?78:46;
        }
        break;
      }
      case 'sentry':
        run.zones.push({kind:'sentry',x:run.x,y:run.y,life:2.1,tick:.08,
          rounds:def.shots[i]+(syn(run,'beacons')?2:0),volley:0,double:w.evolved,damage,color});
        break;
      case 'seed': {
        const t=nearest(run,run.x,run.y,325,null,true);
        if (!t) return .17;
        direction=Math.atan2(t.y-y,t.x-x);
        const radius=def.radius[i], strong=syn(run,'singing');
        run.zones.push({kind:'seed',x:t.x,y:t.y,life:.6,radius,damage,color,repeat:w.evolved,
          reach:radius*(strong?1.95:1.3),pull:strong?195:130});
        break;
      }
      case 'wake': {
        direction=Math.atan2(-run.facingY,-run.facingX);
        const wide=syn(run,'slip'), dx=Math.cos(direction), dy=Math.sin(direction);
        const span=w.evolved ? 256 : 190;
        run.zones.push({kind:'wake',x:run.x,y:run.y,dx,dy,
          start:w.evolved?-span:-stats.core, length:span, width:wide?32:16,wide,
          damage,color,life:w.evolved?1.6:1.05,tick:.01});
        if (run.voyage?.has('perigee')) {
          for (let k=-1;k<=1;k+=2) {
            const bx=run.x+dx*span-dy*62*k, by=run.y+dy*span+dx*62*k;
            const p=projectile(run,bx,by,direction+Math.PI,500,500*3,
              damage*2*run.voyage.amp,'sickle','#98eeff');
            p.outbound=0;
          }
        }
        break;
      }
      case 'spark': {
        const count=def.shots[i], reach=w.evolved?270:220;
        direction=assistAim(run,x,y,angle,reach);
        const spread=w.evolved ? 0 : count===2 ? .068 : .15;
        for (let n = 0; n < count; n++) {
          const shot=projectile(run,x,y,direction+(n-(count-1)/2)*spread,420,reach,damage,'spark',color);
          if (w.evolved) { shot.pierce=2; shot.twist=n ? 1 : -1; shot.phase=shot.offset=0; }
        }
        if (run.mod==='flank') {
          for (let k=-1;k<=1;k+=2) projectile(run,x,y,direction+k*.95,420,225,damage*.7,'spark',color);
        }
        if (run.mod==='feast' && run.modCharge>=catalog.modGoals.feast) {
          run.modCharge=0;
          crystalFan(run,run.x,run.y,8,12);
        }
        break;
      }
      case 'shard':
      case 'nova': {
        const shard = w.id === 'shard';
        const count = def.shots[i];
        const target = shard ? nearest(run,x,y,250) : null;
        if (shard && target && run.coreId==='wormhole' && !w.evolved) direction=Math.atan2(target.y-y,target.x-x);
        for (let n = 0; n < count; n++) {
          const spread = shard && !w.evolved ? (n/(count-1)-.5)*Math.PI/3 : n*tau/count;
          const shot = projectile(run, x, y, direction+spread, shard ? 315 : 245, shard ? 250 : 180, damage, w.id, color);
          shot.target=target; shot.splash=!shard && w.evolved;
          if (shard && run.mod==='barbs') shot.pierce=2;
          if (shard && run.mod==='splinters') shot.splits=true;
        }
        break;
      }
      case 'lance': {
        const scorch=syn(run,'scorchHorizon'), length=scorch?420:300;
        direction=assistAim(run,x,y,angle+Math.PI/2,length);
        const dx=Math.cos(direction), dy=Math.sin(direction);
        run.fx('lance',x,y,{ x2: x+dx*length, y2: y+dy*length, color, life: .26 });
        const count = run.enemies.length;
        let first, nearestPoint=Infinity;
        for (let i=0; i<count; i++) {
          const e=run.enemies[i];
          if (!viable(e) || !beamHits(e,x,y,dx,dy,length)) continue;
          const along=(e.x-x)*dx+(e.y-y)*dy;
          if (along<nearestPoint) { first=e; nearestPoint=along; }
          run.hit(e,damage,false,direction);
        }
        if (first && run.voyage?.has('kaleido')) run.voyage.split(run,first,damage);
        if (w.evolved || scorch) run.zones.push({ kind: 'burn', x, y, dx, dy, length, color, life: w.evolved ? 3 : 2.1, tick: burnInterval });
        break;
      }
      case 'arc':
      case 'tether': {
        const tether = w.id === 'tether', used = run.diskTargets ??= new Set();
        used.clear();
        const jump=!tether && run.mod==='longjump', priority=!tether && run.mod==='ground';
        const count=def.targets[i]+(jump ? 2:0);
        let sx=x, sy=y;
        for (let n = 0; n < count; n++) {
          const reach=tether ? 260 : n ? (jump ? 165:120) : (priority ? 285 : jump ? 225 : 180);
          const e=nearest(run,sx,sy,reach,used,tether || (priority && n===0));
          if (!e) break;
          used.add(e.id);
          if (!n) direction=Math.atan2(e.y-sy,e.x-sx);
          if (tether) {
            run.fx('tether',sx,sy,{ x2:e.x, y2:e.y, color, life:.25 });
            e.slow = Math.max(e.slow,.4);
            if (!n && run.voyage?.has('circuit')) run.voyage.connect(run,e);
            const inside=syn(run,'siphonEdge') && (run.x-e.x)**2+(run.y-e.y)**2<=stats.pull**2;
            const priorityDamage=e.boss || e.elite ? damage*.5 : damage*.25;
            run.hit(e,inside ? priorityDamage*2 : priorityDamage,false,Math.atan2(e.y-sy,e.x-sx));
          } else {
            run.arcHit(sx,sy,e,priority && !n ? damage*2 : damage,color,n);
            if (!n && run.mod==='battery' && run.modCharge>=catalog.modGoals.battery) {
              run.modCharge=0;
              blast(run,e.x,e.y,102,damage*1.65,color);
            }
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
        let ships=0;
        for (let i = 0; i < count; i++) {
          const e = run.enemies[i];
          if (!viable(e)) continue;
          const dx = run.x-e.x, dy = run.y-e.y, d2 = dx*dx+dy*dy;
          if (d2 > reach*reach) continue;
          if (!e.module && e.type!=='asteroid') ships++;
          e.slow=Math.max(e.slow,1.5);
          if (w.evolved && !e.boss && d2 > 1) {
            const d = Math.hypot(dx,dy);
            const shift = Math.min(120,d-1)*e.pullScale/d;
            e.x += dx*shift; e.y += dy*shift;
          }
          run.hit(e,damage,'pulse');
        }
        if (run.mod==='breakwater') intercept(run,reach,3);
        if (run.mod==='reverb') aftershock(run,reach,damage*.55,color,'pulse');
        if (run.mod==='mend' && run.hp>0 && ships>=4 && run.time>=run.modReady) {
          run.hp=Math.min(run.maxHp,run.hp+3); run.modReady=run.time+2.5;
          run.fx('ring',run.x,run.y,{radius:62,color:'#8effbd',life:.38});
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
          if (!n) direction=Math.atan2(e.y-y,e.x-x);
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
        const radius=(pull ? 95 : 70)+(w.evolved ? 26 : 0);
        run.zones.push({kind:'mine',x,y,radius,damage,color,life:14,arm:w.evolved ? .28 : .5,chain:w.evolved,pull});
        break;
      }
    }
    // Recoil, sound and flash should follow the actual launch, even if
    // several simulation ticks finish before it is presented.
    const muzzle = w.muzzle ??= {};
    muzzle.x = x; muzzle.y = y; muzzle.direction = direction;
    muzzle.relative = Math.atan2(Math.sin(direction-angle), Math.cos(direction-angle));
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
      for (const p of run.shots) {
        const radius=p.kind==='sickle' ? (run.mod==='returning' ? backcutRadius : 8) : 3;
        const lateral=p.twist ? 7 : 0;
        grid.padding=Math.max(grid.padding,radius+lateral+p.speed*Math.min(p.life,dt)*.5);
        if (p.splits) grid.padding=Math.max(grid.padding,3+splinterSpeed*dt*.5);
      }
      for (const e of run.enemies) indexEnemy(grid,e);
    }
    const ionStorm = Boolean(run.hasSynergy?.('ionStorm'));
    for (const p of run.shots) {
      if (p.life<=0) continue;
      // Splinters are born mid-step. They only inherit the time after contact.
      const stepTime=p.firstStep ?? dt;
      if (p.firstStep!==undefined) p.firstStep=undefined;
      let travel=Math.min(stepTime,p.life);
      if (p.kind==='sickle') {
        if (p.outbound>timeEpsilon) {
          travel=Math.min(travel,p.outbound);
          p.outbound-=travel;
        } else {
          // The return leg is aimed at the moving core, including after
          // a turn. Each victim can only be cut once on each leg.
          if (!p.returning) {
            p.returning=true;
            p.hit?.clear();
            if (run.mod==='returning') { p.backcut=true; p.damage*=2; }
          }
          const rx=run.x-p.x, ry=run.y-p.y, distance=Math.sqrt(rx*rx+ry*ry);
          p.angle=Math.atan2(ry,rx);
          if (distance<=travel*p.speed) {
            travel=distance/p.speed;
            if (p.launchX!==undefined && run.time>=run.catchAt &&
                (run.x-p.launchX)**2+(run.y-p.launchY)**2>=70*70) {
              run.catchAt=run.time+1;
              run.invulnerable=Math.max(run.invulnerable,.18);
              run.salvageUntil=Math.max(run.salvageUntil,run.time+.18);
              intercept(run,75,1);
              run.fx('ring',run.x,run.y,{color:'#74edff',radius:75,life:.23});
            }
            p.life=0;
          }
        }
      }
      if (p.target && !viable(p.target)) p.target=nearest(run,p.x,p.y,p.speed*p.life);
      if (p.target) {
        const desired = Math.atan2(p.target.y-p.y,p.target.x-p.x);
        const turn = Math.atan2(Math.sin(desired-p.angle),Math.cos(desired-p.angle));
        const maxTurn=(p.kind==='shard'?5:2.5)*travel;
        p.angle+=Math.max(-maxTurn,Math.min(maxTurn,turn));
      }
      p.life -= stepTime;
      if (p.heading!==p.angle) {
        p.heading=p.angle; p.vx=Math.cos(p.angle)*p.speed; p.vy=Math.sin(p.angle)*p.speed;
      }
      const x=p.x, y=p.y;
      let dx=p.vx*travel, dy=p.vy*travel;
      if (p.twist) {
        // Offset from a fixed axis. Integrating a turn angle each tick let
        // both helix strands drift permanently away from the target.
        p.phase+=31*travel;
        const offset=7*Math.sin(p.phase)*p.twist;
        const side=(offset-p.offset)/p.speed;
        dx-=p.vy*side; dy+=p.vx*side;
        p.offset=offset;
      }
      p.x+=dx; p.y+=dy;
      const midX=x+dx*.5, midY=y+dy*.5;
      const bucket=grid && grid.cells.get(cellKey(Math.floor(midX/cellSize),Math.floor(midY/cellSize)));
      if (grid && !bucket) continue;
      const candidates=bucket ? bucket.entries : run.enemies;
      const pad=p.backcut ? backcutRadius : p.kind==='sickle' ? 8 : 3;
      const halfW=pad+Math.abs(dx)*.5, halfH=pad+Math.abs(dy)*.5;
      for (;;) {
        let e, first=Infinity;
        for (let i=0; i<(bucket ? bucket.length : candidates.length); i++) {
          const target=candidates[i];
          if (Math.abs(target.x-midX)>halfW+target.r || Math.abs(target.y-midY)>halfH+target.r ||
              !viable(target) || p.hit?.has(target.id)) continue;
          const at=contactTime(target.x-x,target.y-y,dx,dy,target.r+pad);
          if (at<=1 && at<first) { e=target; first=at; if (!at) break; }
        }
        if (!e) break;
        if (e.type === 'mirror' && run.random() < .3) {
          run.hostileOrb(e.x,e.y,Math.atan2(run.y-e.y,run.x-e.x),160,8,'mirror');
          p.life=0; break;
        }
        if (p.kind==='rime') iceBurst(run,p,x+dx*first,y+dy*first);
        else run.hit(e,p.damage,false,p.angle);
        if (p.kind==='spark' && run.mod==='cinder' && !p.hit) {
          blast(run,x+dx*first,y+dy*first,46,p.damage*.5,p.color);
        }
        if (p.splits) {
          p.splits=false;
          for (let side=-1;side<=1;side+=2) {
            const child=projectile(run,x+dx*first,y+dy*first,p.angle+side*.52,splinterSpeed,156,p.damage*.5,'shard',p.color);
            child.firstStep=stepTime-first*travel;
            child.hit=new Set([e.id]);
          }
        }
        if (p.kind==='nova' && run.voyage?.has('rain')) run.voyage.shower(run,e,p.damage);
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
        if (p.kind!=='sickle') {
          if (!(p.pierce>0)) { p.life=0; break; }
          p.pierce--;
        }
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

  function burnLine(run,z,ticks) {
    const count=run.enemies.length, angle=Math.atan2(z.dy,z.dx);
    for (let i=0; i<count; i++) {
      const e=run.enemies[i];
      if (viable(e) && beamHits(e,z.x,z.y,z.dx,z.dy,z.length)) run.hit(e,2.5*ticks,false,angle);
    }
  }

  function updateZones(run, dt, zoneCount) {
    for (let index=0;index<zoneCount;index++) {
      const z=run.zones[index];
      if (z.life <= 0) continue;
      z.life = z.kind === 'retaliation' ? z.until-run.time : z.life-dt;
      if (z.life < timeEpsilon) z.life = 0;
      if (z.kind==='sentry') {
        z.tick-=dt;
        if (z.tick<=timeEpsilon) {
          const t=nearest(run,z.x,z.y,265);
          if (!t) { z.tick=.1; continue; }
          z.volley++;
          let target=t;
          for (let k=0; k<(z.double?2:1) && target; k++) {
            const a=Math.atan2(target.y-z.y,target.x-z.x);
            run.fx('lance',z.x,z.y,{x2:target.x,y2:target.y,color:z.color,life:.12});
            run.hit(target,z.damage,false,a);
            if (!k && z.double) target=nearest(run,z.x,z.y,265,null,false,t.id);
          }
          if (z.volley%3===0 && run.voyage?.has('cryonet')) {
            iceBurst(run,{frost:82,color:'#8fdefa',damage:z.damage*.8*run.voyage.amp},t.x,t.y);
          }
          if (--z.rounds===0) z.life=0;
          z.tick+=.24;
        }
      } else if (z.kind==='seed') {
        for (const e of run.enemies) {
          if (e.boss || e.module || !viable(e)) continue;
          const x=z.x-e.x, y=z.y-e.y, d2=x*x+y*y;
          if (d2<=1 || d2>z.reach*z.reach) continue;
          const step=Math.min(1,z.pull*dt*e.pullScale/Math.sqrt(d2));
          e.x+=x*step; e.y+=y*step;
        }
        if (!z.life) {
          blast(run,z.x,z.y,z.radius,z.damage,z.color);
          if (run.voyage?.has('sunfall')) {
            run.zones.push({kind:'aftershock',x:z.x,y:z.y,radius:z.radius+62,
              color:'#ff986d',life:.4,damage:z.damage*.78*run.voyage.amp,solar:true});
          }
          if (z.repeat) { z.life=.6; z.repeat=false; }
        }
      } else if (z.kind==='aftershock') {
        if (!z.life) blast(run,z.x,z.y,z.radius,z.damage,z.color,z.solar?'corona':'ring',z.source);
      } else if (z.kind==='wake') {
        z.tick-=dt;
        if (z.tick<=timeEpsilon) {
          z.tick+=.26;
          const size=run.enemies.length;
          for (let i=0;i<size;i++) {
            const e=run.enemies[i];
            if (!viable(e)) continue;
            const x=e.x-z.x, y=e.y-z.y;
            const along=Math.max(z.start, Math.min(z.length,x*z.dx+y*z.dy));
            if ((x-along*z.dx)**2+(y-along*z.dy)**2>(e.r+z.width)**2) continue;
            if (z.wide) e.slow=Math.max(e.slow,.55);
            run.hit(e,z.damage,false,Math.atan2(z.dy,z.dx));
          }
        }
      } else if (z.kind === 'burn') {
        z.tick -= dt;
        if (z.tick <= timeEpsilon) {
          z.tick+=burnInterval;
          burnLine(run,z,1);
        }
      } else if (z.kind === 'mine') {
        if (z.life <= 0) continue;
        z.arm -= dt;
        if (z.arm > timeEpsilon) continue;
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
          if (d2<=(z.chain?52:40)**2) {
            triggered=true;
            if (!z.pull) break;
          }
        }
        if (triggered) {
          z.life=0; blast(run,z.x,z.y,z.radius,z.damage,z.color);
          if (run.voyage?.has('well')) run.voyage.well(run,z.x,z.y);
          if (z.chain) for (const other of run.zones) {
            if (other.kind!=='mine' || other.life<=0 || other.arm>timeEpsilon ||
                (other.x-z.x)**2+(other.y-z.y)**2>=105**2) continue;
            // Preserve a dormant charge if the first blast already cleared its area.
            const occupied=run.enemies.some(e=>viable(e) && e.type!=='asteroid' &&
              (e.x-other.x)**2+(e.y-other.y)**2<=(other.radius+e.r)**2);
            if (!occupied) continue;
            other.life=0; blast(run,other.x,other.y,other.radius,other.damage,other.color);
            if (run.voyage?.has('well')) run.voyage.well(run,other.x,other.y);
          }
        }
      } else if (z.life <= 0) {
        if (z.kind === 'retaliation') {
          for (let i=0;i<8;i++) run.hostileOrb(z.x,z.y,z.angle+i*tau/8,145,10,'retaliation');
          run.fx('ring',z.x,z.y,{radius:46,color:z.color,life:.3});
        } else if (z.kind === 'meteor') {
          run.fx('strike',z.x,z.y,{ radius:z.radius, color:z.color, life:.45 });
          if (Math.hypot(z.x-run.x,z.y-run.y) < z.radius) run.hurt(15,0,Math.atan2(z.y-run.y,z.x-run.x),null,'meteor');
        } else {
          blast(run,z.x,z.y,z.radius,z.damage,z.color,'strike');
          if (!z.followup && run.voyage?.has('thunder')) run.voyage.lightning(run,z);
          if (z.matrix) run.drop(z.x, z.y, 10);
        }
      }
    }
    let active=0;
    for (const z of run.zones) if (z.life>0) run.zones[active++]=z;
    run.zones.length=active;
    // During sustained overdrive, discharge the oldest trails into the ships
    // on them now. Leave telegraphs, mines and pending fusion hits intact.
    for (let i=0;run.zones.length>zoneBudget && i<run.zones.length;) {
      const z=run.zones[i];
      if (z.kind!=='burn') { i++; continue; }
      run.zones.splice(i,1);
      const ticks=1+Math.floor((z.life-z.tick+timeEpsilon)/burnInterval);
      if (ticks>0) burnLine(run,z,ticks);
    }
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
        const angle = catalog.mountAngle(run,w);
        if (w.id==='needle') w.eclipseReady=run.mod==='umbra';
        let interval=fire(run,w,angle,stats);
        if (run.voyage?.contracts.has('copies')) {
          // A miss on the first mount returns a short targeting retry. An
          // actual shot on the opposite mount still costs a full cooldown.
          const fired=w.fired;
          const opposite=fire(run,w,angle+Math.PI,stats);
          if (w.fired!==fired) interval=opposite;
          w.cooldown+=interval*1.6;
        } else w.cooldown+=interval;
      }
    }
    // Delayed effects spawned by impacts (Sunfall and Supernova Rain)
    // start counting down on the following tick.
    const zoneCount=run.zones.length;
    moveShots(run,dt);
    updateZones(run,dt,zoneCount);
  }
  return { step, nearest, contactTime, blast, projectile, crystalFan };
})(typeof module === 'undefined' ? Catalog : require('./catalog.js'));
if (typeof module !== 'undefined') module.exports = Disk;
