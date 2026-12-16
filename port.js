// The home screen and its four subpages read the same live save. Previewing
// a locked character or a later sector never equips or unlocks it.
const Port = ((catalog,career,signatures,book,lang) => {
  const s=book.say;
  const tr=key=>lang.t(key);
  // 8 × 5 atlas of 24px sprites. The final nine skill icons follow the three paths.
  const icons={cores:0,skills:1,talents:2,logbook:3,settings:4,guide:5,archive:6,dm:7,
    star:8,lock:9,hand:10,sound:11,music:12,back:13,plus:14,check:15,play:16,skull:17,time:18,die:19,arrow:32};
  const relic=(n,cls='port-icon')=>'<span class="relic '+cls+'" aria-hidden="true" style="--rx:'+
    (n%8*100/7)+'%;--ry:'+(Math.floor(n/8)*25)+'%"></span>';
  const icon = id => relic(icons[id]);
  const vista=index=>'<span class="vista" aria-hidden="true" style="--sector:'+(index*25)+'%"></span>';
  const pad = n=>String(n).padStart(2,'0');
  const time = n=>pad(Math.floor(n/60))+':'+pad(n%60);
  const characters = Object.keys(catalog.cores);
  function portrait(id) {
    const i=characters.indexOf(id);
    return '<i class="port-orb" aria-hidden="true" style="background-position:'+(i%4*100/3)+'% '+(i<4?0:100)+'%"></i>';
  }
  function rating(mask) {
    return '<span class="rating" aria-label="'+career.count(mask)+' / 3">'+[1,2,4].map(bit=>
      '<i class="'+(mask&bit?'lit':'')+'">'+icon('star')+'</i>').join('')+'</span>';
  }
  const title = page=>({
    play:s('选择航程','Select a flight'), cores:s('角色解锁','Characters'),
    skills:s('技能树','Skill trees'), talents:s('天赋升级','Talents')
  }[page]);
  const pageButtons={play:'begin',cores:'characters',skills:'skill-book',talents:'talent-book',settings:'preferences'};
  function pilot(save) {
    const worn=career.equipped(save);
    return '<button type="button" class="pilot-chip" data-port="cores" style="--tint:'+catalog.cores[save.core].color+'">'+
      portrait(save.core)+'<span>'+lang.core(save.core).name+(worn?'<small>✦ '+sealName(worn.id,worn.rank)+'</small>':'')+'</span>'+icon('arrow')+'</button>';
  }
  function header(save,page) {
    return '<button id="port-back" type="button" class="port-back" data-port="back">'+icon('back')+s('返回','Back')+'</button>'+
      '<h2 id="port-title">'+title(page)+'</h2>'+
      (page==='play'?pilot(save):'<span class="port-balance">'+(page==='cores'?icon('cores')+career.available(save).length+' / 8':
        page==='talents'?icon('star')+career.points(save.career)+' '+icon('dm')+save.dm+' DM':icon('skills')+s('局内选择','Choose in battle'))+'</span>');
  }
  function home(save) {
    const next=career.recommend(save.career), stars=career.points(save.career);
    const option=(id,label,meta='')=>'<button type="button" class="port-option" id="'+pageButtons[id]+'" data-port="'+id+'">'+
      icon(id)+'<strong>'+label+'</strong>'+(meta?'<small>'+meta+'</small>':'')+'</button>';
    return '<nav class="port-options" aria-label="'+s('主菜单','Main menu')+'">'+
      '<button type="button" class="port-option" id="begin" data-port="play">'+icon('hand')+
      '<strong>'+s('开始游戏','START')+'</strong></button>'+
      '<div class="port-route">'+pilot(save)+
      '<button type="button" class="port-chapter" data-port="campaign">'+icon('play')+pad(career.stages.indexOf(next)+1)+
      ' · '+next.region.name+'</button></div>'+
      '<div class="port-row">'+option('cores',title('cores'),career.available(save).length+' / 8')+
      option('skills',title('skills'))+option('talents',title('talents'),stars?icon('star')+stars:'')+
      option('settings',s('设置','Settings'))+'</div></nav>';
  }
  function character(save,id) {
    const q=career.quest(save,id);
    const equip=q.unlocked && id!==save.core;
    const target=q.unlocked && career.nextQuest(save);
    const tracked=save.career.tracked===id;
    const next=target?'<button type="button" class="port-target" data-port="target" data-id="'+target.id+'">'+
      portrait(target.id)+'<span>'+(target.id===save.career.tracked?s('追踪中','Tracking'):s('下个角色','Next unlock'))+' · '+lang.core(target.id).name+
      '<small>'+target.label+'　'+target.value+' / '+target.goal+'</small></span>'+icon('arrow')+'</button>':'';
    const status=equip?s('已解锁','Unlocked'):q.unlocked?s('出战中','Equipped'):q.label;
    return '<div class="port-condition" style="--tint:'+catalog.cores[id].color+'">'+
      icon(q.unlocked?'check':'lock')+'<div><b>'+status+'</b>'+
      (q.unlocked?'':'<small>'+s('单局最佳 ','Best run ')+q.value+' / '+q.goal+' · '+s('任意模式达成后结算解锁','Meet the goal and finish a run in any mode')+
      '</small><i class="quest-meter" style="--count:'+100*q.value/q.goal+'%"></i><small class="quest-hint">'+q.hint+'</small>')+
      '</div>'+next+'</div><div class="port-links">'+
      '<button type="button" class="port-ghost" data-port="skills">'+icon('skills')+s('查看技能树','View skills')+'</button>'+
      (q.unlocked?'':
        '<button type="button" class="port-ghost" id="track-quest" data-port="track" data-id="'+id+'" aria-pressed="'+tracked+'">'+
          (tracked?s('取消追踪','Untrack'):s('追踪任务','Track quest'))+'</button>')+
      '<button type="button" class="port-primary" data-port="'+(equip?'equip':'play')+'">'+
      (equip?s('选择','Equip ')+lang.core(id).name:q.unlocked?s('选择关卡','Select stage'):s('用','Play as ')+lang.core(save.core).name+s('出战',''))+icon('arrow')+'</button></div>';
  }
  function objectives(stage,mask,progress='') {
    return '<ul class="stage-objectives">'+[s('限时击败守卫','Beat the guardian in time'),
      s('通关时完整度 ≥ 50%','Finish with at least 50% hull'),stage.challenge+(progress?' · '+progress:'')].map((name,i)=>
        '<li class="'+(mask&(1<<i)?'lit':'')+'">'+icon('star')+name+'</li>').join('')+'</ul>';
  }
  function play(save,stage) {
    const c=save.career, campaign=!!stage;
    const tabs='<div class="route-tabs"><button type="button" id="campaign" data-port="campaign" aria-pressed="'+campaign+'">'+
      s('战役','Campaign')+' <small>★ '+career.stars(c)+' / 15</small></button>'+
      '<button type="button" id="free-flight" data-port="free" aria-pressed="'+!campaign+'">'+s('自由航行','Free flight')+'</button></div>';
    const target=c.tracked, pin=target?'<button type="button" class="quest-pin" data-port="target" data-id="'+target+'">'+
      portrait(target)+'<span>'+s('追踪中','Tracking')+' · '+lang.core(target).name+'<small>'+career.trials[target].label+
        (target==='neutron' && stage && stage.id!=='yard' ? s(' · 推荐锈海舰坟',' · Try Fleet Graveyard'):'')+'</small></span>'+icon('arrow')+'</button>':'';
    if (!campaign) return tabs+(pin||'<p class="port-note">'+s('选择航程，途中自由探索星区。每次结算都能推进角色解锁。','Pick a flight and chart your route as you go. Each run counts toward character unlocks.')+'</p>');
    const i=career.stages.indexOf(stage),rec=c.records[stage.id],allowed=career.open(c,stage.id);
    const tiles=career.stages.map((m,index)=>{
      const access=career.open(c,m.id);
      return '<button type="button" id="level-'+m.id+'" data-port="stage" data-id="'+m.id+'" class="stage-tile'+(access?'':' locked')+
        '" aria-pressed="'+(m===stage)+'" style="--tone:'+m.region.color+'">'+vista(index)+
        '<span class="tile-number">'+pad(index+1)+'</span><strong>'+m.region.name+'</strong>'+
        (access?rating(c.records[m.id].mask):'<span class="tile-lock">'+icon('lock')+s('未解锁','Locked')+'</span>')+'</button>';
    }).join('');
    const goal = allowed ? (rec.fastest ? s('最快通关 ','Fastest clear ')+time(rec.fastest) : s('首通奖励 ','First clear +')+stage.bonus+' DM') :
      s('先通过「','First clear ')+career.stages[i-1].region.name+s('」','');
    return tabs+'<div class="campaign-map"><div class="stage-grid">'+tiles+'</div>'+
      '<article class="stage-info" style="--tone:'+stage.region.color+'" aria-live="polite">'+vista(i)+'<div>'+
      '<header><h3>'+stage.region.name+'</h3><b>'+icon('time')+time(stage.limit)+'</b></header>'+
      '<p>'+stage.region.detail+'</p><small>'+s('开局装备','Starting gear')+' · '+lang.weapon(stage.region.gear).name+'</small></div>'+
      '<div><header><h3>'+stage.boss.name+'</h3><b>'+s(time(stage.bossAt)+' 出现','Arrives at '+time(stage.bossAt))+'</b></header>'+
      '<p>'+stage.boss.detail+'</p></div><div><header><h3>'+s('通关星章','Clear goals')+'</h3>'+
      '<b>'+(allowed?'':icon('lock'))+goal+'</b></header>'+objectives(stage,rec.mask)+'</div>'+pin+'</article></div>';
  }

  const ranks=['–','I','II','III'];
  const sealName=(id,rank)=>career.imprints[id].name+' '+ranks[rank];
  function emblem(id,rank) {
    const gems=[1,2,3].map(n=>'<i'+(rank>=n?' class="lit"':'')+'></i>').join('');
    return '<span class="seal-gems" style="--tone:'+catalog.cores[id].color+'" aria-label="'+rank+' / 3">'+gems+'</span>';
  }
  function masteryRows(id,best) {
    const def=career.imprints[id];
    const row=(label,n,goal,note='')=>'<li class="'+(n>=goal?'done':'')+'"><span>'+label+note+
      '</span><b>'+(n>=goal?icon('check'):'')+n+' / '+goal+'</b></li>';
    const badges=career.paths.map((p,i)=>'<small style="--path:'+catalog.paths[p].color+'" class="'+(best.paths>>i&1?'won':'')+
      '">'+(best.paths>>i&1?'✓ ':'')+tr('pathInfo')[p].name+'</small>').join('');
    return '<ol class="seal-trials">'+
      row(s('同一局选定主系后施放 3 次主动技','Cast 3 times after choosing a primary in one run'),best.casts,career.castGoal)+
      row(def.trial,best.feat,def.goal)+
      row(s('用三种不同主系各击败首领','Beat a boss with each primary'),career.count(best.paths),3,'<span class="seal-paths">'+badges+'</span>')+'</ol>';
  }
  function masteryBook(save,id) {
    const c=save.career, q=career.quest(save,id), best=c.mastery[id], def=career.imprints[id];
    const rank=career.masteryRank(id,best), active=c.imprint===id, held=career.equipped(save);
    const roster=characters.map(key=>{
      const owned=career.unlocked(save,key), worn=c.imprint===key, level=career.masteryRank(key,c.mastery[key]);
      return '<button type="button" id="seal-'+key+'" class="skill-pilot" style="--tone:'+catalog.cores[key].color+
        '" data-port="seal" data-id="'+key+'" aria-pressed="'+(key===id)+'" aria-label="'+lang.core(key).name+' · '+career.imprints[key].name+
        ' · '+level+' / 3'+(worn?s(' · 已佩戴',' · Equipped'):owned?'':s(' · 未解锁',' · Locked'))+'">'+portrait(key)+
        '<span>'+lang.core(key).name+'</span>'+emblem(key,level)+(worn?icon('check'):owned?'':icon('lock'))+'</button>';
    }).join('');
    const action=rank?'<button type="button" class="port-primary" data-port="wear" data-id="'+id+'" id="wear-seal">'+
      (active?s('卸下星印','Unequip'):held?s('替换星印','Replace seal'):s('佩戴星印','Equip seal'))+'</button>':
      '<button type="button" class="port-ghost" data-port="target" data-id="'+id+'">'+s('前往角色页','Characters')+icon('arrow')+'</button>';
    return '<div class="skill-pilots seal-roster">'+roster+'</div><div class="seal-page" style="--tone:'+catalog.cores[id].color+'">'+
      '<section class="seal-card"><header>'+portrait(id)+'<div><small>'+lang.core(id).name+' · '+s('星印','Seal')+'</small><h3>'+
      def.name+' '+(rank?ranks[rank]:'')+'</h3>'+emblem(id,rank)+'</div></header>'+
      '<p><b>'+(rank?s('当前','Now'):s('解锁后','Unlock'))+' · '+ranks[rank||1]+'</b>'+def.text(rank||1)+'</p>'+
      (rank && rank<3?'<p><b>'+s('下阶','Next')+' · '+ranks[rank+1]+'</b>'+def.text(rank+1)+'</p>':'')+
      '<footer><span>'+s('佩戴栏','Equipped')+'<strong>'+(held?sealName(held.id,held.rank):s('空','None'))+'</strong></span>'+action+'</footer></section>'+
      '<section class="seal-proof"><h3>'+s('角色试炼','Mastery trials')+'<span>'+rank+' / 3</span></h3>'+
      '<p>'+(q.unlocked?s('用该角色完成任意一项即可解锁，每多一项升一阶。','Use this character. Any trial unlocks the seal. Each extra trial adds a rank.'):
        icon('lock')+s('先解锁角色 · ','Unlock first · ')+q.label)+'</p>'+masteryRows(id,best)+
        (q.unlocked && rank<3?'<button type="button" class="port-ghost" id="fly-trial" data-port="trial" data-id="'+id+'">'+
          s('用','Fly as ')+lang.core(id).name+s('出战','')+icon('arrow')+'</button>':'')+'</section></div>'+
      '<p class="seal-rule">'+s('所有模式结算时记录。任意角色可免费佩戴一枚，7 级选定主系后生效。','All modes count at settlement. Equip one seal for free on any character. It activates after your level 7 choice.')+'</p>';
  }
  function talents(save,showSeals,id) {
    const c=save.career;
    const unlocked=characters.filter(k=>career.masteryRank(k,c.mastery[k])).length;
    const tabs='<div class="route-tabs talent-tabs"><button type="button" id="stars-tab" data-port="stars" aria-pressed="'+!showSeals+'">'+
      s('星章天赋','Star talents')+' <small>★ '+career.points(c)+'</small></button>'+
      '<button type="button" id="seals-tab" data-port="seals" aria-pressed="'+showSeals+'">'+s('星印精通','Mastery')+
      ' <small>'+unlocked+' / 8</small></button></div>';
    return tabs+(showSeals?masteryBook(save,id):starTalents(save));
  }
  function starTalents(save) {
    const c=save.career, left=career.points(c);
    const tracks=Object.entries(career.talents).map(([id,branch],track)=>{
      const rank=c.talents[id], cost=career.costs[rank], full=rank===branch.nodes.length;
      const controls=' data-id="'+id+'" data-rank="'+rank+'"';
      const badges=[[23,19,20],[21,0,2],[16,18,22]][track];
      const nodes=branch.nodes.map((pair,i)=>{
        const earned=i<rank, selected=c.alternates[id]>>i&1;
        const sides=pair.map((node,j)=>{
          const on=earned && selected===j;
          return '<button type="button" class="talent-side" id="talent-'+id+'-'+i+'-'+j+'" data-port="choose"'+controls+
            ' data-tier="'+i+'" data-option="'+j+'" aria-pressed="'+on+'"'+(earned?'':' disabled')+'>'+
            '<b>'+(on?'✓ ':'')+node.name+'</b><small>'+node.detail+'</small></button>';
        }).join('');
        return '<li class="'+(earned?'earned':i===rank?'next':'')+'"><div class="talent-rank">'+
          relic(badges[i])+'<span>'+(earned?'✓':'★ '+career.costs[i])+'</span></div>'+sides+'</li>';
      }).join('');
      return '<section class="talent-track" style="--tone:'+branch.color+'"><h3>'+branch.name+'<small>'+rank+' / 3</small></h3>'+
        '<ol>'+nodes+'</ol><div class="port-links">'+
        '<button type="button" class="port-ghost" id="refund-'+id+'" data-port="refund"'+controls+(rank?'':' disabled')+'>'+
        s('退点','Refund')+(rank?' +'+career.costs[rank-1]:'')+'</button>'+
        '<button type="button" class="port-primary" id="upgrade-'+id+'" data-port="upgrade"'+controls+(full||left<cost?' disabled':'')+'>'+
        (full?s('已满级','Maxed'):s('升级','Upgrade')+' · ★ '+cost)+'</button></div></section>';
    }).join('');
    return '<div class="talent-summary"><strong>★ '+left+' <small>/ '+career.stars(c)+' '+s('可用 / 已得','available / earned')+'</small></strong>'+
      '<p>'+s('战役达成新目标可得星章。每层二选一，解锁后默认选左侧，点击可免费切换。可全额退点，所有模式生效。','Earn stars from campaign goals. Pick one per row. The left side starts active. Switch or refund for free. All modes.')+'</p></div>'+
      '<div class="talent-grid">'+tracks+'</div><div class="port-links talent-links">'+
      '<button type="button" class="port-ghost" data-port="archive">'+s('暗物质强化与流派训练','DM upgrades & training')+' · '+save.dm+' DM '+icon('arrow')+'</button>'+
      '<button type="button" class="port-ghost" data-port="campaign">'+s('前往战役','Campaign')+icon('arrow')+'</button></div>';
  }
  function combinationParts(core,primary,second,end) {
    const node=signatures.get(core,primary);
    if (!node) return [];
    const rank=end ? 3 : second ? 2 : 1;
    const parts=[node.name+' '+ranks[rank]];
    if (second) {
      const focus=primary===second;
      parts.push(focus?s('专精 −20%','Specialize −20%'):signatures.get(core,second).name+' '+ranks[rank-1]);
    }
    if (end) parts.push(signatures.finishers[end].name);
    return parts;
  }
  function recap(build) {
    const {coreId,attuned,secondPath,finisher,imprint,mod}=build;
    const retrofit=mod?s('改装','Retrofit')+' · '+lang.mod(mod).name:'';
    if (!attuned) return retrofit;
    return (retrofit?retrofit+' / ':'')+combinationParts(coreId,attuned,secondPath,finisher).join(' + ')+(finisher?' ×'+build.finishes:'')+
      (imprint?' · '+s('星印','Seal')+' '+sealName(imprint.id,imprint.rank):'');
  }
  function draftTitle(r) {
    return !r.mutations.size ? tr('choosePath') : r.mutations.size===1 ?
      s('专精或双修','Specialize or pair') : s('选择终式','Choose a finisher');
  }
  function planner(core,primary,second,end,pathIcon) {
    const row=(tier,selected,desc)=>{
      const choices=career.paths.map(path=>{
        const disabled=tier===2 && path===primary && path===second;
        return '<button type="button" class="route-pick" data-port="plan" data-tier="'+tier+'" data-id="'+path+'" id="plan-'+tier+'-'+path+
          '" style="--tone:'+catalog.paths[path].color+'" aria-pressed="'+(selected===path)+'"'+(disabled?' disabled':'')+'>'+
          (disabled?icon('lock'):pathIcon(path,tier))+tr('pathInfo')[path].name+'</button>';
      }).join('');
      return '<section class="plan-step" style="--tone:'+catalog.paths[selected].color+'"><div><strong>Lv. '+catalog.mutationLevels[tier]+
        '</strong>'+choices+'</div><p aria-live="polite"><b>'+desc.name+'</b> '+desc.text+'</p></section>';
    };
    return '<div class="skill-plan">'+row(1,second,signatures.link(core,primary,second,2))+row(2,end,signatures.finishers[end])+'</div>';
  }
  function gearIcon(id,cls='') {
    return '<canvas class="'+cls+'" data-glyph="'+id+'" data-color="'+(catalog.weapons[id] || catalog.passives[id]).color+'" aria-hidden="true"></canvas>';
  }
  function modIcon(key,tone) {
    return '<canvas class="weapon-sketch" data-glyph="'+catalog.modMarks[key]+'" data-color="'+tone+'" aria-hidden="true"></canvas>';
  }
  function modCard(run,id,i) {
    const mod=lang.mod(id), tone=run.core.color;
    const gun=run.core.starters[id==='winter'?1:0];
    const name=id==='umbra'?run.core.starters.map(k=>lang.weapon(k).name).join(' + '):lang.weapon(gun).name;
    return '<button type="button" class="draft-card is-mod" style="--accent:'+tone+'" data-pick="'+i+'">'+
      '<div class="card-stage">'+modIcon(id,tone)+'<span class="card-key">'+(i+1)+'</span></div>'+
      '<div class="card-copy"><div class="card-meta"><strong>'+mod.name+'</strong><span class="card-type">'+mod.tag+
      '</span></div><p>'+mod.description+'</p></div><div class="card-foot"><span class="card-stat">'+name+'</span></div></button>';
  }
  function modSummary(build) {
    if (!build.mod) return '';
    const mod=lang.mod(build.mod), tone=catalog.cores[build.coreId].color;
    return '<span class="signature retrofit" style="--tone:'+tone+'">'+modIcon(build.mod,tone)+
      '<span><b>'+s('改装','Retrofit')+' · '+mod.name+'</b> '+mod.description+'</span></span>';
  }
  function workshop(id,index) {
    const core=catalog.cores[id], current=core.mods[index];
    const picks=core.mods.map((key,i)=>'<button type="button" class="route-pick" data-port="retrofit" data-tier="'+i+
      '" id="mod-'+i+'" aria-pressed="'+(i===index)+'">'+modIcon(key,core.color)+lang.mod(key).name+'</button>').join('');
    const mod=lang.mod(current);
    return '<section class="plan-step mod-plan" style="--tone:'+core.color+'"><div><strong>Lv. '+catalog.modLevel+
      ' <span>'+s('专属改装','Retrofit')+'</span></strong>'+picks+'</div><p aria-live="polite"><b>'+mod.tag+'</b> '+mod.description+'</p></section>';
  }
  function gearLinks(id) {
    function row(other,def,name,description,rule) {
      const weapon=!!catalog.weapons[other];
      const chip=gearIcon(other)+(weapon?lang.weapon(other):lang.passive(other)).name;
      const part=weapon?'<button type="button" data-port="weapon" data-id="'+other+'">'+chip+'</button>':'<span>'+chip+'</span>';
      return '<div class="gear-link" style="--tone:'+def.color+'"><div>＋ '+part+'<b>'+name+'</b></div>'+
        '<p><em>'+rule+'</em> '+description+'</p></div>';
    }
    const links=Object.entries(catalog.synergies).filter(([,def])=>def.req.includes(id)).map(([key,def])=>{
      const syn=lang.synergy(key);
      return row(def.req.find(k=>k!==id),def,syn.name,syn.description,s('联动','Pair'));
    });
    for (const def of Object.values(book.recipes)) {
      if (def.pair.includes(id)) links.push(row(def.pair.find(k=>k!==id),def,def.name,def.detail,s('合计 4 级融合','Fuse at 4 total')));
    }
    return links.join('');
  }
  function armory(id,weapon) {
    const info=lang.weapon(weapon), gun=catalog.weapons[weapon], core=catalog.cores[id];
    const paths=tr('pathInfo');
    const rack=career.paths.map(path=>{
      const def=catalog.paths[path], keys=def.cards.filter(k=>catalog.weapons[k]);
      keys.sort((a,b)=>Number(!!catalog.weapons[a].outer)-Number(!!catalog.weapons[b].outer));
      const cells=keys.map(k=>{
        const starting=core.starters.includes(k), item=catalog.weapons[k];
        return '<button type="button" class="gear-cell" id="gear-'+k+'" data-port="weapon" data-id="'+k+'" aria-pressed="'+
          (k===weapon)+'" aria-label="'+lang.weapon(k).name+' · '+tr(item.outer?'hudOuter':'hudInner')+
          (starting?' · '+s('起手','Starter'):'')+'">'+gearIcon(k)+'<span>'+lang.weapon(k).name+'</span>'+
          (starting?'<i aria-hidden="true">★</i>':'')+'</button>';
      }).join('');
      return '<section class="gear-band" style="--tone:'+def.color+'"><h3>'+paths[path].name+'</h3>'+cells+'</section>';
    }).join('');
    const rank=gun.damage.length-1;
    const branch=catalog.pathOf[weapon], early=catalog.paths[branch].outer===weapon;
    const obtain=early ? s('7 级选','Bind ')+paths[branch].name+s('，8 级可选此武器。',' at 7 to see this at 8.') :
      gun.outer ? s('外环开放后抽取，或通过航线奖励提前取得。','Find it when the outer ring opens or claim an early route reward.') : '';
    return '<div class="skill-map gear-map"><div class="skill-web gear-rack"><div class="gear-labels"><b>'+tr('hudInner')+' · '+catalog.slots.inner+
      s(' 槽',' slots')+'</b><b>'+tr('hudOuter')+' · '+catalog.slots.outer+s(' 槽',' slots')+'</b></div>'+rack+
      '<p>★ '+s('当前角色起手武器。每把升满后再选一次，即可进化。','Selected character’s starting gear. Pick a maxed weapon once more to evolve it.')+'</p></div>'+
      '<aside class="skill-focus gear-focus" style="--tone:'+gun.color+'" aria-live="polite"><small>'+
      paths[catalog.pathOf[weapon]].name+' / '+tr(gun.outer?'hudOuter':'hudInner')+'</small><h3>'+gearIcon(weapon)+info.name+'</h3>'+
      '<p>'+info.description+'</p>'+(obtain?'<p class="gear-access">'+obtain+'</p>':'')+'<div class="gear-stats"><span>'+tr(weapon==='tether'?'statDps':'statDmg')+gun.damage[0]+' → '+gun.damage[rank]+
      '</span><span>'+tr('statRate')+gun.rate[0]+' → '+gun.rate[rank]+'</span></div><b>Lv. '+rank+' ＋ 1　'+info.evo+'</b><p>'+info.evolved+'</p>'+
      gearLinks(weapon)+'</aside></div>';
  }
  function skillTabs(id,view) {
    const pilot=lang.core(id);
    const chips=catalog.cores[id].starters.map(key=>'<button type="button" data-port="weapon" data-id="'+key+
      '" class="kit-chip" style="--chip-color:'+catalog.weapons[key].color+'">'+gearIcon(key)+lang.weapon(key).name+'</button>').join('');
    return '<div class="pilot-brief"><div class="brief-kit">'+chips+'</div><p>'+pilot.play+'</p><div class="route-tabs">'+
      '<button type="button" data-port="tree" id="book-tree" aria-pressed="'+(!view.gear)+'">'+s('技能路线','Skill tree')+'</button>'+
      '<button type="button" data-port="arsenal" id="book-gear" aria-pressed="'+!!view.gear+'">'+s('武器图谱','Arsenal')+
      ' <small>'+Object.keys(catalog.weapons).length+'</small></button></div></div>';
  }
  function skills(save,id,branch,tier,pathIcon,second=branch,end=career.paths.find(key=>key!==branch),view={}) {
    const paths=tr('pathInfo'), node=signatures.get(id,branch);
    const heroes=characters.map(key=>'<button type="button" id="view-'+key+'" class="skill-pilot" style="--tone:'+catalog.cores[key].color+
      '" data-port="inspect" data-id="'+key+'" aria-pressed="'+(key===id)+'" title="'+lang.core(key).name+'">'+portrait(key)+
      '<span>'+lang.core(key).name+'</span>'+(career.unlocked(save,key)?'':icon('lock')+'<span class="sr-only">'+s('未解锁','Locked')+'</span>')+'</button>').join('');
    const top='<div class="skill-pilots">'+heroes+'</div>'+skillTabs(id,view);
    if (view.gear) return top+armory(id,view.weapon || catalog.cores[id].starters[0]);
    const lanes=Object.entries(catalog.paths).map(([path,def])=>{
      const skill=signatures.get(id,path);
      const steps=catalog.mutationLevels.map((level,i)=>
        '<button type="button" class="skill-point" id="preview-'+path+'-'+i+'" data-port="node" data-id="'+path+'" data-tier="'+i+
        '" aria-pressed="'+(branch===path&&tier===i)+'" aria-label="'+paths[path].name+' · '+skill.name+' · LV '+level+'">'+
        '<i>'+pathIcon(path,i)+'</i><span>Lv. '+level+'</span></button>').join('');
      return '<div class="skill-lane" style="--tone:'+def.color+'"><div class="skill-caption"><small>'+paths[path].name+'</small>'+
        '<strong>'+skill.name+'</strong></div>'+steps+'</div>';
    }).join('');
    const q=career.quest(save,id);
    const level=catalog.mutationLevels[tier];
    const outer=catalog.paths[branch].outer;
    const matches=catalog.paths[branch].cards.filter(k=>catalog.weapons[k] && k!==outer).map(k=>lang.weapon(k).name);
    const colors=[branch,second,end].map(path=>catalog.paths[path].color);
    const planned=combinationParts(id,branch,second,end).map((part,i)=>
      '<span style="color:'+colors[i]+'">'+(i?'+ ':'')+part+'</span>').join(' ');
    return top+workshop(id,view.mod || 0)+'<div class="skill-map"><div class="skill-web">'+
      '<div class="skill-origin" style="--tone:'+catalog.cores[id].color+'">'+portrait(id)+'<strong>'+lang.core(id).activeName+'</strong></div>'+
      '<svg viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 150 C65 150 26 50 100 50" stroke="'+catalog.paths.storm.color+
      '"/><path d="M0 150H100" stroke="'+catalog.paths.tide.color+'"/><path d="M0 150 C65 150 26 250 100 250" stroke="'+catalog.paths.drift.color+'"/></svg>'+
      '<div class="skill-lanes">'+lanes+'</div></div>'+
      '<aside class="skill-focus" style="--tone:'+catalog.paths[branch].color+'" aria-live="polite"><small>'+lang.core(id).name+' / '+
      paths[branch].name+' · Lv. '+level+'</small><h3>'+pathIcon(branch,tier)+node.name+'</h3><p>'+node.text(tier+1)+'</p>'+
      '<b>'+s('7 级选此系，8 级可选','Bind at 7, offered at 8')+'</b>'+
      '<button type="button" class="path-gear" data-port="weapon" data-id="'+outer+'">'+gearIcon(outer)+lang.weapon(outer).name+icon('arrow')+'</button>'+
      '<p>'+s('同系武器还有','Also in this path · ')+matches.join(' · ')+'</p>'+
      '<b>'+s('24 级成型','Level 24 build')+'</b><p class="planned-build">'+planned+'</p>'+
      (q.unlocked?'':'<small>'+icon('lock')+q.label+'　'+q.value+' / '+q.goal+'</small>')+'</aside></div>'+
      planner(id,branch,second,end,pathIcon)+
      '<div class="skill-foot"><p>'+s('5 级改装与 7 级主系独立选择。14 级可专精或双修，24 级选终式。每系限两次，所有选择都在局内生效。','Retrofit at 5, bind a path at 7, specialize or pair at 14, finish at 24. Two mutations per path. These are previews. Pick in combat.')+'</p>'+
      '<button type="button" class="port-ghost" data-port="target" data-id="'+id+'">'+s('查看角色','View character')+icon('arrow')+'</button></div>';
  }
  function signature(core,path,rank) {
    const node=signatures.get(core,path);
    return node && rank ? '<span class="signature" style="--tone:'+catalog.paths[path].color+'"><b>'+node.name+' '+['I','II','III'][rank-1]+
      '</b> '+node.text(rank)+'</span>' : '';
  }
  function extra(path,item,progress='') {
    return '<span class="signature extra-skill" style="--tone:'+catalog.paths[path].color+'"><b>'+item.name+progress+'</b> '+item.text+'</span>';
  }
  function mutationOption(r,id) {
    const path=catalog.pathOf[id];
    if (r.mutations.size===1) return extra(path,signatures.link(r.coreId,r.attuned,path,2));
    return r.mutations.size===2 ? extra(path,signatures.finishers[path]) : '';
  }
  function route(build) {
    const {coreId,attuned,secondPath,finisher,imprint}=build;
    const link=secondPath?signatures.link(coreId,attuned,secondPath,finisher?3:2):null;
    const end=signatures.finishers[finisher];
    return modSummary(build)+signature(coreId,attuned,build.mutations?.size || build.mutations?.length)+
      (link?extra(secondPath,link):'')+(end?extra(finisher,end,' ×'+build.finishes+
        (end.goal?' · '+Math.floor(build.finishCharge)+'/'+end.goal:'')):'')+
      (imprint?'<span class="signature" style="--tone:'+catalog.cores[imprint.id].color+'"><b>'+
        (attuned?s('星印','Seal'):s('7 级星印','Lv. 7 seal'))+' · '+sealName(imprint.id,imprint.rank)+'</b> '+
        career.imprints[imprint.id].text(imprint.rank)+'</span>':'');
  }
  function draftHeading(r) {
    const rank=r.mutations.size+1;
    const primary=signature(r.coreId,r.attuned,rank);
    if (rank!==3 || !r.secondPath) return primary;
    if (r.secondPath===r.attuned) return primary+'<span class="signature primary-full">'+tr('pathInfo')[r.attuned].name+
      s('异变已选满，请从另外两系选择终式。',' is full. Choose a finisher from another path.')+'</span>';
    return primary+extra(r.secondPath,signatures.link(r.coreId,r.attuned,r.secondPath,rank));
  }
  function masteryPause(save,r) {
    const id=r.coreId, current=career.proof(r), best=career.combine(save.career.mastery[id],current);
    return '<details class="pause-mastery"><summary>'+s('本局精通','Run mastery')+' · '+lang.core(id).name+' · '+
      career.imprints[id].name+' '+career.masteryRank(id,best)+' / 3</summary><p>'+
      s('含本局的最佳记录 · 本局施放 ','Bests including this run · Casts ')+current.casts+'/'+career.castGoal+
      s(' · 专属试炼 ',' · Core feat ')+current.feat+'/'+career.imprints[id].goal+'</p>'+masteryRows(id,best)+'</details>';
  }
  function masteryReport(m) {
    if (!m?.advanced) return '';
    const {id,best,rank,was}=m;
    const title=rank>was ? (was?s('星印升阶','Seal upgraded'):s('星印解锁','Seal unlocked'))+' · '+sealName(id,rank) :
      s('精通进展','Mastery progress')+' · '+lang.core(id).name;
    return '<div><b>'+title+'</b>'+emblem(id,rank)+'<small class="quest-advice">'+(rank>was ? career.imprints[id].text(rank) :
      s('施放 ','Casts ')+best.casts+'/'+career.castGoal+s(' · 专属试炼 ',' · Core feat ')+best.feat+'/'+career.imprints[id].goal+
      s(' · 主系首领 ',' · Boss paths ')+career.count(best.paths)+'/3')+'</small></div>';
  }
  function milestone(m,id) {
    return id==='market'?s('黑市','Market'):id==='guardian'?m.boss.name:s('时限','Deadline');
  }
  function pauseStage(r) {
    const m=r.mission;
    if (!m) return '';
    const mask=(r.hp>=r.maxHp*.5 ? 2:0) | (m.check(r)?4:0);
    return '<section class="pause-stage"><b>'+m.boss.name+' · '+time(Math.ceil(m.limit-r.time))+'</b>'+
      objectives(m,mask,Math.min(m.goal,m.value(r))+' / '+m.goal)+'<p>'+m.boss.detail+'</p></section>';
  }
  function questStatus(r,id,value=career.progress(r,id)) {
    const t=career.trials[id], v=r.voyage;
    if (value===t.goal) return '✓ '+lang.core(id).name+' · '+s('结算解锁','Unlock on finish');
    if (id==='binary') return s('融合 ','Fusions ')+Math.min(2,v.fusions.length)+'/2 · '+
      s('进化 ','Evolve ')+(r.weapons.some(w=>w.evolved)?'✓':'–');
    if (id==='quasar') return s('契约 ','Pact ')+(v.pactWon?'✓':'–')+' · '+
      s('守卫 ','Guardian ')+(v.slain>Number(v.pactWon)?'✓':'–');
    if (id==='magnetar') {
      let left=0;
      for (const e of r.enemies) if (e.guardian && !e.dead && e.counterAt!=null)
        left=Math.max(left,e.counterAt+6-r.time);
      if (left>0) return s('追击 ','Finish in ')+left.toFixed(1)+'s';
      return v.counterTarget(r)?.stage===2 && !r.activeRemaining ? s('现在打断！','Interrupt now!') :
        s('二阶段 · 金色准星时打断','Phase 2 · Interrupt on gold');
    }
    if (id==='wormhole' && r.relay?.index && r.relay.startDamage!==r.metrics.damageTaken)
      return s('已受伤 · 下组重试','Hit · Retry next relay');
    if (id==='neutron') return s('船坞 ','Docks ')+value+'/4 · '+s('保留 80% 完整度','Keep 80% hull');
    return t.short+' '+(id==='wormhole' && r.relay ? r.relay.index:value)+'/'+t.goal;
  }
  function tracker(r) {
    const id=r.upgrades.target, t=career.trials[id];
    if (!t) return '';
    return '<section class="pause-stage"><b>'+lang.core(id).name+' · '+t.label+'</b>'+
      '<p>'+t.hint+'</p><strong>'+questStatus(r,id)+'</strong></section>';
  }
  function guide() {
    const row=(label,body)=>'<div><dt>'+label+'</dt><dd>'+body+'</dd></div>';
    return '<section class="guide-section"><h3>'+s('战役与成长','Campaign & progression')+'</h3><dl class="guide-modes">'+
      row(s('五个关卡','Five stages'),s('每关从专属星域起飞。时限内击败指定守卫即可过关。保住一半完整度、完成特殊挑战各多得一枚星章，可分次补齐。','Start in the chosen sector and defeat its guardian before time runs out. Finish with half hull and complete the challenge for extra stars. You can earn them on separate clears.'))+
      row(s('起手武器与改装','Gear & retrofits'),s('每个角色有不同的起手武器。3 级和 6 级优先出现起手升级，5 级从三项专属改装中选一项，本局有效，不占武器槽。技能树的武器图谱列出了进化和联动。','Each character starts with different gear. Look for starter upgrades at 3 and 6. At 5, pick one of three exclusive retrofits for this run. It uses no weapon slot. Open the Arsenal in Skill trees for evolutions and pairs.'))+
      row(s('角色与专属技能','Characters & skills'),s('在角色页追踪一项挑战，暂停可看提示。7 级定主系，8 级可早拿一件对应的外环武器。14 级同系缩短主动技冷却，跨系叠加第二招。24 级主技升至 III、副技升至 II，并按所选系别获得自动终式。','Track a character challenge and pause for tips. Pick a path at 7 for an early outer weapon at 8. At 14, match it to shorten cooldown or add another skill. At 24, upgrade your skills to III and II and gain an automatic finisher.'))+
      row(s('星印精通','Mastery seals'),s('每位角色有三项试炼，结算时按完成项数提升星印。去天赋升级的星印精通页，可给任意角色佩戴一枚，7 级选定主系后生效。','Each character has three trials. Every completed trial earns a seal rank at settlement. Under Talents, open Mastery and equip one seal on any character. It activates after choosing a primary at level 7.'))+
      row(s('天赋与强化','Talents & upgrades'),s('每层天赋花一次星章，两项任选一项。局外可免费切换或退点。暗物质用于档案升级与流派训练，所有模式生效。','Unlock a row with stars, then choose one of its two talents. Switch or refund for free between runs. Dark Matter buys upgrades and training in all modes.'))+
      '</dl></section>';
  }
  function trialAdvice({id,value},{voyage:v,build}) {
    const tip=career.trials[id].hint;
    if (id==='neutron' && value===4) {
      if (v.siegeHull==null) return s('船坞已拆完，还要击败同一艘母舰。下局从 4 座船坞重新开始。',
        'All docks down. You still need to defeat that carrier. Break all four docks again next run.');
      const hull=Math.floor(v.siegeHull);
      return s('击败母舰时完整度 '+hull+'%，需要 80%。下局重拆 4 座船坞，先维修再击败母舰。',
        'Hull at carrier defeat was '+hull+'% (80% needed). Break all four docks again next run, then repair before the final hit.');
    }
    if (id==='magnetar' && value===1) {
      if (v.finishDelay==null) return s('打断成功，未击败同一名守卫。','You interrupted the guardian but did not finish it. ')+tip;
      const time=v.finishDelay.toFixed(2);
      return (time==='6.00' ? s('超时不足 0.01 秒。','Missed by less than 0.01s. ') :
        s('打断后用时 '+time+' 秒，限时 6 秒。','You took '+time+'s after the interrupt (6s limit). '))+tip;
    }
    if (id==='binary') return s('融合 ','Fusions ')+Math.min(2,v.fusions.length)+'/2 · '+
      s('进化 ','Evolutions ')+Number(build.weapons.some(w=>w.evolved))+'/1 · '+tip;
    if (id==='quasar' && value===1) return v.pactWon ?
      s('只击败了契约首领。下局接下契约后，再留出时间挑战常规守卫。',
        'Only the Pact boss fell. Next run, leave time for a regular guardian after the Pact.') :
      s('只击败了常规守卫。','Only the regular guardian fell. ')+tip;
    return tip;
  }
  function growth(result) {
    const {mission:m,growth:g}=result;
    if (!m && !g.unlocked.length && !g.tracked && !g.mastery?.advanced) return '';
    const t=g.tracked;
    const report=t && t.value<career.trials[t.id].goal && !g.unlocked.includes(t.id) ? '<div><b>'+lang.core(t.id).name+'</b>'+
      career.trials[t.id].label+' · '+s('本局 ','Run ')+t.value+' / '+career.trials[t.id].goal+
      ' · '+s('最佳 ','Best ')+t.best+'<small class="quest-advice">'+trialAdvice(t,result)+'</small></div>':'';
    const earned=g.unlocked.map(id=>'<span class="earned-core">'+portrait(id)+lang.core(id).name+'</span>').join('');
    return '<div class="run-growth">'+(m ? '<div>'+rating(g.mask)+
      '<strong>'+(g.stars?s('新星章 +','New stars +')+g.stars:result.phase==='won'?s('关卡已通过','Stage cleared'):s('限时击败','Defeat in time · ')+m.boss.name)+
      '</strong></div>'+objectives(m,g.mask):'')+
      masteryReport(g.mastery)+report+(earned?'<div><b>'+s('角色解锁','Unlocked')+'</b>'+earned+'</div>':'')+'</div>';
  }
  return {home,header,character,play,talents,skills,modCard,modSummary,signature,route,recap,draftTitle,draftHeading,mutationOption,masteryPause,milestone,pauseStage,questStatus,tracker,guide,growth,icon,relic,pageButtons};
})(Catalog,Career,Signatures,Frontier,I18n);
