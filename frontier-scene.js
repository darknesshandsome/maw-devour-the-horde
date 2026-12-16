// Live projection of sector encounters. Telegraphs read the same world-space
// origin, axes, extents and deadline as the simulation, even on low quality.
const FrontierView = (book => {
  const tau = Math.PI * 2;
  const skies = Object.keys(book.regions);
  const tint = '#8bf4e0', danger = '#ff756d';
  function arc(c,x,y,r,color,width=1,start=0,end=tau) {
    c.beginPath(); c.arc(x,y,r,start,end);
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function disc(c,x,y,r,color) {
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=color; c.fill();
  }
  function stroke(c,x,y,u,v,color,width) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(u,v);
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function facet(c,x,y,w,h,fill,edge) {
    c.beginPath(); c.moveTo(x+w,y); c.lineTo(x,y+h);
    c.lineTo(x-w,y); c.lineTo(x,y-h); c.closePath();
    c.fillStyle=fill; c.fill();
    if (edge) { c.strokeStyle=edge; c.lineWidth=1.25; c.stroke(); }
  }
  function orbit(c,r,n,angle,color,width,part=.68) {
    const size=tau/n;
    c.beginPath();
    for (let i=0;i<n;i++) {
      const a=angle+i*size;
      c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
      c.arc(0,0,r,a,a+size*part);
    }
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function glow(c,x,y,r,color,power='62') {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+power); g.addColorStop(.53,color+'26'); g.addColorStop(1,color+'00');
    c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  }
  function vortex(c,x,y,r,t,color,bright) {
    c.save(); c.translate(x,y);
    c.globalAlpha=bright ? .93 : .47;
    glow(c,0,0,r*1.24,color);
    c.rotate(-.33); c.scale(1,.75);
    for (let i=1;i<=3;i++) orbit(c,r*(i*.17+.17),3,t*(4-i)*.48+i,color+'9a',1.6,.4);
    c.scale(1,1/.75);
    disc(c,0,0,r*.25,'#050317');
    arc(c,0,0,r*.25,color,2);
    arc(c,0,0,r*.3,'#ffffffbc',1.3,t,t+2.7);
    c.restore();
  }
  function warning(c,p,time) {
    const progress=MAW.clamp(1-(p.at-time)/p.delay,0,1);
    const bright=progress>.75 ? '#ffe5a0' : '#ff887f';
    c.save(); c.translate(p.x,p.y); c.rotate(Math.atan2(p.uy,p.ux));
    c.lineCap='butt';
    if (p.kind==='disc') {
      disc(c,0,0,p.r,'#ff443622');
      arc(c,0,0,p.r,'#2a0415',4);
      arc(c,0,0,p.r,danger,2.3);
      arc(c,0,0,p.r*progress,bright,1.75);
      for (let i=0;i<4;i++) {
        c.rotate(tau/4); stroke(c,p.r-8,0,p.r+5,0,bright,2.4);
      }
      facet(c,0,0,5,5,'#400817',bright);
    } else if (p.kind==='fan') {
      for (let i=-p.count;i<=p.count;i++) {
        c.save(); c.rotate(i*.24);
        stroke(c,0,0,p.length,0,'#440313c4',4.6);
        stroke(c,0,0,p.length,0,danger,1.4);
        facet(c,p.length*progress,0,6,3,'#ff6c69','#fff7c6');
        c.restore();
      }
    } else {
      const d=p.length, r=p.r;
      c.fillStyle=progress>.75?'#ff352849':'#e8223029'; c.fillRect(0,-r,d,2*r);
      for (const sign of [-1,1]) {
        const y=r*sign;
        stroke(c,0,y,d,y,'#340419bc',4.8);
        stroke(c,0,y,d,y,danger,1.7);
        stroke(c,0,y*(1-progress),d,y*(1-progress),bright,1);
      }
      for (let i=14;i<d;i+=42) {
        const x=i+progress*14;
        stroke(c,x-6,-5,x,0,bright,2); stroke(c,x-6,5,x,0,bright,2);
      }
      stroke(c,d,-r,d,r,bright,1.6);
    }
    c.restore();
  }

  function plumes(c,x,y,size,t) {
    const reach=size*(1+.13*Math.cos(t*17));
    facet(c,x-reach*.49,y,reach*.6,size*.29,'#66c6ff90');
    facet(c,x-reach*.3,y,reach*.4,size*.13,'#d7fbff');
  }

  return class SectorLayer {
    constructor() {
      if (typeof Image==='function') {
        const img=new Image();
        img.onload=()=>{ this.atlas=img; };
        img.src='./assets/sectors.webp';
      }
    }
    sky(c,run,w,h,cx,cy) {
      const id=run.voyage?.region;
      if (!id || !this.atlas) return;
      const index=skies.indexOf(id);
      if (index<0) return;
      const a=this.atlas, sw=a.width/2, sh=a.height/3;
      const scale=Math.max(w/(sw-6),h/(sh-6))*1.055;
      const width=(sw-6)*scale,height=(sh-6)*scale;
      const x=(w-width)*(.42+.16*cx/MAW.WIDTH), y=(h-height)*(.36+.17*cy/MAW.HEIGHT);
      c.save(); c.globalAlpha=.18;
      c.drawImage(a,index%2*sw+3,Math.floor(index/2)*sh+3,sw-6,sh-6,x,y,width,height);
      c.restore();
    }
    terrain(c,run,reduced) {
      const v=run.voyage;
      if (!v) return;
      const t=reduced?0:run.time;
      c.save();
      for (const f of v.fields) {
        if (f.kind==='repair') {
          c.save(); c.translate(f.x,f.y);
          glow(c,0,0,41,tint);
          orbit(c,25,4,t,tint,1.8);
          facet(c,0,0,18,18,'#052e32',tint);
          stroke(c,-8,0,8,0,'#cdffea',5);
          stroke(c,0,-8,0,8,'#cdffea',5);
          c.restore();
        } else {
          const bright=Math.sin(run.time*2.25)*f.side>0;
          vortex(c,f.x,f.y,80,t*f.side,'#b89aff',bright);
          const color=run.time<v.rimAt?'#638797':'#76f5d8';
          arc(c,f.x,f.y,85,color+'22',24);
          arc(c,f.x,f.y,85,color,bright?1.8:1);
        }
      }
      for (const z of v.wells) vortex(c,z.x,z.y,61,-t*2,'#efa0ff',true);
      if (v.links.length && run.time<v.linkEnd) {
        const first=v.links[0];
        if (!first.dead) for (let i=1;i<v.links.length;i++) {
          const e=v.links[i];
          if (e.dead) continue;
          stroke(c,first.x,first.y,e.x,e.y,'#6affd85d',6);
          stroke(c,first.x,first.y,e.x,e.y,'#b1fff1',1.7);
        }
      }
      for (const e of run.enemies) {
        if (e.dead || !e.guardian) continue;
        if (e.type==='twins') {
          const p=e.parts[0];
          stroke(c,e.x,e.y,p.x,p.y,'#b68dff46',5);
          const focus=Math.floor(e.age/1.6)%2 ? p : e;
          vortex(c,focus.x,focus.y,95,t,focus.color,true);
        } else if (e.type==='ravager' && e.food && !e.food.dead) {
          const p=e.food;
          stroke(c,e.x,e.y,p.x,p.y,'#ff696869',2);
          arc(c,p.x,p.y,p.r+5,'#ff8378',1.7);
        } else if (e.type==='serpent' || e.type==='carrier') {
          const chain=e.type==='serpent';
          let last=e;
          for (const p of e.parts) if (!p.dead) {
            stroke(c,last.x,last.y,p.x,p.y,chain?'#662118':'#4281b765',chain?11:4);
            stroke(c,last.x,last.y,p.x,p.y,chain?'#ffae5a':'#afdfff',chain?2.75:1);
            if (chain) last=p;
          }
        }
      }
      c.restore();
    }
    hull(c,e,x,y,scale,spin,opacity,scene) {
      const id=e.type, reduced=scene.budget.reduced;
      const t=reduced?0:e.age, radius=e.r*scale, color=e.color;
      const pic=Hangar.portrait(id), hard=e.stage===2;
      const twin=id==='twins' || id==='satellite';
      let a=e.visualAngle??e.angle;
      if (twin) a=t*(id==='twins' ? .86 : -.86);
      if (id==='echo') a=t*.51;
      if (id==='ravager') a=t*(hard ? -1.05 : -.66);
      const half=radius*(id==='serpent' ? 1.63 : id==='segment' ? 1.5 : id==='carrier'?1.57:1.36);
      c.save(); c.translate(x,y); c.globalAlpha=opacity;
      if (!e.module || twin) {
        glow(c,0,0,radius*2.38,color);
        if (hard) orbit(c,radius*1.5,8,-t,'#ff765c',2.6,.42);
        if (e.guardUntil>(scene.flightTime||0)) {
          disc(c,0,0,radius*1.49,color+'2c');
          arc(c,0,0,radius*1.49,'#ffffff',2.4);
        }
        if (e.type==='carrier' && e.parts.some(p=>!p.dead)) {
          orbit(c,radius*1.7,4,t,color,3.1,.89);
          arc(c,0,0,radius*1.79,color+'88',1.2);
        }
      }
      c.rotate(a+spin);
      if (id==='carrier' || id==='dock') {
        for (const sign of [-1,1]) plumes(c,-radius*1.04,sign*radius*.37,radius*.86,t);
      }
      c.drawImage(pic,-half,-half,half*2,half*2);
      if (e.flash>0) {
        c.save(); c.globalCompositeOperation='lighter';
        c.globalAlpha=opacity*Math.min(.68,e.flash*5);
        c.drawImage(pic,-half,-half,half*2,half*2); c.restore();
      }
      if (twin) {
        c.save(); c.rotate(-a*.91-.47);
        c.scale(1,.27); orbit(c,radius*1.81,2,t,color,5,.83);
        arc(c,0,0,radius*1.56,'#ffffffcb',2.2,.11,3.22);
        c.restore();
      }
      if (id==='echo') {
        for (let i=0;i<e.mimic.length;i++) {
          const m=e.mimic[i], dir=t*1.21+tau*i/e.mimic.length;
          c.save(); c.rotate(dir); c.translate(radius*1.87,0);
          if (i===e.attack) arc(c,0,0,12,color,1.5);
          if (scene.mounts[m]) c.drawImage(scene.mounts[m],-13,-9,26,18);
          c.restore();
        }
      }
      if (id==='ravager') {
        const open=.23+.11*Math.sin(t*6);
        disc(c,0,0,radius*open,'#260716');
        orbit(c,radius*open,6,-t*2,'#ffbd8d',2.5);
      }
      c.restore();
      if (e.type==='dock' && e.hp>0) {
        stroke(c,x-12,y+radius+6,x+12,y+radius+6,'#060d1b',4);
        stroke(c,x-12,y+radius+6,x-12+24*e.hp/e.maxHp,y+radius+6,color,2);
      }
    }
    mark(c,e,x,y) {
      const color=e.ore?'#ffd386':book.forms[book.strain[e.type]]?.color || tint;
      const y0=y-e.r-11;
      if (!e.ore) {
        facet(c,x,y0,5.8,7,'#0a1626',color);
        facet(c,x,y0,2.2,3.1,color);
      } else {
        arc(c,x,y,e.r+3,'#ffe7aa',1.5,-1.18,.82);
        arc(c,x,y,e.r+3,color,1.5,1.96,3.96);
      }
    }
    satellites(c,run,r,scene) {
      const v=run.voyage;
      if (!v) return;
      const form=v.form, rank=v.rank, t=run.visualTime??run.time;
      const motion=scene.budget.reduced ? 0 : t;
      c.save(); c.translate(run.x,run.y);
      if (v.gridWard) {
        const d=r+25, a=.3*motion+.38;
        orbit(c,d,4,a,'#07132a',4.8,.88);
        orbit(c,d,4,a,book.regions.glass.color,2,.88);
        for (let i=0;i<4;i++) {
          const p=a+(i-.06)*tau/4;
          facet(c,d*Math.cos(p),d*Math.sin(p),4.6,5.5,'#baffee','#185e77');
        }
      }
      if (form==='shell') {
        // The gaps and number of plates reflect the current armor tier.
        const count=4+rank*2;
        for (let i=0;i<count;i++) {
          c.save(); c.rotate(.48*motion+i*tau/count);
          const a=r+8, k=(r+8)*Math.PI/count*.85;
          c.beginPath(); c.moveTo(a-3,-k); c.lineTo(a+2,-k*.8);
          c.lineTo(a+6,0); c.lineTo(a+2,k*.8); c.lineTo(a-3,k);
          c.lineTo(a,0); c.closePath();
          c.fillStyle='#81432a'; c.fill(); c.lineWidth=1.6; c.strokeStyle='#ffcb89'; c.stroke();
          stroke(c,a+2,-k*.41,a+2,k*.41,'#fff2c7',1.65);
          c.restore();
        }
      } else if (form==='chain') {
        for (let i=0;i<3+rank;i++) {
          c.save(); c.rotate(-motion*1.16+i*tau/(rank+3));
          const a=r+10+Math.sin(motion*4)*2;
          facet(c,a,0,9,4,'#ed482c','#ff9a76');
          facet(c,a+2,0,4,2,'#fff7cd');
          c.restore();
        }
        orbit(c,r+7,5,motion,'#ff7055bf',2.6);
      } else if (form==='veil') {
        const on=t<v.phaseUntil;
        const ratio=Math.min(1,v.phaseTravel/[0,245,190,145][rank]);
        for (const sign of [-1,1]) {
          c.save(); c.rotate(Math.atan2(run.facingY,run.facingX)); c.scale(1,sign);
          const s=r+13;
          c.beginPath(); c.moveTo(r*.78,r*.78); c.lineTo(-s*1.24,s*1.26);
          c.lineTo(-.33*s,.73*s); c.lineTo(-1.22*s,.67*s);
          c.lineTo(0,.78*r); c.closePath();
          c.fillStyle=on?'#dfcaffb9':'#8858cc58'; c.fill();
          c.strokeStyle='#dfc4ff'; c.lineWidth=1.4; c.stroke(); c.restore();
        }
        arc(c,0,0,r+6,'#d9c0ff',2.4,-tau/4,-tau/4+ratio*tau);
      } else if (form==='prism') {
        const ready=run.time>=v.reflectAt;
        for (let i=0;i<rank+3;i++) {
          c.save(); c.rotate(motion*.93+i*tau/(rank+3));
          facet(c,r+14,0,5,10,ready?'#4acbd6':'#114856','#a7feff');
          stroke(c,r+14,-7,r+14,4,'#fff',1.6);
          c.restore();
        }
        orbit(c,r+12,rank+3,motion*.93+.14,ready?'#83ffffad':'#6387a2',1.5,.74);
      }
      // Flight positions match the firing points in Orbit.drone.
      for (const heavy of [false,true]) {
        const count=heavy?v.escorts.length:v.escortsCount;
        const d=r+(heavy?98:67);
        for (let i=0;i<count;i++) {
          const a=(heavy?-1.25:1.8)*t+i*tau/count;
          const id=heavy?v.escorts[i].kind:'swarmer', size=heavy?17:11;
          c.save(); c.rotate(a); c.translate(d,0); c.rotate(heavy?-tau/4:tau/4);
          plumes(c,-size*.4,0,size,motion);
          const pic=scene.sprites[id]?.tex;
          if (pic) c.drawImage(pic,-size,-size,size*2,size*2);
          else facet(c,0,0,size*.62,size*.4,heavy?'#ffca69':'#b4ff9b');
          orbit(c,size*.82,3,-a,heavy?'#ffdc8e':'#b0ff91',1.55,.64);
          c.restore();
        }
      }
      c.restore();
    }
    overlay(c,run,scene,dt) {
      const v=run.voyage;
      if (!v) return;
      // Only the nearest interruptible guardian gets a gold reticle.
      const enemy=v.warnings.length && run.activeRemaining===0 && v.counterTarget(run);
      if (enemy) {
        c.save(); c.translate(enemy.x,enemy.y);
        orbit(c,enemy.r+18,4,Math.PI/8,'#ffcf6b',2.7,.52);
        for (let i=0;i<4;i++) {
          stroke(c,enemy.r+9,0,enemy.r+23,0,'#ffefbb',2);
          c.rotate(tau/4);
        }
        c.restore();
      }
      // Hostile geometry stays legible above allied projectiles and flashes.
      for (const p of v.warnings) warning(c,p,run.time);
    }
  };
})(Frontier);
