const Space = (() => {
  const tau=Math.PI*2;
  const coreArtSize={singularity:7.1,pulsar:6.4,quasar:6.8,wormhole:4.2,magnetar:5.7,binary:5.4,whitehole:5.2,neutron:3.7};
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

  function weaponSketch(canvas,id,color) {
    canvas.width=220; canvas.height=80;
    const c=canvas.getContext('2d'); c.lineCap='round'; c.lineJoin='round';
    const x=id==='nova'||id==='pulse' ? 94 : 34, y=41;
    c.strokeStyle=color+'55'; c.setLineDash([2,4]); circle(c,x,y,23,false); c.setLineDash([]);
    c.fillStyle='#05060d'; circle(c,x,y,8); c.strokeStyle=color; c.lineWidth=1.4; circle(c,x,y,8,false);
    ellipse(c,x,y,15,3,-.28);
    function line(points,width=1.5) { c.lineWidth=width; path(c,points); c.stroke(); }
    function target(px,py) {
      c.save(); c.translate(px,py); c.fillStyle=color+'36'; polygon(c,4,4); c.fill(); c.stroke(); c.restore();
    }
    if (id==='pulse' || id==='nova') {
      if (id==='pulse') for (const r of [17,27,35]) { c.strokeStyle=color+'aa'; ellipse(c,x,y,r*1.65,r,0); }
      else for (let i=0;i<8;i++) {
        const a=i*tau/8,dx=Math.cos(a),dy=Math.sin(a); line([x+dx*23,y+dy*18,x+dx*44,y+dy*30]);
        c.fillStyle=color; circle(c,x+dx*44,y+dy*30,2.6);
      }
    } else if (id==='arc' || id==='tether') {
      const points=id==='arc' ? [x,y,64,32,71,40,82,26,101,32,117,45,125,40,144,52,165,22] : [x,y,155,29];
      line(points,2); target(155+(id==='arc'?10:0),id==='arc'?22:29);
      if (id==='arc') { target(82,26); target(144,52); }
      else { c.fillStyle=color; for (let i=1;i<5;i++) circle(c,x+i*24,y-i*2.4,2.6); }
    } else if (id==='mine' || id==='comet') {
      if (id==='mine') for (let i=0;i<4;i++) {
        const px=x+26+i*29,py=y+Math.sin(i*1.6)*12; target(px,py); circle(c,px,py,7,false);
      } else { line([173,9,138,47],3); ellipse(c,133,53,26,8,0); ellipse(c,133,53,14,4,0); }
    } else if (id==='shard') {
      for (const n of [-1,0,1]) { line([x+12,y,87,y+n*10,139,y+n*21]); target(143,y+n*22); }
    } else {
      const py=id==='lance' ? y-13 : y; line([x+7,py,174,py],id==='lance' ? 3 : 1.4);
      target(116,py); if (id==='lance') target(149,py);
      else { c.fillStyle='#ffe0a1'; path(c,[135,py,149,py-3,158,py,149,py+3],true); c.fill(); }
    }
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

  function boltTexture(kind,color) {
    const image=surface(80,36), c=image.getContext('2d');
    const burn=c.createLinearGradient(0,0,64,0);
    burn.addColorStop(0,color+'00'); burn.addColorStop(.7,color+'aa'); burn.addColorStop(1,'#fff6dd');
    c.fillStyle=burn;
    path(c,[0,18,54,kind==='nova' ? 13 : 11,68,18,52,24],true); c.fill();
    glow(c,59,18,16,color,'ab');
    if (kind==='shard') {
      c.fillStyle=color; path(c,[43,18,56,7,75,16,62,25],true); c.fill();
      c.fillStyle='#e4fbff'; path(c,[56,7,75,16,56,17],true); c.fill();
    } else if (kind==='nova') {
      c.strokeStyle=color; c.lineWidth=2; circle(c,59,18,9,false);
      c.fillStyle='#fff0ed'; circle(c,59,18,4.7);
    } else {
      c.fillStyle='#fff8e4'; path(c,[17,18,64,15.5,75,18,62,20],true); c.fill();
    }
    return image;
  }

  class Scene {
    constructor(canvas) {
      this.canvas=canvas; this.c=canvas.getContext('2d',{alpha:false});
      this.layers=skyLayers(); this.well=blackHole();
      this.bolts={}; this.sprites={}; this.portraits={};
      for (const kind of ['spark','shard','nova']) this.bolts[kind]=boltTexture(kind,Catalog.weapons[kind].color);
      this.auras={};
      this.mote=surface(10,10);
      const mote=this.mote.getContext('2d');
      mote.fillStyle='#ffaa3642'; circle(mote,5,5,4);
      mote.fillStyle='#ffd789'; mote.fillRect(3.7,3.7,2.6,2.6);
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
      const fleet=new Image();
      fleet.onload=() => {
        const order=['asteroid','drifter','swarmer','splitter','spitter','husk','charger','wraith','knight'];
        order.forEach((type,i) => {
          const px=type==='knight' ? 192 : 80, tex=surface(px,px), c=tex.getContext('2d');
          c.drawImage(this.auras[type],0,0,px,px);
          c.drawImage(fleet,(i%3)*256,Math.floor(i/3)*256,256,256,px*.09,px*.09,px*.82,px*.82);
          const flash=surface(px,px), fc=flash.getContext('2d');
          fc.filter='brightness(1.85) saturate(.65)'; fc.drawImage(tex,0,0);
          this.sprites[type]={tex,flash};
        });
      };
      fleet.src='./assets/fleet.webp';
      const roster=new Image();
      roster.onload=() => {
        const cell=roster.naturalWidth/4;
        Object.keys(Catalog.cores).forEach((id,i) => {
          const tile=surface(192,192);
          tile.getContext('2d').drawImage(roster,(i%4)*cell,Math.floor(i/4)*cell,cell,cell,0,0,192,192);
          this.portraits[id]=tile;
        });
      };
      roster.src='./assets/stellar-cores.webp';
      const galaxy=new Image();
      galaxy.onload=() => { this.galaxy=galaxy; this.prepareSky(); };
      galaxy.src='./assets/fractured-moon.webp';
      this.resize();
    }
    resize() {
      this.width=window.innerWidth; this.height=window.innerHeight;
      this.dpr=Math.min(devicePixelRatio||1,2);
      this.canvas.width=Math.round(this.width*this.dpr); this.canvas.height=Math.round(this.height*this.dpr);
      this.scale=MAW.clamp(Math.min(this.width/880,this.height/560),.82,1.6);
      if (this.galaxy) this.prepareSky();
    }
    prepareSky() {
      const w=this.width+64, h=this.height+64, tex=surface(w,h), c=tex.getContext('2d');
      const factor=Math.max(w/this.galaxy.width,h/this.galaxy.height);
      const dw=this.galaxy.width*factor, dh=this.galaxy.height*factor;
      c.drawImage(this.galaxy,(w-dw)*(w<h ? .93 : .56),(h-dh)*.35,dw,dh);
      this.backplate=tex;
    }
    background(cx,cy) {
      const c=this.c;
      if (this.backplate) c.drawImage(this.backplate,-8-48*cx/MAW.WIDTH,-8-48*cy/MAW.HEIGHT);
      for (let i=this.backplate ? 2 : 0;i<this.layers.length;i++) {
        const layer=this.layers[i];
        const tile=layer.image, size=tile.width;
        const ox=((cx*layer.factor%size)+size)%size, oy=((cy*layer.factor%size)+size)%size;
        for (let y=-oy;y<this.height;y+=size) for (let x=-ox;x<this.width;x+=size) c.drawImage(tile,x,y);
      }
    }
    enemy(c,e) {
      if (e.trailCount>1) {
        c.beginPath(); c.moveTo(e.x,e.y);
        for (let i=0;i<e.trailCount;i++) {
          const j=(e.trailHead-i*2+16)%16; c.lineTo(e.trail[j],e.trail[j+1]);
        }
        c.strokeStyle=e.color+'30'; c.lineWidth=4.5; c.stroke();
        c.strokeStyle=e.color+'b0'; c.lineWidth=1.05; c.stroke();
      }
      c.save(); c.translate(e.x,e.y); c.rotate(e.angle); c.scale(e.r,e.r);
      c.globalAlpha=e.phased ? .18 : 1;
      const sprite=this.sprites[e.type==='courier' ? 'husk' : e.type];
      if (sprite) {
        c.save();
        if (e.type==='asteroid') c.rotate(e.seed+e.age*.18);
        if (e.type==='knight') c.rotate(e.age*.35-e.angle);
        const side=e.boss ? 4.1 : 3.48;
        c.drawImage(e.flash>0 ? sprite.flash : sprite.tex,-side/2,-side/2,side,side);
        c.restore();
      } else this.vectorEnemy(c,e);
      if (e.elite) {
        c.strokeStyle='#ffcf80'; c.lineWidth=.09;
        for (let i=0;i<3;i++) ellipse(c,0,0,1.55,1.55,0,i*tau/3,i*tau/3+1.22);
      }
      c.restore();
    }
    vectorEnemy(c,e) {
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
        case 'courier': case 'husk':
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
    }
    player(c,run,s) {
      c.save(); c.translate(run.x,run.y);
      const tint=run.core.color, heat=run.chain/MAW.CHAIN.goal;
      c.strokeStyle=tint+'4a'; c.lineWidth=1; c.setLineDash([3,6]); circle(c,0,0,s.pull,false); c.setLineDash([]);
      for (let i=0;i<3;i++) {
        const a=run.time*.13+i*tau/3;
        c.strokeStyle=tint+'80'; ellipse(c,0,0,s.pull-2,s.pull-2,0,a,a+.20+heat*.55);
        c.strokeStyle=tint+'22'; c.beginPath();
        for (let k=0;k<=10;k++) {
          const phi=-a*1.8+i*tau/3+k*.105, r=s.pull*(.88-.041*k);
          if (!k) c.moveTo(Math.cos(phi)*r,Math.sin(phi)*r); else c.lineTo(Math.cos(phi)*r,Math.sin(phi)*r);
        }
        c.stroke();
      }
      if (this.portraits[run.coreId]) {
        const side=s.core*coreArtSize[run.coreId];
        c.save();
        if (run.coreId==='binary') c.rotate(run.time*.48);
        else c.rotate(Math.sin(run.time*.55)*.047);
        c.drawImage(this.portraits[run.coreId],-side/2,-side/2,side,side); c.restore();
      } else {
        const size=s.core/27;
        c.drawImage(this.well,-120*size,-79*size,240*size,158*size);
      }
      for (let i=0;i<17;i++) {
        const a=run.angle*(1+(i%3)*.14)+i*2.39996, r=s.core*(1.5+(i%5)*.18);
        c.fillStyle=i%3 ? tint : '#fff5ce'; c.globalAlpha=.46+(i%4)*.12;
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

    nova(c,x,y,r,opening,warning) {
      const {gap,reach,width}=MAW.NOVA;
      c.save(); c.translate(x,y);
      for (let i=0;i<2;i++) {
        const safe=opening+i*Math.PI, start=safe+gap, end=safe+Math.PI-gap;
        if (warning) {
          c.fillStyle='#6affdf12'; c.beginPath(); c.moveTo(0,0); c.arc(0,0,reach,safe-gap,safe+gap); c.closePath(); c.fill();
          for (const a of [safe-gap,safe+gap]) {
            c.strokeStyle='#83ffe29b'; c.lineWidth=1.25;
            path(c,[Math.cos(a)*34,Math.sin(a)*34,Math.cos(a)*reach,Math.sin(a)*reach]); c.stroke();
          }
        }
        c.beginPath(); c.arc(0,0,r,start,end);
        c.lineWidth=warning ? 4 : width*2; c.strokeStyle=warning ? '#ff75784a' : '#ff5a744e'; c.stroke();
        c.lineWidth=warning ? 1.6 : 3.1; c.strokeStyle=warning ? '#ffaca1a8' : '#ffada3'; c.stroke();
        if (!warning) {
          c.lineWidth=1; c.strokeStyle='#fff3e6'; c.stroke();
          c.strokeStyle='#83ffe2'; c.lineWidth=2;
          for (const a of [safe-gap,safe+gap]) {
            const co=Math.cos(a),si=Math.sin(a);
            path(c,[co*(r-7),si*(r-7),co*(r+7),si*(r+7)]); c.stroke();
          }
          for (let n=0;n<=12;n++) {
            const a=start+(end-start)*n/12; c.fillStyle='#ffe0cb'; circle(c,Math.cos(a)*r,Math.sin(a)*r,1.8);
          }
        }
      }
      c.restore();
    }
    warning(c,e,s) {
      c.save(); c.translate(e.x,e.y);
      if (e.windup>0 && e.type==='dwarf') {
        c.fillStyle='#ff514511'; circle(c,0,0,MAW.SLAM_RADIUS);
        c.strokeStyle='#ff9289c0'; c.lineWidth=2; circle(c,0,0,MAW.SLAM_RADIUS,false);
        c.strokeStyle='#ff9e8680'; c.lineWidth=1; circle(c,0,0,Math.max(e.r,MAW.SLAM_RADIUS*e.windup),false);
      } else if (e.windup>0 || e.dash>0) {
        const spec=MAW.DASH[e.type], len=spec.speed*(e.dash>0 ? e.dash : spec.duration), half=s.core+e.r*.55;
        c.save(); c.rotate(e.locked); c.fillStyle='#fa735325'; c.fillRect(0,-half,len,half*2);
        c.strokeStyle='#ff9c83'; c.lineWidth=1.25;
        path(c,[0,-half,len,-half,len,half,0,half]); c.stroke();
        for (let x=28;x<len;x+=42) { path(c,[x-5,-4,x,0,x-5,4]); c.stroke(); }
        c.restore();
      }
      if (e.ringAim!=null) {
        const progress=1-MAW.clamp(e.shotTimer/MAW.NOVA.warning,0,1);
        if (e.type==='dwarf') this.nova(c,0,0,e.r+progress*42,e.ringAim,true);
        else {
          c.strokeStyle='#ffab838f'; c.lineWidth=1.55;
          for (let i=0;i<12;i++) {
            const a=e.ringAim+i*tau/12, co=Math.cos(a), si=Math.sin(a), end=e.r+28+progress*41;
            path(c,[co*(e.r+4),si*(e.r+4),co*end,si*end]); c.stroke();
          }
        }
      }
      c.restore();
    }
    collapse(c,state,color) {
      const {x,y,radius,age}=state, charge=MAW.CHAIN.charge;
      c.save(); c.translate(x,y); c.globalCompositeOperation='lighter';
      if (age<charge) {
        const p=age/charge;
        for (let i=0;i<20;i++) {
          const a=i*2.39996+p*2, r=radius*(.4+(i%5)*.14)*(1-.75*p);
          c.strokeStyle=i%3 ? color+'9c' : '#eee0ffb0'; c.lineWidth=i%3 ? 1.2 : 2.1;
          c.beginPath(); c.arc(0,0,r,a,a+.17+p*.37); c.stroke();
        }
        c.strokeStyle=color; c.lineWidth=2; circle(c,0,0,radius*(1-.86*p),false);
      } else {
        const p=Math.min(1,(age-charge)/.5), radiusNow=radius*(.12+.88*(1-(1-p)**2));
        c.globalAlpha=1-p; c.strokeStyle=color+'82'; c.lineWidth=9*(1-p)+2; circle(c,0,0,radiusNow,false);
        c.strokeStyle='#fff2d5'; c.lineWidth=1.8; circle(c,0,0,radiusNow+2,false);
        for (let i=0;i<24;i++) {
          const a=i*2.39996, r=radiusNow*(.6+(i%4)*.11);
          path(c,[Math.cos(a)*r,Math.sin(a)*r,Math.cos(a)*(r+9*(1-p)),Math.sin(a)*(r+9*(1-p))]); c.stroke();
        }
      }
      c.restore();
    }
    fleetLane(c,f,time) {
      const age=time-f.at, beam=MAW.FLEET;
      c.save(); c.translate(f.x,f.y); c.rotate(f.a+Math.PI);
      if (age<0) {
        const charge=1+age/beam.warning;
        c.fillStyle='rgba(203,63,49,'+(.06+charge*.12)+')'; c.fillRect(0,-beam.width,beam.reach,beam.width*2);
        c.strokeStyle='rgba(255,142,111,'+(.38+charge*.5)+')'; c.lineWidth=1.1; c.setLineDash([10,7]);
        for (const sign of [-1,1]) { path(c,[0,sign*beam.width,beam.reach,sign*beam.width]); c.stroke(); }
        c.setLineDash([]); c.lineWidth=2;
        for (let x=(charge*55)%55;x<beam.reach;x+=55) { path(c,[x-5,-4,x,0,x-5,4]); c.stroke(); }
      } else {
        const x=Math.min(beam.reach,age*beam.speed), tail=Math.max(0,x-56);
        const g=c.createLinearGradient(tail-1,0,x+1,0);
        g.addColorStop(0,'#ff5f3f00'); g.addColorStop(.9,'#ff794db0'); g.addColorStop(1,'#fff1c8');
        c.fillStyle=g; c.fillRect(tail,-beam.width,x-tail,beam.width*2);
        c.strokeStyle='#ffebb9'; c.lineWidth=2.6; path(c,[x-5,-beam.width,x+2,0,x-5,beam.width]); c.stroke();
      }
      c.restore();
    }
    bountyMarker(c,b,time) {
      const target=b.target, {x,y}=target || b;
      c.save(); c.translate(x,y); c.strokeStyle='#8affdf'; c.lineWidth=1.7;
      if (target) {
        const r=target.r+10+Math.sin(time*4)*2;
        for (let i=0;i<4;i++) {
          path(c,[r-8,-r,r,-r,r,-r+8]); c.stroke(); c.rotate(Math.PI/2);
        }
        c.fillStyle='#0a2928'; c.fillRect(-21,r+4,42,3);
        c.fillStyle='#8affdf'; c.fillRect(-21,r+4,42*target.hp/target.maxHp,3);
      } else {
        const r=MAW.BEACON_RADIUS;
        c.fillStyle='#0c514b85'; circle(c,0,0,r);
        c.setLineDash([8,5]); c.lineDashOffset=-time*15; circle(c,0,0,r,false); c.setLineDash([]);
        c.rotate(Math.PI/4); c.fillStyle='#92fbe1'; c.fillRect(-5,-5,10,10);
        c.lineWidth=1.2; c.strokeRect(-10,-10,20,20);
      }
      c.restore();
    }
    zone(c,z) {
      c.save(); c.strokeStyle=z.color; c.fillStyle=z.color+'20'; c.lineWidth=1.2;
      if (z.kind==='burn') { c.globalAlpha=Math.min(.6,z.life); path(c,[z.x,z.y,z.x+z.dx*z.length,z.y+z.dy*z.length]); c.stroke(); }
      else if (z.kind==='mine') { c.translate(z.x,z.y); polygon(c,6,6); c.fill(); c.stroke(); circle(c,0,0,z.arm>0 ? 2 : 3.5,false); }
      else {
        if (z.kind==='comet' || z.kind==='meteor') {
          const frac=MAW.clamp(z.life/(z.kind==='comet' ? .8 : 1.2),0,1);
          const x=z.x+frac*98,y=z.y-frac*156;
          c.strokeStyle=z.color+'76'; c.lineWidth=4;
          path(c,[x+14,y-22,x,y]); c.stroke(); c.fillStyle='#fff0ce'; circle(c,x,y,2.5);
          c.fillStyle=z.color+'18'; c.strokeStyle=z.color; c.lineWidth=1.2;
        }
        circle(c,z.x,z.y,z.radius); c.setLineDash([5,5]); circle(c,z.x,z.y,z.radius,false); c.setLineDash([]);
        circle(c,z.x,z.y,Math.max(3,z.radius*Math.min(z.life,1)),false);
        path(c,[z.x-4,z.y,z.x+4,z.y]); c.stroke(); path(c,[z.x,z.y-4,z.x,z.y+4]); c.stroke();
      }
      c.restore();
    }
    effect(c,f,run) {
      const p=f.age/f.life;
      c.save(); c.globalAlpha=Math.max(0,1-p); c.strokeStyle=f.color; c.fillStyle=f.color;
      if (f.kind==='label') {
        c.font='bold 12px Consolas, monospace'; c.textAlign='center'; c.fillText(f.text,f.x,f.y-23*p);
      } else if (f.kind==='volley') {
        c.font='bold 19px system-ui, sans-serif'; c.textAlign='center'; c.lineWidth=3.5;
        c.strokeStyle='#322038'; c.strokeText(f.text,f.x,f.y-24*p); c.fillText(f.text,f.x,f.y-24*p);
      } else if (f.kind==='ring' || f.kind==='pulse') {
        const r=f.radius*(.18+.82*p);
        if (f.kind==='pulse') {
          c.strokeStyle=f.color+'48'; c.lineWidth=9*(1-p)+2; circle(c,f.x,f.y,r,false);
          c.strokeStyle=f.color+'8a'; c.lineWidth=1; circle(c,f.x,f.y,r*.88,false);
        }
        c.strokeStyle=f.color; c.lineWidth=2.4*(1-p)+.5; circle(c,f.x,f.y,r,false);
      } else if (f.kind==='warp') {
        c.lineWidth=1.4; c.strokeStyle=f.color;
        for (let i=0;i<5;i++) {
          const k=i/4, x=f.x+(f.x2-f.x)*k,y=f.y+(f.y2-f.y)*k;
          ellipse(c,x,y,6+p*9,14+p*9,Math.atan2(f.y2-f.y,f.x2-f.x));
        }
      } else if (f.kind==='infall') {
        const base=Math.max(25,Math.hypot(f.x-run.x,f.y-run.y));
        for (let i=0;i<4;i++) {
          const a=f.angle+i*.2+p*3.8, r=base*(1-.8*p)+i*2;
          c.strokeStyle=i%2 ? f.color : '#ffcd8c'; c.lineWidth=1.6;
          ellipse(c,run.x,run.y,r,r*.8,-.2,a,a+.28+.5*p);
        }
      }
      else if (f.kind==='burst') {
        c.beginPath();
        for (let k=0;k<7;k++) {
          const a=f.seed+k*tau/7, r=3+(13+(k%3)*4)*p;
          const dx=Math.cos(a)*r, dy=Math.sin(a)*r;
          c.moveTo(f.x+dx*.65,f.y+dy*.65); c.lineTo(f.x+dx,f.y+dy);
        }
        c.stroke();
      } else {
        const dx=f.x2-f.x, dy=f.y2-f.y, d=Math.max(1,Math.hypot(dx,dy));
        c.beginPath(); c.moveTo(f.x,f.y);
        if (f.kind==='bolt') {
          for (let k=1;k<7;k++) { const bend=Math.sin(k*7.7+f.x+Math.floor(p*3))*8; c.lineTo(f.x+dx*k/7-dy/d*bend,f.y+dy*k/7+dx/d*bend); }
        }
        c.lineTo(f.x2,f.y2); c.strokeStyle=f.color+'61'; c.lineWidth=f.kind==='lance' ? 10*(1-p)+3 : 4; c.stroke();
        c.lineWidth=f.kind==='lance' ? 2.7 : 1.5; c.strokeStyle=f.kind==='tether' ? f.color : '#eafaff'; c.stroke();
        if (f.kind==='tether') for (let i=0;i<3;i++) {
          const k=(i/3+1-p)%1; circle(c,f.x+dx*k,f.y+dy*k,2.1);
        }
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
      if (run.waveTime>=540) {
        c.strokeStyle='#9c84e41f'; c.lineWidth=.65;
        for (let x=b.left;x<b.right;x+=70) { path(c,[x,b.top,x,b.bottom]); c.stroke(); }
        for (let y=b.top;y<b.bottom;y+=70) { path(c,[b.left,y,b.right,y]); c.stroke(); }
      }
      c.fillStyle='#060714b0'; const pad=2200;
      c.fillRect(b.left-pad,b.top-pad,pad,MAW.HEIGHT+2*pad); c.fillRect(b.right,b.top-pad,pad,MAW.HEIGHT+2*pad);
      c.fillRect(b.left,b.top-pad,b.right-b.left,pad); c.fillRect(b.left,b.bottom,b.right-b.left,pad);
      c.strokeStyle=run.waveTime>=540 ? '#c38cff' : '#9e7ee56e'; c.lineWidth=2; c.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);
      for (const z of run.zones) this.zone(c,z);
      for (const f of run.fronts) this.fleetLane(c,f,t);
      for (const e of run.enemies) if (e.windup>0 || e.dash>0 || e.ringAim!=null) this.warning(c,e,s);
      c.globalCompositeOperation='lighter';
      for (const m of run.motes) {
        if (Math.abs(m.x-cx)*scale<w/2+6 && Math.abs(m.y-cy)*scale<h/2+6) c.drawImage(this.mote,m.x-5,m.y-5);
      }
      c.globalCompositeOperation='source-over';
      for (const e of run.enemies) {
        if (Math.abs(e.x-cx)*scale < w/2+85 && Math.abs(e.y-cy)*scale < h/2+85) this.enemy(c,e);
      }
      this.player(c,run,s);
      c.globalCompositeOperation='lighter';
      for (const p of run.shots) {
        c.save(); c.translate(p.x,p.y); c.rotate(p.angle);
        c.drawImage(this.bolts[p.kind]||this.bolts.spark,-22,-5.2,26,10.4); c.restore();
      }
      for (const p of run.hostile) { c.fillStyle='#ff514660'; circle(c,p.x,p.y,7); c.strokeStyle='#ff9c87'; c.lineWidth=1; circle(c,p.x,p.y,4.4,false); c.fillStyle='#fff0d9'; circle(c,p.x,p.y,2.4); }
      for (const f of run.effects) this.effect(c,f,run);
      if (run.collapse) this.collapse(c,run.collapse,run.core.color);
      for (const wave of run.bossWaves) this.nova(c,wave.x,wave.y,wave.radius,wave.opening,false);
      if (run.intakeMass && t<run.intakeUntil+.32) {
        c.save(); c.globalAlpha=Math.min(1,(run.intakeUntil+.32-t)/.32); c.fillStyle='#ffdb92';
        c.textAlign='center'; c.font='bold 12px Consolas, monospace';
        c.fillText('+'+run.intakeMass,cx,cy+s.core+17); c.restore();
      }
      if (run.breach) {
        c.globalCompositeOperation='source-over'; this.bountyMarker(c,run.breach,t);
      }
      c.restore();
      if (run.breach) {
        const mark=run.breach.target || run.breach, dx=(mark.x-cx)*scale, dy=(mark.y-cy)*scale;
        const ratio=Math.max(Math.abs(dx)/(w/2-30),Math.abs(dy)/(h*.31));
        if (ratio>1) {
          c.save(); c.translate(w/2+dx/ratio,h/2+dy/ratio); c.rotate(Math.atan2(dy,dx));
          c.fillStyle='#092c2c'; c.strokeStyle='#8affdf'; c.lineWidth=1.6;
          path(c,[10,0,-5,6,-2,0,-5,-6],true); c.fill(); c.stroke(); c.restore();
        }
      }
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
  return { Scene, icon, weaponSketch };
})();
