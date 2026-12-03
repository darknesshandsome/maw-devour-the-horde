(() => {
  'use strict';
  const el=id => document.getElementById(id);
  const field=el('field'), hud=el('hud'), dialog=el('dialog'), content=el('dialog-content');
  const keys=new Set(), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch=matchMedia('(pointer: coarse)').matches, fixed=1/60, saveKey='maw.singularity.v1';
  function timeText(seconds) {
    const n=Math.floor(seconds);
    return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  }
  function loadSave() {
    let raw={};
    try { raw=JSON.parse(localStorage.getItem(saveKey)) || {}; } catch { /* Storage can be unavailable in private windows. */ }
    const number=n => Number.isFinite(n) ? Math.max(0,Math.floor(n)) : 0;
    const upgrades={};
    for (const id of Object.keys(Catalog.archive)) upgrades[id]=Math.min(Catalog.archive[id].costs.length,number(raw.upgrades?.[id]));
    return { dm:number(raw.dm), bestTime:Math.min(600,number(raw.bestTime)), bestKills:number(raw.bestKills),
      bestLevel:number(raw.bestLevel), upgrades, core:Object.hasOwn(Catalog.cores,raw.core) ? raw.core : 'singularity',
      mode:Object.hasOwn(Catalog.modes,raw.mode) ? raw.mode : 'survival',
      riftRecord:{ bestTime:Math.min(180,number(raw.riftRecord?.bestTime)),bestKills:number(raw.riftRecord?.bestKills),bestLevel:number(raw.riftRecord?.bestLevel) },
      muted:raw.muted === true, shake:typeof raw.shake === 'boolean' ? raw.shake : !reduced };
  }
  const save=loadSave();
  const recordFor=mode => mode==='rift' ? save.riftRecord : save;
  function persist() { try { localStorage.setItem(saveKey,JSON.stringify(save)); } catch { /* The run still works in memory. */ } }

  // The browser only starts audio after a player gesture.
  let ac,master,drone,dronePitch,lastFire=-1,lastEat=-1;
  const voices={
    spark:[320,82,.065,.075,'sawtooth'], shard:[1160,500,.065,.08,'triangle'], nova:[155,41,.17,.14,'sine'],
    lance:[620,112,.16,.073,'sawtooth'], arc:[890,150,.085,.07,'square'], pulse:[103,36,.23,.2,'sine'],
    comet:[450,57,.24,.11,'triangle'], tether:[245,188,.15,.055,'sine'], mine:[170,238,.095,.07,'triangle']
  };
  const lastVoice={};
  function audioInit() {
    if (save.muted) return;
    if (!ac) {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      ac=new Audio(); master=ac.createGain(); master.gain.value=.28; master.connect(ac.destination);
      drone=ac.createGain(); drone.gain.value=0; drone.connect(master);
      dronePitch=[55,82.5].map(frequency => {
        const oscillator=ac.createOscillator(); oscillator.frequency.value=frequency;
        oscillator.connect(drone); oscillator.start(); return oscillator;
      });
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function hum(playing,mass=100) {
    if (!ac) return;
    drone.gain.setTargetAtTime(playing && !save.muted ? .042 : 0,ac.currentTime,.15);
    const ratio=1-Math.min(.24,mass/6000);
    dronePitch.forEach((osc,i) => osc.frequency.setTargetAtTime((i ? 82.5 : 55)*ratio,ac.currentTime,.35));
  }
  function tone(from,to,length,volume,type='sine',delay=0) {
    if (!ac || save.muted) return;
    const start=ac.currentTime+delay, o=ac.createOscillator(), g=ac.createGain();
    o.type=type; o.frequency.setValueAtTime(from,start); o.frequency.exponentialRampToValueAtTime(to,start+length);
    g.gain.setValueAtTime(.0001,start); g.gain.exponentialRampToValueAtTime(volume,start+.009);
    g.gain.exponentialRampToValueAtTime(.0001,start+length);
    o.connect(g); g.connect(master); o.start(start); o.stop(start+length+.01);
    o.onended=() => { o.disconnect(); g.disconnect(); };
  }
  function sound(id) {
    if (!ac || save.muted) return;
    const now=ac.currentTime;
    if (id==='eat' && now-lastEat>.07) { tone(530*2**((run?.chain||0)/9),210,.11,.19); lastEat=now; }
    if (voices[id] && now-lastFire>.045 && now-(lastVoice[id]??-1)>.17) {
      tone(...voices[id]); lastFire=now; lastVoice[id]=now;
    }
    if (id==='inversion') { tone(94,478,.43,.17,'triangle'); tone(130,620,.4,.07,'sine'); }
    if (id==='impact') { tone(160,33,.44,.32); tone(420,88,.22,.09,'triangle'); }
    if (id==='warp') { tone(160,820,.11,.11,'sine'); tone(850,180,.16,.11,'sine',.08); }
    if (id==='warning') { tone(361,361,.11,.13,'triangle'); tone(454,454,.14,.13,'triangle',.17); }
    if (id==='beacon') { tone(660,740,.13,.10); tone(880,940,.2,.09,'sine',.16); }
    if (id==='hurt') tone(95,32,.19,.17,'sawtooth');
    if (id==='boss') { tone(93,60,.85,.16,'triangle'); tone(107,67,.8,.12,'triangle',.07); }
    if (id==='level' || id==='win' || id==='bossDown') {
      const notes=id==='level' ? [262,330,392,524] : [196,294,392,494,588];
      notes.forEach((n,i) => tone(n,n*1.01,.27,.13,'sine',i*.085));
    }
  }

  let run=null,scene=null,stick=null,frameId=0,lastStamp=0,accum=0,hudTick=-1,loadoutKey='',banked=false;
  function glyph(id,color) { return '<canvas aria-hidden="true" data-glyph="'+id+'" data-color="'+color+'"></canvas>'; }
  function paintGlyphs(parent) { parent.querySelectorAll('[data-glyph]').forEach(c => Space.icon(c,c.dataset.glyph,c.dataset.color)); }
  function menuState() {
    const core=Catalog.cores[save.core], record=recordFor(save.mode);
    const index=Object.keys(Catalog.cores).indexOf(save.core);
    el('menu-shell').dataset.preview=String(save.core!=='singularity');
    el('stage-star').style.backgroundPosition=((index%4)*100/3)+'% '+(index<4 ? 0 : 100)+'%';
    el('stage-name').textContent=core.en; el('core-stage').style.setProperty('--accent',core.color);
    for (const button of el('core-options').children) button.setAttribute('aria-pressed',String(button.dataset.core === save.core));
    for (const button of el('flight-options').children) button.setAttribute('aria-pressed',String(button.dataset.mode===save.mode));
    el('core-detail').textContent=core.detail;
    el('starting-kit').textContent='起始武器　'+core.starters.map(id=>Catalog.weapons[id].name).join(' ＋ ');
    el('best-time').textContent=record.bestTime ? timeText(record.bestTime) : '--:--';
  }
  Object.entries(Catalog.cores).forEach(([id,core],i) => {
    const b=document.createElement('button'); b.type='button'; b.className='core-option'; b.dataset.core=id;
    b.style.setProperty('--accent',core.color);
    b.innerHTML='<i class="core-art" aria-hidden="true" style="background-position:'+((i%4)*100/3)+'% '+(i<4 ? 0 : 100)+'%"></i>'+
      '<span><strong>'+core.name+'</strong><small>'+core.role+'</small></span>';
    b.addEventListener('click',() => { save.core=id; persist(); menuState(); });
    el('core-options').append(b);
  });
  for (const [id,mode] of Object.entries(Catalog.modes)) {
    const b=document.createElement('button'); b.type='button'; b.dataset.mode=id;
    b.innerHTML='<span>'+mode.name+'</span><b>'+timeText(mode.duration)+'</b>';
    b.addEventListener('click',()=>{ save.mode=id; persist(); menuState(); }); el('flight-options').append(b);
  }
  menuState();

  function soundState() {
    document.querySelectorAll('.sound-toggle').forEach(b => {
      b.classList.toggle('is-muted',save.muted); b.setAttribute('aria-pressed',String(!save.muted));
      b.setAttribute('aria-label',save.muted ? '开启声音' : '静音');
      const label=b.querySelector('span'); if (label) label.textContent=save.muted ? '静音' : '声音';
    });
    if (ac) master.gain.setTargetAtTime(save.muted ? 0 : .28,ac.currentTime,.04);
  }
  function toggleSound() { save.muted=!save.muted; audioInit(); soundState(); hum(run?.phase==='running',run?.mass); persist(); }
  document.querySelectorAll('.sound-toggle').forEach(b => b.addEventListener('click',toggleSound)); soundState();

  function dialogShow(kind,html) {
    keys.clear(); stick=null; hum(false);
    dialog.dataset.kind=kind; content.innerHTML=html; paintGlyphs(content);
    content.querySelectorAll('[data-sketch]').forEach(c=>Space.weaponSketch(c,c.dataset.sketch,Catalog.weapons[c.dataset.sketch].color));
    if (!dialog.open) dialog.showModal();
    const target=content.querySelector('[data-focus]') || content.querySelector('button:not([disabled])');
    target?.focus({preventScroll:true});
  }
  function dialogClose() { if (dialog.open) dialog.close(); delete dialog.dataset.kind; }
  function heading(kicker,title,sub='') {
    return '<div class="dialog-head"><div><span class="eyebrow">'+kicker+'</span><h2 id="dialog-title">'+title+'</h2>'+
      (sub ? '<p class="dialog-sub">'+sub+'</p>' : '')+'</div></div>';
  }
  function action(name,label,primary=false) {
    return '<button type="button" class="'+(primary ? 'gold-button' : 'ghost')+'" data-action="'+name+'">'+label+'</button>';
  }

  function archive(focusId) {
    const record=recordFor(save.mode), mode=Catalog.modes[save.mode];
    const rows=Object.entries(Catalog.archive).map(([id,u]) => {
      const rank=save.upgrades[id],cost=u.costs[rank],available=cost !== undefined && save.dm>=cost;
      return '<div class="shop-row"><div><strong>'+u.name+'</strong><small>'+rank+' / '+u.costs.length+
        '</small><p>'+u.description+'</p></div><button type="button" class="ghost" data-buy="'+id+'" '+
        (available ? '' : 'disabled')+' aria-label="'+u.name+'，'+(cost===undefined ? '已满级' : cost+' 暗物质')+'">'+
        (cost===undefined ? '已满级' : cost+' DM')+'</button></div>';
    }).join('');
    dialogShow('archive','<div class="archive-intro"><div><span class="eyebrow">Singularity Archive</span>'+
      '<h2 id="dialog-title">奇点档案</h2><p class="dialog-sub">'+mode.name+' · 白矮星于 '+timeText(mode.duration*.85)+' 进入星域</p></div>'+
      '<button type="button" class="square" data-action="close" aria-label="关闭档案">×</button></div>'+
      '<div class="archive-body"><div class="record-grid"><div><span>暗物质</span><b>'+save.dm+' DM</b></div>'+
      '<div><span>最佳生存</span><b>'+timeText(record.bestTime)+'</b></div><div><span>最高击破</span><b>'+record.bestKills+'</b></div></div>'+
      rows+'<p class="dialog-sub">每吞噬 100 质量获得 1 DM，每生存一分钟获得 2 DM，每击破一名首领获得 5 DM。</p></div>');
    if (focusId) content.querySelector('[data-buy="'+focusId+'"]:not([disabled])')?.focus();
  }
  el('archive-open').addEventListener('click',() => archive());

  function slot(id,level,color,name,evolved=false) {
    if (!id) return '<span class="slot empty" aria-hidden="true"></span>';
    const label=name+' '+(evolved ? '进化' : 'Lv.'+level);
    return '<span class="slot filled'+(evolved ? ' evolved' : '')+'" role="img" title="'+label+'" aria-label="'+label+
      '" style="--accent:'+color+'">'+glyph(id,color)+'<b>'+(evolved ? '★' : level)+'</b></span>';
  }
  function equipment() {
    const outer=run.outerUnlocked, key=run.level+'-'+outer;
    if (key===loadoutKey) return; loadoutKey=key;
    let html='<div class="loadout-label">吸积盘</div>';
    for (const ring of (outer ? [false,true] : [false])) {
      const mounted=run.weapons.filter(w => Boolean(Catalog.weapons[w.id].outer)===ring);
      html+='<div class="slot-row" aria-label="'+(ring ? '外环' : '内环')+'">';
      for (let i=0;i<6;i++) {
        const w=mounted.find(item => item.slot===i), def=w && Catalog.weapons[w.id];
        html+=w ? slot(w.id,w.level,def.color,w.evolved ? def.evo : def.name,w.evolved) : slot();
      }
      html+='</div>';
    }
    el('loadout').innerHTML=html; paintGlyphs(el('loadout'));
    const passiveList=Object.entries(run.passives);
    el('passives').innerHTML=passiveList.length ? '<div class="loadout-label">被动</div><div class="slot-row">'+
      passiveList.map(([id,n]) => slot(id,n,Catalog.passives[id].color,Catalog.passives[id].name)).join('')+'</div>' : '';
    paintGlyphs(el('passives'));
  }
  function updateHud(force=false) {
    const tick=Math.floor(run.time*12); if (!force && tick===hudTick) return; hudTick=tick;
    el('hp-value').textContent=Math.ceil(run.hp)+' / '+run.maxHp;
    el('hp-bar').style.transform='scaleX('+run.hp/run.maxHp+')';
    el('mass-value').textContent=Math.floor(run.mass); el('level-value').textContent='LV.'+run.level;
    el('xp-bar').style.transform='scaleX('+Math.min(1,run.xp/MAW.xpNeeded(run.level))+')';
    el('run-time').textContent=timeText(run.time);
    el('wave').textContent=run.mode.name+' · '+String(Math.min(10,1+Math.floor(run.waveTime/60))).padStart(2,'0')+'/10';
    el('flight-bar').style.transform='scaleX('+run.time/run.mode.duration+')';
    const charge=run.collapse ? MAW.CHAIN.goal : run.chain;
    el('chain').style.setProperty('--charge',100*charge/MAW.CHAIN.goal+'%');
    el('chain').classList.toggle('active',Boolean(run.collapse));
    el('chain-count').textContent=run.collapse ? '坍缩' : run.chain+'/'+MAW.CHAIN.goal;
    el('blink-action').hidden=run.coreId!=='wormhole';
    if (run.coreId==='wormhole') {
      const remaining=Math.max(0,run.blinkReady-run.time);
      el('blink-action').disabled=remaining>0 || run.phase!=='running';
      const label=remaining ? '折跃 '+remaining.toFixed(1)+'s' : '折跃';
      if (el('blink-action').firstChild.nodeValue!==label) el('blink-action').firstChild.nodeValue=label;
    }
    el('kills-value').textContent=run.kills;
    const boss=run.enemies.find(e => e.type==='dwarf') || run.enemies.find(e => e.boss);
    el('boss').hidden=!boss;
    if (boss) {
      el('boss-name').textContent=boss.type==='knight' ? '脉冲骑士' : '白矮星';
      el('boss-bar').style.transform='scaleX('+boss.hp/boss.maxHp+')';
      let intent='';
      if (boss.ringAim!==null || (boss.type==='dwarf' && run.bossWaves.length)) intent=boss.type==='dwarf' ? '新星 · 穿过青色缺口' : '环形弹幕 · 错开射线';
      else if (boss.windup>0) intent=boss.type==='dwarf' ? '引力猛击 · 离开红圈' : '冲锋锁定 · 横向移动';
      el('boss-intent').textContent=intent;
    }
    const banner=el('banner'), alert=run.banner;
    banner.hidden=!alert || run.time>=alert.until;
    if (!banner.hidden) {
      banner.classList.toggle('dwarf',alert.boss==='dwarf');
      if (banner.firstElementChild.textContent!==alert.sub) banner.firstElementChild.textContent=alert.sub;
      if (banner.lastElementChild.textContent!==alert.title) banner.lastElementChild.textContent=alert.title;
    }
    const guide=el('guide'), bounty=run.breach;
    guide.classList.toggle('bounty',Boolean(bounty));
    guide.classList.toggle('surge',!bounty && Boolean(run.collapse));
    if (bounty) {
      const seconds=Math.max(0,Math.ceil(bounty.until-run.time));
      guide.textContent=(bounty.target ? '击破标记运输舰' : '飞入青色信标接悬赏')+' · '+bounty.bounty+' DM · '+seconds+' 秒';
    } else {
      guide.textContent=run.collapse ? '引 力 坍 缩' : run.time<8 ? (touch ? '拖动屏幕移动' : 'WASD 或方向键移动')+' · 靠近金色碎岩' :
        run.time<14 && !run.collapses ? '连续吞噬 6 个目标可清除附近敌弹' : '';
    }
    equipment(); hum(run.phase==='running',run.mass);
  }
  function draft() {
    const cards=run.choices.map((card,i) => {
      const def=(card.kind==='weapon' ? Catalog.weapons : card.kind==='passive' ? Catalog.passives : Catalog.emergency)[card.id];
      let name=def.name,desc=def.description,tag='应急补给',stat='立即生效';
      if (card.kind==='weapon') {
        const w=run.weapons.find(item => item.id===card.id), n=w?.level || 0, evolve=n===def.damage.length-1;
        tag=(def.outer ? '外环' : '内环')+' · '+(evolve ? '进化' : n ? '升级' : '新武器');
        const unit=card.id==='tether' ? '每秒伤害 ' : '伤害 ';
        stat=n ? unit+def.damage[n-1]+' → '+def.damage[n] : unit+def.damage[0]+' · LV.1';
        if (evolve) { name=def.evo; desc=def.evolved; }
      } else if (card.kind==='passive') {
        const n=run.passives[card.id]||0; tag='被动提升'; stat='LV.'+n+' → LV.'+(n+1);
      }
      return '<button type="button" class="draft-card" style="--accent:'+def.color+'" data-pick="'+i+'">'+
        '<span class="card-top">'+glyph(card.id,def.color)+(card.kind==='weapon' ? '<canvas class="weapon-sketch" data-sketch="'+card.id+'" aria-hidden="true"></canvas>' : '')+
        '<kbd>'+(i+1)+'</kbd></span><span class="card-type">'+tag+
        '</span><strong>'+name+'</strong><p>'+desc+'</p><span class="card-stat">'+stat+'</span></button>';
    }).join('');
    dialogShow('draft','<div class="dialog-pad">'+heading('Accretion / LV.'+run.level,'选择一次进化',touch ? '轻触一项升级继续。' : '按 1、2、3 或点击卡片继续。')+
      '<div class="draft-grid">'+cards+'</div></div>');
  }
  function pausePanel() {
    dialogShow('pause','<div class="dialog-pad">'+heading('Paused / '+timeText(run.time),'引力场已暂停')+
      '<p class="dialog-sub">当前质量 '+Math.floor(run.mass)+' · 等级 '+run.level+' · 击破 '+run.kills+'</p>'+
      '<div class="dialog-actions">'+action('resume','继续吞噬',true)+action('retire','结束本局')+'</div>'+
      '<div class="dialog-actions">'+action('shake','屏幕震动 · '+(save.shake ? '开' : '关'))+action('sound','声音 · '+(save.muted ? '关' : '开'))+'</div></div>');
  }
  function settle() {
    const record=recordFor(run.modeId);
    if (!banked) {
      save.dm+=run.reward(); record.bestTime=Math.max(record.bestTime,Math.floor(run.time)); record.bestKills=Math.max(record.bestKills,run.kills);
      record.bestLevel=Math.max(record.bestLevel,run.level); banked=true; persist();
    }
    const cells=[['生存时间',timeText(run.time)],['吞噬质量',Math.floor(run.consumed)],['击破数量',run.kills],['最终等级','LV.'+run.level],
      ['引力坍缩',run.collapses],['击破首领',run.bossKills+' / 2'],['最高瞬灭',run.bestVolley],['悬赏收入',run.bountyDM+' DM']];
    const title=run.phase==='won' ? '穿越终末星潮' : run.phase==='retired' ? '航行已结束' : '核心已坍缩';
    dialogShow('result','<div class="dialog-pad">'+heading(run.phase==='won' ? 'Event horizon / Victory' : 'Run report',title,run.core.name+' · '+run.mode.name)+
      '<div class="results">'+cells.map(([k,v]) => '<div><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>'+
      '<p class="earn">获得 '+run.reward()+' DM · 最佳生存 '+timeText(record.bestTime)+'</p><div class="dialog-actions">'+
      action('retry','再次吞噬',true)+action('menu','主菜单')+'</div></div>');
  }
  function clearFrame() { if (frameId) cancelAnimationFrame(frameId); frameId=0; lastStamp=0; accum=0; }
  function schedule() { clearFrame(); frameId=requestAnimationFrame(frame); }
  function frame(stamp) {
    frameId=0;
    if (!run || run.phase!=='running') return;
    if (lastStamp) accum+=Math.min(.10,(stamp-lastStamp)/1000);
    lastStamp=stamp;
    const mx=(keys.has('KeyD')||keys.has('ArrowRight') ? 1 : 0)-(keys.has('KeyA')||keys.has('ArrowLeft') ? 1 : 0)+(stick?.mx||0);
    const my=(keys.has('KeyS')||keys.has('ArrowDown') ? 1 : 0)-(keys.has('KeyW')||keys.has('ArrowUp') ? 1 : 0)+(stick?.my||0);
    while (accum>=fixed && run.phase==='running') { run.step(fixed,mx,my); accum-=fixed; }
    for (const event of run.sounds) sound(event); run.sounds.length=0;
    scene.draw(run,stick,save.shake); updateHud(run.phase!=='running');
    if (run.phase==='running') frameId=requestAnimationFrame(frame);
    else if (run.phase==='draft') draft(); else settle();
  }
  function start() {
    dialogClose(); document.body.dataset.view='game'; hud.hidden=false;
    run=new MAW.Run(save.core,{...save.upgrades},Math.random,save.mode); banked=false; keys.clear(); stick=null; hudTick=-1; loadoutKey='';
    hud.style.setProperty('--core-color',run.core.color);
    if (!scene) scene=new Space.Scene(field); else scene.resize();
    audioInit(); updateHud(true); scene.draw(run,null,false); schedule();
  }
  function menu() {
    clearFrame(); dialogClose(); hum(false); run=null; hud.hidden=true; document.body.dataset.view='menu';
    menuState(); el('start').focus({preventScroll:true});
  }
  function pause() {
    if (run?.phase!=='running') return;
    run.phase='paused'; clearFrame(); pausePanel();
  }
  function resume() {
    if (run?.phase!=='paused') return;
    audioInit(); dialogClose(); run.phase='running'; hum(true,run.mass); schedule();
  }
  function pick(index) {
    if (!run?.choose(index)) return;
    loadoutKey=''; updateHud(true);
    if (run.phase==='draft') draft(); else { dialogClose(); schedule(); }
  }
  el('start').addEventListener('click',start); el('pause').addEventListener('click',pause);
  function activateBlink() { if (run?.blink()) updateHud(true); }
  el('blink-action').addEventListener('click',activateBlink);
  el('blink-action').addEventListener('pointerdown',event=>{
    if (event.pointerType==='touch') { event.preventDefault(); activateBlink(); }
  });
  content.addEventListener('click',event => {
    const b=event.target.closest('button'); if (!b) return;
    if (b.dataset.pick!==undefined) { pick(Number(b.dataset.pick)); return; }
    if (b.dataset.buy) {
      const id=b.dataset.buy, cost=Catalog.archive[id].costs[save.upgrades[id]];
      if (cost!==undefined && save.dm>=cost) { save.dm-=cost; save.upgrades[id]++; persist(); archive(id); }
      return;
    }
    switch (b.dataset.action) {
      case 'close': dialogClose(); break;
      case 'retry': start(); break;
      case 'menu': menu(); break;
      case 'resume': resume(); break;
      case 'retire': run.phase='retired'; settle(); break;
      case 'shake': save.shake=!save.shake; persist(); pausePanel(); break;
      case 'sound': toggleSound(); pausePanel(); break;
    }
  });
  dialog.addEventListener('cancel',event => {
    event.preventDefault();
    if (dialog.dataset.kind==='pause') resume();
    if (dialog.dataset.kind==='archive') dialogClose();
  });
  const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
  window.addEventListener('keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const code=event.code;
    if (!run && !dialog.open && event.target.closest('[data-core]') && code.startsWith('Arrow')) {
      const list=[...el('core-options').children], offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[code];
      if (offset) {
        event.preventDefault(); const next=list[(list.indexOf(event.target.closest('button'))+offset+list.length)%list.length];
        next.click(); next.focus({preventScroll:true}); return;
      }
    }
    if (movement.has(code) && run?.phase==='running') { event.preventDefault(); keys.add(code); return; }
    if (event.repeat) return;
    if (code==='Space' && run?.coreId==='wormhole' && run.phase==='running') { event.preventDefault(); if (run.blink()) updateHud(true); return; }
    if (code==='KeyM') { event.preventDefault(); toggleSound(); if (dialog.dataset.kind==='pause') pausePanel(); return; }
    if ((code==='KeyP' || code==='Escape') && run?.phase==='running') { event.preventDefault(); pause(); return; }
    if (code==='KeyP' && run?.phase==='paused') { event.preventDefault(); resume(); return; }
    if (run?.phase==='draft' && /^(Digit|Numpad)[1-3]$/.test(code)) { event.preventDefault(); pick(Number(code.slice(-1))-1); }
    if (code==='Enter' && !run && !dialog.open && (!event.target.closest('button') || event.target.closest('[aria-pressed="true"][data-core],[aria-pressed="true"][data-mode]'))) { event.preventDefault(); start(); }
  });
  window.addEventListener('keyup',event => keys.delete(event.code));
  window.addEventListener('blur',() => { keys.clear(); stick=null; });
  document.addEventListener('visibilitychange',() => { if (document.hidden) pause(); });
  window.addEventListener('resize',() => { if (scene && run) { scene.resize(); scene.draw(run,stick,false); } });
  field.addEventListener('pointerdown',event => {
    if (run?.phase!=='running' || stick || event.button!==0) return;
    stick={ id:event.pointerId,x:event.clientX,y:event.clientY,mx:0,my:0 }; field.setPointerCapture(event.pointerId);
  });
  field.addEventListener('pointermove',event => {
    if (!stick || stick.id!==event.pointerId) return;
    const dx=event.clientX-stick.x,dy=event.clientY-stick.y,den=Math.max(35,Math.hypot(dx,dy));
    stick.mx=dx/den; stick.my=dy/den;
  });
  function release(event) { if (stick?.id===event.pointerId) stick=null; }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) field.addEventListener(type,release);
})();
