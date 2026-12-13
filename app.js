(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const tr = (key, vars) => I18n.t(key, vars);
  const field = el('field'), hud = el('hud'), dialog = el('dialog'), content = el('dialog-content');
  const hpBlock = el('hp-block'), hpLabel = el('hp-label'), hpTrailEl = el('hp-trail');
  const chainEl = el('chain'), chainCells = el('chain-cells'), blinkAction = el('blink-action');
  const nextEvent = el('next-event'), bossPanel = el('boss');
  const toast = el('onboarding-toast'), toastText = el('onboarding-text'), toastDismiss = el('onboarding-dismiss');
  const saveWarning = el('save-warning'), saveRetry = el('save-retry');
  const banner = el('banner'), bannerTitle = el('banner-title'), bannerSub = el('banner-sub');
  const flightBar = el('flight-bar'), milestones = document.querySelectorAll('.flight-track .milestone');
  const keys = new Set(), motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  const touch = matchMedia('(pointer: coarse)').matches, fixed = 1 / 60, saveKey = 'maw.singularity.v1';
  const settingsKey = 'maw.settings.v1', onboardingKey = 'maw.onboarding.v1';
  let hintForTouch = touch;
  const links = {
    itch: 'https://darknesshandsome.itch.io/maw-devour-the-horde',
    source: 'https://github.com/darknesshandsome/maw-devour-the-horde'
  };

  function timeText(seconds) {
    const n = Math.floor(seconds);
    return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  }

  function readStored(key) {
    let value;
    try { value = localStorage.getItem(key); } catch { return undefined; }
    try { return JSON.parse(value); } catch { return null; }
  }

  function writeStored(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }

  function normalizeSave(raw, fallback) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      if (fallback) return fallback;
      raw = {};
    }
    const number = n => Number.isFinite(n) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(n))) : 0;
    const selected = (id, options, initial) => typeof id === 'string' && Object.hasOwn(options, id) ? id : initial;
    const record = (data, mode) => ({
      bestTime: Math.min(Catalog.modes[mode].duration, number(data?.bestTime)),
      bestKills: number(data?.bestKills),
      bestLevel: number(data?.bestLevel)
    });
    const upgrades = {};
    for (const id of Object.keys(Catalog.archive)) upgrades[id] = Math.min(Catalog.archive[id].costs.length, number(raw.upgrades?.[id]));
    const training = {};
    for (const id of Object.keys(Catalog.paths)) training[id] = Math.min(Catalog.training.length, number(raw.training?.[id]));
    return {
      dm: number(raw.dm), revision: number(raw.revision), ...record(raw, 'survival'), upgrades,
      training,
      core: selected(raw.core, Catalog.cores, 'singularity'),
      mode: selected(raw.mode, Catalog.modes, 'survival'),
      riftRecord: record(raw.riftRecord, 'rift'),
      endlessRecord: record(raw.endlessRecord, 'endless'),
      overrunRecords: Object.fromEntries(Object.keys(Catalog.modes).map(id => [id, record(raw.overrunRecords?.[id], id)])),
      lang: raw.lang === 'en' ? 'en' : 'zh',
      muted: raw.muted === true,
      musicMuted: raw.musicMuted === true,
      guideSeen: raw.guideSeen === true,
      shake: typeof raw.shake === 'boolean' ? raw.shake : undefined
    };
  }
  const lockSave = MAWProgress.writerLock(saveKey);
  const progress = MAWProgress.create(
    fallback => normalizeSave(readStored(saveKey), fallback),
    next => writeStored(saveKey, next),
    work => lockSave(previous => work(previous && normalizeSave(previous)))
  );
  const save = { ...progress.current() };
  I18n.setLang(save.lang);
  let overrun = false;
  const recordFor = (mode, profile = save, hard = overrun) => hard ? profile.overrunRecords[mode]
    : mode === 'rift' ? profile.riftRecord : mode === 'endless' ? profile.endlessRecord : profile;
  const modeLabel = (mode, hard) => I18n.mode(mode).name + (hard ? ' · ' + tr('overrun') : '');
  const shakeEnabled = () => save.shake ?? !reduced;
  const hasRecords = () => [save, save.riftRecord, save.endlessRecord, ...Object.values(save.overrunRecords)]
    .some(r => r.bestTime || r.bestKills || r.bestLevel);
  let settings = MAWUI.mergeSettings(readStored(settingsKey)), pendingSettings = {};
  const volumeKeys = ['musicVolume', 'sfxVolume'];
  let volumePreview = {};
  let onboarding = MAWUI.mergeOnboarding(readStored(onboardingKey)), pendingOnboarding = false;
  let onboardingRun = false, activeHint = null, nextHintAt = 0;

  function refreshProgress() {
    // Tabs share progress, while the current tab owns its menu and audio state.
    const latest = progress.current();
    const { dm, bestTime, bestKills, bestLevel, upgrades, training, riftRecord, endlessRecord, overrunRecords, guideSeen } = latest;
    Object.assign(save, { dm, bestTime, bestKills, bestLevel, upgrades, training, riftRecord, endlessRecord, overrunRecords, guideSeen });
  }

  function flushSettingsAndOnboarding() {
    if (Object.keys(pendingSettings).length) {
      refreshSettings();
      if (writeStored(settingsKey, settings)) pendingSettings = {};
    }
    if (pendingOnboarding) {
      onboarding = MAWUI.mergeOnboarding(readStored(onboardingKey), onboarding);
      pendingOnboarding = !writeStored(onboardingKey, onboarding);
    }
    saveWarning.hidden = !progress.hasPending && !pendingOnboarding && !Object.keys(pendingSettings).length;
  }

  function flushPendingSaves(update) {
    const writing = update ? progress.change(update) : progress.flush();
    if (writing) return writing.then(outcome => {
      flushSettingsAndOnboarding();
      return outcome;
    });
    flushSettingsAndOnboarding();
  }

  function persist(changes) {
    Object.assign(save, changes);
    return flushPendingSaves(latest => ({ ...latest, ...changes }));
  }

  function persistSettings(changes) {
    Object.assign(pendingSettings, changes);
    refreshSettings();
    flushPendingSaves();
  }

  function refreshSettings() {
    const previous = settings, stored = readStored(settingsKey);
    settings = MAWUI.mergeSettings(stored === undefined ? previous : stored, pendingSettings);
    applyVolumes();
    if (settings.quality !== previous.quality || settings.damageNumbers !== previous.damageNumbers || settings.webgl !== previous.webgl) {
      scene?.setPresentation(settings.quality, settings.damageNumbers, settings.webgl);
      redrawFrozenField();
    }
    syncSettingsControls();
  }

  function applyVolumes() {
    audio.setVolumes((volumePreview.sfxVolume ?? settings.sfxVolume) / 100, (volumePreview.musicVolume ?? settings.musicVolume) / 100);
  }

  function clearVolumePreview() {
    if (!Object.keys(volumePreview).length) return;
    volumePreview = {};
    applyVolumes();
  }

  function persistOnboarding(changes) {
    onboarding = MAWUI.mergeOnboarding(onboarding, changes);
    pendingOnboarding = true;
    flushPendingSaves();
  }

  const freeTraining = () => MAWProgress.freeTraining(save, Catalog.training);

  function canAffordArchive() {
    return Object.entries(Catalog.archive).some(([id, u]) => {
      const cost = u.costs[save.upgrades[id]];
      return cost !== undefined && save.dm >= cost;
    }) || Object.values(save.training).some(rank => {
      const rule = Catalog.training[rank];
      return rule && save.dm >= rule.cost && MAWProgress.bestLevel(save) >= rule.level;
    });
  }

  const audio = new AudioKit.Engine();
  audio.setMuted(save.muted, save.musicMuted);
  audio.setVolumes(settings.sfxVolume / 100, settings.musicVolume / 100);

  function unlockAudio() {
    audio.init();
    audio.setMuted(save.muted, save.musicMuted);
    syncMusicState();
  }
  window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.pointerType) hintForTouch = event.pointerType === 'touch';
  }, { capture: true, passive: true });

  function syncMusicState(boss) {
    if (!run) {
      audio.setMusicState('menu', 0);
      audio.setHum(false);
      return;
    }
    if (run.phase === 'running') {
      if (boss === undefined) boss = findBoss();
      const finalPhase = Boolean(boss && boss.hp <= boss.maxHp * .3);
      const intensity = Math.min(1, run.waveTime / 540);
      const chain = run.collapse ? 1 : Math.min(1, run.chain / run.chainGoal);
      const surge = run.waveTime < run.surgeEnd || run.time < run.overdriveUntil || run.time < run.frenzyUntil;
      const shrink = run.waveTime >= 540;
      audio.setMusicState(boss ? 'boss' : 'combat', intensity, { chain, surge, shrink, finalPhase });
      audio.setHum(true, run.mass);
    } else if (run.phase === 'paused' || run.phase === 'draft') {
      audio.setMusicState('muffled');
      audio.setHum(false);
    } else {
      audio.setMusicState('result', 0, { won: run.phase === 'won' });
      audio.setHum(false);
    }
  }

  let run = null, scene = null, stick = null, frameId = 0, lastStamp = null, accum = 0, hitstop = 0;
  let hudTick = -1, loadoutKey = '', result = null, banking = null, upcoming = null;
  let hpTrail = 1, hpTrailHold = 0, prevMass = 100, massPopUntil = 0;
  let massSampleTime = 0, massSample = 0, massRate = 0;
  let bossTrail = 1, bossTrailHold = 0, prevBossHp = 0, prevBossId = null;
  let lastDamageAt = -Infinity, hullKey = '', chainPulse = 0, lastBanner, buffMarkup = '';
  let displayedGoal = 0, displayedChain = -1;
  const hudStats = {};

  function redrawFrozenField() {
    if (!run || run.phase === 'running') return;
    scene?.draw(run, stick, false);
    const rendererName = el('renderer-name');
    if (rendererName) setText(rendererName, scene.renderer);
  }

  motion.addEventListener?.('change', event => {
    reduced = event.matches;
    if (reduced) hitstop = 0;
    menuBackdrop.setReducedMotion(reduced);
    scene?.setReducedMotion(reduced);
    hudTick = -1;
    if (run && run.phase !== 'running') updateHud(true);
    redrawFrozenField();
    syncSettingsControls();
  });

  const menuBackdrop = new Space.MenuBackdrop(el('menu-canvas'), dialog);
  menuBackdrop.start();

  function prepareScene() {
    scene ??= new Space.Scene(field, reduced, el('cosmos'), redrawFrozenField);
    scene.setPresentation(settings.quality, settings.damageNumbers, settings.webgl);
  }

  window.addEventListener('load', () => {
    window.requestIdleCallback?.(() => {
      if (!scene && settings.webgl && !document.hidden) prepareScene();
    });
  }, { once: true });

  el('menu-shell').addEventListener('pointermove', e => {
    const { innerWidth: width, innerHeight: height } = window;
    if (e.pointerType !== 'mouse' || !width || !height) return;
    const nx = (e.clientX / width - .5) * 2;
    const ny = (e.clientY / height - .5) * 2;
    menuBackdrop.setPointer(nx, ny);
  });

  const emblems = {
    singularity: 'M21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 17C5 6 16 3 21 10M29 15c-2 11-13 14-18 7M15 3c11 2 14 13 7 18M17 29C6 27 3 16 10 11',
    pulsar: 'M22 16a6 6 0 1 1-12 0 6 6 0 1 1 12 0M16 13V2m-3 4 3-4 3 4M16 19v11m-3-4 3 4 3-4M6 11Q0 16 6 21m20-10q6 5 0 10M8 14v4m16-4v4',
    quasar: 'M16 2l2.8 9.5L26 6l-5.5 7.2L30 16l-9.5 2.8L26 26l-7.2-5.5L16 30l-2.8-9.5L6 26l5.5-7.2L2 16l9.5-2.8L6 6l7.2 5.5Z',
    wormhole: 'M12 7C5-3-3 29 8 26q2 0 4-3M20 7c8-10 14 22 4 19q-2 0-4-3M7 16h17m-5-5 5 5-5 5M10 11l4 5-4 5',
    magnetar: 'M18 2 8 18h7l-1 12 11-17h-8zM9 6Q0 12 5 21m18 5q9-6 4-15',
    binary: 'M14 20a5 5 0 1 1-10 0 5 5 0 1 1 10 0m14-8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 13Q6 3 17 4M29 19Q26 29 15 28m-3-3 3 3-4 2M20 7l-3-3 4-2',
    whitehole: 'M16 7l2.4 6.6L25 16l-6.6 2.4L16 25l-2.4-6.6L7 16l6.6-2.4zM5 10V5h5m12 0h5v5M5 22v5h5m12 0h5v-5M9 9 5 5m18 4 4-4M9 23l-4 4m18-4 4 4',
    neutron: 'M5 13V8l11-5 11 5v5M6 20q2 5 10 9 8-4 10-9M2 17h9l3-7 4 12 3-6h9',
    survival: 'M25 16a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 17C-9 30 21 20 29 12q4-5-6-2M15 11l-3 2',
    rift: 'M4 26 14 16 9 6h6l6 10-11 10zM21 6l6 10-11 10M4 16h4',
    endless: 'M16 16C10 6 3 8 3 16s7 10 13 0 13-8 13 0-7 10-13 0zM16 4v5m-2.5-2.5h5M16 23v5m-2.5-2.5h5'
  };

  function emblem(id) {
    return '<svg class="emblem" viewBox="0 0 32 32" aria-hidden="true"><path d="' + emblems[id] + '"/></svg>';
  }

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
    el('overrun').title = tr('overrunTip');
    el('loadout').setAttribute('aria-label', tr('ariaLoadout'));
    el('passives').setAttribute('aria-label', tr('ariaPassives'));
    el('chain').setAttribute('aria-label', tr('ariaChain'));
    el('pause').setAttribute('aria-label', tr('ariaPause'));
    el('lang-switch').setAttribute('aria-label', tr('ariaLang'));
    el('menu-tools').setAttribute('aria-label', tr('ariaMenuTools'));
    el('mass-trend').title = tr('hudMassTrend');
    toastDismiss.setAttribute('aria-label', tr('dismissHint'));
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
    persist({ lang: clean });
    I18n.setLang(clean);
    audio.ui('tick');
    applyStaticI18n();
    renderCoreOptions();
    menuState();
    if (run) {
      loadoutKey = '';
      lastBanner = undefined;
      hullKey = '';
      for (const effect of run.effects) {
        if (effect.kind === 'volley') effect.text = tr('volleyText', { n: effect.count });
        if (effect.kind === 'evade') effect.text = tr('evadeText');
      }
      updateHud(true);
      scene.draw(run, stick, false);
    }
    if (dialog.open) {
      const kind = dialog.dataset.kind;
      if (kind === 'pause') pausePanel();
      else if (kind === 'archive') archive();
      else if (kind === 'guide') guideModal(guideFromPause);
      else if (kind === 'settings') settingsPanel(settingsFromPause);
      else if (kind === 'about') aboutModal();
      else if (kind === 'draft') draft();
      else if (kind === 'result') resultPanel();
    }
  }

  el('lang-switch').addEventListener('click', event => {
    const btn = event.target.closest('[data-lang]');
    if (btn) setLanguage(btn.dataset.lang);
  });

  el('overrun').addEventListener('click', event => {
    if (event.detail > 0) el('overrun').blur();
    overrun = !overrun;
    audio.ui('tick'); menuState();
  });

  function renderFlightOptions() {
    const container = el('flight-options');
    el('overrun').setAttribute('aria-pressed', String(overrun));
    setText(el('overrun-state'), tr(overrun ? 'stateOn' : 'stateOff'));
    for (const [id, mode] of Object.entries(Catalog.modes)) {
      const rec = recordFor(id), mt = I18n.mode(id);
      let b = container.querySelector('[data-mode="' + id + '"]');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'flight-btn';
        b.dataset.mode = id;
        b.addEventListener('click', () => {
          if (save.mode === id) return;
          persist({ mode: id }); audio.ui('tick'); menuState();
        });
        container.append(b);
      }
      b.setAttribute('aria-pressed', String(id === save.mode));
      b.innerHTML =
        '<div class="flight-top">' + emblem(id) + '<strong>' + mt.name + '</strong><b>' + (mode.endless ? '∞' : timeText(mode.duration)) + '</b></div>' +
        '<div class="flight-meta"><span>' + (overrun ? tr('overrunSub') : mt.sub) + '</span><span class="flight-best">' +
        (rec.bestTime ? tr('bestPrefix', { t: timeText(rec.bestTime) }) : tr('noRecord')) + '</span></div>';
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
        persist({ core: id }); audio.ui('tick'); menuState();
      });
      container.append(b);
    });
  }

  function menuState() {
    refreshProgress();
    const core = Catalog.cores[save.core], ct = I18n.core(save.core);
    const index = Object.keys(Catalog.cores).indexOf(save.core);
    const shell = el('menu-shell');
    const effMass = core.mass + 25 * (save.upgrades.mass || 0);
    shell.dataset.core = save.core;
    shell.dataset.preview = String(save.core !== 'singularity');
    shell.style.setProperty('--active-accent', core.color);
    shell.style.setProperty('--bearing', (index * 45) + 'deg');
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
      ? emblem(save.core) + '<div class="active-head"><strong>' + ct.activeName + '</strong><span>' +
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

    const badge = el('archive-badge'), free = freeTraining();
    if (free || save.dm > 0) {
      badge.hidden = false;
      badge.textContent = !free && canAffordArchive() ? tr('archiveUpgradeReady', { n: save.dm }) :
        tr('archiveDm', { n: save.dm }) + (free ? ' · ' + tr('freeTraining') : '');
    } else {
      badge.hidden = true;
    }

    const isNewPlayer = !save.guideSeen && !hasRecords();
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
    syncSettingsControls();
    syncMusicState();
  }

  let mixBeforeMute = null;
  function toggleSound() {
    mixBeforeMute = null;
    persist({ muted: !save.muted });
    audio.init();
    audioButtonState();
    if (!save.muted) audio.ui('tick');
  }

  function toggleMusic() {
    mixBeforeMute = null;
    persist({ musicMuted: !save.musicMuted });
    audio.init();
    audioButtonState();
    audio.ui('tick');
  }

  function toggleMasterMute() {
    const anyOn = !save.muted || !save.musicMuted;
    if (anyOn) {
      mixBeforeMute = { muted: save.muted, musicMuted: save.musicMuted };
      persist({ muted: true, musicMuted: true });
    } else {
      persist(mixBeforeMute ?? { muted: false, musicMuted: false });
      mixBeforeMute = null;
    }
    audio.init();
    audioButtonState();
    if (!anyOn) audio.ui('tick');
  }

  document.querySelectorAll('.sound-toggle').forEach(b => b.addEventListener('click', toggleSound));
  document.querySelectorAll('.music-toggle').forEach(b => b.addEventListener('click', toggleMusic));
  renderCoreOptions();
  applyStaticI18n();
  menuState();

  function clearInput(keepMovement = false) {
    if (!keepMovement) keys.clear();
    const pointerId = stick?.id;
    stick = null;
    if (pointerId !== undefined && field.hasPointerCapture(pointerId)) field.releasePointerCapture(pointerId);
    if (run) run.bufferedActive = null;
  }

  function dialogShow(kind, html) {
    clearInput(kind === 'draft');
    clearVolumePreview();
    syncMusicState();
    dialog.dataset.kind = kind;
    content.innerHTML = html;
    paintGlyphs(content);
    content.querySelectorAll('[data-sketch]').forEach(c => Space.weaponSketch(c, c.dataset.sketch, Catalog.weapons[c.dataset.sketch].color));
    content.querySelectorAll('[data-passive-sketch]').forEach(c => {
      const id = c.dataset.passiveSketch;
      const def = Catalog.passives[id] || Catalog.emergency[id] || Catalog.mutations[id];
      Space.passiveSketch(c, id, def.color);
    });
    content.querySelectorAll('[data-guide-diagram]').forEach(c => Space.guideDiagram(c, c.dataset.guideDiagram));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.focus({ preventScroll: true });
  }
  function dialogClose() {
    clearVolumePreview();
    delete dialog.dataset.kind;
    if (dialog.open) dialog.close();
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

  function dismissHintButton() {
    return '<button type="button" class="hint-dismiss" data-action="dismiss-hint" aria-label="' + tr('dismissHint') + '"><i aria-hidden="true"></i></button>';
  }

  let settingsFromPause = false;
  function canFullscreen() {
    return document.fullscreenEnabled && document.documentElement.requestFullscreen && document.exitFullscreen;
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      const label = content.querySelector('[data-action="fullscreen"] b');
      if (label) setText(label, tr('fullscreenDenied'));
    }
  }

  document.addEventListener('fullscreenchange', syncSettingsControls);

  function settingsPanel(fromPause = false) {
    settingsFromPause = fromPause;
    clearVolumePreview();
    refreshSettings();
    const back = fromPause ? 'back-pause' : 'close';
    const toggle = (act, label) =>
      '<button type="button" class="rocker-toggle" data-action="' + act + '"><span>' + tr(label) + '</span><b></b></button>';
    const volume = (key, label) => {
      const value = settings[key], percent = tr('volumePercent', { n: value });
      return '<label class="settings-volume" for="' + key + '"><span>' + tr(label) + '</span>' +
        '<input id="' + key + '" type="range" min="0" max="100" value="' + value + '" data-volume="' + key + '" aria-valuetext="' + percent + '">' +
        '<b id="' + key + '-value" aria-hidden="true">' + percent + '</b></label>';
    };
    const labels = tr('qualityLabels');
    const qualityOptions = MAWUI.qualities.map(id => '<option value="' + id + '"' + (id === settings.quality ? ' selected' : '') + '>' + labels[id] + '</option>').join('');
    dialogShow('settings',
      '<div class="dialog-pad"><div class="modal-header"><div class="modal-title-group"><h2 id="dialog-title">' + tr('btnSettings') + '</h2></div>' +
      closeButton(back, tr('ariaClose')) + '</div><div class="settings-rows">' +
      '<label class="settings-quality" for="quality"><span>' + tr('optQuality') + '</span><select id="quality">' + qualityOptions + '</select></label>' +
      (canFullscreen() ? toggle('fullscreen', 'optFullscreen') : '') +
      toggle('webgl', 'optWebGL') + toggle('shake', 'optShake') + toggle('damage-numbers', 'optDamage') +
      volume('musicVolume', 'optMusicVolume') + toggle('music', 'optMusic') +
      volume('sfxVolume', 'optSfxVolume') + toggle('sound', 'optSfx') +
      '<button type="button" class="rocker-toggle" data-action="lang"><span>' + tr('optLang') + '</span><b>' + tr('settingsLanguageValue') + '</b></button>' +
      '</div><div class="dialog-actions">' + action(back, fromPause ? tr('btnBackPause') : tr('btnBackMenu'), true) + '</div></div>');
    syncSettingsControls();
  }

  function syncVolumeControl(input, value) {
    const percent = tr('volumePercent', { n: value });
    if (input.valueAsNumber !== value) input.value = String(value);
    input.setAttribute('aria-valuetext', percent);
    setText(el(input.id + '-value'), percent);
  }

  function syncSettingsControls() {
    if (dialog.dataset.kind !== 'settings') return;
    el('quality').value = settings.quality;
    for (const key of volumeKeys) syncVolumeControl(el(key), volumePreview[key] ?? settings[key]);
    const toggles = [['webgl', settings.webgl], ['shake', shakeEnabled()], ['damage-numbers', settings.damageNumbers], ['music', !save.musicMuted], ['sound', !save.muted]];
    if (canFullscreen()) toggles.push(['fullscreen', Boolean(document.fullscreenElement)]);
    for (const [name, on] of toggles) {
      const button = content.querySelector('[data-action="' + name + '"]');
      button.setAttribute('aria-pressed', String(on));
      setText(button.querySelector('b'), tr(on ? 'stateOn' : 'stateOff'));
    }
  }

  el('settings-open').addEventListener('click', () => { audio.ui('open'); settingsPanel(); });
  saveRetry.addEventListener('click', async () => {
    saveRetry.disabled = true;
    try {
      await flushPendingSaves();
      refreshProgress();
      if (!run) menuState();
      if (dialog.open && dialog.dataset.kind === 'archive') archive();
      if (dialog.open && dialog.dataset.kind === 'result') resultPanel();
    } finally {
      saveRetry.disabled = false;
    }
  });

  function trainingShop() {
    const level = MAWProgress.bestLevel(save), free = freeTraining();
    const steps = tr('trainingEffects').map((effect, i) => '<li>' + effect + ' · LV.' + Catalog.training[i].level +
      ' · ' + Catalog.training[i].cost + ' DM</li>').join('');
    const paths = Object.entries(Catalog.paths).map(([id, def]) => {
      const rank = save.training[id], rule = Catalog.training[rank], name = tr('pathInfo')[id].name;
      const locked = rule && level < rule.level;
      const available = rule && !locked && (free || save.dm >= rule.cost);
      const price = !rule ? tr('archiveMaxed') : locked ? 'LV.' + rule.level : free ? tr('trainClaim') : rule.cost + ' DM';
      return '<div class="shop-row train-row" style="--path:' + def.color + '">' +
        pathIcon(id) + '<strong>' + name + ' · ' + rank + '/' + Catalog.training.length + '</strong>' +
        '<button type="button" class="ghost shop-buy' + (available ? ' can-afford' : '') + '" data-train="' + id +
        '" data-rank="' + rank + '" data-claim="' + free + '" ' + (available ? '' : 'disabled') +
        ' aria-label="' + name + ' · ' + price + '">' + price + '</button></div>';
    }).join('');
    return '<section class="training"><h3>' + tr('trainingTitle') + '</h3><p>' + tr('trainingGuide',{n:level}) +
      '</p><ol>' + steps + '</ol><div class="shop-list">' + paths + '</div></section>' +
      skillTree({ trainingRanks:save.training, pathPoints:{} });
  }

  function shopSelector(button) {
    for (const key of ['buy','train']) {
      if (button?.dataset[key]) return '[data-' + key + '="' + button.dataset[key] + '"]';
    }
  }

  function archive(disabledFocus) {
    const updating = dialog.open && dialog.dataset.kind === 'archive';
    const scroll = updating ? dialog.scrollTop : 0;
    const focused = updating && (document.activeElement === document.body ? disabledFocus : shopSelector(document.activeElement));
    refreshProgress();
    const record = recordFor(save.mode), mode = Catalog.modes[save.mode], name = modeLabel(save.mode, overrun);
    const heroSub = mode.endless
      ? tr('archiveSubEndless', { mode: name })
      : tr('archiveSubFinite', { mode: name, t: timeText(mode.duration * .85) });
    const rows = Object.entries(Catalog.archive).map(([id, u]) => {
      const ut = I18n.archive(id);
      const rank = save.upgrades[id], max = u.costs.length, cost = u.costs[rank];
      const available = cost !== undefined && save.dm >= cost;
      const nodes = Array.from({ length: max }, (_, idx) => '<i class="' + (idx < rank ? 'on' : '') + '"></i>').join('');
      const currentText = rank > 0 ? tr('archiveCurrent', { v: ut.bonus(rank) }) : '';
      return '<div class="shop-row"><div class="shop-info"><div class="shop-title-row"><strong>' + ut.name +
        '</strong><span class="shop-nodes" aria-label="' + rank + ' / ' + max + '">' + nodes + '</span></div>' +
        '<p>' + ut.description + currentText + '</p></div>' +
        '<button type="button" class="ghost shop-buy' + (available ? ' can-afford' : '') + '" data-buy="' + id + '" data-rank="' + rank + '" ' +
        (available ? '' : 'disabled') + ' aria-label="' + ut.name + ' · ' + (cost === undefined ? tr('archiveMaxed') : cost + ' DM') + '">' +
        (cost === undefined ? tr('archiveMaxed') : cost + ' DM') + '</button></div>';
    }).join('');

    dialogShow('archive',
      '<div class="archive-hero"><div><h2 id="dialog-title">' + tr('archiveTitle') + '</h2>' +
      '<p class="modal-sub">' + heroSub + '</p></div>' +
      closeButton('close', tr('ariaCloseArchive')) + '</div>' +
      '<div class="archive-body"><div class="stat-ledger">' +
      '<div class="ledger-col gold"><span>' + tr('archiveHeld') + '</span><b>' + save.dm + ' DM</b></div>' +
      '<div class="ledger-col"><span>' + tr('archiveBest', { mode: name }) + '</span><b>' + (record.bestTime ? timeText(record.bestTime) : '--:--') + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('archiveBestKills') + '</span><b>' + record.bestKills + '</b></div></div>' +
      '<div class="shop-list">' + rows + '</div>' + trainingShop() +
      '<p class="archive-note">' + tr('archiveNote') + '</p></div>');
    if (updating) {
      dialog.scrollTop = scroll;
      const button = focused && content.querySelector(focused);
      if (button && !button.disabled) button.focus({ preventScroll: true });
    }
  }
  el('archive-open').addEventListener('click', () => { audio.ui('open'); archive(); });

  let guideFromPause = false;
  function guideModal(fromPause = false) {
    guideFromPause = fromPause;
    if (!save.guideSeen) {
      persist({ guideSeen: true });
      if (!run) el('guide-dot').hidden = true;
    }
    const cards = I18n.t('guideCards');
    const lateFoes = tr('guideLateFoes', { anchor: I18n.enemy('anchor'), volatile: I18n.enemy('volatile') });
    const modes = [
      ['survival', 'guideModeSurvival'], ['rift', 'guideModeRift'], ['endless', 'guideModeEndless']
    ].map(([id, key]) => '<div><dt>' + I18n.mode(id).name + '</dt><dd>' + tr(key, { min: Catalog.modes[id].duration / 60 }) + '</dd></div>').join('');
    const controls = [
      ['guideCtrlMove', 'hintMoveKey', 'guideCtrlTouch'],
      ['guideCtrlActive', 'hintActiveKey', 'guideTouchActive'],
      ['guideCtrlDraft', 'guidePickKeys', 'guideTouchDraft'],
      ['guideCtrlPause', 'guidePauseKeys', 'guideTouchPause'],
      ['guideCtrlMute', 'hintMuteKey', 'guideTouchMute']
    ].map(([label, keyboard, touch]) => '<tr><th scope="row">' + tr(label) + '</th><td>' + tr(keyboard) + '</td><td>' + tr(touch) + '</td></tr>').join('');
    const closeAct = fromPause ? 'back-pause' : 'close';
    const actionsHtml = fromPause
      ? action('back-pause', tr('btnBackPause'), true)
      : action('retry', tr('launch'), true) + action('close', tr('btnBackMenu'));
    dialogShow('guide',
      '<div class="dialog-pad">' +
      '<div class="guide-head"><div><h2 id="dialog-title">' + tr('guideTitle') + '</h2>' +
      '<p class="modal-sub">' + tr('guideSub') + '</p></div>' +
      closeButton(closeAct, tr('ariaCloseGuide')) + '</div>' +
      '<section class="guide-section"><h3 id="guide-controls-heading">' + tr('guideControls') + '</h3>' +
      '<table class="panel-table" aria-labelledby="guide-controls-heading"><thead><tr><th scope="col">' + tr('guideControlAction') +
      '</th><th scope="col">' + tr('guideControlKeyboard') + '</th><th scope="col">' + tr('guideCtrlTouchKey') + '</th></tr></thead>' +
      '<tbody>' + controls + '</tbody></table></section>' +
      '<section class="guide-section"><h3>' + tr('guideModes') + '</h3><dl class="guide-modes">' + modes + '</dl><p class="guide-tip">' + tr('overrunTip') + '</p></section>' +
      '<div class="guide-grid">' + cards.map(c =>
        '<article class="guide-card" style="--accent:' + c.accent + '">' +
        '<div class="guide-visual"><canvas data-guide-diagram="' + c.id + '" aria-hidden="true"></canvas></div>' +
        '<h3>' + c.title + '</h3>' +
        '<p>' + c.body + '</p><span class="guide-tip">' + c.tip + (c.id === 'swallow' ? ' ' + lateFoes : '') + '</span></article>'
      ).join('') + '</div>' +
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
        passives: count('passives'), synergies: count('synergies'), mutations: count('mutations')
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

  const outerSlots = Object.values(Catalog.weapons).filter(def => def.outer).length;
  const innerSlots = Object.keys(Catalog.weapons).length - outerSlots;

  function equipment() {
    // Choosing an upgrade invalidates this key, including multiple pending drafts.
    const outer = run.outerUnlocked, key = save.lang + '-' + outer;
    if (key === loadoutKey) return;
    loadoutKey = key;
    const path = run.awakened || run.guardPath || run.attuned;
    const name = path && tr('pathInfo')[path].name;
    const bonus = path ? '<b style="color:' + Catalog.paths[path].color + '"> · ' +
      (run.awakened ? tr('pathAwake',{name}) : name + ' ' + run.pathPoints[path] + '/8' +
        (run.guardPath ? ' · ' + tr('pathGuard') : '')) + '</b>' : '';
    let html = '<div class="loadout-head"><span>' + tr('hudDisk') + '</span>' + bonus + '</div>';
    for (const ring of (outer ? [false, true] : [false])) {
      const mounted = run.weapons.filter(w => Boolean(Catalog.weapons[w.id].outer) === ring);
      const ringName = ring ? tr('hudOuter') : tr('hudInner');
      html += '<div class="ring-row">' + (outer ? '<span class="ring-tag">' + ringName + '</span>' : '') +
        '<div class="slot-row" aria-label="' + ringName + '">';
      for (let i = 0; i < (ring ? outerSlots : innerSlots); i++) {
        const w = mounted.find(item => item.slot === i), def = w && Catalog.weapons[w.id], wt = w && I18n.weapon(w.id);
        html += w ? slot(w.id, w.level, def.color, w.evolved ? wt.evo : wt.name, w.evolved ? wt.evolved : wt.description, w.evolved) : slot();
      }
      html += '</div></div>';
    }
    el('loadout').innerHTML = html;
    paintGlyphs(el('loadout'));

    const passiveList = Object.entries(run.passives);
    const traits = [...run.mutations].map(id => {
      const m = I18n.mutation(id);
      return '<span class="slot trait" role="img" aria-label="' + m.name + '" title="' + m.name + ' — ' +
        m.description + ' ' + m.stat + '">' + glyph(id, Catalog.mutations[id].color) + '</span>';
    }).join('');
    el('passives').innerHTML = (traits ? '<div class="slot-row">' + traits + '</div>' : '') + (passiveList.length ?
      '<div class="loadout-head"><span>' + tr('hudPassives') + '</span></div><div class="slot-row">' +
      passiveList.map(([id, n]) => {
        const pt = I18n.passive(id);
        return slot(id, n, Catalog.passives[id].color, pt.name, pt.description);
      }).join('') +
      '</div>' : '');
    paintGlyphs(el('passives'));
  }

  function setText(node, value) {
    const text = String(value);
    if (node.textContent !== text) node.textContent = text;
  }

  function skillState(remaining) {
    if (run.bufferedActive) return tr('hudQueued');
    return remaining ? tr('hudSeconds', { n: Math.max(.1, remaining).toFixed(1) }) : tr('hudReady');
  }

  function onboardingText(id) {
    switch (id) {
      case 'move': return tr(hintForTouch ? 'guideStartTouch' : 'guideStartKey');
      case 'devour': return tr('guideDevourTip');
      case 'chain': return tr('guideChainTip', { goal: run.chainGoal, seconds: Number(run.chainWindow.toFixed(2)) });
      case 'draft': return tr(hintForTouch ? 'guideDraftTipTouch' : 'guideDraftTipKey');
      case 'active': return tr(hintForTouch ? 'guideActiveTouch' : 'guideActiveKey', { name: I18n.core(run.coreId).activeName });
    }
  }

  function updateOnboarding() {
    if (!onboardingRun) return;
    if (activeHint && run.time >= activeHint.until) activeHint = null;
    if (!activeHint && run.time >= nextHintAt) {
      const id = MAWUI.nextOnboardingHint(onboarding.seen, {
        phase: run.phase, devoured: run.metrics.massDevoured > 0, chain: run.metrics.longestChain > 0,
        leveled: run.level > 1, activeReady: run.activeRemaining === 0
      });
      if (id) {
        activeHint = { id, until: run.time + 5.5 };
        persistOnboarding({ seen: [id] });
      }
    }
    const show = Boolean(activeHint && run.phase === 'running');
    toast.hidden = !show;
    if (show) setText(toastText, onboardingText(activeHint.id));
  }

  function dismissOnboarding() {
    if (!activeHint) return;
    activeHint = null;
    nextHintAt = run.time + .65;
    toast.hidden = true;
  }

  toastDismiss.addEventListener('click', dismissOnboarding);

  function findBoss() {
    let knight = null;
    for (const e of run.enemies) {
      if (!e.boss || e.dead) continue;
      if (e.type === 'dwarf') return e;
      knight ??= e;
    }
    return knight;
  }

  function updateCombatHud() {
    const damage = run.damageFx, hurtAge = run.time - damage.time;
    const contact = damage.contact && hurtAge < .74;
    const hurt = hurtAge < .24, critical = run.lowHull;
    const label = contact ? 'hudContact' : critical ? 'hudCritical' : 'hudHull';
    if (label !== hullKey) {
      hullKey = label;
      hpLabel.textContent = tr(label);
    }
    hpBlock.classList.toggle('is-hurt', hurt);
    hpBlock.classList.toggle('is-critical', critical);
    hpBlock.classList.toggle('is-contact', contact);
    chainEl.classList.toggle('is-expiring', run.chainExpiring);

    const alert = run.visibleBanner;
    if (alert !== lastBanner) {
      lastBanner = alert;
      banner.hidden = !alert;
      if (alert) {
        banner.classList.toggle('dwarf', alert.boss === 'dwarf');
        banner.classList.toggle('is-boss', Boolean(alert.boss));
        banner.classList.toggle('is-warning', Boolean(alert.warning));
        setText(bannerTitle, alert.title);
        setText(bannerSub, alert.sub);
      }
    }
  }

  function updateHud(force = false, boss = findBoss()) {
    updateCombatHud();
    const tick = Math.floor(run.time * 15);
    if (!force && tick === hudTick) return;
    hudTick = tick;

    const hpFrac = Math.max(0, run.hp / run.maxHp);
    setText(el('hp-value'), Math.ceil(run.hp) + ' / ' + run.maxHp);
    el('hp-bar').style.transform = 'scaleX(' + hpFrac + ')';
    if (hpFrac > hpTrail) hpTrail = hpFrac;
    hpTrailEl.style.transform = 'scaleX(' + hpTrail + ')';

    const massInt = Math.floor(run.mass);
    const massEl = el('mass-value');
    setText(massEl, massInt);
    if (massInt > prevMass + 2) massPopUntil = run.time + .15;
    massEl.classList.toggle('pop', !reduced && run.time < massPopUntil);
    prevMass = massInt;
    const sampleAge = run.time - massSampleTime;
    if (sampleAge >= .5) {
      massRate = (run.mass - massSample) / sampleAge;
      massSampleTime = run.time;
      massSample = run.mass;
    }
    const trend = massRate >= .05 ? 'Up' : massRate <= -.05 ? 'Down' : 'Steady';
    const trendEl = el('mass-trend');
    if (trendEl.dataset.trend !== trend) trendEl.dataset.trend = trend;
    setText(trendEl, tr('hudMass' + trend, { n: Math.abs(massRate).toFixed(1) }));
    setText(el('mass-evaporation'), tr('hudEvaporation', { n: (run.mass * run.stats(hudStats).evaporation).toFixed(1) }));

    const xpNeeded = MAW.xpNeeded(run.level), xpFrac = Math.min(1, run.xp / xpNeeded);
    setText(el('level-value'), tr('hudLevel', { n: run.level }));
    setText(el('xp-value'), tr('hudXP', { n: Math.min(xpNeeded, Math.floor(run.xp)), max: xpNeeded }));
    el('xp-bar').style.transform = 'scaleX(' + xpFrac.toFixed(4) + ')';

    setText(el('run-time'), timeText(run.elapsedSeconds));
    const waveNum = 1 + Math.floor(run.waveTime / 60);
    const modeName = run.overrun ? tr('overrun') : I18n.mode(run.modeId).name;
    setText(el('wave'), run.mode.endless
      ? tr('waveEndless', { mode: modeName, w: String(waveNum).padStart(2, '0') })
      : tr('waveFinite', { mode: modeName, w: String(Math.min(10, waveNum)).padStart(2, '0') }));
    if (!upcoming || upcoming.at <= run.time) {
      const last = upcoming?.at ?? 0;
      upcoming = run.nextEvent();
      if (upcoming) upcoming.from = Math.max(MAW.DURATION, last);
    }
    const looping = Boolean(run.mode.endless && run.time >= MAW.DURATION && upcoming);
    const progress = looping ? (run.time - upcoming.from) / (upcoming.at - upcoming.from) : run.waveTime / MAW.DURATION;
    flightBar.classList.toggle('is-looping', looping);
    flightBar.style.transform = 'scaleX(' + progress + ')';
    if (!looping) for (const m of milestones) {
      m.classList.toggle('passed', progress * 100 >= Number(m.dataset.mark));
    }
    if (nextEvent.hidden !== !upcoming) nextEvent.hidden = !upcoming;
    if (upcoming) {
      setText(el('next-event-name'), tr('hudNext', { name: tr('upcoming')[upcoming.id] }));
      setText(el('next-event-time'), timeText(Math.max(1, Math.ceil(upcoming.at - run.time))));
    }

    const goal = run.chainGoal;
    const pulse = reduced ? 0 : Math.max(0, 1 - (run.time - run.intakeAt) / .19);
    if (pulse !== chainPulse) {
      chainPulse = pulse;
      chainCells.style.transform = pulse ? 'scaleY(' + (1 + pulse * .55) + ')' : '';
    }
    const shownChain = Math.min(goal, run.chain);
    const chainLit = run.collapse ? goal : shownChain;
    chainEl.classList.toggle('active', Boolean(run.collapse));
    setText(el('chain-count'), run.collapse ? tr('hudBurst') : shownChain + '/' + goal);
    if (goal !== displayedGoal || chainLit !== displayedChain) {
      const cells = chainCells.children;
      for (let i = 0; i < cells.length; i++) {
        if (goal !== displayedGoal) cells[i].hidden = i >= goal;
        cells[i].classList.toggle('lit', i < chainLit);
      }
      if (goal !== displayedGoal) chainCells.style.gridTemplateColumns = 'repeat(' + goal + ', 1fr)';
      displayedGoal = goal;
      displayedChain = chainLit;
    }
    const chainRem = run.collapse ? 1 : (run.chain > 0 ? MAW.clamp((run.chainUntil - run.time) / run.chainWindow, 0, 1) : 0);
    el('chain-timer').style.transform = 'scaleX(' + chainRem + ')';

    // Timed buffs from anomalies and core actives.
    const buffs = run.activeBuff();
    let attached = 0;
    for (const e of run.enemies) if (e.attached && !e.dead) attached++;
    const drain = attached ? '<span class="buff-pill drain">' +
      tr('hudLeech', { n: attached, loss: attached * MAW.LEECH_DRAIN }) + '</span>' : '';
    const shell = run.shielded ? '<span class="buff-pill">' + tr('shellReady') + '</span>' : '';
    const markup = drain + shell + buffs.map(b =>
      '<span class="buff-pill" style="--buff-color:' + b.color + '">' + b.name + ' <b>' + tr('hudSeconds', { n: Math.ceil(b.rem) }) + '</b></span>'
    ).join('');
    if (markup !== buffMarkup) {
      buffMarkup = markup;
      el('buff-strip').innerHTML = markup;
    }

    // Every core has an active skill, so the button is always shown.
    if (blinkAction.hidden) blinkAction.hidden = false;
    const act = run.activeStatus();
    const actReady = act.remaining <= 0;
    blinkAction.classList.toggle('is-ready', actReady);
    blinkAction.classList.toggle('is-queued', Boolean(run.bufferedActive));
    // Keep pointer input available between HUD ticks. The engine validates cooldown and the input buffer.
    const disabled = String(!run.acceptsActiveInput);
    if (blinkAction.getAttribute('aria-disabled') !== disabled) blinkAction.setAttribute('aria-disabled', disabled);
    setText(el('blink-label'), act.name);
    setText(el('blink-state'), skillState(act.remaining));
    const meter = el('burst-state');
    if (meter.hidden !== (run.starburst === null)) meter.hidden = run.starburst === null;
    blinkAction.classList.toggle('is-charged', run.starburstReady);
    if (!meter.hidden) setText(meter, run.starburstReady ? tr('burstFull') :
      tr('burstCharge', { n: run.starburst, max: MAW.STARBURST.charge }));
    el('blink-cd').style.transform = 'scaleX(' + (1 - MAW.clamp(act.remaining / act.max, 0, 1)) + ')';

    setText(el('kills-value'), run.kills);

    if (bossPanel.hidden !== !boss) bossPanel.hidden = !boss;
    if (boss) {
      const bFrac = Math.max(0, boss.hp / boss.maxHp);
      if (boss.id !== prevBossId) { prevBossId = boss.id; bossTrail = bFrac; bossTrailHold = 0; prevBossHp = boss.hp; }
      else if (boss.hp < prevBossHp - .5) bossTrailHold = .22;
      if (bFrac > bossTrail) bossTrail = bFrac;
      prevBossHp = boss.hp;
      setText(el('boss-name'), boss.type === 'knight' ? tr('bossKnight') : tr('bossDwarf'));
      setText(el('boss-hp-pct'), Math.max(1, Math.ceil(bFrac * 100)) + '%');
      el('boss-bar').style.transform = 'scaleX(' + bFrac + ')';
      el('boss-trail').style.transform = 'scaleX(' + bossTrail + ')';
      let intent = '';
      if (boss.ringAim !== null || (boss.type === 'dwarf' && run.bossWaves.length)) intent = boss.type === 'dwarf' ? tr('intentDwarfNova') : tr('intentKnightRing');
      else if (boss.windup > 0) intent = boss.type === 'dwarf' ? tr('intentDwarfSlam') : tr('intentKnightDash');
      setText(el('boss-intent'), intent);
    } else {
      prevBossId = null;
    }

    const guide = el('guide'), bounty = run.breach, relay = run.relay;
    guide.classList.toggle('bounty', Boolean(bounty));
    guide.classList.toggle('relay', !bounty && Boolean(relay));
    guide.classList.toggle('surge', !bounty && !relay && Boolean(run.collapse));
    if (bounty) {
      const seconds = Math.max(1, Math.ceil(bounty.until - run.time));
      setText(guide, bounty.target
        ? tr('guideBountyTarget', { dm: bounty.bounty, s: seconds })
        : tr('guideBountyBeacon', { dm: bounty.bounty, s: seconds }));
    } else if (relay) {
      setText(guide, tr('guideRelay', { n: relay.index + 1, s: Math.max(1, Math.ceil(relay.until - run.time)) }));
    } else if (run.anomaly && !run.collapse) {
      const sec = Math.max(1, Math.ceil(run.anomaly.until - run.time));
      setText(guide, tr('guideAnomaly', { s: sec }));
    } else setText(guide, run.collapse ? tr('guideCollapse') : '');
    updateOnboarding();
    equipment();
    syncMusicState(boss);
  }

  function rankPips(current, max) {
    let html = '<span class="rank-pips" aria-hidden="true">';
    for (let i = 0; i < max; i++) {
      const cls = i < current ? 'filled' : i === current ? 'next' : '';
      html += '<i class="' + cls + '"></i>';
    }
    return html + '</span>';
  }

  function pathBadge(id) {
    const next = run.pathPreview(id);
    if (!next) return '';
    const { path, points, awakens, matched } = next;
    const current = run.pathPoints[path], info = tr('pathInfo')[path];
    const progress = current < points ? current + ' → ' + points : points + '/8';
    let hint = '';
    if (awakens) hint = tr('pathReady') + ' · ' + info.nodes[2];
    else if (points === 3 || points === 5) hint = tr('pathUnlock') + ' · ' + info.nodes[points === 3 ? 0 : 1];
    else if (points === 8 && run.awakened !== path) hint = tr(run.awakened ? 'pathClosed' : 'pathNeed');
    else if (points === 7 && !matched && !run.awakened) hint = tr('pathNeed');
    if (next.guards) hint = (hint ? hint + ' + ' : '') + tr('pathGuard');
    return '<span class="card-path" style="--path:' + Catalog.paths[path].color + '">' + info.name + ' ' + progress +
      (hint ? '<b>' + hint + '</b>' : '') + '</span>';
  }

  const nodeIcons = {
    storm: [
      'M4 12h9L9 17h8l-3 6 13-13h-9l4-6 M3 20h5 M20 24h7',
      'M6 7l7 8 12-8 M13 15l-5 10 M13 15l12 9 M4 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M23 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M6 25h4 M23 24h4',
      'M20 2 5 18h10l-3 12 15-17H17z M6 12a11 11 0 0 1 8-7 M26 20a11 11 0 0 1-8 7'
    ],
    tide: [
      'M4 8h6v6 M10 14 3 7 M28 24h-6v-6 M22 18l7 7 M7 19a10 10 0 0 0 11 7 M25 13a10 10 0 0 0-11-7 M13 16a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
      'M3 13q6-8 13 0t13 0 M3 20q6-8 13 0t13 0 M16 4v4 M16 24v4',
      'M27 21C11 34 2 23 4 14 6 3 21 1 26 10c-10-5-17 7-9 10 6 2 9-4 4-6 M7 26q10 8 20-1 M30 15q-3 11-15 9'
    ],
    drift: [
      'M3 11l13 6 13-6-5 9-8 4-8-4z M11 7l5 3 5-3',
      'M3 16h26 M3 16l7-6 M3 16l7 6 M29 16l-7-6 M29 16l-7 6 M16 5v22',
      'M30 2 18 21l-2-6-7-1z M3 23l9-5 M8 29l7-8 M20 25l2-3 M7 5v6 M4 8h6'
    ]
  };
  function pathIcon(id, tier=2) {
    return '<svg class="path-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + nodeIcons[id][tier] + '"/></svg>';
  }

  function pathMeter(points, preview=points) {
    let ticks = '';
    for (let n=1;n<=8;n++) ticks += '<i class="' + (n<=points ? 'lit' : n<=preview ? 'adding' : '') + '"></i>';
    return '<span class="tree-meter" aria-hidden="true">' + ticks + '</span>';
  }

  const pathCosts = [3,5,8];
  function nodeOffer(build,id,tier) {
    if (build.phase!=='draft' || (tier===2 ? build.awakened : build.pathPoints[id]>=pathCosts[tier])) return '';
    const picks = [];
    build.choices.forEach((card,i) => {
      if (Catalog.pathOf[card.id]!==id) return;
      const next = build.pathPreview(card.id);
      if (tier===2 ? next.awakens : next.points>=pathCosts[tier]) picks.push(i+1);
    });
    return picks.length ? tr('pathPickNow',{keys:picks.join(' / ')}) : '';
  }

  function treeDetail(build, id, tier) {
    const def = Catalog.paths[id], { name, nodes, effects } = tr('pathInfo')[id];
    const points = build.pathPoints[id] || 0, remaining = pathCosts[tier] - points;
    const mutations = new Set(build.mutations);
    const owned = new Set([...(build.weapons || []).map(w => w.id), ...Object.keys(build.passives || {})]);
    const piece = (label, has) => '<span' + (has ? ' class="owned">✓ ' : '>') + label + '</span>';
    const parts = def.cards.map(key => piece((Catalog.weapons[key] ? I18n.weapon(key) : I18n.passive(key)).name, owned.has(key)));
    const traits = def.traits.map(key => piece(I18n.mutation(key).name,mutations.has(key)));
    const needs = [];
    if (tier===2 && build.awakened && build.awakened!==id) needs.push(tr('pathClosed'));
    else {
      if (remaining>0) needs.push(tr('pathGap',{n:remaining}));
      if (tier===2 && !def.traits.some(key => mutations.has(key))) needs.push(tr('pathNeed'));
      const offer = nodeOffer(build,id,tier);
      if (offer) needs.push(offer);
    }
    const boosted = tier===2 && (build.attuned===id ? build.training : !build.attuned && build.trainingRanks?.[id])===3;
    return '<div class="node-info" style="--path:' + def.color + '"><h4>' + name + ' · ' + nodes[tier] +
      '<small>' + (needs.join(' · ') || tr('pathActive')) + '</small></h4><p>' + effects[tier] +
      (boosted ? ' · ' + tr(build.attuned ? 'pathPower' : 'pathPowerIf',{name}) : '') + '</p><div class="tree-parts">' + parts.join('') +
      '</div><div class="tree-parts"><b>' + tr('pathTraits') + '</b>' + traits.join('') + '</div></div>';
  }

  function skillTree(build, inspected) {
    const info = tr('pathInfo'), ids = Object.keys(Catalog.paths);
    const focus = inspected?.branch || build.awakened || build.attuned || ids.reduce((a,b) => build.pathPoints[b]>build.pathPoints[a] ? b : a);
    const index = inspected ? Number(inspected.tier) : build.pathPoints[focus]>=5 ? 2 : build.pathPoints[focus]>=3 ? 1 : 0;
    const tags = [], branches = [];
    let hasOffer = false;
    for (const id of ids) {
      const { name, nodes } = info[id], points = build.pathPoints[id] || 0;
      const awake = build.awakened===id, selected = build.attuned===id;
      const color = ' style="--path:' + Catalog.paths[id].color + '"';
      const label = awake ? tr('pathAwake',{name}) : name + ' ' + points + '/8';
      tags.push('<span class="tree-tag' + (selected ? ' is-focus' : '') + '"' + color + '>' +
        pathIcon(id) + '<span>' + label + (selected ? '<span class="sr-only"> · ' + tr('pathChosen') + '</span>' : '') +
        pathMeter(points) + '</span></span>');
      const steps = pathCosts.map((cost,i) => {
        const lit = i===2 ? awake : points>=cost;
        const lock = i===2 && build.awakened && !awake;
        const offer = nodeOffer(build,id,i);
        if (offer) hasOffer = true;
        const status = lock ? tr('pathClosed') : lit ? tr('pathActive') : offer;
        const previous = pathCosts[i-1] || 0;
        const fill = Math.min(1,Math.max(0,(points-previous)/(cost-previous)));
        return '<button type="button" class="tree-node' + (lit ? ' on' : lock ? ' sealed' : offer ? ' ready' : '') +
          '" style="--fill:' + fill*100 + '%" data-action="inspect" data-branch="' + id + '" data-tier="' + i + '" aria-controls="tree-detail" aria-pressed="' +
          (id===focus && i===index) + '"><span class="node-orbit">' + pathIcon(id,i) + '<i>' + cost + '</i></span>' +
          '<b>' + nodes[i] + '</b><span class="sr-only">' + name + ' ' + status + '</span></button>';
      }).join('');
      const status = build.guardPath===id ? tr('pathGuard') : selected ? tr('pathChosen') : '';
      branches.push('<section class="tree-branch' + (selected ? ' is-focus' : '') + '" data-path="' + id + '"' + color + '>' +
        '<h4><span>' + name + '</span><small>' + (status || points + '/8') + '</small></h4>' + steps + '</section>');
    }
    const core = Math.max(0,Object.keys(Catalog.cores).indexOf(build.coreId));
    const root = '<div class="tree-core" aria-hidden="true"><i class="orb-art" style="background-position:' +
      (core%4)*100/3 + '% ' + (core<4 ? 0 : 100) + '%"></i></div>';
    return '<div class="skill-tree"><button type="button" class="tree-toggle" data-action="tree" aria-expanded="' + Boolean(inspected) + '" aria-controls="tree-list">' +
      '<b>' + (build.coreId ? tr('treeName') : tr('pathPreviewTitle')) + '</b>' + tags.join('') + '</button>' +
      '<div id="tree-list"' + (inspected ? '' : ' hidden') + '><div class="tree-chart">' + root + '<div class="tree-lanes">' + branches.join('') + '</div></div>' +
      '<div id="tree-detail" aria-live="polite">' + treeDetail(build,focus,index) + '</div>' +
      '<p>' + (hasOffer ? '<b class="offer-key">✦ ' + tr('pathAvailable') + '</b> ' : '') + tr('treeGuide') +
      '</p><p>' + tr('guardGuide') + '</p></div></div>';
  }

  function branchCard(id, i) {
    const { path, points, rank, offers, guards, repair, awakens } = run.pathPreview(id);
    const info = tr('pathInfo')[path], current = run.pathPoints[path], mutation = I18n.mutation(id);
    const route = pathCosts.map((cost,tier) => {
      const state = cost<=current ? ' on' : cost<=points ? ' new' : '';
      return '<span class="route-stop' + state + '"><i>' + cost + '</i>' + info.nodes[tier] + '</span>';
    }).join('');
    const perks = [offers===1 ? tr('pathFirst') : tr('pathSecond')];
    if (rank>=2) perks.push(tr('pathBonus'));
    if (rank===3) perks.push(tr('pathPower'));
    const healed = Math.floor(repair);
    const guard = healed ? tr('guardRepair',{n:healed}) : tr('guardNow');
    return '<button type="button" class="draft-card is-mutation branch-card" data-path="' + path + '" style="--path:' + Catalog.paths[path].color +
      '" data-pick="' + i + '"><span class="branch-illustration" aria-hidden="true"></span>' +
      '<span class="card-key">' + (i+1) + '</span><span class="branch-head">' + info.name +
      '<b>' + info.role + '</b><span>' + current + ' → ' + points + '<small>/8</small></span></span>' + pathMeter(current,points) +
      '<span class="branch-route">' + route + '</span>' +
      '<span class="branch-outcome">' + (guards ? guard + ' · ' : '') +
      (awakens ? tr('pathReady') : tr('pathRemaining',{n:8-points})) + '</span>' +
      '<span class="branch-trait">' + glyph(id,Catalog.mutations[id].color) + '<strong>' + mutation.name +
      '</strong><small>' + mutation.tag + '</small></span><p>' + mutation.description + ' <em>' + mutation.stat + '</em></p>' +
      '<span class="branch-perks">' + perks.map(p => '<span>' + p + '</span>').join(' · ') + '</span></button>';
  }

  function draft(keepTree=false) {
    const mutation = run.choices[0]?.kind === 'mutation';
    const choosing = mutation && run.level===Catalog.mutationLevels[0] && !run.mutations.size;
    const cards = run.choices.map((card, i) => {
      if (choosing) return branchCard(card.id,i);
      const def = (mutation ? Catalog.mutations : card.kind === 'weapon' ? Catalog.weapons :
        card.kind === 'passive' ? Catalog.passives : Catalog.emergency)[card.id];
      let name = '', desc = '', tag = tr('tagEmergency'), stat = tr('statInstant'), pips = '', evolve = false;
      if (mutation) {
        const m = I18n.mutation(card.id);
        name = m.name; desc = m.description; tag = m.tag; stat = m.stat;
      } else if (card.kind === 'weapon') {
        const wt = I18n.weapon(card.id);
        const w = run.weapons.find(item => item.id === card.id), n = w?.level || 0;
        const maxBase = def.damage.length - 1;
        evolve = n === maxBase;
        const rank = card.focus ? tr('tagFocus') : n ? tr('tagUpgrade') : tr('tagNewWeapon');
        tag = (def.outer ? tr('hudOuter') : tr('hudInner')) + ' · ' + (evolve ? tr('tagEvolve') : rank);
        if (evolve && run.starburst === null) tag = tr('tagStarburst');
        const unit = card.id === 'tether' ? tr('statDps') : tr('statDmg');
        stat = evolve ? tr('statAwakened', { u: unit, v: def.damage[n] }) : n ? unit + def.damage[n - 1] + ' → ' + def.damage[n] : unit + def.damage[0] + ' · LV.1';
        const [label, values] = def.radius && !(def.shots && evolve) ? ['statRadius', def.radius] :
          def.shots ? ['statShots', def.shots] : def.targets ? ['statTargets', def.targets] :
          def.limit ? ['statMines', def.limit] : ['statRate', def.rate];
        const from = n && values[n - 1] !== values[n] ? values[n - 1] + ' → ' : '';
        stat += '<span class="card-detail">' + tr(label) + from + values[n] + '</span>';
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
        if (card.id === 'snack' && run.snackOverdrive) desc += ' ' + tr('snackBoost', { s: run.snackOverdrive });
        stat += ' · ' + (card.id === 'repair'
          ? Math.ceil(run.hp) + ' → ' + Math.min(run.maxHp, Math.ceil(run.hp + def.amount))
          : Math.floor(run.mass) + ' → ' + Math.floor(run.mass + def.amount));
      }
      const synergies = mutation || card.kind === 'emergency' ? [] : run.previewSynergies(card.id);
      const synHtml = synergies.map(syn => {
        const text = I18n.synergy(syn.id);
        return '<div class="card-synergy" style="--syn-color:' + syn.color + '">' + tr('synergyCallout', { name: text.name }) + '<span>' + text.description + '</span></div>';
      }).join('');
      const visual = card.kind === 'weapon'
        ? '<canvas class="weapon-sketch" data-sketch="' + card.id + '" aria-hidden="true"></canvas>'
        : '<canvas class="weapon-sketch" data-passive-sketch="' + card.id + '" aria-hidden="true"></canvas>';
      return '<button type="button" class="draft-card' + (mutation ? ' is-mutation' : evolve ? ' is-evolve' : '') + (synergies.length ? ' has-synergy' : '') + '" style="--accent:' + def.color + '" data-pick="' + i + '">' +
        '<div class="card-stage">' + visual + '<span class="card-key">' + (i + 1) + '</span></div>' +
        '<div class="card-meta"><span class="card-type">' + tag + '</span>' + pips + '</div>' +
        '<strong>' + name + '</strong>' + pathBadge(card.id) + '<p>' + desc + '</p>' + synHtml +
        '<div class="card-foot"><span class="card-stat">' + stat + '</span>' +
        (card.kind === 'emergency' ? '' : glyph(card.id, def.color)) + '</div></button>';
    }).join('');

    const innerCount = run.weapons.filter(w => !Catalog.weapons[w.id].outer).length;
    const outerCount = run.weapons.filter(w => Catalog.weapons[w.id].outer).length;
    const canReroll = run.canReroll(), maxedReroll = run.rerolls > 0 && !canReroll;
    const target = canReroll && run.rerollTarget();
    const focus = target && (target.kind === 'weapon' ? I18n.weapon(target.id) : I18n.passive(target.id));
    const statusStrip =
      '<div class="draft-status-strip">' +
      '<span>' + tr('stripHull') + '<b>' + Math.ceil(run.hp) + ' / ' + run.maxHp + '</b></span>' +
      '<span>' + tr('stripMass') + '<b>' + Math.floor(run.mass) + '</b></span>' +
      '<span>' + tr('stripInner') + '<b>' + innerCount + ' / ' + innerSlots + '</b></span>' +
      '<span>' + tr('stripOuter') + '<b>' + (run.outerUnlocked ? outerCount + ' / ' + outerSlots : tr('stripLocked')) + '</b></span>' +
      '<button type="button" class="reroll-btn" data-action="reroll"' + (canReroll ? '' : ' disabled') +
      (maxedReroll ? ' title="' + tr('rerollMaxedTitle') + '"' : '') + '><span>' +
      (maxedReroll ? tr('rerollMaxed') : tr('rerollLabel') + ' ' + (!hintForTouch && canReroll ? '<kbd>R</kbd>' : '') + ' <em>' + run.rerolls + '</em>') + '</span>' +
      (focus ? '<small>' + tr('rerollFocus', { name: focus.name }) + '</small>' : '') + '</button>' +
      '</div>';

    let xp = run.xp, nextLevel = run.level;
    while (xp >= MAW.xpNeeded(nextLevel)) xp -= MAW.xpNeeded(nextLevel++);
    const pending = nextLevel > run.level ? ' · ' + tr('draftPending', { n: nextLevel - run.level }) : '';
    const draftHint = activeHint?.id === 'draft'
      ? '<div class="hint-toast draft-onboarding"><span role="status">' + onboardingText('draft') + '</span>' + dismissHintButton() + '</div>'
      : '<span class="draft-hint">' + (hintForTouch ? tr('draftHintTouch') : tr('draftHintKey', { keys: run.choices.map((_, i) => i + 1).join(' / ') })) + '</span>';

    const continuing = dialog.open && dialog.dataset.kind === 'draft';
    const inspected = keepTree && !el('tree-list').hidden ? content.querySelector('.tree-node[aria-pressed="true"]').dataset : null;
    const scroll = dialog.scrollTop;
    const round = mutation ? '<span class="mutation-round">' + tr('mutationRound', { n: run.mutations.size + 1 }) +
      (run.guardPath ? '' : ' · ' + tr('mutationPath')) + '</span>' : '';
    const awakens = run.takeAllAwakening();
    const takeAll = run.canTakeAll() ? '<button type="button" class="take-all" data-action="take-all">' +
      (hintForTouch ? '' : '<kbd>T</kbd> ') + tr('takeAll') +
      (awakens ? ' · ' + tr('pathAwake',{name:tr('pathInfo')[awakens].name}) : '') + '</button>' : '';
    dialogShow('draft',
      '<div class="draft-stage' + (continuing ? ' is-continuing' : '') + '">' +
      '<div class="draft-head">' +
      '<div class="draft-title-row"><span class="draft-lv-tag">LV.' + run.level + pending + '</span><h2 id="dialog-title">' +
      (choosing ? tr('choosePath') : tr(mutation ? 'mutationTitle' : 'draftTitle')) + '</h2></div>' + round +
      takeAll + draftHint +
      '</div>' + skillTree(run,inspected) +
      '<div class="draft-grid" style="--choices:' + run.choices.length + '">' + cards + '</div>' +
      statusStrip + '</div>');
    if (inspected) dialog.scrollTop = scroll;
  }

  function buildOverview(build, title) {
    const weapons = build.weapons.map(w => {
      const def = Catalog.weapons[w.id], wt = I18n.weapon(w.id);
      return '<li class="build-item' + (w.evolved ? ' evolved' : '') + '">' + glyph(w.id, def.color) +
        '<div><strong>' + (w.evolved ? wt.evo : wt.name) + '</strong><small>' + tr(w.evolved ? 'buildEvolvedRank' : 'buildRank', { n: w.level }) + '</small></div></li>';
    }).join('');
    const passives = Object.entries(build.passives).map(([id, n]) => {
      const def = Catalog.passives[id], pt = I18n.passive(id);
      return '<li class="build-item">' + glyph(id, def.color) + '<div><strong>' + pt.name + '</strong><small>' + tr('buildRank', { n }) + '</small></div></li>';
    }).join('');
    const synergies = [...build.synergies].map(id => {
      const def = Catalog.synergies[id], st = I18n.synergy(id);
      return '<li class="build-item resonance" style="--syn-color:' + def.color + '"><div><strong>' + st.name + '</strong><small>' + st.description + '</small></div></li>';
    }).join('');
    const group = (label, items) => '<div class="build-group"><h4>' + tr(label) + '</h4>' +
      (items ? '<ul>' + items + '</ul>' : '<p>' + tr('buildEmpty') + '</p>') + '</div>';
    const mutations = [...build.mutations];
    const traits = mutations.map(id => {
      const m = I18n.mutation(id), color = Catalog.mutations[id].color;
      return '<li class="build-item">' + glyph(id, color) + '<div><strong style="color:' + color + '">' + m.name +
        '</strong><small>' + m.description + ' ' + m.stat + '</small></div></li>';
    }).join('');
    const next = Catalog.mutationLevels[mutations.length];
    const hint = title === 'pauseBuild' ? (next ? tr('mutationNext', { n: next }) : tr('mutationDone')) : '';
    return '<section class="build-overview"><h3>' + tr(title) + '</h3>' + skillTree(build) +
      (hint ? '<p class="mutation-next">' + hint + '</p>' : '') +
      (traits ? '<ul class="build-groups mutation-list">' + traits + '</ul>' : '') + '<div class="build-groups">' +
      group('buildWeapons', weapons) + group('hudPassives', passives) + group('buildResonances', synergies) + '</div></section>';
  }

  function pausePanel() {
    const s = run.stats(), ct = I18n.core(run.coreId);
    dialogShow('pause',
      '<div class="dialog-pad">' +
      modalHeader(tr('pauseTitle'), ct.name + ' · ' + modeLabel(run.modeId, run.overrun), timeText(run.elapsedSeconds)) +
      '<div class="stat-ledger cols-4">' +
      '<div class="ledger-col gold"><span>' + tr('pauseMass') + '</span><b>' + Math.floor(run.mass) + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('pauseLevel') + '</span><b>LV.' + run.level + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('pauseKills') + '</span><b>' + run.kills + '</b></div>' +
      '<div class="ledger-col"><span>' + tr('pausePull') + '</span><b>' + Math.round(s.pull) + '</b></div>' +
      '</div>' +
      '<div class="dialog-actions">' + action('resume', tr('btnResume'), true) + action('settings', tr('btnSettings')) +
      action('guide', tr('btnGuide')) + action('restart', tr('btnRestart')) + action('quit', tr('btnQuit')) + '</div>' +
      '<div class="pause-skill" style="--accent:' + run.core.color + '">' + emblem(run.coreId) + '<div class="active-head"><strong>' +
      ct.activeName + '</strong><span>' + (hintForTouch ? '' : tr('hintActiveKey') + ' · ') +
      skillState(run.activeRemaining) + '</span></div><p>' + ct.activeDesc + '</p>' +
      '<p>' + (run.starburst === null ? tr('burstUnlock') : tr('burstHelp', MAW.STARBURST)) + '</p></div>' +
      buildOverview(run, 'pauseBuild') + '<div class="build-note">' + tr('buildTag', { v: Catalog.version }) +
      ' · <span id="renderer-name">' + scene.renderer + '</span></div></div>');
  }

  const outcomeKeys = {
    won: ['resultWinTitle', 'resultWinBadge', 'result-win'],
    lost: ['resultLostTitle', 'resultLostBadge', 'result-lost'],
    retired: ['resultRetireTitle', 'resultRetireBadge', 'result-retired']
  };
  const resultNumber = n => n.toLocaleString(save.lang, { maximumFractionDigits: 1 });

  function bankRun() {
    if (banking) return banking;
    const finished = run, mode = finished.modeId, reward = finished.reward();
    const score = { bestTime: finished.elapsedSeconds, bestKills: finished.kills, bestLevel: finished.level };
    banking = flushPendingSaves(latest => MAWProgress.credit(latest, mode, score, reward, finished.overrun)).then(({ before }) => {
      if (run !== finished) return;
      result = MAWUI.summarizeRun(finished, recordFor(mode, before, finished.overrun));
      refreshProgress();
    });
    return banking;
  }

  async function settle() {
    const finished = run;
    audio.setWeaponDucked(false); audio.setCollapseDuck(false);
    await bankRun();
    if (run === finished) resultPanel();
  }

  function resultPanel() {
    const { time, phase, modeId, level, rewards, build, previous, best } = result;
    const [title, badge, badgeCls] = outcomeKeys[phase];
    const core = I18n.core(build.coreId);
    const hasPrevious = Object.values(previous).some(Boolean);
    const tip = phase === 'lost' && tr('defeatTips')[result.defeatCause];

    const cells = [
      ['resTime', timeText(time)], ['resLevel', level], ['resMass', resultNumber(result.massDevoured)],
      ['resDamage', resultNumber(result.damageTaken)], ['resDevoured', result.enemiesDevoured], ['resDestroyed', result.enemiesDestroyed],
      ['resCollapse', result.collapses], ['resChain', result.longestChain],
      ['resBosses', Catalog.modes[modeId].endless ? result.bossKills : result.bossKills + ' / 2'], ['resVolley', result.bestVolley],
      ['resElite', result.eliteKills], ['resRelays', result.relays]
    ].map(([key, value]) => '<div class="result-cell"><dt>' + tr(key) + '</dt><dd>' + value + '</dd></div>').join('');
    const records = [
      ['resTime', timeText(time), 'bestTime', timeText],
      ['resKills', result.kills, 'bestKills', String],
      ['resLevel', level, 'bestLevel', String]
    ].map(([key, value, metric, format]) => '<tr><th scope="row">' + tr(key) + '</th><td>' + value +
      (best[metric] > previous[metric] ? ' <span class="record-flag">' + tr('newRecord') + '</span>' : '') +
      '</td><td>' + (hasPrevious ? format(previous[metric]) : '—') + '</td></tr>').join('');

    dialogShow('result',
      '<div class="dialog-pad">' +
      '<div class="result-heading">' + modalHeader(tr(title), core.name + ' · ' + modeLabel(modeId, result.overrun), tr(badge), badgeCls) +
      closeButton('menu', tr('btnBackMenu')) + '</div>' +
      (tip ? '<p class="defeat-tip"><strong>' + tr('lastHit') + '</strong> ' + tip + '</p>' : '') +
      '<dl class="results-grid">' + cells + '</dl>' +
      '<div class="reward-panel"><div class="reward-total"><span>' + tr('rewardTotal') + '</span><strong>+' + rewards.total + ' DM</strong></div>' +
      '<div class="reward-breakdown"><span>' + tr('rewardMass', { n: rewards.mass }) + '</span><span>' + tr('rewardTime', { n: rewards.time }) +
      '</span><span>' + tr('rewardBoss', { n: rewards.bosses }) + '</span>' +
      (rewards.bounty ? '<span>' + tr('rewardBounty', { n: rewards.bounty }) + '</span>' : '') +
      (rewards.overrun ? '<span>' + tr('rewardOverrun', { n: rewards.overrun }) + '</span>' : '') + '<span>' + tr('rewardHeld', { n: save.dm }) + '</span></div></div>' +
      '<div class="dialog-actions">' +
      action('retry', tr('btnRetry') + (hintForTouch ? '' : '<kbd class="launch-key">Enter</kbd>'), true) +
      action('copy', tr('copySummary')) +
      action('archive', freeTraining() ? tr('btnArchive') + ' · ' + tr('freeTraining') :
        canAffordArchive() ? tr('btnArchiveReady') : tr('btnArchive')) + '</div><p id="copy-status" class="copy-status" role="status"></p>' +
      '<textarea id="copy-text" aria-label="' + tr('copySummary') + '" rows="4" readonly hidden></textarea>' +
      '<section class="result-record"><h3 id="records-heading">' + tr('recordComparison') + '</h3>' +
      '<table class="panel-table" aria-labelledby="records-heading"><thead><tr><th scope="col">' + tr('recordMetric') + '</th><th scope="col">' + tr('recordCurrent') +
      '</th><th scope="col">' + tr('recordPrevious') + '</th></tr></thead><tbody>' + records + '</tbody></table></section>' +
      (result.starbursts ? '<p class="build-note">' + tr('resStarbursts', { n:result.starbursts }) + '</p>' : '') +
      buildOverview(build, 'finalBuild') + '</div>');
  }

  async function copySummary(button) {
    const status = el('copy-status'), fallback = el('copy-text');
    const stat = (key, value) => tr('summaryField', { label: tr(key), value });
    const { phase, modeId, build, time, level, rewards } = result;
    const text = [
      tr('summaryHeading', { result: tr(outcomeKeys[phase][1]), mode: modeLabel(modeId, result.overrun), core: I18n.core(build.coreId).name }),
      [stat('resTime', timeText(time)), stat('resLevel', level), stat('resMass', resultNumber(result.massDevoured)), stat('rewardTotal', rewards.total + ' DM')].join(' · '),
      [stat('resDevoured', result.enemiesDevoured), stat('resDestroyed', result.enemiesDestroyed), stat('resCollapse', result.collapses),
        stat('resChain', result.longestChain), stat('resDamage', resultNumber(result.damageTaken))].join(' · '),
      build.attuned && stat('pathChosen', tr('pathInfo')[build.attuned].name),
      build.mutations.length && stat('mutationTitle', build.mutations.map(id => I18n.mutation(id).name).join(' / ')),
      build.awakened && tr('pathAwake',{name:tr('pathInfo')[build.awakened].name}),
      result.relays && stat('resRelays', result.relays),
      result.starbursts && tr('resStarbursts', { n:result.starbursts })
    ].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      if (status === el('copy-status')) { fallback.hidden = true; setText(status, tr('summaryCopied')); }
    } catch {
      if (status !== el('copy-status')) return;
      fallback.value = text;
      fallback.hidden = false;
      fallback.focus(); fallback.select();
      let copied = false;
      try { copied = document.execCommand?.('copy'); } catch { /* The selected text remains available. */ }
      if (copied) {
        fallback.hidden = true;
        button.focus();
        setText(status, tr('summaryCopied'));
      } else setText(status, tr('summaryCopyManual'));
    }
  }

  function clearFrame() { if (frameId) cancelAnimationFrame(frameId); frameId = 0; lastStamp = null; accum = 0; hitstop = 0; }
  function schedule() { clearFrame(); frameId = requestAnimationFrame(frame); }

  function playRunSounds() {
    const c = run.collapse;
    audio.setWeaponDucked(Boolean(c && !c.fired && c.age >= MAW.CHAIN.charge - .18));
    audio.setCollapseDuck(Boolean(c && !c.fired && c.age >= MAW.CHAIN.charge - .26));
    let swallow;
    for (const event of run.sounds) {
      if (event.id === 'eat') {
        if (!swallow || event.chain > swallow.chain) swallow = event;
      } else if (event === 'active') audio.sfx(event, { core: run.coreId });
      else if (typeof event === 'string') audio.sfx(event);
      else audio.sfx(event.id, event);
    }
    if (swallow) audio.sfx('eat', swallow);
    run.sounds.length = 0;
  }

  function stepDamageTrails(realDt, boss) {
    if (run.damageFx.time !== lastDamageAt) {
      lastDamageAt = run.damageFx.time;
      hpTrailHold = .24;
    }
    const curHpFrac = Math.max(0, run.hp / run.maxHp);
    if (hpTrail > curHpFrac) {
      if (hpTrailHold > 0) hpTrailHold = Math.max(0, hpTrailHold - realDt);
      else hpTrail = Math.max(curHpFrac, hpTrail - Math.max(.18, (hpTrail - curHpFrac) * 4.5) * realDt);
    }
    if (boss) {
      const bFrac = Math.max(0, boss.hp / boss.maxHp);
      if (bossTrail > bFrac) {
        if (bossTrailHold > 0) bossTrailHold = Math.max(0, bossTrailHold - realDt);
        else bossTrail = Math.max(bFrac, bossTrail - Math.max(.18, (bossTrail - bFrac) * 4.5) * realDt);
      }
    }
  }

  function frame(stamp) {
    frameId = 0;
    if (!run || run.phase !== 'running') return;
    const startWork = performance.now();
    const frameMs = lastStamp === null ? 0 : stamp - lastStamp;
    const realDt = Math.min(.10, frameMs / 1000);
    lastStamp = stamp;

    const frozen = Math.min(hitstop, realDt);
    if (frozen > 0) {
      hitstop -= frozen;
      scene.stepFx(frozen * .38, run.collapse);
    }
    if (frozen && frozen === realDt) {
      stepDamageTrails(realDt, findBoss());
      scene.draw(run, stick, shakeEnabled());
      scene.sampleFrame(performance.now() - startWork, frameMs);
      frameId = requestAnimationFrame(frame);
      return;
    }

    accum += realDt - frozen;
    const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (stick?.mx || 0);
    const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + (stick?.my || 0);

    while (accum >= fixed && run.phase === 'running') {
      run.step(fixed, mx, my);
      accum -= fixed;
    }

    const feedback = scene.sync(run, realDt - frozen);
    playRunSounds();
    if (feedback.hits > 0) audio.sfx('hit', { dmg: feedback.maxDmg, pan: feedback.pan });
    if (feedback.kills > 0 && !feedback.bossKill) audio.sfx('kill', { elite: feedback.eliteKill });

    if (!reduced) {
      if (feedback.bossKill) hitstop = Math.max(hitstop, .085);
      else if (feedback.collapseBoom) hitstop = Math.max(hitstop, .055);
    }

    const boss = findBoss();
    updateHud(run.phase !== 'running', boss);
    stepDamageTrails(realDt, boss);
    scene.draw(run, stick, shakeEnabled());
    scene.sampleFrame(performance.now() - startWork, frameMs);
    if (run.phase === 'running') frameId = requestAnimationFrame(frame);
    else if (run.phase === 'draft') draft();
    else settle();
  }

  function start() {
    dialogClose(); menuBackdrop.stop();
    audio.init();
    audio.setWeaponDucked(false); audio.setCollapseDuck(false);
    audio.ui('launch');
    document.body.dataset.view = 'game'; hud.hidden = false;
    refreshProgress();
    run = new MAW.Run(save.core, { ...save.upgrades, training:save.training }, Math.random, save.mode, overrun);
    result = null; banking = null; upcoming = null;
    onboarding = MAWUI.mergeOnboarding(readStored(onboardingKey), onboarding);
    onboardingRun = !onboarding.started && !hasRecords();
    activeHint = null; nextHintAt = 0; toast.hidden = true;
    if (onboardingRun) persistOnboarding({ started: true });
    clearInput(); hudTick = -1; loadoutKey = ''; hitstop = 0;
    hpTrail = 1; hpTrailHold = 0; prevMass = Math.floor(run.mass); massPopUntil = 0;
    massSample = run.mass; massSampleTime = 0; massRate = 0;
    bossTrail = 1; bossTrailHold = 0; prevBossHp = 0; prevBossId = null; lastBanner = undefined;
    lastDamageAt = -Infinity;
    hud.style.setProperty('--core-color', run.core.color);
    el('blink-mark').innerHTML = emblem(run.coreId);
    const coreIdx = Object.keys(Catalog.cores).indexOf(run.coreId);
    el('hud-core-art').style.backgroundPosition = ((coreIdx % 4) * 100 / 3) + '% ' + (coreIdx < 4 ? 0 : 100) + '%';
    if (scene) { scene.resize(); scene.resetCamera(); }
    prepareScene();
    updateHud(true); scene.draw(run, null, false); schedule();
  }

  function menu(openArchiveAfter = false, recap = false) {
    clearFrame(); dialogClose();
    run = null; scene?.suspend(); hud.hidden = true; document.body.dataset.view = 'menu';
    if (!recap) result = null;
    audio.setWeaponDucked(false); audio.setCollapseDuck(false);
    syncMusicState();
    menuState(); menuBackdrop.start();
    if (openArchiveAfter) archive();
    else if (recap) resultPanel();
  }

  function pause() {
    if (run?.phase !== 'running') return;
    run.phase = 'paused'; audio.setWeaponDucked(false); audio.setCollapseDuck(false);
    clearFrame();
    run.bufferedActive = null;
    updateHud(true); pausePanel();
  }

  function resume() {
    if (run?.phase !== 'paused') return;
    audio.init(); dialogClose(); run.phase = 'running'; updateHud(true); schedule();
  }

  async function leavePausedRun(restart) {
    if (run?.phase !== 'paused') return;
    const finished = run;
    run.phase = 'retired';
    await bankRun();
    if (run !== finished) return;
    if (restart) start();
    else menu(false, true);
  }

  function pick(index) {
    const picked = index === 'all' ? run?.takeAll() : run?.choose(index);
    if (!picked) return;
    if (activeHint?.id === 'draft') dismissOnboarding();
    audio.ui('pick');
    playRunSounds();
    loadoutKey = ''; updateHud(true);
    if (run.phase === 'draft') draft(); else { dialogClose(); syncMusicState(); schedule(); }
  }

  function reroll() {
    if (!run?.rerollDraft()) return;
    playRunSounds();
    draft(true);
  }

  el('start').addEventListener('click', start);
  // A dialog restores the last focused button. Keep Space for skills after a pointer click.
  hud.addEventListener('click', event => {
    if (event.detail > 0) event.target.closest('button')?.blur();
  }, { capture: true });
  el('pause').addEventListener('click', pause);
  function activateSkill() {
    const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + (stick?.mx || 0);
    const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + (stick?.my || 0);
    const fired = (mx || my) ? run?.triggerActive(mx, my) : run?.triggerActive();
    if (!fired && !run?.bufferedActive) return;
    if (fired) playRunSounds();
    updateHud(true);
  }
  el('blink-action').addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault(); activateSkill();
  });
  el('blink-action').addEventListener('click', event => {
    if (event.detail === 0) activateSkill(); // Keyboard or assistive activation.
  });

  content.addEventListener('input', event => {
    const input = event.target, key = input.dataset.volume;
    if (!key) return;
    volumePreview[key] = input.valueAsNumber;
    syncVolumeControl(input, input.valueAsNumber);
    applyVolumes();
  });

  content.addEventListener('change', event => {
    const input = event.target;
    if (input.id === 'quality') persistSettings({ quality: input.value });
    else if (input.dataset.volume) {
      delete volumePreview[input.dataset.volume];
      persistSettings({ [input.dataset.volume]: input.valueAsNumber });
    }
  });

  function backToPause() {
    const previous = dialog.dataset.kind;
    pausePanel();
    content.querySelector('[data-action="' + previous + '"]')?.focus({ preventScroll: true });
  }

  content.addEventListener('click', async event => {
    const b = event.target.closest('button'); if (!b) return;
    if (b.dataset.pick !== undefined) { pick(Number(b.dataset.pick)); return; }
    if (b.dataset.buy || b.dataset.train) {
      const { buy, train, claim } = b.dataset, rank = Number(b.dataset.rank);
      const focused = document.activeElement === b ? shopSelector(b) : null;
      b.disabled = true;
      const { before, after } = await flushPendingSaves(latest => {
        if (train) return MAWProgress.train(latest, train, rank, Catalog.training, claim === 'true');
        return MAWProgress.purchase(latest, buy, rank, Catalog.archive[buy].costs[rank]);
      });
      if (before !== after) audio.ui('buy');
      if (dialog.open && dialog.dataset.kind === 'archive') archive(focused);
      if (!run) menuState();
      return;
    }
    switch (b.dataset.action) {
      case 'close': dialogClose(); break;
      case 'retry': start(); break;
      case 'menu': menu(false); break;
      case 'archive': menu(true); break;
      case 'copy': copySummary(b); break;
      case 'resume': resume(); break;
      case 'inspect': {
        const { branch, tier } = b.dataset;
        const build = dialog.dataset.kind === 'archive' ? { trainingRanks:save.training, pathPoints:{} } :
          dialog.dataset.kind === 'result' ? result.build : run;
        for (const node of content.querySelectorAll('.tree-node')) node.setAttribute('aria-pressed',String(node===b));
        el('tree-detail').innerHTML = treeDetail(build,branch,Number(tier));
        audio.ui('tick');
        break;
      }
      case 'tree': {
        const list = el('tree-list');
        list.hidden = !list.hidden;
        b.setAttribute('aria-expanded', String(!list.hidden));
        break;
      }
      case 'reroll': reroll(); break;
      case 'take-all': pick('all'); break;
      case 'guide': audio.ui('open'); guideModal(true); break;
      case 'settings': audio.ui('open'); settingsPanel(true); break;
      case 'fullscreen': toggleFullscreen(); break;
      case 'back-pause': audio.ui('tick'); backToPause(); break;
      case 'restart': leavePausedRun(true); break;
      case 'quit': leavePausedRun(false); break;
      case 'dismiss-hint': dismissOnboarding(); draft(); break;
      case 'shake': persist({ shake: !shakeEnabled() }); audio.ui('tick'); syncSettingsControls(); redrawFrozenField(); break;
      case 'webgl': persistSettings({ webgl: !settings.webgl }); audio.ui('tick'); break;
      case 'damage-numbers': persistSettings({ damageNumbers: !settings.damageNumbers }); audio.ui('tick'); break;
      case 'sound': toggleSound(); break;
      case 'music': toggleMusic(); break;
      case 'lang':
        setLanguage(save.lang === 'zh' ? 'en' : 'zh');
        content.querySelector('[data-action="lang"]')?.focus({ preventScroll: true });
        break;
    }
  });

  function dismissPanel() {
    const kind = dialog.dataset.kind;
    if (kind === 'pause') resume();
    else if ((kind === 'guide' && guideFromPause) || (kind === 'settings' && settingsFromPause)) backToPause();
    else if (kind === 'result' && !run) menu();
    else if (kind === 'archive' || kind === 'about' || kind === 'guide' || kind === 'settings') dialogClose();
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismissPanel(); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) dismissPanel();
  });
  dialog.addEventListener('close', () => {
    // A queued close event can arrive after another panel has opened.
    if (dialog.open || !dialog.dataset.kind) return;
    if (run?.phase === 'draft') {
      draft();
    } else if (run?.phase === 'paused') {
      resume();
    } else if (run && (run.phase === 'won' || run.phase === 'lost' || run.phase === 'retired')) {
      settle();
    } else {
      clearVolumePreview();
      delete dialog.dataset.kind;
    }
  });

  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  function shortcutCode({ code, key = '' }) {
    if (code === 'NumpadEnter') return 'Enter';
    if (code && code !== 'Unidentified') return code;
    if (key === ' ' || key === 'Spacebar') return 'Space';
    if (/^[a-z]$/i.test(key)) return 'Key' + key.toUpperCase();
    if (/^[1-3]$/.test(key)) return 'Digit' + key;
    return key;
  }
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const code = shortcutCode(event);
    const coreButton = !run && !dialog.open && code.startsWith('Arrow') && event.target.closest('.core-option');
    if (coreButton) {
      const list = [...el('core-options').children];
      const cols = getComputedStyle(el('core-options')).gridTemplateColumns.split(' ').length;
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[code];
      if (offset) {
        event.preventDefault();
        const next = list[(list.indexOf(coreButton) + offset + list.length) % list.length];
        next.click(); next.focus({ preventScroll: true }); return;
      }
    }
    if (movement.has(code) && run?.phase === 'running') { hintForTouch = false; event.preventDefault(); keys.add(code); return; }
    if (run?.phase === 'draft' && keys.has(code)) { event.preventDefault(); return; }
    if (code === 'Space' && run?.phase === 'running' && !event.target.closest('#hud button:focus-visible:not(#blink-action)')) {
      event.preventDefault();
      if (!event.repeat) { hintForTouch = false; activateSkill(); }
      return;
    }
    if (event.repeat) return;
    if (code === 'KeyM') { event.preventDefault(); toggleMasterMute(); return; }
    if (code === 'KeyF' && canFullscreen()) { event.preventDefault(); toggleFullscreen(); return; }
    if ((code === 'KeyP' || code === 'Escape') && run?.phase === 'running') { event.preventDefault(); pause(); return; }
    if (code === 'KeyP' && run?.phase === 'paused' && dialog.dataset.kind === 'pause') { event.preventDefault(); resume(); return; }
    if (run?.phase === 'draft' && code === 'KeyR') { hintForTouch = false; event.preventDefault(); reroll(); return; }
    if (code === 'KeyT' && run?.canTakeAll()) { hintForTouch = false; event.preventDefault(); pick('all'); return; }
    if (run?.phase === 'draft' && /^(Digit|Numpad)[1-3]$/.test(code)) { hintForTouch = false; event.preventDefault(); pick(Number(code.slice(-1)) - 1); }
    if (code === 'Enter' && dialog.open && dialog.dataset.kind === 'result' && event.target === dialog) {
      event.preventDefault(); start(); return;
    }
    if (code === 'Enter' && !run && !dialog.open && (!event.target.closest('button') || event.target.closest('[aria-pressed="true"][data-core],[aria-pressed="true"][data-mode]'))) {
      event.preventDefault(); start();
    }
  });
  window.addEventListener('keyup', event => keys.delete(shortcutCode(event)));
  window.addEventListener('blur', () => { clearInput(); pause(); });
  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage) return;
    if (!run && (event.key === saveKey || event.key === null)) {
      menuState();
      if (dialog.open && dialog.dataset.kind === 'archive') archive();
    }
    if (event.key === settingsKey || event.key === null) refreshSettings();
    else if (event.key === onboardingKey) onboarding = MAWUI.mergeOnboarding(readStored(onboardingKey), onboarding);
  });
  document.addEventListener('visibilitychange', () => {
    audio.setSuspended(document.hidden);
    if (document.hidden) { clearInput(); pause(); }
  });
  function resizeView() {
    menuBackdrop.resize();
    if (scene && run) { scene.resize(); scene.draw(run, stick, false); }
  }
  function watchPixelRatio() {
    matchMedia('(resolution: ' + (devicePixelRatio || 1) + 'dppx)').addEventListener?.('change', () => {
      resizeView();
      watchPixelRatio();
    }, { once: true });
  }
  window.addEventListener('resize', resizeView);
  watchPixelRatio();
  field.addEventListener('pointerdown', event => {
    if (run?.phase !== 'running' || stick || event.button !== 0) return;
    stick = { id: event.pointerId, x: event.clientX, y: event.clientY, mx: 0, my: 0, radius: 35 };
    field.setPointerCapture(event.pointerId);
  });
  field.addEventListener('pointermove', event => {
    if (!stick || stick.id !== event.pointerId) return;
    const dx = event.clientX - stick.x, dy = event.clientY - stick.y;
    const distance = Math.hypot(dx, dy), deadZone = 4;
    if (distance <= deadZone) { stick.mx = 0; stick.my = 0; return; }
    const strength = Math.min(1, (distance - deadZone) / (stick.radius - deadZone));
    stick.mx = dx / distance * strength; stick.my = dy / distance * strength;
    if (distance > stick.radius) {
      stick.x = event.clientX - stick.mx * stick.radius;
      stick.y = event.clientY - stick.my * stick.radius;
    }
  });
  function release(event) { if (stick?.id === event.pointerId) stick = null; }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) field.addEventListener(type, release);
})();
