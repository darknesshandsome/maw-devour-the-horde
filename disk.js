const Disk = ((catalog) => {
  const tau = Math.PI * 2;
  const viable = e => !e.dead && !e.phased;

  function nearest(run, x, y, radius, excluded, priority = false) {
    let found = null, best = Infinity;
    for (const e of run.enemies) {
      if (!viable(e) || excluded?.has(e.id)) continue;
      const d2 = (e.x-x)**2 + (e.y-y)**2;
      if (d2 > radius*radius) continue;
      const score = priority && (e.boss || e.elite) ? d2 - radius*radius : d2;
      if (score < best) { best = score; found = e; }
    }
    return found;
  }

  function blast(run, x, y, radius, damage, color) {
    run.fx('ring', x, y, { radius, color, life: .35 });
    for (const e of run.enemies) {
      if (viable(e) && (e.x-x)**2 + (e.y-y)**2 <= (radius+e.r)**2) run.hit(e, damage);
    }
  }

  function projectile(run, x, y, angle, speed, range, damage, options) {
    run.shots.push({ x, y, angle, speed, life: range/speed, damage, pierce: 0, ...options });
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
    switch (w.id) {
      case 'spark': {
        const count = w.evolved ? 2 : [1,1,2,2,3][i];
        for (let n = 0; n < count; n++) {
          projectile(run, x, y, angle+(n-(count-1)/2)*.15, 420, 220, damage, {
            color, pierce: w.evolved ? 2 : 0, twist: w.evolved ? (n ? 1 : -1) : 0
          });
        }
        break;
      }
      case 'shard':
      case 'nova': {
        const shard = w.id === 'shard';
        const count = shard ? [3,4,5,6,6,12][i] : [8,10,11,12,14,20][i];
        const target = shard ? nearest(run,x,y,210) : null;
        for (let n = 0; n < count; n++) {
          const spread = shard && !w.evolved ? (n/(count-1)-.5)*Math.PI/3 : n*tau/count;
          projectile(run, x, y, angle+spread, shard ? 315 : 245, shard ? 200 : 180, damage,
            { color, target, splash: !shard && w.evolved });
        }
        break;
      }
      case 'lance': {
        const dx = -Math.sin(angle), dy = Math.cos(angle), length = 300;
        run.fx('line',x,y,{ x2: x+dx*length, y2: y+dy*length, color, life: .22 });
        for (const e of run.enemies) if (viable(e) && beamHits(e,x,y,dx,dy,length)) run.hit(e,damage);
        if (w.evolved) run.zones.push({ kind: 'burn', x, y, dx, dy, length, color, life: 3, tick: .25 });
        break;
      }
      case 'arc':
      case 'tether': {
        const tether = w.id === 'tether', used = new Set();
        const count = tether ? (w.evolved ? 3 : 1) : [3,3,4,5,6,10][i];
        let sx=x, sy=y;
        for (let n = 0; n < count; n++) {
          const e = nearest(run,sx,sy,tether ? 260 : (n ? 120 : 180),used,tether);
          if (!e) break;
          run.fx(tether ? 'line' : 'bolt',sx,sy,{ x2:e.x, y2:e.y, color, life: tether ? .25 : .16 });
          used.add(e.id);
          if (tether) e.slow = Math.max(e.slow,.4);
          else { sx=e.x; sy=e.y; }
          run.hit(e,tether ? damage/4 : damage);
        }
        if (!used.size) return .18;
        break;
      }
      case 'pulse': {
        const reach = [160,160,190,190,220,300][i];
        run.fx('ring',run.x,run.y,{ radius: reach, color, life: .46 });
        for (const e of run.enemies) {
          if (!viable(e)) continue;
          const dx = run.x-e.x, dy = run.y-e.y, d = Math.hypot(dx,dy);
          if (d > reach) continue;
          e.slow = 1.5;
          if (w.evolved && !e.boss && d > 1) {
            const shift = Math.min(120,d-1)/d;
            e.x += dx*shift; e.y += dy*shift;
          }
          run.hit(e,damage);
        }
        break;
      }
      case 'comet': {
        const used = new Set();
        for (let n=0; n<(w.evolved ? 3 : 1); n++) {
          const e = nearest(run,run.x,run.y,400,used);
          if (!e) break;
          used.add(e.id);
          run.zones.push({ kind:'comet', x:e.x, y:e.y, radius:[90,105,120,120][i], damage, color, life:.8 });
        }
        if (!used.size) return .2;
        break;
      }
      case 'mine': {
        const mines = run.zones.filter(z => z.kind === 'mine' && z.life > 0);
        if (mines.length >= [6,8,10,10][i]) mines[0].life = 0;
        run.zones.push({ kind:'mine', x, y, radius:70, damage, color, life:14, arm:.5, chain:w.evolved });
        break;
      }
    }
    run.signal('fire');
    return 1/(def.rate[i]*stats.rotation);
  }

  function moveShots(run, dt) {
    for (const p of run.shots) {
      if (p.target && viable(p.target)) {
        const desired = Math.atan2(p.target.y-p.y,p.target.x-p.x);
        const turn = Math.atan2(Math.sin(desired-p.angle),Math.cos(desired-p.angle));
        p.angle += Math.max(-2.5*dt,Math.min(2.5*dt,turn));
      }
      if (p.twist) p.angle += p.twist*Math.sin(p.life*25)*dt*4;
      p.life -= dt;
      p.x += Math.cos(p.angle)*p.speed*dt; p.y += Math.sin(p.angle)*p.speed*dt;
      for (const e of run.enemies) {
        if (!viable(e) || p.hit?.has(e.id) || (p.x-e.x)**2+(p.y-e.y)**2 > (e.r+3)**2) continue;
        if (e.type === 'mirror' && run.random() < .3) {
          run.hostileOrb(e.x,e.y,Math.atan2(run.y-e.y,run.x-e.x),160,8);
          p.life=0; break;
        }
        run.hit(e,p.damage);
        if (p.splash) blast(run,p.x,p.y,40,12,p.color);
        if (p.pierce-- <= 0) { p.life=0; break; }
        (p.hit ??= new Set()).add(e.id);
      }
    }
    run.shots = run.shots.filter(p => p.life > 0);
  }

  function updateZones(run, dt) {
    for (const z of run.zones) {
      if (z.life <= 0) continue;
      z.life -= dt;
      if (z.kind === 'burn') {
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick += .25;
          for (const e of run.enemies) if (viable(e) && beamHits(e,z.x,z.y,z.dx,z.dy,z.length)) run.hit(e,2.5);
        }
      } else if (z.kind === 'mine') {
        z.arm -= dt;
        if (z.arm <= 0 && nearest(run,z.x,z.y,40)) {
          z.life=0; blast(run,z.x,z.y,z.radius,z.damage,z.color);
          if (z.chain) for (const other of run.zones) {
            if (other.kind === 'mine' && other.life > 0 && Math.hypot(other.x-z.x,other.y-z.y) < 105) {
              other.life=0; blast(run,other.x,other.y,other.radius,other.damage*.5,other.color);
            }
          }
        }
      } else if (z.life <= 0) {
        if (z.kind === 'meteor') {
          run.fx('ring',z.x,z.y,{ radius:z.radius, color:z.color, life:.45 });
          if (Math.hypot(z.x-run.x,z.y-run.y) < z.radius) run.hurt(15);
        } else blast(run,z.x,z.y,z.radius,z.damage,z.color);
      }
    }
    run.zones = run.zones.filter(z => z.life > 0);
  }

  function step(run, dt, stats) {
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
  return { step, nearest };
})(typeof module === 'undefined' ? Catalog : require('./catalog.js'));
if (typeof module !== 'undefined') module.exports = Disk;
