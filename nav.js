// Voyage controls are projections of the live run. Only discovery ids survive a flight.
const StarChart = ((book, lang) => {
  const {say:s, entries, regions, recipes, forms, categories} = book;
  const ids = Object.keys(entries);
  const label = id => entries[id].name;
  const gun = id => lang.weapon(id).name;
  const names = list => Array.from(list,label).join(' · ');
  const pair = id => recipes[id].pair.map(gun).join(' + ');
  const rank = n => ['–','I','II','III'][n];
  const pips = (n,cap) => '<i class="log-pips" aria-hidden="true">' +
    Array.from({length:cap},(_,i)=>i<n?'<i class="lit"></i>':'<i></i>').join('')+'</i>';
  const map = {quarry:0, yard:1, binary:2, maw:3, glass:4, market:5};
  const ink = {
    swarm:'M12 2l4 2v5l-4 2-4-2V4zM6 12l4 2v5l-4 2-4-2v-5zM18 12l4 2v5l-4 2-4-2v-5z',
    shell:'M12 2l9 4-2 10-7 6-7-6L3 6zM8 8l4-2 4 2-1 6-3 3-3-3z',
    chain:'M12 1l2.5 7L21 4l-4 7 6 3-8 1-1 8-4-7-8 3 5-7-6-4 8 1z',
    veil:'M3 17l7-14 3 6-4 8zM10 21l7-14 4 10-6-1z',
    prism:'M12 2l10 10-10 10L2 12zM12 7l5 5-5 5-5-5zM12 2v5m0 10v5',
    thunder:'M15 2L5 13h6l-2 9 11-13h-7z',
    kaleido:'M7 3l5 9 5-9M7 21l5-9 5 9M2 12h20M5 7l7-4 7 4v10l-7 4-7-4z',
    well:'M3 13c0-11 17-14 18-2 1 10-14 15-15 3 0-8 11-10 11-2 0 5-6 6-6 1',
    circuit:'M4 5h6v6H4zM14 13h6v6h-6zM6 11v5h8M18 13V8h-8',
    rain:'M15 2L4 13m16-9L8 16m12-6l-6 6M6 20l4-2 2 4 2-4 5 1-3-4',
    sunwall:'M3 7l9-4 9 4-2 9-7 5-7-5zM12 7v9M8 13l-2-4m10 4 2-4',
    perigee:'M3 4q14 2 12 9T4 21q14-8-1-17zM13 4l8 8-8 9',
    sunfall:'M12 2v3m10 7h-3m-7 10v-3M2 12h3m0-7 2 2m12-2-2 2m2 12-2-2M5 19l2-2M18 12a6 6 0 1 0-12 0 6 6 0 1 0 12 0M9 10l4 5 2-5z',
    aperture:'M3 19L12 3l9 16zM3 19l9-5 9 5M12 3v11m-3-2 3-2 3 2v3l-3 2-3-2z',
    cryonet:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4 1-1-4M17 17l-1-4 4 1',
    glassHull:'M12 2l9 5v9l-9 6-9-6V7zM15 4l-5 6 5 2-6 7',
    hunger:'M3 5l5 5 4-8 4 8 5-5-2 13-7 4-7-4zM8 16h8',
    copies:'M2 12l8-8v16zM22 12l-8-8v16z',
    pact:'M12 2L3 8l2 9 4 1v3h6v-3l4-1 2-9zM7 10l3 2m7-2l-3 2m-2 4v5',
    tithe:'M2 7l9-4 10 4M11 3v17m-5 0h10M5 7l-3 7h6zM19 7l-3 7h6z',
    feather:'M3 21L15 9M6 18V9l7-6h8v8l-4 4h-5l2 3z',
    compass:'M12 2l10 10-10 10L2 12zM17 7l-3 7-7 3 3-7z',
    tideglass:'M5 3h14L6 21h12L5 3zM9 6h6m-5 12h4',
    crown:'M2 5l6 6 4-9 4 9 6-6-3 13H5zM6 21h12',
    singular:'M11 2l6 10-6 10-6-10zM2 12h20M16 3l6 9-6 9',
    pack:'M12 2L6 13l6-3 6 3zM2 21l5-7 4 7-4-2zM13 21l4-7 5 7-5-2z',
    badge:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    sector:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10'
  };
  function icon(id) {
    const path=ink[id] || (book.badges[id]?ink.badge:book.guardians[id]?ink.pact:ink.sector);
    return '<svg class="log-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  }
  function art(id) {
    const cell=map[id];
    return '<i class="sector-art" aria-hidden="true" style="background-position:'+(cell%2*100)+'% '+(Math.floor(cell/2)*50)+'%"></i>';
  }
  function routeInfo(run,def) {
    const held=run.weapons.find(w=>w.id===def.gear);
    const reward=!run.canImprove(def.gear) ? s('刷新次数 +1','Rerolls +1') :
      gun(def.gear)+(held?.level===Catalog.weapons[def.gear].damage.length-1?s(' · 进化',' · Evolve'):held?' +1':s(' · 获得',' · Equip'));
    return '<span class="chart-prize">'+icon(def.recipe)+'<span><b>'+reward+' → '+label(def.recipe)+'</b><small>'+pair(def.recipe)+'</small></span></span>'+
      '<span class="chart-rival">'+s('首领','Guardian')+'　'+label(def.boss)+'</span>';
  }
  function stakes(run,id,offer) {
    if (id==='tithe') return gun(offer.weapon)+'　'+s('质量 ','Mass ')+Math.floor(run.mass)+' → '+Math.floor(run.mass/2);
    if (id==='pact') return s('迎战 ','Fight ')+label(offer.pact);
    if (id==='glassHull') return s('最大完整度 ','Hull cap ')+run.maxHp+' → '+Math.ceil(run.maxHp*.35);
    if (id==='hunger') return s('每秒损耗 ','Drain / s　')+(run.maxHp*.018).toFixed(1);
    if (id==='copies') return s('开火方向 ×2','Two firing directions');
    return book.relics[id].legend?s('传说遗物','Legendary relic'):s('本局生效','This run');
  }
  function course(run) {
    const v=run.voyage, offer=v.offer, kind=offer.kind;
    const route=kind==='route', deal=kind==='deal', legend=kind==='legend';
    const title=route?s('选择下一片星域','Plot your course'):deal?s('黑市交易','Black market'):
      legend?s('契约兑现','Pact fulfilled'):s('打捞战利品','Salvage the wreck');
    const sub=route?s('进入即获装备，接下来四次常规升级会引导你完成融合。','Equip a weapon now. Your next four regular drafts favor its fusion.'):
      deal?s('限签一份，本局内无法撤销。','Take one deal or walk away. A signed contract lasts this run.'):
      s('选择一件遗物，本局全程生效。','Choose one relic to keep for this flight.');
    const pass=route?s('绕行 · 放弃星域装备与首领','Bypass sector · No route gear or guardian'):
      deal?s('拒绝交易','Decline both terms'):s('放弃遗物','Leave relics behind');
    const choices=offer.options.map((id,i)=>{
      const def=entries[id];
      return '<button type="button" data-course="'+i+'" style="--glow:'+def.color+'">'+
        '<span class="chart-photo">'+(route?art(id):deal?art('market'):'')+
        (!route?'<i class="chart-seal">'+icon(id)+'</i>':'')+'<kbd>'+(i+1)+'</kbd></span>'+
        '<span class="chart-copy"><strong>'+def.name+'</strong><span>'+def.detail+'</span>'+
        (route?routeInfo(run,def):'<span class="chart-rival">'+stakes(run,id,offer)+'</span>')+'</span></button>';
    }).join('');
    return '<section class="chart-stage">'+
      '<div class="chart-meta"><span>'+s('航段','LEG')+'　'+String(v.stage).padStart(2,'0')+
      '　 /　'+(v.region?label(v.region):s('边境航道','Frontier'))+'</span><span>LV.'+run.level+'　'+Math.ceil(run.hp)+' / '+run.maxHp+' HP</span></div>'+
      '<h2 id="dialog-title">'+title+'</h2><p>'+sub+'</p>'+
      '<div class="chart-grid '+kind+'">'+choices+'</div>'+
      '<button class="chart-pass" type="button" data-course="2"><kbd>3</kbd>'+pass+'</button></section>';
  }
  function progress(run,id,pick) { return run.voyage.constructor.fusionProgress(run,id,pick); }
  function preview(run,card) {
    if (card.kind!=='weapon') return '';
    const v=run.voyage;
    return Object.keys(recipes).map(id=>{
      const def=recipes[id];
      if (v.known.includes(id) || !def.pair.includes(card.id)) return '';
      const n=progress(run,id,card.id);
      const tracked=id===v.pinned;
      if (n<4 && !(card.blueprint && id===v.recipe) && !tracked) return '';
      return '<span class="chart-preview" style="--glow:'+def.color+'">'+icon(id)+
        (n===4?s('解锁融合','Unlock'):tracked?s('追踪','Pinned'):s('航线蓝图','Blueprint'))+' · '+def.name+' '+pips(n,4)+'</span>';
    }).join('');
  }
  const noForm=()=>s('吞噬标记目标，收集样本','Feed on marked prey for samples');
  function liveForm(v) { return v.form? label(v.form)+' '+rank(v.rank) : noForm(); }
  function refit(run) {
    const v=run.voyage;
    const priority=id=>v.pinned===id?5:v.has(id)?4:v.known.includes(id)?3:v.canPin(run,id)?2:0;
    const row=id=>{
      const def=entries[id], form=Boolean(forms[id]), n=v.genes[id];
      const gates=v.constructor.ranks;
      const tier=form ? gates.filter(g=>n>=g).length : progress(run,id);
      const ready=form ? tier>0 : v.known.includes(id);
      const on=form ? id===v.form : v.has(id);
      const meter=form ? n+' / '+(gates[tier]||gates[2]) : def.pair.map(gear=>{
        const item=run.weapons.find(w=>w.id===gear);
        return gun(gear)+' '+(item ? item.evolved?'★':'Lv.'+item.level : s('未获得','missing'));
      }).join(' + ');
      const pinned=!form && id===v.pinned, available=!form && v.canPin(run,id);
      const locked=available && def.pair.some(k=>!run.hasOwned(k) && Catalog.weapons[k].outer && !run.outerAvailable(k));
      const hint=on?s('已装备','Active'):pinned?s('取消追踪','Unpin'):locked?s('等待外环','Outer locked'):
        available?s('追踪融合','Pin pair'):!ready?s('未解锁','Locked'):form?s('切换','Switch'):
        v.fusions.length<v.fusionCap?s('装备','Equip'):s('替换 ','Replace ')+label(v.fusions[0]);
      return '<button type="button" class="refit-entry" style="--glow:'+def.color+'" data-fit="'+id+'" aria-pressed="'+(on || pinned)+'"'+
        (on || (!ready && (!available || locked))?' disabled':'')+'>'+icon(id)+'<span><b>'+def.name+' '+pips(tier,form?3:4)+'</b><small>'+meter+'</small></span>'+
        '<em>'+hint+'</em><span class="refit-desc">'+def.detail+'</span></button>';
    };
    const text=(list,key)=>list.size ? '<p>'+key+'　'+names(list)+'</p>' : '';
    return '<summary>'+icon(v.form||'well')+'<b>'+s('形态与融合','Forms & fusions')+'</b><span>'+liveForm(v)+
      (v.fusions.length?'　/　'+names(v.fusions):'')+
        (v.pinned?'　/　'+s('追踪 ','Pinned ')+label(v.pinned):'')+'</span></summary>'+
      '<div class="refit-body"><div><h3>'+s('吞噬形态','Dietary form')+'　'+(v.form?1:0)+' / 1</h3>'+
      '<p>'+s('吞噬标记舰。样本达到 3 / 15 / 45 时升阶，随时在暂停和选卡页切换。','Devour marked prey. Tiers unlock at 3 / 15 / 45 samples. Switch at a draft or on pause.')+'</p>'+
      Object.keys(forms).map(row).join('')+'</div>'+
      '<div><h3>'+s('武器融合','Fusions')+'　'+v.fusions.length+' / '+v.fusionCap+'</h3><p>'+
      s('集齐两件且总等级达到 4。空槽自动装备，满槽时可手动替换最早的一组。','Collect both weapons at a combined level of 4. Fill free slots automatically, then swap out the oldest pair.')+'</p>'+
      '<p>'+s('已有其中一件时，可追踪一组融合。刷新优先给可抽的缺件或升级，本轮已有的牌不会重复。','Own one part to pin a pair. Reroll for an available missing part or upgrade. Cards already shown are excluded.')+'</p>'+
      Object.keys(recipes).sort((a,b)=>priority(b)-priority(a)).map(row).join('')+'</div></div>'+
      text(v.contracts,s('已签契约','Contracts'))+text(v.relics,s('遗物','Relics'));
  }
  const rack=run=>'<details class="refit" id="refit">'+refit(run)+'</details>';
  function departure(pair,mode) {
    const seconds=mode==='rift'?14:32;
    return '<span class="departure-head"><b>'+s('首段航线','First fork')+'　00:'+seconds+'</b><span>'+
      s('查看星图','Sector intel')+'　↗</span></span><span class="departure-pair">'+pair.map(id=>{
        const def=regions[id];
        return '<span class="departure-tile" data-sector="'+id+'" style="--glow:'+def.color+'">'+art(id)+
          '<b>'+def.name+'</b><small>'+icon(def.recipe)+label(def.recipe)+'</small></span>';
      }).join('')+'</span>';
  }
  function journal(found,key,opening) {
    const sections={regions:s('星域','Sectors'),guardians:s('首领','Guardians'),forms:s('形态','Forms'),
      recipes:s('融合','Fusions'),contracts:s('契约','Deals'),relics:s('遗物','Relics'),badges:s('成就','Badges')};
    const tabs=Object.keys(categories).map(k=>{
      const group=Object.keys(categories[k]);
      return '<button type="button" data-log="'+k+'" aria-pressed="'+(k===key)+'">'+sections[k]+'<small>'+
        group.filter(id=>found.includes(id)).length+' / '+group.length+'</small></button>';
    }).join('');
    const first=key==='regions' && opening ? opening : [];
    const order=[...first,...Object.keys(categories[key]).filter(id=>!first.includes(id))];
    const cards=order.map(id=>{
      const def=entries[id], has=found.includes(id);
      const extra=regions[id]? label(def.boss)+' · '+label(def.recipe)+'　'+pair(def.recipe) : recipes[id] ? pair(id) : '';
      const fork=first.includes(id) ? '<span class="fork-id">'+s('首段 ','Start ')+(first.indexOf(id)+1)+'</span>' : '';
      return '<article style="--glow:'+def.color+'" class="'+(has?'charted':'uncharted')+(fork?' incoming':'')+'">'+
        (regions[id]?art(id):'')+'<header>'+icon(id)+'<h3>'+def.name+'</h3>'+fork+'<small>'+(has?s('已收录','Logged'):s('待发现','Unseen'))+
        '</small></header>'+(extra?'<b>'+extra+'</b>':'')+'<p>'+def.detail+'</p></article>';
    }).join('');
    return '<div class="log-tabs">'+tabs+'</div><div class="log-cards">'+cards+'</div>';
  }
  function snapshot(run,before) {
    const v=run.voyage, logged=book.merge(before,v.unlocks(run));
    return {fresh:logged.filter(id=>!before.includes(id)), path:v.trail.slice(), relays:run.relays, best:run.bestCollapse, breaks:v.breaks,
      siegeHull:v.siegeHull, finishDelay:v.finishDelay, pactWon:v.pactWon,
      fusions:v.fusions.slice(), form:v.form, tier:v.rank, contracts:[...v.contracts], relics:[...v.relics], guardians:v.slain};
  }
  function recapLines(a) {
    const form=a.form ? label(a.form)+' '+rank(a.tier) : '';
    return [
      s('航程回顾','Flight log')+(a.path.length?'　·　'+a.path.map(label).join(' → '):''),
      s('星门中继 ','Relays ')+a.relays+'　/　'+s('坍缩最多击破 ','Best collapse ')+a.best+
        (a.breaks?'　/　'+s('打断 ','Breaks ')+a.breaks:'')+'　/　'+s('星域首领 ','Guardians ')+a.guardians,
      [form,names(a.fusions)].filter(Boolean).join('　'),
      names([...a.contracts,...a.relics])
    ].filter(Boolean);
  }
  function recap(a) {
    if (!a) return '';
    const [title,...lines]=recapLines(a);
    const parts=list=>list.map(id=>'<b style="--glow:'+entries[id].color+'">'+icon(id)+label(id)+'</b>').join('');
    return '<section class="voyage-recap"><h3>'+title+'</h3>'+lines.map(line=>'<p>'+line+'</p>').join('')+
      (a.fresh.length?'<div>'+s('图鉴新增','First discoveries')+' '+parts(a.fresh)+'</div>':'')+'</section>';
  }
  function help() {
    return '<section class="guide-section chart-help"><h3>'+s('边境远航 · 1.0','Frontier voyage · 1.0')+'</h3>'+
      '<p>'+s('敌舰从远处加速入场。快艇会扑向你的前方，重舰从侧面封路。看到红色冲锋线或粉色射线后，横移或转向。','Fast ships lead your movement and heavy ships close off the flanks. Change direction when a red dash lane or a pink firing line locks in.')+'</p>'+
      '<p>'+s('星域守卫蓄招时，靠近至金色准星亮起，施放主动技即可打断。一次只打断最近的一名。','When a guardian winds up, move closer. Cast your active skill when the gold reticle appears to interrupt the nearest guardian.')+'</p>'+
      '<p>'+s('吞噬带菱形标记的猎物，收集三份样本激活形态。两件配方武器合计四级即可融合。选卡或暂停时展开「形态与融合」改装。','Devour diamond-marked prey. Three samples activate a form. Combine two matching weapons at a total level of four to fuse them. Open Forms & fusions in a draft or on pause to refit.')+'</p>'+
      '<p>'+s('选星域得装备、挑战专属首领赢遗物。黑市契约有代价，可用 3 跳过。发现和成就会在结算时存入远航图鉴。','Enter sectors for gear and fight guardians for relics. Market contracts carry risks. Press 3 to pass. Flights record discoveries and badges at settlement.')+'</p></section>';
  }
  function bossIntent(run,e) {
    const armor=MAW.voyages.guardians.armor(e);
    const phase=rank(e.stage)+'　';
    if (run.voyage.windingUp(run,e.id)) {
      if (run.activeRemaining>0) return phase+s('技能冷却 · 注意躲避','On cooldown · Dodge');
      const target=run.voyage.counterTarget(run);
      if (target===e) return phase+s('金色准星 · 主动技打断','Cast now to interrupt');
      return phase+(target?s('注意躲避','Dodge'):s('靠近可打断','Close in to interrupt'));
    }
    if (e.guardUntil>run.time) return phase+s('护盾重组','Shield shifting');
    if (e.staggerUntil>run.time) return phase+s('打断成功 · 集火','Interrupted · Strike now');
    if (armor>0) return phase+s('减伤 ','Armor ')+Math.round(100*armor)+'% · '+
      (e.type==='serpent'?s('攻击尾甲','Hit tail'):s('摧毁船坞','Break docks'));
    if (e.type==='ravager') return phase+s('拦截猎物 · 已吞噬 ','Starve it · Meals ')+e.meals;
    if (e.type==='twins') return phase+s('共用血量 · 远离连线','Shared HP · Avoid link');
    if (e.type==='echo') return phase+s('复制 ','Echo ')+e.mimic.map(gun).join(' + ');
    return phase+s('侧移避开红色预警','Sidestep red marks');
  }
  function tip(source) {
    if (book.own(book.guardians,source)) return label(source)+' · '+book.guardians[source].detail;
    if (source==='grid') return s('十字光阵 · 躲开两道光束可获得一层镜盾。','Beam grid · Dodge both beams to earn a Prism Ward.');
    if (source==='debris') return s('坠石 · 留意富矿旁的红圈，在它收拢前飞出落点。','Falling debris · Leave the red circle near the ore before it closes.');
    if (source==='segment') return s('巨蛇尾甲 · 从侧面逐节击破，别沿蛇尾直冲。','Serpent tail · Break the plates from the side. Avoid flying down the tail.');
    if (source==='dock') return s('母舰船坞 · 避开旋转的船坞，用远程火力逐个拆除。','Carrier dock · Avoid the rotating docks and destroy them from range.');
    if (source==='satellite') return s('双生副核 · 两个核心共用血量，在轨道外侧攻击。','Twin core · Both cores share health. Attack from outside their orbit.');
    if (source==='hunger') return label(source)+' · '+s('吞噬陨石或敌舰，每次恢复 4% 完整度，抵消持续损耗。','Devour rocks or ships to restore 4% hull each time and offset the drain.');
    return '';
  }
  function hud(run,get,set) {
    const v=run.voyage, t=run.time, note=v.surge && t<v.surge.until ? v.surge.id : null;
    const clock=v.region && v.guardianAt>t?' · '+s('首领 ','Boss ')+Math.ceil(v.guardianAt-t)+'s':'';
    const m=run.mission;
    let route=v.region ? label(v.region)+clock : v.stage ? '' : s('选航线 ','Fork ')+Math.max(0,Math.ceil((run.modeId==='rift'?14:32)-t))+'s';
    if (m) {
      const progress=Math.min(m.goal,m.value(run));
      const name={quarry:s('富矿','Ore'),yard:s('融合','Fusion'),binary:s('坍缩','Collapses'),
        maw:s('融合','Fusions'),glass:s('无伤光阵','Grids')}[m.id];
      route='★ '+name+' '+progress+'/'+m.goal+(progress===m.goal?' ✓':'');
    }
    const build=[v.form && liveForm(v),v.fusions.length && '◇'+v.fusions.length].filter(Boolean).join('　');
    set(get('chart-readout'),[route,build].filter(Boolean).join('　/　'));
    const flash=get('chart-flash');
    if (v.breakUntil>t) {
      if (flash.hidden) flash.hidden=false;
      if (flash.dataset.logId!=='interrupt') {
        flash.dataset.logId='interrupt';
        flash.style.setProperty('--glow','#ffdc87');
      }
      set(flash,s('主动技打断','Windup broken'));
      return;
    }
    if (flash.hidden!==!note) flash.hidden=!note;
    if (note) {
      if (flash.dataset.logId!==note) {
        flash.dataset.logId=note;
        flash.style.setProperty('--glow',entries[note].color);
      }
      set(flash,(forms[note] ? (v.form===note?s('形态 ','Form '):s('可切换 ','Available ')) : recipes[note] ? (v.has(note)?s('融合 ','Fusion '):s('可改装 ','Refit ')) : '')+label(note)+
        (forms[note] ? ' '+rank(v.constructor.ranks.filter(g=>v.genes[note]>=g).length) : ''));
    }
  }
  return {art,course,refit,rack,departure,preview,journal,snapshot,recap,recapLines,help,bossIntent,tip,hud,total:ids.length};
})(Frontier,I18n);
