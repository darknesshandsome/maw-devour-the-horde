(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const tr = (key, vars) => I18n.t(key, vars);
  const field = el('field'), hud = el('hud'), dialog = el('dialog'), content = el('dialog-content');
  const keys = new Set(), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches, fixed = 1 / 60, saveKey = 'maw.singularity.v1';
  const links = {
    itch: 'https://darknesshandsome.itch.io/maw-devour-the-horde',
    source: 'https://github.com/darknesshandsome/maw-devour-the-horde'
  };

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
      lang: raw.lang === 'en' ? 'en' : 'zh',
      muted: raw.muted === true,
      musicMuted: raw.musicMuted === true,
      guideSeen: raw.guideSeen === true,
      shake: typeof raw.shake === 'boolean' ? raw.shake : !reduced
    };
  }
  const save = loadSave();
  I18n.setLang(save.lang);
  const recordFor = mode => mode === 'rift' ? save.riftRecord : mode === 'endless' ? save.endlessRecord : save;
  function persist() { try { localStorage.setItem(saveKey, JSON.stringify(save)); } catch { /* The run still works in memory. */ } }

  function canAffordArchive() {
    return Object.entries(Catalog.archive).some(([id, u]) => {
      const cost = u.costs[save.upgrades[id]];
      return cost !== undefined && save.dm >= cost;
    });
  }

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

  function renderKeyboardHints() {
    el('keyboard-hints').innerHTML =
      '<span><b>' + tr('hintMoveKey') + '</b> ' + tr('hintMove') + '</span>' +
      '<span><b>' + tr('hintActiveKey') + '</b> ' + tr('hintActive') + '</span>' +
      '<span><b>' + tr('hintDraftKey') + '</b> ' + tr('hintDraft') + '</span>' +
      '<span><b>' + tr('hintPauseKey') + '</b> ' + tr('hintPause') + '</span>' +
      '<span><b>' + tr('hintMuteKey') + '</b> ' + tr('hintMute') + '</span>';
  }

  function applyStaticI18n() {
    document.documentElement.lang = tr('htmlLang');
    document.body.dataset.lang = save.lang;
    document.title = tr('pageTitle');
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', tr('pageDesc'));
    field.setAttribute('aria-label', tr('canvasLabel'));
    hud.setAttribute('aria-label', tr('ariaHud'));
    el('flight-options').setAttribute('aria-label', tr('ariaFlight'));
    el('loadout').setAttribute('aria-label', tr('ariaLoadout'));
    el('passives').setAttribute('aria-label', tr('ariaPassives'));
    el('chain').setAttribute('aria-label', tr('ariaChain'));
    el('pause').setAttribute('aria-label', tr('ariaPause'));
    el('lang-switch').setAttribute('aria-label', tr('ariaLang'));
    el('ms-knight').title = tr('milestoneKnight');
    el('ms-outer').title = tr('milestoneOuter');
    el('ms-dwarf').title = tr('milestoneDwarf');
    el('about-open').textContent = tr('buildTag', { v: Catalog.version });
    el('about-open').title = tr('ariaAbout');
    document.querySelectorAll('[data-i18n]').forEach(node => {
      node.textContent = tr(node.dataset.i18n);
    });
    document.querySelectorAll('#lang-switch .lang-btn').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === save.lang));
    });
    renderKeyboardHints();
    audioButtonState();
  }

  function setLanguage(next) {
    const clean = next === 'en' ? 'en' : 'zh';
    if (save.lang === clean) return;
    save.lang = clean;
    I18n.setLang(clean);
    persist();
    audio.ui('tick');
    applyStaticI18n();
    renderCoreOptions();
    menuState();
    if (run) {
      loadoutKey = '';
      lastBannerKey = '';
      updateHud(true);
    }
    if (dialog.open) {
      const kind = dialog.dataset.kind;
      if (kind === 'pause') pausePanel();
      else if (kind === 'archive') archive();
      else if (kind === 'guide') guideModal(guideFromPause);
      else if (kind === 'about') aboutModal();
      else if (kind === 'draft') draft();
      else if (kind === 'result') settle();
    }
  }

  el('lang-switch').addEventListener('click', event => {
    const btn = event.target.closest('[data-lang]');
    if (btn) setLanguage(btn.dataset.lang);
  });

  function renderFlightOptions() {
    const container = el('flight-options');
    container.innerHTML = '';
    for (const [id, mode] of Object.entries(Catalog.modes)) {
      const rec = recordFor(id), mt = I18n.mode(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'flight-btn';
      b.dataset.mode = id;
      b.setAttribute('aria-pressed', String(id === save.mode));
      b.innerHTML =
        '<div class="flight-top"><strong>' + mt.name + '</strong><b>' + (mode.endless ? '∞' : timeText(mode.duration)) + '</b></div>' +
        '<div class="flight-meta"><span>' + mt.sub + '</span><span class="flight-best">' +
        (rec.bestTime ? tr('bestPrefix', { t: timeText(rec.bestTime) }) : tr('noRecord')) + '</span></div>';
      b.addEventListener('click', () => {
        if (save.mode === id) return;
        save.mode = id; persist(); audio.ui('tick'); menuState();
      });
      container.append(b);
    }
  }

  function renderCoreOptions() {
    const container = el('core-options');
    container.innerHTML = '';
    Object.entries(Catalog.cores).forEach(([id, core], i) => {
      const ct = I18n.core(id);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'core-option'; b.dataset.core = id;
      b.style.setProperty('--accent', core.color);
      b.setAttribute('aria-pressed', String(id === save.core));
      b.title = ct.name + ' · ' + ct.role;
      b.innerHTML =
        '<i class="core-art" aria-hidden="true" style="background-position:' + ((i % 4) * 100 / 3) + '% ' + (i < 4 ? 0 : 100) + '%"></i>' +
        '<strong>' + ct.name + '</strong>';
      b.addEventListener('click', () => {
        if (save.core === id) return;
        save.core = id; persist(); audio.ui('tick'); menuState();
      });
      container.append(b);
    });
  }

  function menuState() {
    const core = Catalog.cores[save.core], ct = I18n.core(save.core);
    const index = Object.keys(Catalog.cores).indexOf(save.core);
    const shell = el('menu-shell');
    const effMass = core.mass + 25 * (save.upgrades.mass || 0);
    shell.dataset.core = save.core;
    shell.dataset.preview = String(save.core !== 'singularity');
    shell.style.setProperty('--active-accent', core.color);
    if (save.core !== 'singularity') {
      el('stage-star').style.backgroundPosition = ((index % 4) * 100 / 3) + '% ' + (index < 4 ? 0 : 100) + '%';
    }
    menuBackdrop.setAccent(core.color);

    for (const button of el('core-options').children) {
      button.setAttribute('aria-pressed', String(button.dataset.core === save.core));
    }

    el('dossier-name').textContent = ct.name;
    el('dossier-role').textContent = ct.role;
    el('core-detail').textContent = ct.detail;
    el('core-active').innerHTML = core.active
      ? '<div class="active-head"><strong>' + ct.activeName + '</strong><span>' +
        (touch ? '' : tr('hintActiveKey') + ' · ') + tr('activeCooldown', { n: core.active.cd }) + '</span></div><p>' + ct.activeDesc + '</p>'
      : '';
    el('starting-kit').innerHTML = core.starters.map(id => {
      const w = Catalog.weapons[id], wt = I18n.weapon(id);
      return '<span class="kit-chip" style="--chip-color:' + w.color + '">' + glyph(id, w.color) + '<span>' + wt.name + '</span></span>';
    }).join('');
    paintGlyphs(el('starting-kit'));

    const effPull = core.pull * (1 + .08 * (save.upgrades.horizon || 0));
    const metrics = [
      [tr('metricMass'), String(effMass), Math.min(1, effMass / 220)],
      [tr('metricSpeed'), Math.round(core.speed * 100) + '%', Math.min(1, core.speed / 1.35)],
      [tr('metricPull'), Math.round(effPull * 100) + '%', Math.min(1, effPull / 1.75)],
      [tr('metricRpm'), Math.round(core.rotation * 100) + '%', Math.min(1, core.rotation / 1.4)]
    ];
    const metricsEl = el('core-metrics');
    if (metricsEl.children.length !== metrics.length) {
      metricsEl.innerHTML = metrics.map(() => '<div class="metric-item"><span></span><b></b><i class="metric-bar" aria-hidden="true"></i></div>').join('');
    }
    metrics.forEach(([label, val, frac], k) => {
      const [name, value, bar] = metricsEl.children[k].children;
      name.textContent = label;
      value.textContent = val;
      bar.style.setProperty('--fill', frac.toFixed(3));
    });

    renderFlightOptions();

    const badge = el('archive-badge');
    if (save.dm > 0) {
      badge.hidden = false;
      badge.textContent = canAffordArchive() ? tr('archiveUpgradeReady', { n: save.dm }) : tr('archiveDm', { n: save.dm });
    } else {
      badge.hidden = true;
    }

    const isNewPlayer = !save.guideSeen && !save.bestTime && !save.riftRecord.bestTime && !save.endlessRecord.bestTime;
    el('guide-dot').hidden = !isNewPlayer;
  }

  function audioButtonState() {
    document.querySelectorAll('.sound-toggle').forEach(b => {
      b.classList.toggle('is-muted', save.muted);
      b.setAttribute('aria-pressed', String(!save.muted));
      b.setAttribute('aria-label', save.muted ? tr('ariaSfxOn') : tr('ariaSfxOff'));
      const label = b.querySelector('span');
      if (label) label.textContent = save.muted ? tr('btnSfxOff') : tr('btnSfx');
    });
    document.querySelectorAll('.music-toggle').forEach(b => {
      b.classList.toggle('is-muted', save.musicMuted);
      b.setAttribute('aria-pressed', String(!save.musicMuted));
      b.setAttribute('aria-label', save.musicMuted ? tr('ariaMusicOn') : tr('ariaMusicOff'));
      const label = b.querySelector('span');
      if (label) label.textContent = save.musicMuted ? tr('btnMusicOff') : tr('btnMusic');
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
  renderCoreOptions();
  applyStaticI18n();
  menuState();

  function clearInput() {
    keys.clear(); stick = null;
    if (run) run.bufferedBlink = null;
  }

  function dialogShow(kind, html) {
    clearInput();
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
    return '<button type="button" class="' + (primary ? 'primary-btn' : 'ghost') + '" data-action="' + name + '">' + label + '</button>';
  }
  function closeButton(name, label) {
    return '<button type="button" class="close-btn" data-action="' + name + '" aria-label="' + label + '">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>';
  }

  function archive() {
    const record = recordFor(save.mode), mode = Catalog.modes[save.mode], mt = I18n.mode(save.mode);
    const heroSub = mode.endless
      ? tr('archiveSubEndless', { mode: mt.name })
      : tr('archiveSubFinite', { mode: mt.name, t: timeText(mode.duration * .85) });
    const rows = Object.entries(Catalog.archive).map(([id, u]) => {
      const ut = I18n.archive(id);
      const rank = save.upgrades[id], max = u.costs.length, cost = u.costs[rank];
      const available = cost !== undefined && save.dm >= cost;
      const nodes = Array.from({ length: max }, (_, idx) => '<i class="' + (idx < rank ? 'on' : '') + '"></i>').join('');
      const currentText = rank > 0 ? tr('archiveCurrent', { v: ut.bonus(rank) }) : '';
      return '<div class="shop-row"><div class="shop-info"><div class="shop-title-row"><strong>' + ut.name +
        '</strong><span class="shop-nodes" aria-label="' + rank + ' / ' + max + '">' + nodes + '</span></div>' +
        '<p>' + ut.description + currentText + '</p></div>' +
        '<button type="button" class="ghost shop-buy' + (available ? ' can-afford' : '') + '" data-buy="' + id + '" ' +
        (available ? '' : 'disabled') + ' aria-label="' + ut.name + ' · ' + (cost === undefined ? tr('archiveMaxed') : cost + ' DM') + '">' +
        (cost === undefined ? tr('archiveMaxed') : cost + ' DM') + '</button></div>';
    }).join('');

    dialogShow('archive',
      '<div class="archive-hero"><div><h2 id="dialog-title">' + tr('archiveTitle') + '</h2>' +
      '<p class="modal-sub">' + heroSub + '</p></div>' +
      closeButton('close', tr('ariaCloseArchive')) + '</div>' +
      '<div class="archive-body"><div class="stat-ledger">' +
      '<div class="ledger-col gold"><span>' + tr('archiveHeld') + '</span><b>' + save.dm + ' DM</b></div>' +
      '<div class="ledger-col"><span>' + tr('archiveBest', { mode: mt.name }) + '</span><b>' + (record.bestTime ? timeText(record.bestTime) : '--:--') + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('archiveBestKills') + '</span><b>' + record.bestKills + '</b></div></div>' +
      '<div class="shop-list">' + rows + '</div>' +
      '<p class="archive-note">' + tr('archiveNote') + '</p></div>');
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
    const cards = I18n.t('guideCards');
    const closeAct = fromPause ? 'back-pause' : 'close';
    const actionsHtml = fromPause
      ? action('back-pause', tr('btnBackPause'), true)
      : action('retry', tr('launch'), true) + action('close', tr('btnBackMenu'));
    dialogShow('guide',
      '<div class="dialog-pad">' +
      '<div class="guide-head"><div><h2 id="dialog-title">' + tr('guideTitle') + '</h2>' +
      '<p class="modal-sub">' + tr('guideSub') + '</p></div>' +
      closeButton(closeAct, tr('ariaCloseGuide')) + '</div>' +
      '<div class="guide-grid">' + cards.map(c =>
        '<article class="guide-card" style="--accent:' + c.accent + '">' +
        '<div class="guide-visual"><canvas data-guide-diagram="' + c.id + '" aria-hidden="true"></canvas></div>' +
        '<div class="guide-title-row"><strong>' + c.title + '</strong><span class="guide-step">' + c.step + '</span></div>' +
        '<p>' + c.body + '</p><span class="guide-tip">' + c.tip + '</span></article>'
      ).join('') + '</div>' +
      '<div class="guide-controls">' +
      '<span><b>' + tr('hintMoveKey') + '</b> ' + tr('guideCtrlMove') + '</span>' +
      '<span><b>' + tr('hintActiveKey') + '</b> ' + tr('guideCtrlActive') + '</span>' +
      '<span><b>' + tr('hintDraftKey') + '</b> ' + tr('guideCtrlDraft') + '</span>' +
      '<span><b>P / Esc</b> ' + tr('guideCtrlPause') + '</span>' +
      '<span><b>M</b> ' + tr('guideCtrlMute') + '</span>' +
      '<span><b>' + tr('guideCtrlTouchKey') + '</b> ' + tr('guideCtrlTouch') + '</span>' +
      '</div>' +
      '<div class="dialog-actions">' + actionsHtml + '</div></div>');
  }
  el('guide-open').addEventListener('click', () => { audio.ui('open'); guideModal(false); });

  function aboutModal() {
    const count = group => Object.keys(Catalog[group]).length;
    const row = (label, text) => '<div><dt>' + label + '</dt><dd>' + text + '</dd></div>';
    const link = (href, label, primary) =>
      '<a class="' + (primary ? 'primary-btn' : 'ghost') + '" href="' + href + '" target="_blank" rel="noopener">' + label + '</a>';
    dialogShow('about',
      '<div class="dialog-pad">' +
      '<div class="modal-header"><div class="modal-title-group"><h2 id="dialog-title">' + tr('aboutTitle') + '</h2>' +
      '<p class="modal-sub">' + tr('aboutVersion', { v: Catalog.version }) + '</p></div>' +
      closeButton('close', tr('ariaClose')) + '</div>' +
      '<p class="about-lead">' + tr('aboutLead') + '</p>' +
      '<dl class="about-list">' +
      row(tr('aboutScope'), tr('aboutScopeText', {
        cores: count('cores'), modes: count('modes'), weapons: count('weapons'),
        passives: count('passives'), synergies: count('synergies')
      })) +
      row(tr('aboutSave'), tr('aboutSaveText')) +
      row(tr('aboutDesign'), 'darknesshandsome') +
      row(tr('aboutArt'), tr('aboutArtText')) +
      row(tr('aboutAudio'), tr('aboutAudioText')) +
      '</dl>' +
      '<div class="dialog-actions">' + link(links.itch, tr('aboutFeedback'), true) + link(links.source, tr('aboutSource')) + '</div></div>');
  }
  el('about-open').addEventListener('click', () => { audio.ui('open'); aboutModal(); });

  function slot(id, level, color, name, desc = '', evolved = false) {
    if (!id) return '<span class="slot empty" aria-hidden="true"></span>';
    const label = name + ' ' + (evolved ? tr('slotEvolved') : 'LV.' + level) + (desc ? ' — ' + desc : '');
    return '<span class="slot filled' + (evolved ? ' evolved' : '') + '" role="img" title="' + label + '" aria-label="' + label +
      '" style="--accent:' + color + '">' + glyph(id, color) + '<b>' + (evolved ? '★' : level) + '</b></span>';
  }

  function equipment() {
    const outer = run.outerUnlocked, key = save.lang + '-' + run.level + '-' + outer + '-' + run.weapons.map(w => w.id + w.level + w.evolved).join(',');
    if (key === loadoutKey) return;
    loadoutKey = key;
    let html = '<div class="loadout-head"><span>' + tr('hudDisk') + '</span></div>';
    for (const ring of (outer ? [false, true] : [false])) {
      const mounted = run.weapons.filter(w => Boolean(Catalog.weapons[w.id].outer) === ring);
      const ringName = ring ? tr('hudOuter') : tr('hudInner');
      html += '<div class="ring-row">' + (outer ? '<span class="ring-tag">' + ringName + '</span>' : '') +
        '<div class="slot-row" aria-label="' + ringName + '">';
      for (let i = 0; i < 6; i++) {
        const w = mounted.find(item => item.slot === i), def = w && Catalog.weapons[w.id], wt = w && I18n.weapon(w.id);
        html += w ? slot(w.id, w.level, def.color, w.evolved ? wt.evo : wt.name, w.evolved ? wt.evolved : wt.description, w.evolved) : slot();
      }
      html += '</div></div>';
    }
    el('loadout').innerHTML = html;
    paintGlyphs(el('loadout'));

    const passiveList = Object.entries(run.passives);
    el('passives').innerHTML = passiveList.length ?
      '<div class="loadout-head"><span>' + tr('hudPassives') + '</span></div><div class="slot-row">' +
      passiveList.map(([id, n]) => {
        const pt = I18n.passive(id);
        return slot(id, n, Catalog.passives[id].color, pt.name, pt.description);
      }).join('') +
      '</div>' : '';
    paintGlyphs(el('passives'));
  }

  function updateHud(force = false) {
    // The blink buffer is shorter than two HUD updates.
    el('blink-action').toggleAttribute('disabled', !run.acceptsActiveInput);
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
    el('xp-bar').style.transform = 'scaleX(' + xpFrac.toFixed(4) + ')';

    el('run-time').textContent = timeText(run.time);
    const waveNum = 1 + Math.floor(run.waveTime / 60);
    const modeName = I18n.mode(run.modeId).name;
    el('wave').textContent = run.mode.endless
      ? tr('waveEndless', { mode: modeName, w: String(waveNum).padStart(2, '0') })
      : tr('waveFinite', { mode: modeName, w: String(Math.min(10, waveNum)).padStart(2, '0') });
    const progress = run.mode.endless ? Math.min(1, run.time / 600) : run.time / run.mode.duration;
    el('flight-bar').style.transform = 'scaleX(' + progress + ')';
    document.querySelectorAll('.flight-track .milestone').forEach(m => {
      m.classList.toggle('passed', progress * 100 >= Number(m.dataset.mark));
    });

    const goal = run.chainGoal;
    const shownChain = Math.min(goal, run.chain);
    const chainLit = run.collapse ? goal : shownChain;
    el('chain').classList.toggle('active', Boolean(run.collapse));
    el('chain-count').textContent = run.collapse ? tr('hudBurst') : shownChain + '/' + goal;
    const cells = el('chain-cells').children;
    for (let i = 0; i < cells.length; i++) {
      cells[i].hidden = i >= goal;
      cells[i].classList.toggle('lit', i < chainLit);
    }
    el('chain-cells').style.gridTemplateColumns = 'repeat(' + goal + ', 1fr)';
    const chainRem = run.collapse ? 1 : (run.chain > 0 ? Math.max(0, (run.chainUntil - run.time) / MAW.CHAIN.window) : 0);
    el('chain-timer').style.transform = 'scaleX(' + chainRem + ')';

    // Timed buffs from anomalies and core actives.
    const buffs = run.activeBuff();
    el('buff-strip').innerHTML = buffs.map(b =>
      '<span class="buff-pill" style="--buff-color:' + b.color + '">' + b.name + ' <b>' + Math.max(.1, b.rem).toFixed(1) + 's</b></span>'
    ).join('');

    // Every core has an active skill, so the button is always shown.
    el('blink-action').hidden = false;
    const act = run.activeStatus();
    const actReady = act.remaining <= 0 && run.phase === 'running';
    el('blink-action').classList.toggle('is-ready', actReady);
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
      el('boss-name').textContent = boss.type === 'knight' ? tr('bossKnight') : tr('bossDwarf');
      el('boss-hp-pct').textContent = Math.max(1, Math.ceil(bFrac * 100)) + '%';
      el('boss-bar').style.transform = 'scaleX(' + bFrac + ')';
      el('boss-trail').style.transform = 'scaleX(' + bossTrail + ')';
      let intent = '';
      if (boss.ringAim !== null || (boss.type === 'dwarf' && run.bossWaves.length)) intent = boss.type === 'dwarf' ? tr('intentDwarfNova') : tr('intentKnightRing');
      else if (boss.windup > 0) intent = boss.type === 'dwarf' ? tr('intentDwarfSlam') : tr('intentKnightDash');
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
      guide.textContent = bounty.target
        ? tr('guideBountyTarget', { dm: bounty.bounty, s: seconds })
        : tr('guideBountyBeacon', { dm: bounty.bounty, s: seconds });
    } else if (run.anomaly && !run.collapse) {
      const sec = Math.max(1, Math.ceil(run.anomaly.until - run.time));
      guide.textContent = tr('guideAnomaly', { s: sec });
    } else {
      const firstRun = !recordFor(run.modeId).bestTime;
      guide.textContent = run.collapse ? tr('guideCollapse') :
        run.time < 7 ? (touch ? tr('guideStartTouch') : tr('guideStartKey')) :
        run.time < 13 && act.remaining === 0 ? (touch ? tr('guideActiveTouch', { name: act.name }) : tr('guideActiveKey', { name: act.name })) :
        run.time < 18 && !run.collapses ? tr('guideChainTip') :
        firstRun && run.time < 24 && run.level === 1 ? tr('guideFirstRun') : '';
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
      let name = '', desc = '', tag = tr('tagEmergency'), stat = tr('statInstant'), pips = '', evolve = false;
      if (card.kind === 'weapon') {
        const wt = I18n.weapon(card.id);
        const w = run.weapons.find(item => item.id === card.id), n = w?.level || 0;
        const maxBase = def.damage.length - 1;
        evolve = n === maxBase;
        tag = (def.outer ? tr('hudOuter') : tr('hudInner')) + ' · ' + (evolve ? tr('tagEvolve') : n ? tr('tagUpgrade') : tr('tagNewWeapon'));
        const unit = card.id === 'tether' ? tr('statDps') : tr('statDmg');
        stat = evolve ? tr('statAwakened', { u: unit, v: def.damage[n] }) : n ? unit + def.damage[n - 1] + ' → ' + def.damage[n] : unit + def.damage[0] + ' · LV.1';
        pips = evolve ? '' : rankPips(n, maxBase);
        name = evolve ? wt.evo : wt.name;
        desc = evolve ? wt.evolved : wt.description;
      } else if (card.kind === 'passive') {
        const pt = I18n.passive(card.id);
        const n = run.passives[card.id] || 0;
        name = pt.name; desc = pt.description;
        tag = tr('tagPassive'); stat = 'LV.' + n + ' → LV.' + (n + 1);
        pips = rankPips(n, 5);
      } else {
        const et = I18n.emergency(card.id);
        name = et.name; desc = et.description;
      }
      const syn = card.kind !== 'emergency' ? run.previewSynergy(card.id) : null;
      const synText = syn ? I18n.synergy(syn.id) : null;
      const synHtml = syn
        ? '<div class="card-synergy" style="--syn-color:' + syn.color + '">' + tr('synergyCallout', { name: synText.name }) + '<span>' + synText.description + '</span></div>'
        : '';
      const visual = card.kind === 'weapon'
        ? '<canvas class="weapon-sketch" data-sketch="' + card.id + '" aria-hidden="true"></canvas>'
        : '<canvas class="weapon-sketch" data-passive-sketch="' + card.id + '" aria-hidden="true"></canvas>';
      return '<button type="button" class="draft-card' + (evolve ? ' is-evolve' : '') + (syn ? ' has-synergy' : '') + '" style="--accent:' + def.color + '" data-pick="' + i + '">' +
        '<div class="card-stage">' + visual + '<span class="card-key">' + (i + 1) + '</span></div>' +
        '<div class="card-meta"><span class="card-type">' + tag + '</span>' + pips + '</div>' +
        '<strong>' + name + '</strong><p>' + desc + '</p>' + synHtml +
        '<div class="card-foot"><span class="card-stat">' + stat + '</span></div></button>';
    }).join('');

    const innerCount = run.weapons.filter(w => !Catalog.weapons[w.id].outer).length;
    const outerCount = run.weapons.filter(w => Catalog.weapons[w.id].outer).length;
    const maxedReroll = run.rerolls > 0 && !run.canReroll();
    const statusStrip =
      '<div class="draft-status-strip">' +
      '<span>' + tr('stripHull') + '<b>' + Math.ceil(run.hp) + ' / ' + run.maxHp + '</b></span>' +
      '<span>' + tr('stripMass') + '<b>' + Math.floor(run.mass) + '</b></span>' +
      '<span>' + tr('stripInner') + '<b>' + innerCount + ' / 6</b></span>' +
      '<span>' + tr('stripOuter') + '<b>' + (run.outerUnlocked ? outerCount + ' / 6' : tr('stripLocked')) + '</b></span>' +
      '<button type="button" class="reroll-btn" data-action="reroll"' + (run.canReroll() ? '' : ' disabled') +
      (maxedReroll ? ' title="' + tr('rerollMaxedTitle') + '"' : '') + '>' +
      (maxedReroll ? tr('rerollMaxed') : tr('rerollLabel') + ' ' + (touch ? '' : '<kbd>R</kbd>') + ' <em>' + run.rerolls + '</em>') + '</button>' +
      '</div>';

    dialogShow('draft',
      '<div class="draft-stage">' +
      '<div class="draft-head">' +
      '<div class="draft-title-row"><span class="draft-lv-tag">LV.' + run.level + '</span><h2 id="dialog-title">' + tr('draftTitle') + '</h2></div>' +
      '<span class="draft-hint">' + (touch ? tr('draftHintTouch') : tr('draftHintKey')) + '</span>' +
      '</div>' +
      '<div class="draft-grid">' + cards + '</div>' +
      statusStrip + '</div>');
  }

  function pausePanel() {
    const s = run.stats();
    const ct = I18n.core(run.coreId), mt = I18n.mode(run.modeId);
    const weaponChips = run.weapons.map(w => {
      const def = Catalog.weapons[w.id], wt = I18n.weapon(w.id);
      return '<span class="build-chip' + (w.evolved ? ' evolved' : '') + '" style="--chip-color:' + def.color + '">' +
        glyph(w.id, def.color) + '<span>' + (w.evolved ? wt.evo : wt.name) + '</span><em>' + (w.evolved ? '★' : 'LV.' + w.level) + '</em></span>';
    }).join('');
    const passiveChips = Object.entries(run.passives).map(([id, n]) => {
      const def = Catalog.passives[id], pt = I18n.passive(id);
      return '<span class="build-chip" style="--chip-color:' + def.color + '">' +
        glyph(id, def.color) + '<span>' + pt.name + '</span><em>LV.' + n + '</em></span>';
    }).join('');
    const synChips = [...run.synergies].map(id => {
      const def = Catalog.synergies[id], st = I18n.synergy(id);
      return '<span class="synergy-chip" style="--syn-color:' + def.color + '" title="' + st.description + '">+ ' + st.name + '</span>';
    }).join('');

    const toggleRow = (act, label, on) =>
      '<button type="button" class="rocker-toggle" data-action="' + act + '" aria-pressed="' + on + '">' +
      '<span>' + label + '</span><b>' + (on ? tr('stateOn') : tr('stateOff')) + '</b></button>';

    dialogShow('pause',
      '<div class="dialog-pad">' +
      modalHeader(tr('pauseTitle'), ct.name + ' · ' + mt.name, timeText(run.time)) +
      '<div class="stat-ledger cols-4">' +
      '<div class="ledger-col gold"><span>' + tr('pauseMass') + '</span><b>' + Math.floor(run.mass) + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('pauseLevel') + '</span><b>LV.' + run.level + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('pauseKills') + '</span><b>' + run.kills + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('pausePull') + '</span><b>' + Math.round(s.pull) + '</b></div>' +
      '</div>' +
      '<div class="pause-build"><span class="pause-build-label">' +
      (run.synergies.size ? tr('pauseBuildRes', { n: run.synergies.size }) : tr('pauseBuild')) +
      '</span><div class="build-chips">' + weaponChips + passiveChips + synChips + '</div></div>' +
      '<div class="pause-switches">' +
      toggleRow('music', tr('optMusic'), !save.musicMuted) +
      toggleRow('sound', tr('optSfx'), !save.muted) +
      toggleRow('shake', tr('optShake'), save.shake) +
      '<button type="button" class="rocker-toggle lang-rocker" data-action="lang" aria-pressed="true">' +
      '<span>' + tr('optLang') + '</span><b>' + (save.lang === 'zh' ? '中文' : 'EN') + '</b></button>' +
      '</div>' +
      '<div class="dialog-actions">' + action('resume', tr('btnResume'), true) + action('guide', tr('btnGuide')) + action('retire', tr('btnRetire')) +
      '<span class="build-note">' + tr('buildTag', { v: Catalog.version }) + '</span></div></div>');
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
      [tr('resTime'), timeText(run.time), newTimeRecord],
      [tr('resKills'), run.kills, newKillsRecord],
      [tr('resMass'), Math.floor(run.consumed), false],
      [tr('resLevel'), 'LV.' + run.level, false],
      [tr('resCollapse'), run.collapses, false],
      [tr('resBosses'), run.mode.endless ? String(run.bossKills) : run.bossKills + ' / 2', false],
      [tr('resSynergy'), run.synergies.size + ' / ' + Object.keys(Catalog.synergies).length, false],
      [tr('resVolley'), run.bestVolley, false]
    ];

    const title = run.phase === 'won' ? tr('resultWinTitle') : run.phase === 'retired' ? tr('resultRetireTitle') : tr('resultLostTitle');
    const badge = run.phase === 'won' ? tr('resultWinBadge') : run.phase === 'retired' ? tr('resultRetireBadge') : tr('resultLostBadge');
    const badgeCls = run.phase === 'won' ? 'result-win' : run.phase === 'retired' ? 'result-retired' : 'result-lost';
    const massDM = Math.floor(run.consumed / 100), timeDM = 2 * Math.floor(run.time / 60), bossDM = 5 * run.bossKills;
    const ct = I18n.core(run.coreId), mt = I18n.mode(run.modeId);

    dialogShow('result',
      '<div class="dialog-pad">' +
      modalHeader(title, ct.name + ' · ' + mt.name, badge, badgeCls) +
      '<div class="results-grid">' +
      cells.map(([k, v, rec]) => '<div class="result-cell"><span>' + k + (rec ? '<em class="record-flag">' + tr('newRecord') + '</em>' : '') + '</span><b>' + v + '</b></div>').join('') +
      '</div>' +
      '<div class="reward-panel"><div class="reward-total"><span>' + tr('rewardTotal') + '</span><strong>+' + earned + ' DM</strong></div>' +
      '<div class="reward-breakdown"><span>' + tr('rewardMass', { n: massDM }) + '</span><span>' + tr('rewardTime', { n: timeDM }) + '</span><span>' + tr('rewardBoss', { n: bossDM }) + '</span>' +
      (run.bountyDM ? '<span>' + tr('rewardBounty', { n: run.bountyDM }) + '</span>' : '') + '<span>' + tr('rewardHeld', { n: save.dm }) + '</span></div></div>' +
      '<div class="dialog-actions">' +
      action('retry', tr('btnRetry'), true) +
      action('archive', canAffordArchive() ? tr('btnArchiveReady') : tr('btnArchive')) +
      action('menu', tr('btnBackMenu')) + '</div></div>');
  }

  function clearFrame() { if (frameId) cancelAnimationFrame(frameId); frameId = 0; lastStamp = 0; accum = 0; hitstop = 0; }
  function schedule() { clearFrame(); frameId = requestAnimationFrame(frame); }

  function playRunSounds() {
    const c = run.collapse;
    audio.setWeaponDucked(Boolean(c && !c.fired && c.age >= MAW.CHAIN.charge - .18));
    for (const event of run.sounds) {
      if (typeof event === 'string') audio.sfx(event);
      else audio.sfx(event.id, event);
    }
    run.sounds.length = 0;
  }

  function stepDamageTrails(realDt) {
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
  }

  function frame(stamp) {
    frameId = 0;
    if (!run || run.phase !== 'running') return;
    const realDt = lastStamp ? Math.min(.10, (stamp - lastStamp) / 1000) : 0;
    lastStamp = stamp;

    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - realDt);
      scene.stepFx(realDt * .38, run.collapse);
      stepDamageTrails(realDt);
      scene.draw(run, stick, save.shake);
      frameId = requestAnimationFrame(frame);
      return;
    }

    accum += realDt;
    const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (stick?.mx || 0);
    const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + (stick?.my || 0);

    let hitCount = 0, maxDmg = 0, killCount = 0, eliteKill = false, bossKill = false, collapseBoom = false;
    while (accum >= fixed && run.phase === 'running') {
      run.step(fixed, mx, my);
      const j = scene.sync(run, fixed);
      hitCount += j.hits;
      if (j.maxDmg > maxDmg) maxDmg = j.maxDmg;
      killCount += j.kills;
      if (j.eliteKill) eliteKill = true;
      if (j.bossKill) bossKill = true;
      if (j.collapseBoom) collapseBoom = true;
      accum -= fixed;
    }

    playRunSounds();
    if (hitCount > 0) audio.sfx('hit', { dmg: maxDmg });
    if (killCount > 0 && !bossKill) audio.sfx('kill', { elite: eliteKill });

    if (!reduced) {
      if (bossKill) hitstop = Math.max(hitstop, .085);
      else if (collapseBoom) hitstop = Math.max(hitstop, .055);
    }

    stepDamageTrails(realDt);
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
    clearInput(); hudTick = -1; loadoutKey = ''; hitstop = 0;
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
    audio.setWeaponDucked(false);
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
    playRunSounds();
    loadoutKey = ''; updateHud(true);
    if (run.phase === 'draft') draft(); else { dialogClose(); syncMusicState(); schedule(); }
  }

  function reroll() {
    if (!run?.rerollDraft()) return;
    playRunSounds();
    draft();
  }

  el('start').addEventListener('click', start);
  el('pause').addEventListener('click', pause);
  function activateSkill() {
    const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (stick?.mx || 0);
    const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + (stick?.my || 0);
    const fired = (mx || my) ? run?.triggerActive(mx, my) : run?.triggerActive();
    if (!fired) return;
    playRunSounds();
    updateHud(true);
  }
  el('blink-action').addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault(); activateSkill();
  });
  el('blink-action').addEventListener('click', event => {
    if (event.detail === 0) activateSkill(); // Keyboard or assistive activation.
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
      case 'lang': setLanguage(save.lang === 'zh' ? 'en' : 'zh'); break;
    }
  });

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (dialog.dataset.kind === 'pause') resume();
    else if (dialog.dataset.kind === 'archive' || dialog.dataset.kind === 'about') dialogClose();
    else if (dialog.dataset.kind === 'guide') guideFromPause ? pausePanel() : dialogClose();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    if (dialog.dataset.kind === 'archive' || dialog.dataset.kind === 'about') dialogClose();
    else if (dialog.dataset.kind === 'pause') resume();
    else if (dialog.dataset.kind === 'guide') guideFromPause ? pausePanel() : dialogClose();
  });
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
      const list = [...el('core-options').children];
      const cols = getComputedStyle(el('core-options')).gridTemplateColumns.split(' ').length;
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[code];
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
  window.addEventListener('blur', clearInput);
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
    stick = { id: event.pointerId, x: event.clientX, y: event.clientY, mx: 0, my: 0, radius: 35 };
    field.setPointerCapture(event.pointerId);
  });
  field.addEventListener('pointermove', event => {
    if (!stick || stick.id !== event.pointerId) return;
    const dx = event.clientX - stick.x, dy = event.clientY - stick.y;
    const distance = Math.hypot(dx, dy), scale = Math.max(stick.radius, distance);
    stick.mx = dx / scale; stick.my = dy / scale;
    if (distance > stick.radius) {
      stick.x = event.clientX - stick.mx * stick.radius;
      stick.y = event.clientY - stick.my * stick.radius;
    }
  });
  function release(event) { if (stick?.id === event.pointerId) stick = null; }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) field.addEventListener(type, release);
})();
