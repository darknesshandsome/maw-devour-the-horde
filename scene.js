const Space = (() => {
  const tau=Math.PI*2;
  function circle(c,x,y,r,fill=true) { c.beginPath(); c.arc(x,y,r,0,tau); fill ? c.fill() : c.stroke(); }
  function ellipse(c,x,y,rx,ry,angle,start=0,end=tau) { c.beginPath(); c.ellipse(x,y,rx,ry,angle,start,end); c.stroke(); }
  function path(c,coords,close=false) {
    c.beginPath(); c.moveTo(coords[0],coords[1]);
    for (let i=2; i<coords.length; i+=2) c.lineTo(coords[i],coords[i+1]);
    if (close) c.closePath();
  }
  function polygon(c,n,outer,inner=outer) {
    c.beginPath();
    for (let i=0;i<n;i++) {
      const a=i*tau/n, r=i%2 ? inner : outer;
      if (!i) c.moveTo(r,0); else c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    c.closePath();
  }
  function surface(w,h) { const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h; return canvas; }
  function randomSource(seed) {
    return () => { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; };
  }
  function glow(c,x,y,r,color,alpha) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+alpha); g.addColorStop(1,color+'00');
    c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r);
  }

  function icon(canvas,id,color) {
    canvas.width=72; canvas.height=72;
    const c=canvas.getContext('2d');
    c.translate(36,36); c.scale(29,29); c.strokeStyle=color; c.fillStyle=color;
    c.lineWidth=.075; c.lineCap='round'; c.lineJoin='round';
    switch (id) {
      case 'singularity': case 'quasar': case 'horizon': case 'efficiency':
        circle(c,0,0,.45,false); ellipse(c,0,0,.93,.20,-.38); ellipse(c,0,0,.64,.62,0,3.44,5.82);
        if (id==='quasar' || id==='efficiency') ellipse(c,0,0,1,.34,-.4,.3,2.9);
        break;
      case 'pulsar': case 'nova': case 'rotation':
        c.rotate(-.28); polygon(c,12,.95,.33); c.stroke(); circle(c,0,0,.21); break;
      case 'spark': case 'comet': case 'speed':
        path(c,[-.82,.76,-.34,-.02,.88,-.77,.44,.07,-.3,.46,-.82,.76]); c.stroke();
        path(c,[-.62,.44,.35,-.32]); c.stroke(); break;
      case 'shard': case 'mine':
        polygon(c,4,.66,.42); c.stroke(); c.rotate(.65); polygon(c,4,.87,.23); c.stroke(); break;
      case 'lance': case 'tether': case 'magnet':
        for (const d of [-.28,0,.28]) { path(c,[-.68,.48+d,.65,-.48+d]); c.stroke(); }
        circle(c,-.45,.3,.21,false); circle(c,.46,-.32,.18,false); break;
      case 'arc': case 'grip':
        path(c,[-.75,.55,-.3,-.12,.02,.16,.65,-.68,.28,.05,.02,-.1]); c.stroke();
        circle(c,-.75,.55,.13); circle(c,.66,-.68,.13); break;
      case 'pulse': case 'shield':
        for (const r of [.25,.55,.86]) ellipse(c,0,0,r,r*.73,-.35,.2,5.85); break;
      case 'regen': case 'repair':
        path(c,[-.7,0,.7,0]); c.stroke(); path(c,[0,-.7,0,.7]); c.stroke(); circle(c,0,0,.84,false); break;
      default: polygon(c,6,.77); c.stroke(); circle(c,0,0,.27);
    }
  }

  function skyLayers() {
    const rng=randomSource(426973), tiles=[];
    const fog=surface(1024,1024), f=fog.getContext('2d');
    f.fillStyle='#080a16'; f.fillRect(0,0,1024,1024);
    for (let n=0;n<36;n++) {
      const x=rng()*1024, y=rng()*1024, r=45+rng()*180, tint=n%3 ? '#563581' : '#265876';
      for (const ox of [-1024,0,1024]) for (const oy of [-1024,0,1024]) {
        if (x+ox+r>0 && y+oy+r>0 && x+ox-r<1024 && y+oy-r<1024) glow(f,x+ox,y+oy,r,tint,'1f');
      }
    }
    tiles.push({ image:fog, factor:.09 });
    for (let layer=0;layer<3;layer++) {
      const size=[780,670,590][layer], tile=surface(size,size), c=tile.getContext('2d');
      const count=[245,82,27][layer];
      for (let n=0;n<count;n++) {
        const x=rng()*size,y=rng()*size,alpha=.2+rng()*.65;
        c.fillStyle=['#c0c6dc','#d4bad6','#c6deef'][n%3]; c.globalAlpha=alpha;
        const r=.35+layer*.16+rng()*.5;
        circle(c,x,y,r);
        if (layer===2 && n%6===0) {
          c.globalAlpha=.38; c.fillRect(x-3,y-.4,6,.8); c.fillRect(x-.4,y-3,.8,6);
          glow(c,x,y,7,'#b9dfff','7c');
        }
      }
      tiles.push({ image:tile, factor:[.17,.36,.65][layer] });
    }
    return tiles;
  }

  function blackHole() {
    const tex=surface(240,158), c=tex.getContext('2d'), rng=randomSource(231);
    c.translate(120,79); c.rotate(-.25);
    glow(c,0,0,69,'#f3882f','67');
    c.save(); c.scale(1,.30); glow(c,0,0,112,'#f1a355','9e'); c.restore();
    for (let n=0;n<75;n++) {
      const radius=32+rng()*70, s=rng()*tau;
      c.lineWidth=.35+rng(); c.strokeStyle=['#ffad616b','#ffe3b593','#d47f4a81'][n%3];
      ellipse(c,0,0,radius,radius*(.17+rng()*.13),0,s,s+.7+rng()*3);
    }
    c.fillStyle='#010105'; circle(c,0,0,27);
    c.lineWidth=5; c.strokeStyle='#e98b3f40'; circle(c,0,0,28,false);
    c.lineWidth=2.6; c.strokeStyle='#ffb262'; circle(c,0,0,27,false);
    c.lineWidth=1.2; c.strokeStyle='#fff0bd'; ellipse(c,0,0,27,27,0,2.7,5.8);
    for (let n=0;n<24;n++) {
      const r=28+rng()*10;
      c.strokeStyle=n%4 ? '#ffb66d73' : '#ffeed29d'; c.lineWidth=.5+rng()*.7;
      ellipse(c,0,0,r,r*.96,0,Math.PI+rng()*.55,tau-rng()*.65);
    }
    for (let n=0;n<35;n++) {
      const r=31+rng()*58, s=rng()*1.4;
      c.lineWidth=.5+rng()*1.4; c.strokeStyle=n%3 ? '#ffba7189' : '#ffecd9b3';
      ellipse(c,0,-2,r,r*(.12+rng()*.14),0,s,Math.PI-rng()*.5);
    }
    return tex;
  }

  class Scene {
    constructor(canvas) {
      this.canvas=canvas; this.c=canvas.getContext('2d',{alpha:false});
      this.layers=skyLayers(); this.well=blackHole();
      this.auras={};
      for (const [type,stats] of Object.entries(Catalog.enemies)) {
        const halo=surface(64,64);
        glow(halo.getContext('2d'),32,32,32,stats[5],'48'); this.auras[type]=halo;
      }
      const portrait=new Image();
      portrait.onload=() => {
        const sprite=surface(160,160), c=sprite.getContext('2d'), box=portrait.naturalHeight*.61;
        c.drawImage(portrait,portrait.naturalWidth*.737-box/2,portrait.naturalHeight*.475-box/2,box,box,0,0,160,160);
        c.globalCompositeOperation='destination-in';
        const fade=c.createRadialGradient(80,80,49,80,80,80);
        fade.addColorStop(0,'#fff'); fade.addColorStop(1,'transparent'); c.fillStyle=fade; c.fillRect(0,0,160,160);
        this.dwarfSprite=sprite;
      };
      portrait.src='./assets/white-dwarf.webp';
      this.resize();
    }
    resize() {
      this.width=window.innerWidth; this.height=window.innerHeight;
      this.dpr=Math.min(devicePixelRatio||1,2);
      this.canvas.width=Math.round(this.width*this.dpr); this.canvas.height=Math.round(this.height*this.dpr);
      this.scale=MAW.clamp(Math.min(this.width/880,this.height/560),.82,1.6);
    }
    background(cx,cy) {
      const c=this.c;
      for (const layer of this.layers) {
        const tile=layer.image, size=tile.width;
        const ox=((cx*layer.factor%size)+size)%size, oy=((cy*layer.factor%size)+size)%size;
        for (let y=-oy;y<this.height;y+=size) for (let x=-ox;x<this.width;x+=size) c.drawImage(tile,x,y);
      }
    }
    enemy(c,e,run,pull) {
      const ex=e.x-run.x, ey=e.y-run.y, d=Math.hypot(ex,ey);
      if (d<pull && !e.phased && !e.boss) {
        const a=Math.atan2(ey,ex);
        c.strokeStyle=e.color+'84'; c.lineWidth=1.25; c.beginPath(); c.moveTo(e.x,e.y);
        for (let k=1;k<=7;k++) c.lineTo(run.x+Math.cos(a+k*.057)*(d+k*1.5),run.y+Math.sin(a+k*.057)*(d+k*1.5));
        c.stroke();
      }
      if (e.windup>0) {
        c.save(); c.setLineDash([5,5]); c.lineWidth=1.2; c.strokeStyle='#ff938b';
        if (e.type==='dwarf') circle(c,e.x,e.y,160+30*e.windup,false);
        else { path(c,[e.x,e.y,e.x+Math.cos(e.locked)*205,e.y+Math.sin(e.locked)*205]); c.stroke(); }
        c.restore();
      }
      c.save(); c.translate(e.x,e.y); c.rotate(e.angle); c.scale(e.r,e.r);
      c.globalAlpha=e.phased ? .18 : 1;
      c.drawImage(this.auras[e.type],-2,-2,4,4);
      c.fillStyle=e.flash>0 ? '#fff3d3' : e.color+'38'; c.strokeStyle=e.color; c.lineWidth=1.45/e.r; c.lineJoin='round';
      switch (e.type) {
        case 'asteroid': {
          c.rotate(e.seed+e.age*.14); c.beginPath();
          for (let i=0;i<9;i++) {
            const a=i*tau/9,r=.82+Math.sin(e.seed+i*7.1)*.19;
            if (!i) c.moveTo(r,0); else c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
          }
          c.closePath(); c.fill(); c.stroke(); path(c,[-.62,-.43,-.2,-.05,-.35,.28,.1,.65]); c.stroke(); break;
        }
        case 'drifter': case 'charger':
          path(c,e.type==='drifter' ? [1.17,0,-.82,.78,-.37,0,-.82,-.78] : [1.55,0,-.8,.83,-.35,.19,-1.13,0,-.35,-.19,-.8,-.83],true);
          c.fill(); c.stroke(); path(c,[.73,0,-.37,0]); c.stroke(); break;
        case 'swarmer': polygon(c,4,1,.7); c.fill(); c.stroke(); c.fillStyle=e.color; circle(c,0,0,.24); break;
        case 'splitter': case 'mirror':
          c.rotate(e.age*.5); polygon(c,4,1.18,e.type==='mirror' ? .52 : .87); c.fill(); c.stroke();
          path(c,[-.75,0,0,-.6,.4,0,-.05,.33,-.75,0]); c.stroke(); break;
        case 'husk':
          polygon(c,6,1.08); c.fill(); c.stroke(); polygon(c,6,.73); c.stroke(); c.fillStyle=e.color; circle(c,0,0,.18); break;
        case 'spitter':
          circle(c,0,0,.84); circle(c,0,0,.84,false); c.fillRect(.35,-.19,.89,.38); c.strokeRect(.35,-.19,.89,.38); break;
        case 'leech': case 'wraith':
          c.beginPath(); c.moveTo(1,0); c.quadraticCurveTo(.35,-1.4,-1.55,.55); c.quadraticCurveTo(-.25,.02,-.22,.66); c.quadraticCurveTo(.52,1.1,1,0); c.fill(); c.stroke(); break;
        case 'knight':
          polygon(c,12,1.18,.74); c.fill(); c.stroke(); polygon(c,6,.74); c.stroke(); ellipse(c,0,0,.93,1.32,e.age*.5); circle(c,0,0,.34,false); break;
        case 'dwarf':
          c.rotate(-e.angle+e.age*.15); polygon(c,20,1.26,.85); c.fill(); c.stroke();
          for (let i=0;i<3;i++) ellipse(c,0,0,1.42,.62,i*Math.PI/3);
          if (this.dwarfSprite) c.drawImage(this.dwarfSprite,-1.23,-1.23,2.46,2.46);
          else { c.fillStyle='#e1f8ff'; circle(c,0,0,.62); }
          break;
      }
      if (e.elite) { c.strokeStyle='#ffcb6e'; c.lineWidth=.09; polygon(c,6,1.35); c.stroke(); }
      c.restore();
    }
    player(c,run,s) {
      c.save(); c.translate(run.x,run.y);
      c.strokeStyle='#e7bd7a42'; c.lineWidth=1; c.setLineDash([3,6]); circle(c,0,0,s.pull,false); c.setLineDash([]);
      for (let i=0;i<3;i++) {
        const a=run.time*.13+i*tau/3;
        c.strokeStyle='#faca7d62'; ellipse(c,0,0,s.pull-2,s.pull-2,0,a,a+.20);
      }
      const size=s.core/27;
      c.drawImage(this.well,-120*size,-79*size,240*size,158*size);
      for (let i=0;i<17;i++) {
        const a=run.angle*(1+(i%3)*.14)+i*2.39996, r=s.core*(1.5+(i%5)*.18);
        c.fillStyle=i%3 ? '#ffbb68' : '#fff5ce'; c.globalAlpha=.46+(i%4)*.12;
        circle(c,Math.cos(a)*r,Math.sin(a)*r*.42-Math.cos(a)*r*.2,1+(i%3)*.35);
      }
      c.globalAlpha=1;
      for (const w of run.weapons) {
        const def=Catalog.weapons[w.id], a=(def.outer ? run.outerAngle : run.angle)+w.slot*tau/6;
        const r=s.core+(def.outer ? 37 : 12);
        c.save(); c.translate(Math.cos(a)*r,Math.sin(a)*r); c.rotate(a); c.fillStyle=def.color;
        path(c,[5,0,-3,2.5,-1,0,-3,-2.5],true); c.fill(); c.restore();
      }
      if (run.invulnerable>.25) { c.strokeStyle='#ffd6c0'; circle(c,0,0,s.core+4,false); }
      c.restore();
    }
    zone(c,z) {
      c.save(); c.strokeStyle=z.color; c.fillStyle=z.color+'20'; c.lineWidth=1.2;
      if (z.kind==='burn') { c.globalAlpha=Math.min(.6,z.life); path(c,[z.x,z.y,z.x+z.dx*z.length,z.y+z.dy*z.length]); c.stroke(); }
      else if (z.kind==='mine') { c.translate(z.x,z.y); polygon(c,6,6); c.fill(); c.stroke(); circle(c,0,0,z.arm>0 ? 2 : 3.5,false); }
      else {
        circle(c,z.x,z.y,z.radius); c.setLineDash([5,5]); circle(c,z.x,z.y,z.radius,false); c.setLineDash([]);
        circle(c,z.x,z.y,Math.max(3,z.radius*Math.min(z.life,1)),false);
        path(c,[z.x-4,z.y,z.x+4,z.y]); c.stroke(); path(c,[z.x,z.y-4,z.x,z.y+4]); c.stroke();
      }
      c.restore();
    }
    effect(c,f) {
      const p=f.age/f.life;
      c.save(); c.globalAlpha=Math.max(0,1-p); c.strokeStyle=f.color; c.fillStyle=f.color;
      if (f.kind==='label') {
        c.font='bold 12px Consolas, monospace'; c.textAlign='center'; c.fillText(f.text,f.x,f.y-23*p);
      } else if (f.kind==='ring') { c.lineWidth=2.4*(1-p)+.5; circle(c,f.x,f.y,f.radius*(.2+.8*p),false); }
      else if (f.kind==='burst') {
        for (let k=0;k<7;k++) {
          const a=f.seed+k*tau/7, r=3+(13+(k%3)*4)*p;
          path(c,[f.x+Math.cos(a)*r*.65,f.y+Math.sin(a)*r*.65,f.x+Math.cos(a)*r,f.y+Math.sin(a)*r]); c.stroke();
        }
      } else {
        c.lineWidth=f.kind==='line' ? 3.4*(1-p)+.7 : 1.7;
        c.beginPath(); c.moveTo(f.x,f.y);
        if (f.kind==='bolt') {
          const dx=f.x2-f.x, dy=f.y2-f.y, d=Math.max(1,Math.hypot(dx,dy));
          for (let k=1;k<5;k++) { const bend=Math.sin(k*7.7+f.x)*7; c.lineTo(f.x+dx*k/5-dy/d*bend,f.y+dy*k/5+dx/d*bend); }
        }
        c.lineTo(f.x2,f.y2); c.stroke();
      }
      c.restore();
    }
    draw(run,stick,shake) {
      const c=this.c, w=this.width, h=this.height, scale=this.scale;
      const cx=run.x, cy=run.y, t=run.time;
      c.setTransform(this.dpr,0,0,this.dpr,0,0); this.background(cx,cy);
      c.save(); c.translate(w/2,h/2);
      if (shake && run.shake>0) c.translate(Math.sin(t*108)*run.shake*10,Math.cos(t*91)*run.shake*9);
      c.scale(scale,scale); c.translate(-cx,-cy);
      const b=run.bounds(), s=run.stats();
      if (t>=540) {
        c.strokeStyle='#9c84e41f'; c.lineWidth=.65;
        for (let x=b.left;x<b.right;x+=70) { path(c,[x,b.top,x,b.bottom]); c.stroke(); }
        for (let y=b.top;y<b.bottom;y+=70) { path(c,[b.left,y,b.right,y]); c.stroke(); }
      }
      c.fillStyle='#060714b0'; const pad=2200;
      c.fillRect(b.left-pad,b.top-pad,pad,MAW.HEIGHT+2*pad); c.fillRect(b.right,b.top-pad,pad,MAW.HEIGHT+2*pad);
      c.fillRect(b.left,b.top-pad,b.right-b.left,pad); c.fillRect(b.left,b.bottom,b.right-b.left,pad);
      c.strokeStyle=t>=540 ? '#c38cff' : '#9e7ee56e'; c.lineWidth=2; c.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);
      for (const z of run.zones) this.zone(c,z);
      c.globalCompositeOperation='lighter';
      for (const m of run.motes) {
        c.fillStyle='#ffaa3642'; circle(c,m.x,m.y,4); c.fillStyle='#ffd789'; c.fillRect(m.x-1.3,m.y-1.3,2.6,2.6);
      }
      c.globalCompositeOperation='source-over';
      for (const e of run.enemies) {
        if (Math.abs(e.x-cx)*scale < w/2+65 && Math.abs(e.y-cy)*scale < h/2+65) this.enemy(c,e,run,s.pull);
      }
      this.player(c,run,s);
      c.globalCompositeOperation='lighter';
      for (const p of run.shots) {
        c.strokeStyle=p.color; c.lineWidth=2; path(c,[p.x-8*Math.cos(p.angle),p.y-8*Math.sin(p.angle),p.x,p.y]); c.stroke();
        c.fillStyle='#fff2db'; circle(c,p.x,p.y,1.6);
      }
      for (const p of run.hostile) { c.fillStyle='#ff51514d'; circle(c,p.x,p.y,6.5); c.fillStyle='#ff9e92'; circle(c,p.x,p.y,3); }
      for (const f of run.effects) this.effect(c,f);
      c.restore();
      for (const e of run.enemies) {
        if (!e.boss && !e.elite) continue;
        const dx=(e.x-cx)*scale, dy=(e.y-cy)*scale;
        const ratio=Math.max(Math.abs(dx)/(w/2-21),Math.abs(dy)/(h/2-21));
        if (ratio<=1) continue;
        c.save(); c.translate(w/2+dx/ratio,h/2+dy/ratio); c.rotate(Math.atan2(dy,dx));
        c.fillStyle=e.boss ? '#ff807a' : '#ffcf83'; path(c,[6,0,-5,4,-2,0,-5,-4],true); c.fill(); c.restore();
      }
      if (run.hp/run.maxHp<.3 || run.mass<70) {
        const g=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.22,w/2,h/2,Math.hypot(w,h)*.5);
        g.addColorStop(0,'#00000000'); g.addColorStop(1,run.hp/run.maxHp<.3 ? '#a42b4a6b' : '#6d42bd40');
        c.fillStyle=g; c.fillRect(0,0,w,h);
      }
      if (stick) {
        c.strokeStyle='#ffffff64'; c.lineWidth=1.5; circle(c,stick.x,stick.y,35,false);
        c.fillStyle='#ffce8a96'; circle(c,stick.x+stick.mx*28,stick.y+stick.my*28,10);
      }
    }
  }
  return { Scene, icon };
})();
