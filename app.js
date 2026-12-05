(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const field = el('field'), hud = el('hud'), dialog = el('dialog'), content = el('dialog-content');
  const keys = new Set(), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches, fixed = 1 / 60, saveKey = 'maw.singularity.v1';

  function timeText(seconds) {
    const n = Math.floor(seconds);
    return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  }

  function loadSave() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(saveKey)) || {}; } catch { /* Storage can be unavailable in private windows. */ }
    const number = n => Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    const upgrades = {};
    for (const id of Object.keys(Catalog.archive)) upgrades[id] = Math.min(Catalog.archive[id].costs.length, number(raw.upgrades?.[id]));
    return {
      dm: number(raw.dm), bestTime: Math.min(600, number(raw.bestTime)), bestKills: number(raw.bestKills),
      bestLevel: number(raw.bestLevel), upgrades, core: Object.hasOwn(Catalog.cores, raw.core) ? raw.core : 'singularity',
      mode: Object.hasOwn(Catalog.modes, raw.mode) ? raw.mode : 'survival',
      riftRecord: { bestTime: Math.min(180, number(raw.riftRecord?.bestTime)), bestKills: number(raw.riftRecord?.bestKills), bestLevel: number(raw.riftRecord?.bestLevel) },
      endlessRecord: { bestTime: number(raw.endlessRecord?.bestTime), bestKills: number(raw.endlessRecord?.bestKills), bestLevel: number(raw.endlessRecord?.bestLevel) },
      muted: raw.muted === true,
      musicMuted: raw.musicMuted === true,
      guideSeen: raw.guideSeen === true,
      shake: typeof raw.shake === 'boolean' ? raw.shake : !reduced
    };
  }
  const save = loadSave();
  const recordFor = mode => mode === 'rift' ? save.riftRecord : mode === 'endless' ? save.endlessRecord : save;
  function persist() { try { localStorage.setItem(saveKey, JSON.stringify(save)); } catch { /* The run still works in memory. */ } }

  function canAffordArchive() {
    return Object.entries(Catalog.archive).some(([id, u]) => {
      const cost = u.costs[save.upgrades[id]];
      return cost !== undefined && save.dm >= cost;
    });
  }

  // Adaptive Cosmic BGM + Layered Combat SFX Engine
  const audio = new AudioKit.Engine();
  audio.setMuted(save.muted, save.musicMuted);

  function unlockAudio() {
    audio.init();
    audio.setMuted(save.muted, save.musicMuted);
    syncMusicState();
  }
  window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudio, { once: true, passive: true });

  function syncMusicState() {
    if (!run) {
      audio.setMusicState('menu', 0);
      audio.setHum(false);
      return;
    }
    if (run.phase === 'running') {
      const hasBoss = run.enemies.some(e => e.boss && !e.dead);
      const intensity = Math.min(1, run.waveTime / 540);
      audio.setMusicState(hasBoss ? 'boss' : 'combat', intensity);
      audio.setHum(true, run.mass);
    } else if (run.phase === 'paused' || run.phase === 'draft') {
      audio.setMusicState('muffled');
      audio.setHum(false);
    } else {
      audio.setMusicState('result', 0);
      audio.setHum(false);
    }
  }

  let run = null, scene = null, stick = null, frameId = 0, lastStamp = 0, accum = 0, hitstop = 0;
  let hudTick = -1, loadoutKey = '', banked = false, closingProgrammatically = false;
  let prevHp = 100, hpTrail = 1, hpTrailHold = 0, prevMass = 100;
  let bossTrail = 1, bossTrailHold = 0, prevBossHp = 0, prevBossId = null, lastBannerKey = '';
  let hurtTimer = 0, massPopTimer = 0;

  const menuBackdrop = new Space.MenuBackdrop(el('menu-canvas'));
  menuBackdrop.start();

  el('menu-shell').addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const nx = (e.clientX / window.innerWidth - .5) * 2;
    const ny = (e.clientY / window.innerHeight - .5) * 2;
    menuBackdrop.setPointer(nx, ny);
  });

  function glyph(id, color) { return '<canvas aria-hidden="true" data-glyph="' + id + '" data-color="' + color + '"></canvas>'; }
  function paintGlyphs(parent) { parent.querySelectorAll('[data-glyph]').forEach(c => Space.icon(c, c.dataset.glyph, c.dataset.color)); }

  const modeSub = { survival: '完整星潮 · 双首领', rift: '双倍经验 · 快节奏', endless: '无限增压 · 极限挑战' };

  function renderFlightOptions() {
    const container = el('flight-options');
    container.innerHTML = '';
    for (const [id, mode] of Object.entries(Catalog.modes)) {
      const rec = recordFor(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'flight-btn';
      b.dataset.mode = id;
      b.setAttribute('aria-pressed', String(id === save.mode));
      b.innerHTML =
        '<div class="flight-top"><strong>' + mode.name + '</strong><b>' + (mode.endless ? '∞' : timeText(mode.duration)) + '</b></div>' +
        '<div class="flight-meta"><span>' + modeSub[id] + '</span><span class="flight-best">' +
        (rec.bestTime ? '最佳 ' + timeText(rec.bestTime) : '未记录') + '</span></div>';
      b.addEventListener('click', () => {
        if (save.mode === id) return;
        save.mode = id; persist(); audio.ui('tick'); menuState();
      });
      container.append(b);
    }
  }

  function menuState() {
    const core = Catalog.cores[save.core];
    const ids = Object.keys(Catalog.cores);
    const index = ids.indexOf(save.core);
    const shell = el('menu-shell');
    shell.dataset.core = save.core;
    shell.dataset.preview = String(save.core !== 'singularity');
    shell.style.setProperty('--active-accent', core.color);
    if (save.core !== 'singularity') {
      el('core-stage').style.setProperty('--accent', core.color);
      el('stage-star').style.backgroundPosition = ((index % 4) * 100 / 3) + '% ' + (index < 4 ? 0 : 100) + '%';
      el('stage-name').textContent = core.name;
      el('stage-tag').textContent = core.role + ' · 初始质量 ' + (core.mass + 25 * (save.upgrades.mass || 0));
    }
    el('core-index').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(ids.length).padStart(2, '0');
    menuBackdrop.setAccent(core.color);

    for (const button of el('core-options').children) {
      button.setAttribute('aria-pressed', String(button.dataset.core === save.core));
    }

    el('dossier-name').textContent = core.name;
    el('dossier-role').textContent = core.role;
    el('core-detail').textContent = core.detail;
    el('core-active').innerHTML = core.active
      ? '<span class="active-key-pill">SPACE</span><strong>' + core.active.name + '</strong><em>' + core.active.cd + 's</em><span>' + core.active.desc + '</span>'
      : '';
    el('starting-kit').innerHTML = core.starters.map(id => {
      const w = Catalog.weapons[id];
      return '<span class="kit-chip" style="--chip-color:' + w.color + '">' + glyph(id, w.color) + '<span>' + w.name + '</span></span>';
    }).join('');
    paintGlyphs(el('starting-kit'));

    const effMass = core.mass + 25 * (save.upgrades.mass || 0);
    const effPull = core.pull * (1 + .08 * (save.upgrades.horizon || 0));
    const metrics = [
      ['初始质量', String(effMass), Math.min(100, effMass / 2.2)],
      ['移动速度', Math.round(core.speed * 100) + '%', Math.min(100, core.speed / 1.35 * 100)],
      ['引力半径', Math.round(effPull * 100) + '%', Math.min(100, effPull / 1.75 * 100)],
      ['吸积盘速', Math.round(core.rotation * 100) + '%', Math.min(100, core.rotation / 1.4 * 100)]
    ];
    el('core-metrics').innerHTML = metrics.map(([label, val, pct]) =>
      '<div class="metric-item"><div class="metric-top"><span>' + label + '</span><b>' + val + '</b></div>' +
      '<div class="metric-track"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>'
    ).join('');

    renderFlightOptions();

    const badge = el('archive-badge');
    if (save.dm > 0) {
      badge.hidden = false;
      badge.textContent = canAffordArchive() ? save.dm + ' DM · 可强化' : save.dm + ' DM';
    } else {
      badge.hidden = true;
    }

    const isNewPlayer = !save.guideSeen && !save.bestTime && !save.riftRecord.bestTime && !save.endlessRecord.bestTime;
    el('guide-dot').hidden = !isNewPlayer;
  }

  Object.entries(Catalog.cores).forEach(([id, core], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'core-option'; b.dataset.core = id;
    b.style.setProperty('--accent', core.color);
    b.innerHTML = '<span class="core-orb-ring"><i class="core-art" aria-hidden="true" style="background-position:' + ((i % 4) * 100 / 3) + '% ' + (i < 4 ? 0 : 100) + '%"></i></span>' +
      '<strong>' + core.name + '</strong><small>' + core.role + '</small>';
    b.addEventListener('click', () => {
      if (save.core === id) return;
      save.core = id; persist(); audio.ui('tick'); menuState();
    });
    el('core-options').append(b);
  });
  menuState();

  function audioButtonState() {
    document.querySelectorAll('.sound-toggle').forEach(b => {
      b.classList.toggle('is-muted', save.muted);
      b.setAttribute('aria-pressed', String(!save.muted));
      b.setAttribute('aria-label', save.muted ? '开启战斗音效' : '关闭战斗音效');
      const label = b.querySelector('span');
      if (label) label.textContent = save.muted ? '音效关' : '音效';
    });
    document.querySelectorAll('.music-toggle').forEach(b => {
      b.classList.toggle('is-muted', save.musicMuted);
      b.setAttribute('aria-pressed', String(!save.musicMuted));
      b.setAttribute('aria-label', save.musicMuted ? '开启背景音乐' : '关闭背景音乐');
      const label = b.querySelector('span');
      if (label) label.textContent = save.musicMuted ? '音乐关' : '音乐';
    });
    audio.setMuted(save.muted, save.musicMuted);
    syncMusicState();
  }

  function toggleSound() {
    save.muted = !save.muted;
    audio.init();
    audioButtonState();
    if (!save.muted) audio.ui('tick');
    persist();
  }

  function toggleMusic() {
    save.musicMuted = !save.musicMuted;
    audio.init();
    audioButtonState();
    audio.ui('tick');
    persist();
  }

  function toggleMasterMute() {
    const anyOn = !save.muted || !save.musicMuted;
    save.muted = anyOn;
    save.musicMuted = anyOn;
    audio.init();
    audioButtonState();
    if (!anyOn) audio.ui('tick');
    persist();
  }

  document.querySelectorAll('.sound-toggle').forEach(b => b.addEventListener('click', toggleSound));
  document.querySelectorAll('.music-toggle').forEach(b => b.addEventListener('click', toggleMusic));
  audioButtonState();

  function dialogShow(kind, html) {
    keys.clear(); stick = null;
    syncMusicState();
    dialog.dataset.kind = kind;
    content.innerHTML = html;
    paintGlyphs(content);
    content.querySelectorAll('[data-sketch]').forEach(c => Space.weaponSketch(c, c.dataset.sketch, Catalog.weapons[c.dataset.sketch].color));
    content.querySelectorAll('[data-passive-sketch]').forEach(c => {
      const id = c.dataset.passiveSketch;
      const def = Catalog.passives[id] || Catalog.emergency[id];
      Space.passiveSketch(c, id, def.color);
    });
    content.querySelectorAll('[data-guide-diagram]').forEach(c => Space.guideDiagram(c, c.dataset.guideDiagram));
    if (!dialog.open) dialog.showModal();
    dialog.focus({ preventScroll: true });
  }
  function dialogClose() {
    if (dialog.open) {
      closingProgrammatically = true;
      dialog.close();
      closingProgrammatically = false;
    }
    delete dialog.dataset.kind;
  }

  function modalHeader(title, sub = '', badge = '', badgeClass = '') {
    return '<div class="modal-header"><div class="modal-title-group"><h2 id="dialog-title">' + title + '</h2>' +
      (sub ? '<p class="modal-sub">' + sub + '</p>' : '') + '</div>' +
      (badge ? '<span class="modal-badge ' + badgeClass + '">' + badge + '</span>' : '') + '</div>';
  }
  function action(name, label, primary = false) {
    return '<button type="button" class="' + (primary ? 'gold-button' : 'ghost') + '" data-action="' + name + '">' + label + '</button>';
  }

  const archiveBonus = {
    mass: r => '+' + (r * 25) + ' 质量',
    hull: r => '+' + (r * 25) + ' 完整度',
    horizon: r => '+' + (r * 8) + '% 半径',
    reroll: r => '+' + r + ' 次重骰'
  };

  function archive() {
    const record = recordFor(save.mode), mode = Catalog.modes[save.mode];
    const heroSub = mode.endless
      ? mode.name + ' · 10:00 后持续增压并轮番降临深渊首领'
      : mode.name + ' · 白矮星于 ' + timeText(mode.duration * .85) + ' 进入星域';
    const rows = Object.entries(Catalog.archive).map(([id, u]) => {
      const rank = save.upgrades[id], max = u.costs.length, cost = u.costs[rank];
      const available = cost !== undefined && save.dm >= cost;
      const nodes = Array.from({ length: max }, (_, idx) => '<i class="' + (idx < rank ? 'on' : '') + '"></i>').join('');
      const currentText = rank > 0 ? ' · 当前 ' + archiveBonus[id](rank) : '';
      return '<div class="shop-row"><div class="shop-info"><div class="shop-title-row"><strong>' + u.name +
        '</strong><span class="shop-nodes" aria-label="' + rank + ' / ' + max + '">' + nodes + '</span></div>' +
        '<p>' + u.description + currentText + '</p></div>' +
        '<button type="button" class="ghost shop-buy' + (available ? ' can-afford' : '') + '" data-buy="' + id + '" ' +
        (available ? '' : 'disabled') + ' aria-label="' + u.name + '，' + (cost === undefined ? '已满级' : cost + ' 暗物质') + '">' +
        (cost === undefined ? '已满级' : cost + ' DM') + '</button></div>';
    }).join('');

    dialogShow('archive',
      '<div class="archive-hero"><div><h2 id="dialog-title">奇点档案</h2>' +
      '<p class="modal-sub">' + heroSub + '</p></div>' +
      '<button type="button" class="close-btn" data-action="close" aria-label="关闭档案">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>' +
      '<div class="archive-body"><div class="stat-ledger">' +
      '<div class="ledger-col gold"><span>持有暗物质</span><b>' + save.dm + ' DM</b></div>' +
      '<div class="ledger-col"><span>' + mode.name + '最佳</span><b>' + (record.bestTime ? timeText(record.bestTime) : '--:--') + '</b></div>' +
      '<div class="ledger-col"><span>单局最高击破</span><b>' + record.bestKills + '</b></div></div>' +
      '<div class="shop-list">' + rows + '</div>' +
      '<p class="archive-note">每吞噬 100 质量获得 1 DM，每生存一分钟获得 2 DM，每击破一名首领获得 5 DM，悬赏另计。</p></div>');
  }
  el('archive-open').addEventListener('click', () => { audio.ui('open'); archive(); });

  let guideFromPause = false;
  function guideModal(fromPause = false) {
    guideFromPause = fromPause;
    if (!save.guideSeen) {
      save.guideSeen = true;
      persist();
      if (!run) el('guide-dot').hidden = true;
    }
    const cards = [
      {
        id: 'swallow', step: '01', title: '引力吞噬与质量', accent: '#f4b86a',
        body: '靠近金色碎岩与敌群，将其卷入引力圈绞碎吞噬。吞噬让核心变大、引力更强，但质量会随时间缓慢蒸发，需要持续进食。',
        tip: '金色碎岩可安全直吞 · 敌机撞到核心会扣除完整度'
      },
      {
        id: 'disk', step: '02', title: '星轨共鸣与主动技', accent: '#8cecff',
        body: '武器自动旋转开火，满级再抽可触发「终极进化」；凑齐指定武器与被动组合还会自动觉醒「星轨共鸣」获得质变特效。每种星核按空格均可施放专属主动技。',
        tip: '升级选卡支持按 R 重骰 · 留心卡片上的「✦ 激活共鸣」提示'
      },
      {
        id: 'collapse', step: '03', title: '六连吞引爆坍缩', accent: '#ffd98a',
        body: '在 3.2 秒间隔内连续吞噬 6 个目标，将蓄满并引爆「引力坍缩」：拉近周围敌群、造成范围重创并清除附近普通敌弹。',
        tip: '核心外圈充能弧满格即引爆，奇点狂潮期间仅需 3 连吞'
      },
      {
        id: 'events', step: '04', title: '奇观、悬赏与双首领', accent: '#74f0d0',
        body: '横向躲开「两翼夹击」红线；飞入青色信标追击运输舰赚暗物质；拾取紫金「引力奇观」获得超频/虹吸/狂潮强力增益；迎战双首领或挑战无尽深渊。',
        tip: '击破首领额外补充 1 次重骰 · 暗物质可在「奇点档案」永久强化'
      }
    ];
    const closeAct = fromPause ? 'back-pause' : 'close';
    const actionsHtml = fromPause
      ? action('back-pause', '返回暂停', true)
      : action('retry', '开始吞噬', true) + action('close', '返回主界面');
    dialogShow('guide',
      '<div class="dialog-pad">' +
      '<div class="guide-head"><div><h2 id="dialog-title">新手指南 · 玩法说明</h2>' +
      '<p class="modal-sub">掌握专属主动技、星轨共鸣与六连坍缩，穿越终末星潮</p></div>' +
      '<button type="button" class="close-btn" data-action="' + closeAct + '" aria-label="关闭说明">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>' +
      '<div class="guide-grid">' + cards.map(c =>
        '<article class="guide-card" style="--accent:' + c.accent + '">' +
        '<div class="guide-visual"><canvas data-guide-diagram="' + c.id + '" aria-hidden="true"></canvas></div>' +
        '<div class="guide-title-row"><strong>' + c.title + '</strong><span class="guide-step">' + c.step + '</span></div>' +
        '<p>' + c.body + '</p><span class="guide-tip">' + c.tip + '</span></article>'
      ).join('') + '</div>' +
      '<div class="guide-controls">' +
      '<span><b>WASD / 方向键</b> 移动</span>' +
      '<span><b>空格</b> 星核主动技</span>' +
      '<span><b>1–3 / R</b> 选卡 / 重骰</span>' +
      '<span><b>P / Esc</b> 暂停</span>' +
      '<span><b>M</b> 静音</span>' +
      '<span><b>触屏</b> 拖动战场移动</span>' +
      '</div>' +
      '<div class="dialog-actions">' + actionsHtml + '</div></div>');
  }
  el('guide-open').addEventListener('click', () => { audio.ui('open'); guideModal(false); });

  function slot(id, level, color, name, desc = '', evolved = false) {
    if (!id) return '<span class="slot empty" aria-hidden="true"></span>';
    const label = name + ' ' + (evolved ? '终极进化' : 'LV.' + level) + (desc ? ' — ' + desc : '');
    return '<span class="slot filled' + (evolved ? ' evolved' : '') + '" role="img" title="' + label + '" aria-label="' + label +
      '" style="--accent:' + color + '">' + glyph(id, color) + '<b>' + (evolved ? '★' : level) + '</b></span>';
  }

  function equipment() {
    const outer = run.outerUnlocked, key = run.level + '-' + outer + '-' + run.weapons.map(w => w.id + w.level + w.evolved).join(',');
    if (key === loadoutKey) return;
    loadoutKey = key;
    let html = '<div class="loadout-head"><span>吸积盘</span></div>';
    for (const ring of (outer ? [false, true] : [false])) {
      const mounted = run.weapons.filter(w => Boolean(Catalog.weapons[w.id].outer) === ring);
      html += '<div class="ring-row">' + (outer ? '<span class="ring-tag">' + (ring ? '外环' : '内环') + '</span>' : '') +
        '<div class="slot-row" aria-label="' + (ring ? '外环' : '内环') + '">';
      for (let i = 0; i < 6; i++) {
        const w = mounted.find(item => item.slot === i), def = w && Catalog.weapons[w.id];
        html += w ? slot(w.id, w.level, def.color, w.evolved ? def.evo : def.name, w.evolved ? def.evolved : def.description, w.evolved) : slot();
      }
      html += '</div></div>';
    }
    el('loadout').innerHTML = html;
    paintGlyphs(el('loadout'));

    const passiveList = Object.entries(run.passives);
    el('passives').innerHTML = passiveList.length ?
      '<div class="loadout-head"><span>被动强化</span></div><div class="slot-row">' +
      passiveList.map(([id, n]) => slot(id, n, Catalog.passives[id].color, Catalog.passives[id].name, Catalog.passives[id].description)).join('') +
      '</div>' : '';
    paintGlyphs(el('passives'));
  }

  function updateHud(force = false) {
    const tick = Math.floor(run.time * 15);
    if (!force && tick === hudTick) return;
    hudTick = tick;

    const hpFrac = Math.max(0, run.hp / run.maxHp);
    el('hp-value').textContent = Math.ceil(run.hp) + ' / ' + run.maxHp;
    el('hp-bar').style.transform = 'scaleX(' + hpFrac + ')';
    if (run.hp < prevHp - .01) {
      hpTrailHold = .24;
      const block = el('hp-block');
      block.classList.remove('is-hurt');
      void block.offsetWidth;
      block.classList.add('is-hurt');
      clearTimeout(hurtTimer);
      hurtTimer = setTimeout(() => block.classList.remove('is-hurt'), 240);
    }
    if (hpFrac > hpTrail) hpTrail = hpFrac;
    el('hp-trail').style.transform = 'scaleX(' + hpTrail + ')';
    el('hp-block').classList.toggle('is-critical', hpFrac < .3);
    prevHp = run.hp;

    const massInt = Math.floor(run.mass);
    const massEl = el('mass-value');
    massEl.textContent = massInt;
    if (massInt > prevMass + 2) {
      massEl.classList.add('pop');
      clearTimeout(massPopTimer);
      massPopTimer = setTimeout(() => massEl.classList.remove('pop'), 150);
    }
    prevMass = massInt;

    el('level-value').textContent = 'LV.' + run.level;
    const xpFrac = Math.min(1, run.xp / MAW.xpNeeded(run.level));
    el('xp-ring').setAttribute('stroke-dashoffset', (175.93 * (1 - xpFrac)).toFixed(2));

    el('run-time').textContent = timeText(run.time);
    const waveNum = 1 + Math.floor(run.waveTime / 60);
    el('wave').textContent = run.mode.endless
      ? run.mode.name + ' · 第 ' + String(waveNum).padStart(2, '0') + ' 潮'
      : run.mode.name + ' · 第 ' + String(Math.min(10, waveNum)).padStart(2, '0') + ' / 10 潮';
    const progress = run.mode.endless ? Math.min(1, run.time / 600) : run.time / run.mode.duration;
    el('flight-bar').style.transform = 'scaleX(' + progress + ')';
    document.querySelectorAll('.flight-track .milestone').forEach(m => {
      m.classList.toggle('passed', progress * 100 >= Number(m.dataset.mark));
    });

    const goal = run.chainGoal;
    const shownChain = Math.min(goal, run.chain);
    const chainLit = run.collapse ? goal : shownChain;
    el('chain').classList.toggle('active', Boolean(run.collapse));
    el('chain-count').textContent = run.collapse ? '引爆' : shownChain + '/' + goal;
    const cells = el('chain-cells').children;
    for (let i = 0; i < cells.length; i++) {
      cells[i].hidden = i >= goal;
      cells[i].classList.toggle('lit', i < chainLit);
    }
    el('chain-cells').style.gridTemplateColumns = 'repeat(' + goal + ', 1fr)';
    const chainRem = run.collapse ? 1 : (run.chain > 0 ? Math.max(0, (run.chainUntil - run.time) / MAW.CHAIN.window) : 0);
    el('chain-timer').style.transform = 'scaleX(' + chainRem + ')';

    // Active Overdrive / Siphon / Frenzy buff pills
    const buffs = run.activeBuff();
    el('buff-strip').innerHTML = buffs.map(b =>
      '<span class="buff-pill" style="--buff-color:' + b.color + '">' + b.name + ' <b>' + Math.max(.1, b.rem).toFixed(1) + 's</b></span>'
    ).join('');

    // Universal Active Skill Button for ALL 8 cores
    el('blink-action').hidden = false;
    const act = run.activeStatus();
    el('blink-action').disabled = act.remaining > 0 || run.phase !== 'running';
    el('blink-label').textContent = act.remaining ? act.name + ' ' + Math.max(.1, act.remaining).toFixed(1) + 's' : act.name;
    el('blink-cd').style.transform = 'scaleX(' + (act.remaining / act.max) + ')';

    el('kills-value').textContent = run.kills;

    const boss = run.enemies.find(e => e.type === 'dwarf') || run.enemies.find(e => e.boss);
    el('boss').hidden = !boss;
    if (boss) {
      const bFrac = Math.max(0, boss.hp / boss.maxHp);
      if (boss.id !== prevBossId) { prevBossId = boss.id; bossTrail = bFrac; bossTrailHold = 0; prevBossHp = boss.hp; }
      else if (boss.hp < prevBossHp - .5) bossTrailHold = .22;
      if (bFrac > bossTrail) bossTrail = bFrac;
      prevBossHp = boss.hp;
      el('boss-name').textContent = boss.type === 'knight' ? '脉冲骑士' : '白矮星';
      el('boss-hp-pct').textContent = Math.max(1, Math.ceil(bFrac * 100)) + '%';
      el('boss-bar').style.transform = 'scaleX(' + bFrac + ')';
      el('boss-trail').style.transform = 'scaleX(' + bossTrail + ')';
      let intent = '';
      if (boss.ringAim !== null || (boss.type === 'dwarf' && run.bossWaves.length)) intent = boss.type === 'dwarf' ? '新星冲击 · 穿过青色缺口' : '环形弹幕 · 错开射线';
      else if (boss.windup > 0) intent = boss.type === 'dwarf' ? '引力猛击 · 撤出红圈' : '冲锋锁定 · 横向规避';
      el('boss-intent').textContent = intent;
    } else {
      prevBossId = null;
    }

    const banner = el('banner'), alert = run.banner;
    const showBanner = Boolean(alert && run.time < alert.until);
    banner.hidden = !showBanner;
    if (showBanner) {
      const bKey = alert.title + '|' + alert.sub + '|' + alert.boss;
      if (bKey !== lastBannerKey) {
        lastBannerKey = bKey;
        banner.classList.toggle('dwarf', alert.boss === 'dwarf');
        el('banner-sub').textContent = alert.sub;
        el('banner-title').textContent = alert.title;
        banner.style.animation = 'none';
        void banner.offsetWidth;
        banner.style.animation = '';
      }
    } else {
      lastBannerKey = '';
    }

    const guide = el('guide'), bounty = run.breach;
    guide.classList.toggle('bounty', Boolean(bounty));
    guide.classList.toggle('surge', !bounty && Boolean(run.collapse));
    if (bounty) {
      const seconds = Math.max(1, Math.ceil(bounty.until - run.time));
      guide.textContent = (bounty.target ? '击破标记运输舰' : '飞入青色信标接悬赏') + ' · ' + bounty.bounty + ' DM · ' + seconds + 's';
    } else if (run.anomaly && !run.collapse) {
      const sec = Math.max(1, Math.ceil(run.anomaly.until - run.time));
      guide.textContent = '星域出现引力奇观 · 沿菱形箭头飞入获取强力增益 · ' + sec + 's';
    } else {
      const firstRun = !recordFor(run.modeId).bestTime;
      guide.textContent = run.collapse ? '引 力 坍 缩' :
        run.time < 7 ? (touch ? '拖动屏幕移动' : 'WASD / 方向键移动') + ' · 靠近金色碎岩卷入引力圈进食' :
        run.time < 13 && act.remaining === 0 ? (touch ? '轻触右下角发动「' + act.name + '」' : '按空格键发动星核主动技「' + act.name + '」') :
        run.time < 18 && !run.collapses ? '3.2 秒内连吞 6 个目标可引爆「引力坍缩」并清除附近敌弹' :
        firstRun && run.time < 24 && run.level === 1 ? '吸积盘武器会自动开火，靠近吸收金色微粒即可升级强化' : '';
    }
    equipment();
    syncMusicState();
  }

  function rankPips(current, max) {
    let html = '<span class="rank-pips" aria-hidden="true">';
    for (let i = 0; i < max; i++) {
      const cls = i < current ? 'filled' : i === current ? 'next' : '';
      html += '<i class="' + cls + '"></i>';
    }
    return html + '</span>';
  }

  function draft() {
    const cards = run.choices.map((card, i) => {
      const def = (card.kind === 'weapon' ? Catalog.weapons : card.kind === 'passive' ? Catalog.passives : Catalog.emergency)[card.id];
      let name = def.name, desc = def.description, tag = '应急补给', stat = '立即生效', pips = '', evolve = false;
      if (card.kind === 'weapon') {
        const w = run.weapons.find(item => item.id === card.id), n = w?.level || 0;
        const maxBase = def.damage.length - 1;
        evolve = n === maxBase;
        tag = (def.outer ? '外环' : '内环') + ' · ' + (evolve ? '终极进化' : n ? '升级' : '新武器');
        const unit = card.id === 'tether' ? '每秒伤害 ' : '伤害 ';
        stat = evolve ? '形态觉醒 · ' + unit + def.damage[n] : n ? unit + def.damage[n - 1] + ' → ' + def.damage[n] : unit + def.damage[0] + ' · LV.1';
        pips = evolve ? '' : rankPips(n, maxBase);
        if (evolve) { name = def.evo; desc = def.evolved; }
      } else if (card.kind === 'passive') {
        const n = run.passives[card.id] || 0;
        tag = '被动强化'; stat = 'LV.' + n + ' → LV.' + (n + 1);
        pips = rankPips(n, 5);
      }
      const syn = card.kind !== 'emergency' ? run.previewSynergy(card.id) : null;
      const synHtml = syn
        ? '<div class="card-synergy" style="--syn-color:' + syn.color + '">✦ 激活共鸣 · ' + syn.name + '<span>' + syn.description + '</span></div>'
        : '';
      const visual = card.kind === 'weapon'
        ? '<canvas class="weapon-sketch" data-sketch="' + card.id + '" aria-hidden="true"></canvas>'
        : '<canvas class="weapon-sketch" data-passive-sketch="' + card.id + '" aria-hidden="true"></canvas>';
      return '<button type="button" class="draft-card' + (evolve ? ' is-evolve' : '') + '" style="--accent:' + def.color + '" data-pick="' + i + '">' +
        '<div class="card-stage">' + visual + '<span class="card-key">' + (i + 1) + '</span></div>' +
        '<div class="card-meta"><span class="card-type">' + tag + '</span>' + pips + '</div>' +
        '<strong>' + name + '</strong><p>' + desc + '</p>' + synHtml +
        '<div class="card-foot"><span class="card-stat">' + stat + '</span></div></button>';
    }).join('');

    const innerCount = run.weapons.filter(w => !Catalog.weapons[w.id].outer).length;
    const outerCount = run.weapons.filter(w => Catalog.weapons[w.id].outer).length;
    const statusStrip =
      '<div class="draft-status-strip">' +
      '<span>核心完整度<b>' + Math.ceil(run.hp) + ' / ' + run.maxHp + '</b></span>' +
      '<span>当前质量<b>' + Math.floor(run.mass) + '</b></span>' +
      '<span>内环槽位<b>' + innerCount + ' / 6</b></span>' +
      '<span>外环槽位<b>' + (run.outerUnlocked ? outerCount + ' / 6' : '未解锁') + '</b></span>' +
      '<button type="button" class="reroll-btn" data-action="reroll"' + (run.canReroll() ? '' : ' disabled') +
      (run.rerolls > 0 && !run.canReroll() ? ' title="所有可用强化均已在当前卡池中"' : '') + '>' +
      (run.rerolls > 0 && !run.canReroll() ? '已全满' : '重骰 ' + (touch ? '' : '<kbd>R</kbd>') + ' <em>' + run.rerolls + '</em>') + '</button>' +
      '</div>';

    dialogShow('draft',
      '<div class="draft-stage">' +
      '<div class="draft-crest">' +
      '<div class="draft-crest-line"><i></i><h2 id="dialog-title">吸积强化</h2><i></i></div>' +
      '<div class="draft-crest-sub"><span class="draft-lv-pill">LV.' + run.level + '</span><span>' + (touch ? '轻触卡片装备或升级' : '按 1 / 2 / 3 选卡 · 按 R 重骰') + '</span></div>' +
      '</div>' +
      '<div class="draft-grid">' + cards + '</div>' +
      statusStrip + '</div>');
  }

  function pausePanel() {
    const s = run.stats();
    const weaponChips = run.weapons.map(w => {
      const def = Catalog.weapons[w.id];
      return '<span class="build-chip' + (w.evolved ? ' evolved' : '') + '" style="--chip-color:' + def.color + '">' +
        glyph(w.id, def.color) + '<span>' + (w.evolved ? def.evo : def.name) + '</span><em>' + (w.evolved ? '★' : 'LV.' + w.level) + '</em></span>';
    }).join('');
    const passiveChips = Object.entries(run.passives).map(([id, n]) => {
      const def = Catalog.passives[id];
      return '<span class="build-chip" style="--chip-color:' + def.color + '">' +
        glyph(id, def.color) + '<span>' + def.name + '</span><em>LV.' + n + '</em></span>';
    }).join('');
    const synChips = [...run.synergies].map(id => {
      const def = Catalog.synergies[id];
      return '<span class="synergy-chip" style="--syn-color:' + def.color + '" title="' + def.description + '">✦ ' + def.name + '</span>';
    }).join('');

    dialogShow('pause',
      '<div class="dialog-pad">' +
      modalHeader('已暂停', run.core.name + ' · ' + run.mode.name, timeText(run.time)) +
      '<div class="stat-ledger cols-4">' +
      '<div class="ledger-col gold"><span>质量</span><b>' + Math.floor(run.mass) + '</b></div>' +
      '<div class="ledger-col"><span>等级</span><b>LV.' + run.level + '</b></div>' +
      '<div class="ledger-col"><span>击破</span><b>' + run.kills + '</b></div>' +
      '<div class="ledger-col"><span>引力半径</span><b>' + Math.round(s.pull) + '</b></div>' +
      '</div>' +
      '<div class="pause-build"><span class="pause-build-label">当前构筑' + (run.synergies.size ? ' · 共鸣 ' + run.synergies.size : '') + '</span><div class="build-chips">' +
      weaponChips + passiveChips + synChips + '</div></div>' +
      '<div class="pause-switches">' +
      '<button type="button" class="toggle-switch" data-action="music" aria-pressed="' + (!save.musicMuted) + '"><span>背景音乐</span><i class="switch-track" aria-hidden="true"></i></button>' +
      '<button type="button" class="toggle-switch" data-action="sound" aria-pressed="' + (!save.muted) + '"><span>战斗音效</span><i class="switch-track" aria-hidden="true"></i></button>' +
      '<button type="button" class="toggle-switch" data-action="shake" aria-pressed="' + save.shake + '"><span>屏幕震动</span><i class="switch-track" aria-hidden="true"></i></button>' +
      '</div>' +
      '<div class="dialog-actions">' + action('resume', '继续战斗', true) + action('guide', '玩法说明') + action('retire', '结束本局') + '</div></div>');
  }

  let newTimeRecord = false, newKillsRecord = false;
  function settle() {
    const record = recordFor(run.modeId);
    const earned = run.reward();
    if (!banked) {
      const elapsed = Math.floor(run.time);
      newTimeRecord = elapsed > 0 && elapsed > record.bestTime;
      newKillsRecord = run.kills > 0 && run.kills > record.bestKills;
      save.dm += earned;
      record.bestTime = Math.max(record.bestTime, elapsed);
      record.bestKills = Math.max(record.bestKills, run.kills);
      record.bestLevel = Math.max(record.bestLevel, run.level);
      banked = true; persist();
    }

    const cells = [
      ['生存时间', timeText(run.time), newTimeRecord],
      ['击破数量', run.kills, newKillsRecord],
      ['吞噬质量', Math.floor(run.consumed), false],
      ['最终等级', 'LV.' + run.level, false],
      ['引力坍缩', run.collapses, false],
      ['击破首领', run.mode.endless ? String(run.bossKills) : run.bossKills + ' / 2', false],
      ['星轨共鸣', run.synergies.size + ' / ' + Object.keys(Catalog.synergies).length, false],
      ['最高瞬灭', run.bestVolley, false]
    ];

    const title = run.phase === 'won' ? '穿越终末星潮' : run.phase === 'retired' ? '航行已结束' : '核心已坍缩';
    const badge = run.phase === 'won' ? '生存达成' : run.phase === 'retired' ? '主动撤离' : '任务终结';
    const badgeCls = run.phase === 'won' ? 'result-win' : run.phase === 'retired' ? 'result-retired' : 'result-lost';
    const massDM = Math.floor(run.consumed / 100), timeDM = 2 * Math.floor(run.time / 60), bossDM = 5 * run.bossKills;

    dialogShow('result',
      '<div class="dialog-pad">' +
      modalHeader(title, run.core.name + ' · ' + run.mode.name, badge, badgeCls) +
      '<div class="results-grid">' +
      cells.map(([k, v, rec]) => '<div class="result-cell"><span>' + k + (rec ? '<em class="record-flag">新纪录</em>' : '') + '</span><b>' + v + '</b></div>').join('') +
      '</div>' +
      '<div class="reward-panel"><div class="reward-total"><span>本局收获暗物质</span><strong>+' + earned + ' DM</strong></div>' +
      '<div class="reward-breakdown"><span>吞噬 +' + massDM + '</span><span>时长 +' + timeDM + '</span><span>首领 +' + bossDM + '</span>' +
      (run.bountyDM ? '<span>悬赏 +' + run.bountyDM + '</span>' : '') + '<span>当前持有 ' + save.dm + ' DM</span></div></div>' +
      '<div class="dialog-actions">' +
      action('retry', '再次吞噬', true) +
      action('archive', canAffordArchive() ? '奇点档案 · 可强化' : '奇点档案') +
      action('menu', '返回主界面') + '</div></div>');
  }

  function clearFrame() { if (frameId) cancelAnimationFrame(frameId); frameId = 0; lastStamp = 0; accum = 0; hitstop = 0; }
  function schedule() { clearFrame(); frameId = requestAnimationFrame(frame); }

  function frame(stamp) {
    frameId = 0;
    if (!run || run.phase !== 'running') return;
    const realDt = lastStamp ? Math.min(.10, (stamp - lastStamp) / 1000) : 0;
    lastStamp = stamp;

    // Tactile micro-hitstop on seismic hits (Collapse boom, Boss/Elite kill, heavy multi-kill, hurt)
    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - realDt);
      scene.stepFx(realDt * .38);
      // Smoothly step JS-driven damage trails so passive HP regen never stalls drain
    const curHpFrac = Math.max(0, run.hp / run.maxHp);
    if (hpTrail > curHpFrac) {
      if (hpTrailHold > 0) hpTrailHold = Math.max(0, hpTrailHold - realDt);
      else hpTrail = Math.max(curHpFrac, hpTrail - Math.max(.18, (hpTrail - curHpFrac) * 4.5) * realDt);
      el('hp-trail').style.transform = 'scaleX(' + hpTrail + ')';
    }
    const activeBoss = run.enemies.find(e => e.type === 'dwarf') || run.enemies.find(e => e.boss);
    if (activeBoss) {
      const bFrac = Math.max(0, activeBoss.hp / activeBoss.maxHp);
      if (bossTrail > bFrac) {
        if (bossTrailHold > 0) bossTrailHold = Math.max(0, bossTrailHold - realDt);
        else bossTrail = Math.max(bFrac, bossTrail - Math.max(.18, (bossTrail - bFrac) * 4.5) * realDt);
        el('boss-trail').style.transform = 'scaleX(' + bossTrail + ')';
      }
    }

    scene.draw(run, stick, save.shake);
      frameId = requestAnimationFrame(frame);
      return;
    }

    accum += realDt;
    const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (stick?.mx || 0);
    const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + (stick?.my || 0);

    let hitCount = 0, maxDmg = 0, killCount = 0, eliteKill = false, bossKill = false, collapseBoom = false, hurt = false;
    while (accum >= fixed && run.phase === 'running') {
      run.step(fixed, mx, my);
      const j = scene.sync(run, fixed);
      hitCount += j.hits;
      if (j.maxDmg > maxDmg) maxDmg = j.maxDmg;
      killCount += j.kills;
      if (j.eliteKill) eliteKill = true;
      if (j.bossKill) bossKill = true;
      if (j.collapseBoom) collapseBoom = true;
      if (j.hurt) hurt = true;
      accum -= fixed;
    }

    for (const event of run.sounds) audio.sfx(event, { chain: run.chain });
    run.sounds.length = 0;
    if (hitCount > 0) audio.sfx('hit', { dmg: maxDmg });
    if (killCount > 0 && !bossKill) audio.sfx('kill', { elite: eliteKill });

    if (!reduced) {
      if (bossKill) hitstop = Math.max(hitstop, .085);
      else if (collapseBoom) hitstop = Math.max(hitstop, .055);
      else if (eliteKill) hitstop = Math.max(hitstop, .042);
      else if (killCount >= 6) hitstop = Math.max(hitstop, .038);
      else if (hurt) hitstop = Math.max(hitstop, .034);
    }

    // Smoothly step JS-driven damage trails so passive HP regen never stalls drain
    const curHpFrac = Math.max(0, run.hp / run.maxHp);
    if (hpTrail > curHpFrac) {
      if (hpTrailHold > 0) hpTrailHold = Math.max(0, hpTrailHold - realDt);
      else hpTrail = Math.max(curHpFrac, hpTrail - Math.max(.18, (hpTrail - curHpFrac) * 4.5) * realDt);
      el('hp-trail').style.transform = 'scaleX(' + hpTrail + ')';
    }
    const activeBoss = run.enemies.find(e => e.type === 'dwarf') || run.enemies.find(e => e.boss);
    if (activeBoss) {
      const bFrac = Math.max(0, activeBoss.hp / activeBoss.maxHp);
      if (bossTrail > bFrac) {
        if (bossTrailHold > 0) bossTrailHold = Math.max(0, bossTrailHold - realDt);
        else bossTrail = Math.max(bFrac, bossTrail - Math.max(.18, (bossTrail - bFrac) * 4.5) * realDt);
        el('boss-trail').style.transform = 'scaleX(' + bossTrail + ')';
      }
    }

    scene.draw(run, stick, save.shake);
    updateHud(run.phase !== 'running');
    if (run.phase === 'running') frameId = requestAnimationFrame(frame);
    else if (run.phase === 'draft') draft();
    else settle();
  }

  function start() {
    dialogClose(); menuBackdrop.stop();
    audio.init();
    audio.ui('launch');
    document.body.dataset.view = 'game'; hud.hidden = false;
    run = new MAW.Run(save.core, { ...save.upgrades }, Math.random, save.mode);
    banked = false; newTimeRecord = false; newKillsRecord = false;
    keys.clear(); stick = null; hudTick = -1; loadoutKey = ''; hitstop = 0;
    prevHp = run.hp; hpTrail = 1; hpTrailHold = 0; prevMass = Math.floor(run.mass);
    bossTrail = 1; bossTrailHold = 0; prevBossHp = 0; prevBossId = null; lastBannerKey = '';
    hud.style.setProperty('--core-color', run.core.color);
    const coreIdx = Object.keys(Catalog.cores).indexOf(run.coreId);
    el('hud-core-art').style.backgroundPosition = ((coreIdx % 4) * 100 / 3) + '% ' + (coreIdx < 4 ? 0 : 100) + '%';
    if (!scene) scene = new Space.Scene(field); else { scene.resize(); scene.resetCamera(); }
    scene.prevHp = run.hp;
    scene.prevKills = 0;
    updateHud(true); scene.draw(run, null, false); schedule();
  }

  function menu(openArchiveAfter = false) {
    clearFrame(); dialogClose();
    run = null; hud.hidden = true; document.body.dataset.view = 'menu';
    syncMusicState();
    menuState(); menuBackdrop.resize(); menuBackdrop.start();
    if (openArchiveAfter) archive();
  }

  function pause() {
    if (run?.phase !== 'running') return;
    run.phase = 'paused'; clearFrame(); pausePanel();
  }

  function resume() {
    if (run?.phase !== 'paused') return;
    audio.init(); dialogClose(); run.phase = 'running'; syncMusicState(); schedule();
  }

  function pick(index) {
    if (!run?.choose(index)) return;
    audio.ui('pick');
    for (const event of run.sounds) audio.sfx(event, { chain: run.chain });
    run.sounds.length = 0;
    loadoutKey = ''; updateHud(true);
    if (run.phase === 'draft') draft(); else { dialogClose(); syncMusicState(); schedule(); }
  }

  function reroll() {
    if (!run?.rerollDraft()) return;
    for (const event of run.sounds) audio.sfx(event, { chain: run.chain });
    run.sounds.length = 0;
    draft();
  }

  el('start').addEventListener('click', start);
  el('pause').addEventListener('click', pause);
  function activateSkill() {
    const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (stick?.mx || 0);
    const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + (stick?.my || 0);
    const fired = (mx || my) ? run?.triggerActive(mx, my) : run?.triggerActive();
    if (!fired) return;
    for (const event of run.sounds) audio.sfx(event, { chain: run.chain });
    run.sounds.length = 0;
    updateHud(true);
  }
  el('blink-action').addEventListener('click', activateSkill);
  el('blink-action').addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') { event.preventDefault(); activateSkill(); }
  });

  content.addEventListener('click', event => {
    const b = event.target.closest('button'); if (!b) return;
    if (b.dataset.pick !== undefined) { pick(Number(b.dataset.pick)); return; }
    if (b.dataset.buy) {
      const id = b.dataset.buy, cost = Catalog.archive[id].costs[save.upgrades[id]];
      if (cost !== undefined && save.dm >= cost) {
        save.dm -= cost; save.upgrades[id]++; persist(); audio.ui('buy'); archive(); menuState();
      }
      return;
    }
    switch (b.dataset.action) {
      case 'close': dialogClose(); break;
      case 'retry': start(); break;
      case 'menu': menu(false); break;
      case 'archive': menu(true); break;
      case 'resume': resume(); break;
      case 'reroll': reroll(); break;
      case 'guide': audio.ui('open'); guideModal(true); break;
      case 'back-pause': audio.ui('tick'); pausePanel(); break;
      case 'retire': run.phase = 'retired'; settle(); break;
      case 'shake': save.shake = !save.shake; persist(); audio.ui('tick'); pausePanel(); break;
      case 'sound': toggleSound(); pausePanel(); break;
      case 'music': toggleMusic(); pausePanel(); break;
    }
  });

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (dialog.dataset.kind === 'pause') resume();
    else if (dialog.dataset.kind === 'archive') dialogClose();
    else if (dialog.dataset.kind === 'guide') guideFromPause ? pausePanel() : dialogClose();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    if (dialog.dataset.kind === 'archive') dialogClose();
    else if (dialog.dataset.kind === 'pause') resume();
    else if (dialog.dataset.kind === 'guide') guideFromPause ? pausePanel() : dialogClose();
  });
  // Protect against Chromium CloseWatcher force-closing modal on rapid double-Escape
  dialog.addEventListener('close', () => {
    if (closingProgrammatically) return;
    if (run?.phase === 'draft') {
      requestAnimationFrame(() => { if (run?.phase === 'draft' && !dialog.open) draft(); });
    } else if (run?.phase === 'paused') {
      resume();
    } else if (run && (run.phase === 'won' || run.phase === 'lost' || run.phase === 'retired')) {
      requestAnimationFrame(() => { if (run && !dialog.open) settle(); });
    } else {
      delete dialog.dataset.kind;
    }
  });

  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const code = event.code;
    if (!run && !dialog.open && event.target.closest('[data-core]') && code.startsWith('Arrow')) {
      const list = [...el('core-options').children], offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[code];
      if (offset) {
        event.preventDefault();
        const next = list[(list.indexOf(event.target.closest('button')) + offset + list.length) % list.length];
        next.click(); next.focus({ preventScroll: true }); return;
      }
    }
    if (movement.has(code) && run?.phase === 'running') { event.preventDefault(); keys.add(code); return; }
    if (event.repeat) return;
    if (code === 'Space' && run?.phase === 'running') { event.preventDefault(); activateSkill(); return; }
    if (code === 'KeyM') { event.preventDefault(); toggleMasterMute(); if (dialog.dataset.kind === 'pause') pausePanel(); return; }
    if ((code === 'KeyP' || code === 'Escape') && run?.phase === 'running') { event.preventDefault(); pause(); return; }
    if (code === 'KeyP' && run?.phase === 'paused') { event.preventDefault(); resume(); return; }
    if (run?.phase === 'draft' && code === 'KeyR') { event.preventDefault(); reroll(); return; }
    if (run?.phase === 'draft' && /^(Digit|Numpad)[1-3]$/.test(code)) { event.preventDefault(); pick(Number(code.slice(-1)) - 1); }
    if (code === 'Enter' && !run && !dialog.open && (!event.target.closest('button') || event.target.closest('[aria-pressed="true"][data-core],[aria-pressed="true"][data-mode]'))) {
      event.preventDefault(); start();
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); stick = null; });
  document.addEventListener('visibilitychange', () => {
    audio.setSuspended(document.hidden);
    if (document.hidden) pause();
  });
  window.addEventListener('resize', () => {
    menuBackdrop.resize();
    if (scene && run) { scene.resize(); scene.draw(run, stick, false); }
  });
  field.addEventListener('pointerdown', event => {
    if (run?.phase !== 'running' || stick || event.button !== 0) return;
    stick = { id: event.pointerId, x: event.clientX, y: event.clientY, mx: 0, my: 0 };
    field.setPointerCapture(event.pointerId);
  });
  field.addEventListener('pointermove', event => {
    if (!stick || stick.id !== event.pointerId) return;
    const dx = event.clientX - stick.x, dy = event.clientY - stick.y, den = Math.max(35, Math.hypot(dx, dy));
    stick.mx = dx / den; stick.my = dy / den;
  });
  function release(event) { if (stick?.id === event.pointerId) stick = null; }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) field.addEventListener(type, release);
})();
