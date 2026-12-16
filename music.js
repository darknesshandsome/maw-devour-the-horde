const AudioKit = (() => {
  'use strict';

  const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const volume = value => Number.isFinite(value) ? clamp(value, 0, 1) : 1;

  // D minor / Dorian harmonic palette — matches the D minor pentatonic swallow scale.
  const MAIN_CHORDS = [
    // Dm9, Bbmaj7, Gm9, A7
    { bass: 38, sub: 26, pad: [50, 57, 60, 64], arp: [62, 65, 69, 72, 74, 72, 69, 65], fifth: [50, 57] },
    { bass: 34, sub: 34, pad: [46, 53, 57, 62], arp: [58, 62, 65, 69, 74, 69, 65, 62], fifth: [46, 53] },
    { bass: 31, sub: 31, pad: [50, 55, 58, 65], arp: [62, 65, 67, 70, 74, 70, 67, 65], fifth: [43, 50] },
    { bass: 33, sub: 33, pad: [45, 52, 57, 64], arp: [64, 67, 69, 73, 76, 73, 69, 64], fifth: [45, 52] }
  ];

  // Chorus progression: 1 bar per chord for double harmonic momentum.
  const CHORUS_CHORDS = [
    { bass: 34, sub: 34, pad: [46, 53, 57, 62], arp: [58, 62, 65, 69, 74, 69, 65, 62], fifth: [46, 53] }, // Bbmaj7
    { bass: 36, sub: 36, pad: [48, 55, 60, 62], arp: [60, 64, 67, 72, 76, 72, 67, 64], fifth: [48, 55] }, // Cadd9
    { bass: 38, sub: 26, pad: [50, 57, 60, 64], arp: [62, 65, 69, 72, 74, 72, 69, 65], fifth: [50, 57] }, // Dm9
    { bass: 41, sub: 29, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 77, 76, 72, 69], fifth: [41, 48] }, // Fmaj7
    { bass: 31, sub: 31, pad: [50, 55, 58, 65], arp: [62, 65, 67, 70, 74, 70, 67, 65], fifth: [43, 50] }, // Gm9
    { bass: 41, sub: 29, pad: [50, 53, 57, 64], arp: [62, 65, 69, 74, 77, 74, 69, 65], fifth: [41, 50] }, // Dm9/F
    { bass: 39, sub: 27, pad: [51, 55, 58, 62], arp: [63, 67, 70, 74, 75, 74, 70, 67], fifth: [39, 46] }, // Ebmaj7
    { bass: 33, sub: 33, pad: [45, 52, 57, 61], arp: [64, 67, 69, 73, 76, 73, 69, 64], fifth: [45, 52] }  // A7
  ];

  // Boss progression: D harmonic minor + Phrygian b2 tension (2 bars per chord, 8 chords = 16 bars).
  const BOSS_CHORDS = [
    { bass: 38, sub: 26, pad: [50, 57, 62, 65], arp: [62, 65, 69, 74, 77, 74, 69, 65], fifth: [50, 57] }, // Dm
    { bass: 39, sub: 27, pad: [51, 58, 62, 67], arp: [63, 67, 70, 74, 79, 74, 70, 67], fifth: [51, 58] }, // Ebmaj7
    { bass: 31, sub: 31, pad: [50, 55, 58, 62], arp: [62, 67, 70, 74, 79, 74, 70, 67], fifth: [43, 50] }, // Gm
    { bass: 33, sub: 33, pad: [45, 52, 58, 61], arp: [61, 64, 69, 70, 73, 70, 69, 64], fifth: [45, 52] }, // A7b9
    { bass: 34, sub: 34, pad: [46, 53, 58, 62], arp: [58, 62, 65, 70, 74, 70, 65, 62], fifth: [46, 53] }, // Bb
    { bass: 36, sub: 36, pad: [48, 55, 60, 64], arp: [60, 64, 67, 72, 76, 72, 67, 64], fifth: [48, 55] }, // C
    { bass: 39, sub: 27, pad: [51, 55, 58, 62], arp: [63, 67, 70, 74, 79, 74, 70, 67], fifth: [51, 58] }, // Eb
    { bass: 33, sub: 33, pad: [45, 52, 57, 61], arp: [64, 69, 73, 76, 81, 76, 73, 69], fifth: [45, 52] }  // A7
  ];

  // Melodic hooks: map of stepIndex -> [midi, lengthIn16ths, velocity]
  function toMap(list) {
    const m = Object.create(null);
    for (const [step, midi, len, vel = 1] of list) m[step] = [midi, len, vel];
    return m;
  }

  // Section A (8 bars = 128 steps): hypnotic syncopated motif hinting at the main theme.
  const MOTIF_A = toMap([
    [0, 62, 3, 0.78], [3, 65, 3, 0.72], [6, 64, 2, 0.65], [10, 69, 4, 0.72],
    [16, 62, 4, 0.78], [24, 69, 2, 0.66], [28, 72, 3, 0.76],
    [32, 65, 3, 0.80], [35, 69, 3, 0.78], [38, 67, 2, 0.68], [42, 62, 4, 0.72],
    [54, 65, 2, 0.68], [58, 67, 2, 0.72], [60, 69, 4, 0.80],
    [64, 70, 3, 0.84], [67, 69, 3, 0.76], [70, 67, 2, 0.70], [74, 62, 4, 0.72],
    [88, 65, 2, 0.70], [92, 67, 4, 0.78],
    [96, 69, 6, 0.85], [104, 67, 2, 0.74], [106, 64, 4, 0.72],
    [116, 69, 3, 0.82], [120, 67, 2, 0.75], [122, 65, 2, 0.74], [124, 64, 2, 0.76], [126, 61, 2, 0.82]
  ]);

  // Section B (8 bars = 128 steps): anthemic main synth lead theme.
  const LEAD_MAIN = toMap([
    // Dm9
    [0, 74, 3, 1.00], [3, 77, 3, 0.96], [6, 76, 2, 0.86], [8, 72, 2, 0.84], [10, 69, 4, 0.92], [14, 72, 2, 0.82],
    [16, 74, 6, 1.00], [24, 69, 2, 0.80], [26, 72, 2, 0.86], [28, 74, 2, 0.92], [30, 77, 2, 0.96],
    // Bbmaj7
    [32, 77, 3, 1.00], [35, 81, 3, 1.05], [38, 79, 2, 0.92], [40, 77, 2, 0.88], [42, 74, 6, 0.94],
    [48, 72, 2, 0.82], [50, 74, 4, 0.92], [56, 77, 2, 0.88], [58, 79, 2, 0.94], [60, 81, 4, 1.02],
    // Gm9
    [64, 82, 3, 1.08], [67, 81, 3, 0.98], [70, 79, 2, 0.92], [72, 77, 2, 0.88], [74, 74, 6, 0.94],
    [80, 79, 3, 0.96], [83, 77, 3, 0.90], [86, 74, 4, 0.88], [92, 77, 2, 0.90], [94, 79, 2, 0.96],
    // A7
    [96, 81, 6, 1.05], [102, 79, 2, 0.90], [104, 77, 2, 0.88], [106, 76, 6, 0.95],
    [112, 76, 2, 0.88], [114, 79, 2, 0.94], [116, 81, 4, 1.04], [120, 79, 2, 0.94], [122, 77, 2, 0.92], [124, 76, 2, 0.94], [126, 73, 2, 1.00]
  ]);

  // Section C (8 bars = 128 steps): high-energy chorus soaring to D6.
  const LEAD_CHORUS = toMap([
    // Bar 0 Bbmaj7
    [0, 74, 3, 1.00], [3, 77, 3, 1.02], [6, 81, 4, 1.08], [10, 79, 2, 0.94], [12, 77, 2, 0.92], [14, 74, 2, 0.88],
    // Bar 1 Cadd9
    [16, 76, 3, 1.02], [19, 79, 3, 1.04], [22, 84, 4, 1.10], [26, 81, 2, 0.96], [28, 79, 2, 0.92], [30, 76, 2, 0.90],
    // Bar 2 Dm9 (climax!)
    [32, 77, 3, 1.04], [35, 81, 3, 1.08], [38, 86, 6, 1.15], [44, 84, 2, 1.00], [46, 81, 2, 0.96],
    // Bar 3 Fmaj7
    [48, 84, 4, 1.08], [52, 81, 2, 0.96], [54, 79, 2, 0.94], [56, 77, 4, 0.96], [60, 79, 2, 0.94], [62, 81, 2, 1.00],
    // Bar 4 Gm9
    [64, 82, 3, 1.08], [67, 81, 3, 1.00], [70, 79, 4, 0.98], [74, 77, 2, 0.92], [76, 74, 4, 0.94],
    // Bar 5 Dm9/F
    [80, 81, 3, 1.04], [83, 79, 3, 0.98], [86, 77, 4, 0.96], [90, 76, 2, 0.92], [92, 74, 4, 0.94],
    // Bar 6 Ebmaj7 (cosmic sci-fi lift)
    [96, 79, 3, 1.06], [99, 82, 3, 1.10], [102, 86, 4, 1.15], [106, 82, 2, 1.00], [108, 79, 4, 0.98],
    // Bar 7 A7 turnaround
    [112, 81, 4, 1.08], [116, 79, 2, 0.98], [118, 76, 2, 0.95], [120, 73, 4, 1.04], [124, 76, 2, 0.98], [126, 81, 2, 1.06]
  ]);

  // Boss lead (16 bars = 256 steps): relentless D harmonic minor / Phrygian combat riff.
  const LEAD_BOSS = toMap([
    // Bars 0-1 Dm
    [0, 74, 2, 1.05], [2, 74, 1, 0.85], [3, 77, 3, 1.08], [6, 76, 2, 0.95], [8, 74, 2, 1.00], [10, 69, 2, 0.90], [12, 74, 4, 1.02],
    [16, 77, 2, 1.05], [18, 76, 2, 0.96], [20, 74, 2, 1.00], [22, 73, 2, 0.98], [24, 74, 4, 1.06], [28, 81, 4, 1.10],
    // Bars 2-3 Ebmaj7
    [32, 79, 3, 1.08], [35, 82, 3, 1.12], [38, 81, 2, 1.00], [40, 79, 2, 0.96], [42, 75, 4, 1.02], [46, 79, 2, 0.95],
    [48, 82, 4, 1.12], [52, 79, 2, 0.98], [54, 75, 2, 0.94], [56, 74, 4, 1.02], [60, 75, 2, 0.96], [62, 79, 2, 1.02],
    // Bars 4-5 Gm
    [64, 82, 2, 1.10], [66, 82, 1, 0.88], [67, 81, 3, 1.06], [70, 79, 2, 0.98], [72, 77, 2, 0.96], [74, 74, 4, 1.00], [78, 77, 2, 0.94],
    [80, 79, 3, 1.04], [83, 82, 3, 1.10], [86, 81, 2, 1.00], [88, 79, 4, 1.02], [92, 77, 2, 0.95], [94, 76, 2, 0.96],
    // Bars 6-7 A7b9
    [96, 81, 4, 1.10], [100, 82, 2, 1.08], [102, 81, 2, 1.00], [104, 76, 4, 1.02], [108, 73, 4, 1.05],
    [112, 76, 2, 0.96], [114, 79, 2, 1.00], [116, 81, 2, 1.06], [118, 82, 2, 1.10], [120, 85, 4, 1.14], [124, 81, 2, 1.02], [126, 76, 2, 1.00],
    // Bars 8-9 Bb (heroic counter-charge!)
    [128, 74, 3, 1.04], [131, 77, 3, 1.08], [134, 82, 4, 1.12], [138, 81, 2, 1.02], [140, 77, 4, 1.00],
    [144, 74, 2, 0.96], [146, 77, 2, 1.02], [148, 81, 4, 1.08], [152, 82, 4, 1.12], [156, 81, 2, 1.02], [158, 79, 2, 1.00],
    // Bars 10-11 C
    [160, 76, 3, 1.04], [163, 79, 3, 1.08], [166, 84, 4, 1.14], [170, 81, 2, 1.02], [172, 79, 4, 1.00],
    [176, 79, 2, 1.00], [178, 81, 2, 1.04], [180, 84, 4, 1.14], [184, 86, 4, 1.16], [188, 84, 2, 1.04], [190, 82, 2, 1.04],
    // Bars 12-13 Eb
    [192, 86, 4, 1.16], [196, 82, 2, 1.06], [198, 79, 2, 1.00], [200, 82, 4, 1.10], [204, 79, 4, 1.02],
    [208, 75, 2, 0.98], [210, 79, 2, 1.02], [212, 82, 4, 1.10], [216, 86, 4, 1.16], [220, 82, 2, 1.04], [222, 79, 2, 1.00],
    // Bars 14-15 A7
    [224, 81, 6, 1.14], [230, 79, 2, 1.02], [232, 76, 4, 1.04], [236, 73, 4, 1.08],
    [240, 73, 2, 1.00], [242, 76, 2, 1.04], [244, 81, 4, 1.12], [248, 85, 4, 1.16], [252, 81, 2, 1.04], [254, 73, 2, 1.08]
  ]);

  // Menu ambient motif (floating crystalline preview of the MAW theme across 8 bars).
  const MENU_BELLS = toMap([
    [0, 74, 8, 0.85], [6, 77, 6, 0.72], [11, 76, 5, 0.62], [20, 69, 8, 0.68],
    [32, 77, 8, 0.88], [38, 81, 6, 0.78], [44, 74, 8, 0.70],
    [64, 82, 8, 0.86], [70, 79, 6, 0.72], [76, 74, 8, 0.68],
    [96, 81, 8, 0.84], [104, 76, 8, 0.70], [118, 73, 6, 0.66]
  ]);

  // Victory shimmer motif.
  const VICTORY_BELLS = toMap([
    [0, 74, 8, 0.90], [4, 77, 6, 0.78], [8, 81, 8, 0.88], [16, 86, 12, 0.96],
    [32, 81, 8, 0.86], [38, 84, 6, 0.82], [44, 86, 10, 0.92],
    [64, 79, 8, 0.84], [70, 81, 6, 0.80], [76, 86, 10, 0.90],
    [96, 81, 10, 0.88], [108, 84, 6, 0.82], [116, 86, 12, 0.94]
  ]);

  // D minor pentatonic steps, one per swallow in a chain.
  const EAT_SCALE = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46];

  function makeSaturationCurve(amount = 1.6) {
    const samples = 512;
    const curve = new Float32Array(samples);
    const norm = Math.tanh(amount);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * amount) / norm;
    }
    return curve;
  }

  function makeReverbImpulse(ac, seconds = 2.1, decay = 2.9) {
    const rate = ac.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ac.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass softens the tail into a dark, velvety cosmic hall.
        lp = lp * 0.72 + white * 0.28;
        // Subtle early reflections in first 45 ms for spatial width.
        const early = i < rate * 0.045 && (i % (ch ? 317 : 263) < 3) ? 0.55 : 0;
        data[i] = (lp * 0.78 + early * white * 0.35) * env;
      }
    }
    return impulse;
  }

  class Engine {
    constructor() {
      this.ac = null;
      this.sfxMuted = false;
      this.musicMuted = false;
      this.sfxVolume = 1;
      this.musicVolume = 1;
      this.mode = 'menu'; // 'menu' | 'combat' | 'boss' | 'muffled' | 'result'
      this.lastActiveMode = 'menu';
      this.intensity = 0; // 0..1 wave intensity
      this.meta = { chain: 0, surge: false, shrink: false, finalPhase: false, won: false };
      this.stepIndex = 0;
      this.nextStepTime = 0;
      this.schedulerId = 0;
      this.noiseBuffer = null;
      this.lastSfx = {};
      this.lastFire = -1;
      this.weaponDucked = false;
      this.collapseDucked = false;
      this.droneOscs = null;
      this.droneGain = null;
    }

    init() {
      if (this.ac) {
        if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
        return true;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      let ac;
      try { ac = new Ctx(); } catch { return false; }
      this.ac = ac;

      // Master bus compressor keeps heavy drops and dense combat punchy without clipping.
      this.comp = ac.createDynamicsCompressor();
      this.comp.threshold.value = -13;
      this.comp.knee.value = 16;
      this.comp.ratio.value = 5.5;
      this.comp.attack.value = 0.004;
      this.comp.release.value = 0.14;
      this.comp.connect(ac.destination);

      // SFX bus
      this.sfxBus = ac.createGain();
      this.sfxBus.gain.value = this.sfxMuted ? 0 : 0.42 * this.sfxVolume;
      this.sfxBus.connect(this.comp);
      this.weaponBus = ac.createGain();
      this.weaponBus.gain.value = this.weaponDucked ? .25 : 1;
      this.weaponBus.connect(this.sfxBus);
      if (ac.createStereoPanner) {
        this.hitPan = ac.createStereoPanner();
        this.hitPan.connect(this.weaponBus);
      }

      // Music master -> warm saturation -> dynamic filter -> compressor
      this.musicMaster = ac.createGain();
      this.musicMaster.gain.value = 0;
      this.musicFilter = ac.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1900;
      this.musicFilter.Q.value = 0.85;

      this.musicDrive = ac.createWaveShaper();
      this.musicDrive.curve = makeSaturationCurve(1.45);
      this.musicDrive.oversample = '2x';

      this.musicDrive.connect(this.musicFilter);
      this.musicFilter.connect(this.musicMaster);
      this.musicMaster.connect(this.comp);

      // Sidechain pump bus (Bass, Pad, Arp duck under every Kick for huge dance/darksynth energy)
      this.sidechainBus = ac.createGain();
      this.sidechainBus.gain.value = 1;
      this.sidechainBus.connect(this.musicDrive);

      // Direct bus (Kick, Snare, Lead, Brass punch right on top of the sidechain pocket)
      this.punchBus = ac.createGain();
      this.punchBus.gain.value = 1;
      this.punchBus.connect(this.musicDrive);

      // Rhythmic stereo ping-pong delay + algorithmic cosmic reverb send
      this.spaceSend = ac.createGain();
      this.spaceSend.gain.value = 0.36;

      this.reverb = ac.createConvolver();
      this.reverb.buffer = makeReverbImpulse(ac, 2.0, 2.8);
      this.reverbGain = ac.createGain();
      this.reverbGain.gain.value = 0.34;
      this.spaceSend.connect(this.reverb);
      this.reverb.connect(this.reverbGain);
      this.reverbGain.connect(this.musicFilter);

      const dL = ac.createDelay(1.0); dL.delayTime.value = 0.35;
      const dR = ac.createDelay(1.0); dR.delayTime.value = 0.49;
      const fbL = ac.createGain(); fbL.gain.value = 0.32;
      const fbR = ac.createGain(); fbR.gain.value = 0.32;
      const damp = ac.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2200;
      const merger = ac.createChannelMerger(2);
      this.spaceSend.connect(dL);
      this.spaceSend.connect(dR);
      dL.connect(damp);
      dR.connect(damp);
      damp.connect(fbL); fbL.connect(dR);
      damp.connect(fbR); fbR.connect(dL);
      dL.connect(merger, 0, 0);
      dR.connect(merger, 0, 1);
      const delayWet = ac.createGain(); delayWet.gain.value = 0.28;
      merger.connect(delayWet);
      delayWet.connect(this.musicFilter);

      // Gravity well hum while a run is active.
      this.droneGain = ac.createGain();
      this.droneGain.gain.value = 0;
      const droneFilter = ac.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 165;
      this.droneGain.connect(droneFilter);
      droneFilter.connect(this.sfxBus);
      this.droneOscs = [55, 82.5].map(freq => {
        const osc = ac.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.connect(this.droneGain);
        osc.start();
        return osc;
      });

      // Shared 2.0 s white-noise buffer for drums, risers, and impacts.
      const len = Math.floor(ac.sampleRate * 2.0);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      this.nextStepTime = ac.currentTime + 0.08;
      this.applyBusTargets();
      this.startScheduler();
      return true;
    }

    panNode(pan = 0) {
      if (!pan || !this.ac.createStereoPanner) return null;
      const p = this.ac.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      return p;
    }

    setMuted(sfxMuted, musicMuted) {
      this.sfxMuted = Boolean(sfxMuted);
      this.musicMuted = Boolean(musicMuted);
      this.applyBusTargets();
    }

    setVolumes(sfxVolume, musicVolume) {
      const sfx = volume(sfxVolume), music = volume(musicVolume);
      if (sfx === this.sfxVolume && music === this.musicVolume) return;
      this.sfxVolume = sfx;
      this.musicVolume = music;
      this.applyBusTargets();
    }

    setWeaponDucked(ducked) {
      if (this.weaponDucked === ducked) return;
      this.weaponDucked = ducked;
      if (this.weaponBus) this.weaponBus.gain.setTargetAtTime(ducked ? .25 : 1, this.ac.currentTime, ducked ? .025 : .09);
    }

    setCollapseDuck(ducked) {
      const next = Boolean(ducked);
      if (this.collapseDucked === next) return;
      this.collapseDucked = next;
      this.applyMusicTargets();
    }

    setSuspended(hidden) {
      const ac = this.ac;
      if (!ac) return;
      if (hidden) {
        ac.suspend().catch(() => {});
      } else {
        // The public state can lag behind a queued suspend request.
        ac.resume().then(() => {
          if (this.nextStepTime < ac.currentTime) this.nextStepTime = ac.currentTime + 0.06;
        }).catch(() => {});
      }
    }

    setMusicState(mode, intensity = this.intensity, meta = null) {
      const prevActive = this.lastActiveMode;
      this.mode = mode;
      if (mode !== 'muffled') this.lastActiveMode = mode;
      this.intensity = clamp(intensity, 0, 1);
      if (meta) Object.assign(this.meta, meta);
      // Snap to downbeat 0 on fresh Combat / Boss entries, but resume seamlessly out of Pause/Draft.
      if (mode !== 'muffled' && prevActive !== mode) {
        this.stepIndex = 0;
      }
      this.applyMusicTargets();
    }

    applyBusTargets() {
      if (!this.ac) return;
      const gain = this.sfxMuted ? 0 : 0.42 * this.sfxVolume;
      if (this.sfxGainTarget !== gain) {
        this.sfxBus.gain.setTargetAtTime(gain, this.ac.currentTime, 0.04);
        this.sfxGainTarget = gain;
      }
      this.applyMusicTargets();
    }

    applyMusicTargets() {
      if (!this.ac) return;
      const now = this.ac.currentTime;

      if (this.musicMuted) {
        if (!this.musicGainMuted) this.musicMaster.gain.setTargetAtTime(0, now, 0.14);
        this.musicGainTarget = 0;
        this.musicGainMuted = true;
        return;
      }
      this.musicGainMuted = false;

      const chainBoost = this.meta.chain || 0;
      const hot = this.meta.surge || this.meta.shrink;
      let targetGain = 0.28;
      let targetFreq = 3200;

      if (this.mode === 'menu') {
        targetGain = 0.23;
        targetFreq = 2100;
      } else if (this.mode === 'combat') {
        targetGain = hot ? 0.30 : 0.26;
        targetFreq = 2800 + this.intensity * 2600 + chainBoost * 900 + (hot ? 1200 : 0);
      } else if (this.mode === 'boss') {
        targetGain = 0.36;
        targetFreq = 7200;
      } else if (this.mode === 'muffled') {
        targetGain = 0.17;
        targetFreq = 390;
      } else if (this.mode === 'result') {
        targetGain = 0.23;
        targetFreq = this.meta.won ? 2800 : 1250;
      }

      // Collapse suction: right before blast, vacuum-sweep the music down so the detonation hits like a Beat Drop.
      const duck = this.collapseDucked && (this.mode === 'combat' || this.mode === 'boss');
      targetGain *= this.musicVolume * (duck ? .44 : 1);
      targetFreq = duck ? 420 : clamp(targetFreq, 320, 9000);
      if (targetGain !== this.musicGainTarget) {
        this.musicMaster.gain.setTargetAtTime(targetGain, now, duck ? .045 : .28);
        this.musicGainTarget = targetGain;
      }
      if (targetFreq !== this.musicFilterTarget) {
        this.musicFilter.frequency.setTargetAtTime(targetFreq, now, duck ? .045 : .18);
        this.musicFilterTarget = targetFreq;
      }
    }

    triggerCollapseDrop() {
      this.collapseDucked = false;
      if (!this.ac || this.musicMuted) return;
      const now = this.ac.currentTime;
      // Snap filter wide open on impact, then settle into current combat target.
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setValueAtTime(8400, now);
      this.musicFilterTarget = 8400;
      this.applyMusicTargets();
      this.musicMaster.gain.setTargetAtTime(this.musicGainTarget, now, .045);
    }

    setHum(playing, mass = 100) {
      if (!this.ac || !this.droneGain) return;
      const now = this.ac.currentTime;
      const gain = playing && !this.sfxMuted ? .045 : 0;
      if (gain !== this.humGainTarget) {
        this.droneGain.gain.setTargetAtTime(gain, now, .18);
        this.humGainTarget = gain;
      }
      if (!playing) return;
      const ratio = 1 - Math.min(0.24, mass / 6000);
      if (ratio !== this.humRatio) {
        this.droneOscs.forEach((osc, i) => osc.frequency.setTargetAtTime((i ? 82.5 : 55) * ratio, now, 0.35));
        this.humRatio = ratio;
      }
    }

    currentBpm() {
      if (this.lastActiveMode === 'boss') return 148;
      if (this.mode === 'combat' || this.mode === 'muffled') {
        const hot = (this.meta.surge || this.meta.shrink) ? 6 : 0;
        return 130 + this.intensity * 8 + hot;
      }
      return 96;
    }

    startScheduler() {
      if (this.schedulerId) return;
      this.schedulerId = window.setInterval(() => {
        if (!this.ac || this.ac.state !== 'running') return;
        const now = this.ac.currentTime, horizon = now + 0.15;
        const sixteenth = 60 / this.currentBpm() / 4;
        // Skip stale notes after a stall without shifting the next downbeat.
        if (this.nextStepTime < now) {
          const missed = Math.ceil((now - this.nextStepTime) / sixteenth);
          this.nextStepTime += missed * sixteenth;
          this.stepIndex = (this.stepIndex + missed) % 512;
        }
        while (this.nextStepTime < horizon) {
          this.scheduleStep(this.stepIndex, this.nextStepTime, sixteenth);
          this.nextStepTime += sixteenth;
          this.stepIndex = (this.stepIndex + 1) % 512; // 32-bar full arrangement arc
        }
      }, 42);
    }

    triggerSidechain(t, depth = 0.34, release = 0.22) {
      if (!this.sidechainBus) return;
      const g = this.sidechainBus.gain;
      const start = Math.max(t, this.ac.currentTime);
      g.cancelScheduledValues(start);
      g.setValueAtTime(1.0, start);
      g.linearRampToValueAtTime(depth, start + 0.014);
      g.exponentialRampToValueAtTime(1.0, start + release);
    }

    scheduleStep(step, t, stepDur) {
      if (this.musicMuted || !this.musicVolume) return;

      const barStep = step % 16;
      const phraseStep = step % 32;
      const isCombat = this.mode === 'combat' || this.mode === 'boss' || this.mode === 'muffled';

      // ---------- Menu & Result ----------
      if (!isCombat) {
        const loopStep = step % 128;
        const chordIdx = Math.floor(loopStep / 32) % MAIN_CHORDS.length;
        const chord = MAIN_CHORDS[chordIdx];
        if (phraseStep === 0) {
          this.playPadChord(chord.pad, t, stepDur * 32.5, this.mode === 'menu' ? 0.058 : 0.052);
          this.playSubNote(hz(chord.bass), t, stepDur * 28, 0.12);
        }
        const bellMap = this.mode === 'result' && this.meta.won ? VICTORY_BELLS : MENU_BELLS;
        const bell = bellMap[loopStep];
        if (bell) {
          const [midi, len, vel] = bell;
          this.playBell(hz(midi), t, Math.min(2.2, len * stepDur * 1.35), 0.068 * vel, (loopStep % 32 < 16) ? -0.22 : 0.22);
        }
        // Subtle cosmic pulse heartbeat on Menu so it feels alive, not static.
        if (this.mode === 'menu' && (barStep === 0 || barStep === 6 || barStep === 12)) {
          const arpNote = chord.arp[(barStep / 2 + chordIdx) % chord.arp.length];
          this.playArpPluck(hz(arpNote - 12), t, stepDur * 2.2, 0.024, barStep === 6 ? 0.35 : -0.35);
        }
        return;
      }

      // ---------- Boss Mode (16-bar relentless cycle) ----------
      if (this.lastActiveMode === 'boss') {
        const bStep = step % 256;
        const bar = Math.floor(bStep / 16);
        const chord = BOSS_CHORDS[Math.floor(bStep / 32) % BOSS_CHORDS.length];
        const finale = this.mode === 'boss' && this.meta.finalPhase;

        if (phraseStep === 0) {
          this.playPadChord(chord.pad, t, stepDur * 32.4, 0.065);
        }
        // Massive downbeat crash on bars 0 and 8
        if (barStep === 0 && (bar === 0 || bar === 8)) {
          this.playCrash(t, 0.12);
          this.playSubDrop(hz(chord.bass), t, 0.55, 0.22);
        }
        // Heavy brass fifth stabs
        if (barStep === 0 || (bar % 2 === 1 && barStep === 10)) {
          const dur = barStep === 0 ? stepDur * 7 : stepDur * 3.5;
          this.playBrassFifth(hz(chord.fifth[0]), hz(chord.fifth[1]), t, dur, barStep === 0 ? 0.075 : 0.055);
        }
        if (barStep === 3 || barStep === 6 || (barStep === 11 && bar % 2 === 0)) {
          this.playBrassFifth(hz(chord.bass), hz(chord.bass + 7), t, stepDur * 1.55, .068);
        }
        // Galloping 16th darksynth octave bass
        if (barStep % 2 === 0 || barStep === 7 || barStep === 11 || barStep === 15) {
          const octaveUp = (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14) ? 12 : 0;
          const accent = (barStep % 4 === 0) ? 1 : 0.78;
          this.playBassPulse(hz(chord.bass + octaveUp), t, stepDur * 1.45, 0.19 * accent, true);
        }
        // The last beat answers the riff with a rising run, leaving the drum fills clear.
        if (finale && bar % 4 === 1 && barStep >= 12) {
          const n = barStep - 12;
          this.playArpPluck(hz(chord.arp[n] + 12), t, stepDur * 1.45, .045, .48 - n * .32);
        } else if (barStep % 2 === 0 || barStep === 3 || barStep === 11) {
          const note = chord.arp[(bStep + bar) % chord.arp.length];
          this.playArpPluck(hz(note), t, stepDur * 1.6, 0.048, (bStep % 2) ? 0.42 : -0.42);
        }
        // Boss Lead Riff
        const lead = LEAD_BOSS[bStep];
        if (lead) {
          const [midi, len, vel] = lead;
          this.playLead(hz(midi), t, len * stepDur * 0.94, 0.088 * vel, true);
        }
        // Halve the gap between fills as the boss runs low on health.
        const isFill = (bar + 1) % (finale ? 4 : 8) === 0 && barStep >= 10;
        const pickup = bar % 2 === 1 && (barStep === 6 || barStep === 14);
        if (!isFill && (barStep % 4 === 0 || pickup)) {
          this.playKick(t, pickup ? .21 : .31);
          this.triggerSidechain(t, 0.30, stepDur * 1.85);
        }
        if (!isFill && (barStep === 4 || barStep === 12)) {
          this.playSnare(t, 0.17);
        }
        if (isFill) {
          if (barStep === 10) this.playTom(t, 250, 0.16);
          if (barStep === 12) this.playTom(t, 190, 0.17);
          if (barStep === 13) this.playSnare(t, 0.13);
          if (barStep === 14) this.playTom(t, 145, 0.18);
          if (barStep === 15) this.playSnare(t, 0.19);
        }
        // Crisp driving hats
        if (barStep % 4 === 2) {
          this.playHat(t, .047, !isFill, .26);
        } else if (barStep % 2 === 1) {
          this.playHat(t, .026, false, barStep % 4 === 1 ? -.22 : .22);
        } else if (finale && !isFill) {
          this.playHat(t, .028, false, -.26);
        }
        return;
      }

      // ---------- Combat / Muffled: 32-Bar Full Arrangement Arc ----------
      // 0..127   (Bars  0-7):  Section A — Gravity Lock (driving groove + syncopated motif)
      // 128..255 (Bars  8-15): Section B — Accretion Surge (full anthemic main theme!)
      // 256..383 (Bars 16-23): Section C — Event Horizon Chorus (1-bar harmonic lift to D6!)
      // 384..511 (Bars 24-31): Section D — 2-bar tension breakdown & riser -> 6-bar HUGE DROP!
      const bar = Math.floor(step / 16);
      const sec = Math.floor(step / 128); // 0=A, 1=B, 2=C, 3=D
      const secStep = step % 128;
      const inBreakdown = sec === 3 && secStep < 32; // Bars 24-25
      const isDropDownbeat = (step === 0) || (sec === 1 && secStep === 0) || (sec === 2 && secStep === 0) || (sec === 3 && secStep === 32);
      const hot = this.meta.surge || this.meta.shrink;
      const chain = this.meta.chain || 0;
      const energy = clamp(0.5 + this.intensity * 0.5 + (hot ? 0.22 : 0) + chain * 0.15, 0.5, 1.15);

      // Select chord by section
      let chord, retriggerPad;
      if (sec === 2) {
        chord = CHORUS_CHORDS[Math.floor(secStep / 16) % CHORUS_CHORDS.length];
        retriggerPad = barStep === 0;
      } else if (sec === 3 && secStep < 32) {
        chord = MAIN_CHORDS[Math.floor(secStep / 16)]; // Bar 24=Dm, Bar 25=Bb
        retriggerPad = barStep === 0;
      } else if (sec === 3 && secStep < 64) {
        chord = MAIN_CHORDS[2 + Math.floor((secStep - 32) / 16)]; // Bar 26=Gm, Bar 27=A7
        retriggerPad = barStep === 0;
      } else if (sec === 3) {
        chord = MAIN_CHORDS[Math.floor((secStep - 64) / 16)]; // Bars 28-31: Dm, Bb, Gm, A7
        retriggerPad = barStep === 0;
      } else {
        chord = MAIN_CHORDS[Math.floor(secStep / 32) % MAIN_CHORDS.length];
        retriggerPad = phraseStep === 0;
      }

      // 1. Wide Cosmic Space Pad
      if (retriggerPad) {
        const padBars = (sec === 0 || sec === 1) ? 32.4 : 16.4;
        this.playPadChord(chord.pad, t, stepDur * padBars, 0.052 + this.intensity * 0.015);
      }

      // 2. Section-Drop Crash & Sub Impact!
      if (isDropDownbeat) {
        this.playCrash(t, 0.125);
        this.playSubDrop(hz(chord.bass), t, 0.52, 0.22);
      }

      // 3. Breakdown Riser (Bar 25 sweeps straight into the Bar 26 Drop!)
      if (sec === 3 && secStep === 16) {
        this.playRiser(t, stepDur * 16, 0.12);
      }

      // 4. Fat Rolling Darksynth Octave Bass
      if (!inBreakdown) {
        const bassHit = barStep % 2 === 0 || ((energy > 0.65 || sec >= 2) && (barStep === 7 || barStep === 15));
        if (bassHit) {
          const octaveUp = (barStep % 4 === 2) ? 12 : 0;
          const accent = (barStep % 4 === 0) ? 1.0 : 0.78;
          const bright = sec >= 2 || hot || this.intensity > 0.45 || barStep % 4 === 2;
          this.playBassPulse(hz(chord.bass + octaveUp), t, stepDur * 1.55, (0.18 + this.intensity * 0.025) * accent, bright);
        }
      } else if (barStep === 0 || barStep === 8) {
        // Deep booming half-time pulse during breakdown
        this.playSubNote(hz(chord.bass), t, stepDur * 7.5, 0.19);
      }

      // 5. Sparkling Stereo Arpeggio (plus extra high sparkle when swallow chain builds!)
      const arpHit = inBreakdown
        ? (barStep % 2 === 0)
        : (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14 || (hot && barStep === 15));
      // Let a rising, left-to-right answer take the last beat of a charged chain.
      if (!inBreakdown && chain >= .65 && barStep >= 12) {
        const n = barStep - 12;
        this.playArpPluck(hz(chord.arp[n] + 12), t, stepDur * 1.35, .052 + n * .006, -.48 + n * .32);
      } else if (arpHit) {
        const note = chord.arp[(step + bar) % chord.arp.length];
        const oct = (chain >= 0.65 && barStep % 4 === 2) || (sec === 2 && barStep === 14) ? 12 : 0;
        const arpVol = inBreakdown ? 0.038 + (secStep / 32) * 0.024 : (0.032 + energy * 0.02);
        this.playArpPluck(hz(note + oct), t, stepDur * 1.85, arpVol, (step % 2) ? 0.42 : -0.42);
      }

      // 6. Brass Power-Fifths on Chorus & Post-Drop peak for epic cinema weight
      if ((step === 0 || sec === 2 || (sec === 3 && secStep >= 32)) && barStep === 0 && (bar % 2 === 0 || hot)) {
        this.playBrassFifth(hz(chord.fifth[0]), hz(chord.fifth[1]), t, stepDur * 7.5, 0.056);
      }
      if (!inBreakdown && (hot || sec >= 2) && (barStep === 3 || barStep === 6)) {
        this.playBrassFifth(hz(chord.bass), hz(chord.bass + 7), t, stepDur * 1.55, .058);
      }

      // 7. Melodic Lead Voice!
      if (sec === 0) {
        const m = MOTIF_A[secStep];
        if (m) this.playLead(hz(m[0] + (secStep >= 64 ? 12 : 0)), t, m[1] * stepDur * 0.9, 0.072 * m[2], secStep >= 64 || hot);
      } else if (sec === 1) {
        const l = LEAD_MAIN[secStep];
        if (l) this.playLead(hz(l[0]), t, l[1] * stepDur * 0.94, 0.082 * l[2], hot || this.intensity > 0.35);
      } else if (sec === 2) {
        const l = LEAD_CHORUS[secStep];
        if (l) this.playLead(hz(l[0]), t, l[1] * stepDur * 0.94, 0.090 * l[2], true);
      } else if (sec === 3 && secStep >= 32) {
        // Post-drop explosive reprise of the main theme (shifted to land with maximum punch!)
        const repriseIdx = (secStep - 32) % 128;
        const l = LEAD_MAIN[repriseIdx];
        if (l) this.playLead(hz(l[0]), t, l[1] * stepDur * 0.94, 0.088 * l[2], true);
      }

      // 8. Drums, Sidechain Pump & Real Fills
      if (inBreakdown) {
        // Bar 24: half-time stomp; Bar 25: accelerating snare roll into the Drop!
        if (secStep === 0 || secStep === 8) {
          this.playKick(t, 0.22);
          this.triggerSidechain(t, 0.45, stepDur * 3.0);
        }
        if (secStep >= 16) {
          const roll = (secStep < 24 && barStep % 4 === 0) || (secStep >= 24 && secStep < 28 && barStep % 2 === 0) || secStep >= 28;
          if (roll) this.playSnare(t, 0.08 + ((secStep - 16) / 16) * 0.12);
        }
        return;
      }

      // Bar 7, 15, 23, 31 end-of-section drum fill
      const isSectionFill = (bar % 8 === 7) && barStep >= 11;
      if (isSectionFill) {
        if (barStep === 11) this.playTom(t, 260, 0.15);
        if (barStep === 12) this.playSnare(t, 0.16);
        if (barStep === 13) this.playTom(t, 200, 0.16);
        if (barStep === 14) this.playTom(t, 145, 0.18);
        if (barStep === 15) this.playSnare(t, 0.18);
        return;
      }

      // Punchy 4-on-the-floor Kick (with sidechain pump!)
      const kickHit = barStep % 4 === 0 || (sec >= 1 && bar % 2 === 1 && barStep === 14 && energy > 0.55);
      if (kickHit) {
        const kVol = 0.26 + Math.min(0.06, energy * 0.05);
        this.playKick(t, kVol);
        this.triggerSidechain(t, sec >= 2 ? 0.28 : 0.36, stepDur * 1.85);
      }

      // Big Synthwave Gated Snare on beats 2 & 4
      if (barStep === 4 || barStep === 12) {
        this.playSnare(t, 0.13 + Math.min(0.05, energy * 0.04));
      }

      // Crisp Stereo Hi-Hats (open hat lift on offbeats from bar 4 onward & surges!)
      if (barStep % 4 === 2) {
        const open = sec >= 1 || secStep >= 64 || hot || this.intensity > 0.25;
        this.playHat(t, open ? 0.042 : 0.026, open, 0.22);
      } else if (barStep % 2 === 1 && (sec >= 1 || energy > 0.45)) {
        this.playHat(t, 0.022 + energy * 0.01, false, (barStep % 4 === 1) ? -0.22 : 0.22);
      }
    }

    // ---------- Synthesized Instruments ----------

    playPadChord(midis, t, dur, vol) {
      const ac = this.ac;
      const g = ac.createGain();
      const atk = Math.min(0.9, dur * 0.28);
      const relStart = Math.max(t + atk + 0.05, t + dur - 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + atk);
      g.gain.linearRampToValueAtTime(vol * 0.88, relStart);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(this.sidechainBus);
      g.connect(this.spaceSend);

      let remaining = midis.length;
      midis.forEach((m, idx) => {
        const osc = ac.createOscillator();
        osc.type = idx % 2 ? 'triangle' : 'sawtooth';
        osc.frequency.value = hz(m);
        osc.detune.value = (idx - 1.5) * 7.5;
        const nf = ac.createBiquadFilter();
        nf.type = 'lowpass';
        nf.frequency.setValueAtTime(620, t);
        nf.frequency.linearRampToValueAtTime(1050, t + dur * 0.5);
        nf.frequency.linearRampToValueAtTime(540, t + dur);
        const pan = this.panNode((idx - 1.5) * 0.32);
        osc.connect(nf);
        if (pan) { nf.connect(pan); pan.connect(g); }
        else nf.connect(g);
        osc.start(t);
        osc.stop(t + dur + 0.06);
        osc.onended = () => {
          osc.disconnect(); nf.disconnect(); if (pan) pan.disconnect();
          if (--remaining === 0) g.disconnect();
        };
      });
    }

    playSubNote(freq, t, dur, vol) {
      const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.22, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.sidechainBus);
      o.start(t); o.stop(t + dur + 0.05);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }

    playSubDrop(freq, t, dur, vol) {
      const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(Math.max(48, freq * 2), t);
      o.frequency.exponentialRampToValueAtTime(32, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.punchBus);
      o.start(t); o.stop(t + dur + 0.04);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }

    playBell(freq, t, dur, vol, pan = 0) {
      const ac = this.ac, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      o2.type = 'triangle'; o2.frequency.value = freq * 2.003;
      g2.gain.value = 0.24;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g2); g2.connect(g);
      const p = this.panNode(pan);
      if (p) { g.connect(p); p.connect(this.punchBus); p.connect(this.spaceSend); }
      else { g.connect(this.punchBus); g.connect(this.spaceSend); }
      o.start(t); o2.start(t); o.stop(t + dur + 0.04); o2.stop(t + dur + 0.04);
      o.onended = () => { o.disconnect(); o2.disconnect(); g2.disconnect(); g.disconnect(); if (p) p.disconnect(); };
    }

    // Fat 2-oscillator detuned Moog/Darksynth bass + crisp filter pluck.
    playBassPulse(freq, t, dur, vol, bright) {
      const ac = this.ac;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator();
      const f = ac.createBiquadFilter(), g = ac.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = freq; o1.detune.value = -7;
      o2.type = 'sawtooth'; o2.frequency.value = freq; o2.detune.value = 7;
      f.type = 'lowpass'; f.Q.value = bright ? 3.8 : 2.5;
      f.frequency.setValueAtTime(bright ? 1450 : 780, t);
      f.frequency.exponentialRampToValueAtTime(165, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * 0.65, t + 0.007);
      g.gain.linearRampToValueAtTime(vol * .32, t + dur * .46);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.sidechainBus);
      o1.start(t); o2.start(t); o1.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
      o1.onended = () => { o1.disconnect(); o2.disconnect(); f.disconnect(); g.disconnect(); };
    }

    // Anthemic dual-oscillator synth lead with vibrato & stereo space send.
    playLead(freq, t, dur, vol, bright) {
      const ac = this.ac;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator();
      const f = ac.createBiquadFilter(), g = ac.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = freq; o1.detune.value = -6;
      o2.type = bright ? 'square' : 'triangle'; o2.frequency.value = freq; o2.detune.value = 6;
      const g2 = ac.createGain(); g2.gain.value = bright ? 0.45 : 0.65;

      // Subtle expressive vibrato on held notes
      let lfo = null, lfoGain = null;
      if (dur >= 0.26) {
        lfo = ac.createOscillator(); lfoGain = ac.createGain();
        lfo.frequency.value = 5.4;
        lfoGain.gain.setValueAtTime(0, t);
        lfoGain.gain.linearRampToValueAtTime(freq * 0.0055, t + Math.min(0.18, dur * 0.5));
        lfo.connect(lfoGain); lfoGain.connect(o1.frequency); lfoGain.connect(o2.frequency);
        lfo.start(t); lfo.stop(t + dur + 0.04);
      }

      f.type = 'lowpass'; f.Q.value = bright ? 2.2 : 1.4;
      f.frequency.setValueAtTime(bright ? 4200 : 2200, t);
      f.frequency.exponentialRampToValueAtTime(bright ? 1350 : 820, t + Math.max(0.06, dur));

      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.linearRampToValueAtTime(vol * 0.82, t + Math.max(0.02, dur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);

      o1.connect(f); o2.connect(g2); g2.connect(f);
      f.connect(g);
      g.connect(this.punchBus);
      g.connect(this.spaceSend);

      o1.start(t); o2.start(t);
      o1.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
      o1.onended = () => {
        o1.disconnect(); o2.disconnect(); g2.disconnect(); f.disconnect(); g.disconnect();
        if (lfo) { lfo.disconnect(); lfoGain.disconnect(); }
      };
    }

    playArpPluck(freq, t, dur, vol, pan = 0) {
      const ac = this.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = freq;
      f.type = 'lowpass'; f.Q.value = 1.8;
      f.frequency.setValueAtTime(3400, t);
      f.frequency.exponentialRampToValueAtTime(640, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g);
      const p = this.panNode(pan);
      if (p) { g.connect(p); p.connect(this.sidechainBus); p.connect(this.spaceSend); }
      else { g.connect(this.sidechainBus); g.connect(this.spaceSend); }
      o.start(t); o.stop(t + dur + 0.03);
      o.onended = () => { o.disconnect(); f.disconnect(); g.disconnect(); if (p) p.disconnect(); };
    }

    playBrassFifth(freq1, freq2, t, dur, vol) {
      const ac = this.ac, f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'lowpass'; f.Q.value = 1.9;
      f.frequency.setValueAtTime(340, t);
      f.frequency.exponentialRampToValueAtTime(2200, t + Math.min(0.14, dur * 0.3));
      f.frequency.exponentialRampToValueAtTime(480, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(.045, dur * .07));
      g.gain.linearRampToValueAtTime(vol * .56, t + dur * .47);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      f.connect(g); g.connect(this.punchBus); g.connect(this.spaceSend);

      const oscs = [
        [freq1, -8], [freq1, 8], [freq2, -5], [freq2, 5]
      ].map(([fr, det]) => {
        const o = ac.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
        o.connect(f); o.start(t); o.stop(t + dur + 0.04);
        return o;
      });
      oscs[0].onended = () => { oscs.forEach(o => o.disconnect()); f.disconnect(); g.disconnect(); };
    }

    // Punchy darksynth kick: chest-punch pitch sweep + sharp click transient.
    playKick(t, vol) {
      const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(70, t + .023);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.065);
      o.frequency.exponentialRampToValueAtTime(36, t + 0.17);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
      g.gain.linearRampToValueAtTime(vol * .65, t + .064);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      o.connect(g); g.connect(this.punchBus);
      o.start(t); o.stop(t + 0.21);
      o.onended = () => { o.disconnect(); g.disconnect(); };

      // Transient beater click so kick cuts clearly on small speakers.
      const src = ac.createBufferSource(), cf = ac.createBiquadFilter(), cg = ac.createGain();
      src.buffer = this.noiseBuffer;
      cf.type = 'bandpass'; cf.frequency.value = 2700; cf.Q.value = 1.6;
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.exponentialRampToValueAtTime(vol * 0.28, t + 0.002);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
      src.connect(cf); cf.connect(cg); cg.connect(this.punchBus);
      src.start(t); src.stop(t + 0.02);
      src.onended = () => { src.disconnect(); cf.disconnect(); cg.disconnect(); };
    }

    // Big 80s darksynth gated snare: tonal punch + crisp noise snap + gated space tail.
    playSnare(t, vol) {
      const ac = this.ac;
      // Body punch
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(215, t);
      o.frequency.exponentialRampToValueAtTime(118, t + 0.075);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(vol * 0.65, t + 0.003);
      og.gain.linearRampToValueAtTime(vol * .35, t + .04);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      o.connect(og); og.connect(this.punchBus);
      o.start(t); o.stop(t + 0.11);
      o.onended = () => { o.disconnect(); og.disconnect(); };

      // Crisp gated-reverb noise snap
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = this.noiseBuffer;
      f.type = 'bandpass'; f.frequency.value = 1750; f.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * 0.82, t + 0.004);
      g.gain.linearRampToValueAtTime(vol * 0.34, t + 0.095);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.175);
      src.connect(f); f.connect(g); g.connect(this.punchBus);
      const send = ac.createGain(); send.gain.value = 0.22;
      g.connect(send); send.connect(this.spaceSend);
      src.start(t); src.stop(t + 0.19);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); send.disconnect(); };
    }

    playTom(t, startFreq, vol) {
      const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(startFreq, t);
      o.frequency.exponentialRampToValueAtTime(startFreq * 0.42, t + 0.15);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(this.punchBus);
      o.start(t); o.stop(t + 0.2);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }

    playHat(t, vol, open = false, pan = 0) {
      const ac = this.ac, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      const dur = open ? 0.145 : 0.042;
      src.buffer = this.noiseBuffer;
      f.type = 'highpass'; f.frequency.value = open ? 6200 : 7600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g);
      const p = this.panNode(pan);
      if (p) { g.connect(p); p.connect(this.punchBus); }
      else g.connect(this.punchBus);
      src.start(t); src.stop(t + dur + 0.02);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); if (p) p.disconnect(); };
    }

    playCrash(t, vol) {
      const ac = this.ac, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = this.noiseBuffer;
      f.type = 'highpass'; f.frequency.value = 3800;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      src.connect(f); f.connect(g); g.connect(this.punchBus); g.connect(this.spaceSend);
      src.start(t); src.stop(t + 1.2);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    }

    playRiser(t, dur, vol) {
      const ac = this.ac, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      const safeDur = Math.min(1.95, dur);
      src.buffer = this.noiseBuffer;
      f.type = 'bandpass'; f.Q.value = 2.8;
      f.frequency.setValueAtTime(280, t);
      f.frequency.exponentialRampToValueAtTime(5200, t + safeDur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + safeDur * 0.94);
      g.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
      src.connect(f); f.connect(g); g.connect(this.punchBus); g.connect(this.spaceSend);
      src.start(t); src.stop(t + safeDur + 0.03);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    }

    // ---------- Sound effects ----------

    tone(from, to, length, volume, type = 'sine', delay = 0, output = this.sfxBus) {
      if (!this.ac || this.sfxMuted) return;
      const start = this.ac.currentTime + delay;
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, from), start);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(volume, start + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, start + length);
      o.connect(g); g.connect(output);
      o.start(start); o.stop(start + length + 0.02);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }

    noiseBurst(length, volume, filterType = 'bandpass', freq = 1400, q = 1.2, delay = 0, output = this.sfxBus) {
      if (!this.ac || this.sfxMuted || !this.noiseBuffer) return;
      const start = this.ac.currentTime + delay;
      const src = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
      src.buffer = this.noiseBuffer;
      f.type = filterType; f.frequency.setValueAtTime(freq, start); f.Q.value = q;
      if (filterType === 'lowpass') f.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.2), start + length);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(volume, start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, start + length);
      src.connect(f); f.connect(g); g.connect(output);
      src.start(start); src.stop(start + length + 0.02);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    }

    ui(kind) {
      if (this.sfxMuted) return;
      this.init();
      if (!this.ac) return;
      if (kind === 'tick') {
        this.tone(520, 680, 0.04, 0.06, 'triangle');
        this.noiseBurst(0.018, 0.03, 'highpass', 3800, 1);
      } else if (kind === 'open') {
        this.tone(293.66, 440, 0.09, 0.075, 'sine');
        this.tone(587.33, 659.25, 0.11, 0.04, 'triangle', 0.025);
      } else if (kind === 'pick') {
        this.tone(392, 587.33, 0.11, 0.11, 'triangle');
        this.tone(587.33, 880, 0.16, 0.08, 'sine', 0.045);
        this.tone(146.83, 98, 0.12, 0.08, 'sine');
      } else if (kind === 'buy') {
        this.tone(329.63, 440, 0.1, 0.1, 'triangle');
        this.tone(554.37, 659.25, 0.18, 0.1, 'sine', 0.055);
        this.tone(880, 1174.66, 0.22, 0.06, 'sine', 0.11);
      } else if (kind === 'launch') {
        this.tone(110, 48, 0.34, 0.22, 'sine');
        this.tone(293.66, 587.33, 0.28, 0.1, 'triangle');
        this.noiseBurst(0.24, 0.12, 'bandpass', 900, 1.4);
      }
    }

    sfx(id, meta = {}) {
      if (id === 'impact') this.triggerCollapseDrop();
      if (!this.ac || this.sfxMuted || !this.sfxVolume) return;
      const now = this.ac.currentTime;
      const allow = (key, gap) => {
        if (now - (this.lastSfx[key] ?? -1) < gap) return false;
        this.lastSfx[key] = now;
        return true;
      };
      const jitter = () => 0.94 + Math.random() * 0.12;

      if (id === 'hit') {
        const heavy = (meta.dmg || 0) >= 24;
        // Let a hard contact cut through a light hit, but leave its decay clear.
        if (heavy ? !allow('heavy', .074) : now - (this.lastSfx.heavy ?? -1) < .052 || !allow('hit', .059)) return;
        const output = this.hitPan || this.weaponBus;
        if (this.hitPan) this.hitPan.pan.setTargetAtTime(clamp(meta.pan || 0, -.78, .78), now, .004);
        const armor = meta.armored;
        this.tone((heavy ? 180 : 248) * jitter(), 62, heavy ? .079 : .046, heavy ? .14 : .077, 'triangle', 0, output);
        this.noiseBurst(heavy ? .039 : .022, heavy ? .11 : .062, 'bandpass', armor ? 2350 : heavy ? 1440 : 2900, 1.8, 0, output);
        if (armor) this.tone(1270 * jitter(), 860, .078, .046, 'sine', .006, output);
        if (heavy) {
          this.tone(115, 43, .139, .17, 'sine', .008, this.weaponBus);
          this.noiseBurst(.052, .068, 'highpass', 3450, .8, .016, output);
        }
        return;
      }

      if (id === 'kill') {
        const elite = Boolean(meta.elite);
        if (!allow(elite ? 'eliteKill' : 'kill', elite ? .16 : .075)) return;
        const count = clamp(Math.floor(meta.count) || 1, 1, 6);
        this.tone((elite ? 150 : 210) * jitter(), 46, elite ? .2 : .095, elite ? .24 : .12, 'sine');
        this.noiseBurst(elite ? .16 : .062, elite ? .18 : .098, 'bandpass', elite ? 980 : 1900, 1.1);
        if (elite) this.tone(440, 880, .2, .09, 'triangle', .02);
        else if (count >= 3) {
          this.tone(107, 39, .145, .125, 'sine', .017, this.weaponBus);
          this.tone(293.66, EAT_SCALE[count], .116, .064, 'triangle', .026, this.weaponBus);
        }
        return;
      }

      if (id === 'eat') {
        if (!allow('eat', 0.065)) return;
        const step = clamp(Math.floor(meta.chain) || 0, 0, EAT_SCALE.length - 1);
        const note = EAT_SCALE[step];
        this.tone(note * 1.15, note * 0.72, 0.11, 0.16, 'sine');
        this.tone(note * 2, note * 1.5, 0.075, 0.065, 'triangle');
        this.tone(125, 48, 0.085, 0.14, 'sine');
        return;
      }

      if (id === 'inversion') {
        this.tone(EAT_SCALE[6], EAT_SCALE[6], .095, .18, 'triangle');
        this.tone(72, 460, 0.44, 0.2, 'sawtooth');
        this.tone(146.83, 587.33, 0.43, 0.12, 'triangle');
        this.noiseBurst(0.42, 0.11, 'bandpass', 650, 2.2);
        return;
      }

      if (id === 'impact') {
        // Collapse detonation + music Beat-Drop release.
        this.tone(360, 120, .05, .16, 'triangle');
        this.tone(130, 26, 0.56, 0.44, 'sine');
        this.tone(240, 48, 0.32, 0.22, 'sawtooth');
        this.noiseBurst(0.42, 0.36, 'lowpass', 2400, 0.8);
        this.tone(880, 587.33, 0.36, 0.09, 'triangle', 0.03);
        return;
      }

      if (id === 'hurt') {
        this.tone(135, 32, 0.26, 0.32, 'sawtooth');
        this.tone(92, 28, 0.28, 0.28, 'sine');
        this.noiseBurst(0.14, 0.24, 'bandpass', 720, 1.1);
        return;
      }

      if (id === 'ready') {
        this.tone(587.33, 587.33, .075, .07, 'sine');
        this.tone(880, 880, .14, .06, 'sine', .055);
        return;
      }

      if (id === 'warp') {
        this.tone(180, 920, 0.1, 0.13, 'sine');
        this.tone(940, 190, 0.17, 0.13, 'triangle', 0.07);
        this.noiseBurst(0.11, 0.1, 'highpass', 2200, 1.2);
        return;
      }

      if (id === 'leech') {
        if (!allow('leech', .85)) return;
        this.tone(440, 220, .14, .11, 'triangle');
        this.tone(329.63, 146.83, .19, .095, 'sine', .09);
        return;
      }

      if (id === 'warning') {
        this.tone(392, 392, 0.1, 0.13, 'triangle');
        this.tone(523.25, 523.25, 0.14, 0.13, 'triangle', 0.15);
        return;
      }

      if (id === 'beacon') {
        this.tone(587.33, 659.25, 0.14, 0.11, 'sine');
        this.tone(880, 1046.5, 0.22, 0.1, 'triangle', 0.14);
        return;
      }

      if (id === 'boss') {
        this.tone(82, 36, 1.1, 0.32, 'sawtooth');
        this.tone(110, 55, 1.0, 0.22, 'triangle', 0.05);
        this.noiseBurst(0.8, 0.18, 'lowpass', 680, 1);
        return;
      }

      if (id === 'bossDown' || id === 'win') {
        this.tone(120, 26, 0.65, 0.38, 'sine');
        this.noiseBurst(0.48, 0.28, 'lowpass', 1900, 0.8);
        [293.66, 369.99, 440, 587.33, 739.99].forEach((n, i) => {
          this.tone(n, n * 1.008, 0.42, 0.13, 'triangle', i * 0.085);
        });
        return;
      }

      if (id === 'level') {
        [293.66, 349.23, 440, 587.33].forEach((n, i) => {
          this.tone(n, n * 1.01, 0.28, 0.12, 'triangle', i * 0.075);
        });
        return;
      }

      if (id === 'active') {
        switch (meta.core) {
          case 'pulsar':
            this.tone(1175, 294, .13, .12, 'triangle');
            this.tone(294, 1175, .11, .09, 'triangle', .045); break;
          case 'quasar': this.tone(740, 82, .29, .16, 'sawtooth'); break;
          case 'magnetar':
            for (let n = 0; n < 3; n++) this.tone(880 + n * 220, 146, .065, .1, 'square', n * .052);
            break;
          case 'binary':
            this.tone(220, 440, .095, .15, 'triangle');
            this.tone(330, 660, .14, .13, 'triangle', .085); break;
          case 'whitehole':
            this.tone(440, 587.33, .23, .12, 'sine');
            this.tone(659.25, 880, .26, .1, 'sine', .05); break;
          case 'neutron': this.tone(220, 36, .18, .22, 'triangle'); break;
          default: this.tone(180, 520, .16, .17, 'triangle');
        }
        this.tone(110, 42, .28, .24, 'sine');
        this.noiseBurst(.16, .15, 'bandpass', meta.core === 'neutron' ? 560 : 1400, 1.2);
        return;
      }

      if (id === 'gate') {
        const note = meta.step === 3 ? 880 : meta.step === 2 ? 698.46 : 587.33;
        this.tone(note, note, .24, .13, 'triangle');
        this.tone(note * 2, note * 2, .15, .05, 'sine', .04);
        if (meta.step === 3) this.tone(1174.66, 1174.66, .42, .11, 'triangle', .1);
        return;
      }
      if (id === 'evade') {
        this.tone(440, 660, .11, .09, 'sine');
        this.tone(880, 1174.66, .19, .08, 'triangle', .07);
        return;
      }
      if (id === 'starburst') {
        this.tone(185, 42, .36, .18, 'sine');
        this.noiseBurst(.19, .07, 'bandpass', 1400, .65);
        this.tone(440, 880, .22, .07, 'triangle', .025);
        this.tone(659, 1318, .3, .05, 'sine', .085);
        return;
      }
      if (id === 'shield') {
        this.tone(830, 290, .18, .16, 'triangle');
        this.noiseBurst(.13, .09, 'highpass', 2450, 1.2);
        return;
      }
      if (id === 'echo') {
        this.tone(176, 49, .23, .21);
        this.tone(352, 98, .19, .055, 'triangle', .055);
        return;
      }
      if (id === 'mutation') {
        [293.66, 440, 698.46, 880].forEach((n, i) => this.tone(n * .96, n, .36, .1, 'triangle', i * .052));
        return;
      }

      if (id === 'synergy') {
        [440, 554.37, 659.25, 880, 1108.73].forEach((n, i) => {
          this.tone(n, n * 1.01, 0.45, 0.13, 'triangle', i * 0.06);
          this.tone(n * 0.5, n * 0.5, 0.38, 0.08, 'sine', i * 0.06);
        });
        return;
      }

      if (id === 'anomaly') {
        this.tone(146.83, 293.66, 0.32, 0.18, 'sine');
        [587.33, 739.99, 880, 1174.66].forEach((n, i) => this.tone(n, n * 1.02, 0.34, 0.1, 'triangle', i * 0.055));
        this.noiseBurst(0.22, 0.12, 'highpass', 2200, 1.4);
        return;
      }

      if (id === 'reroll') {
        this.tone(360, 540, 0.07, 0.09, 'triangle');
        this.tone(540, 720, 0.09, 0.09, 'sine', 0.045);
        this.noiseBurst(0.05, 0.06, 'highpass', 3400, 1.5);
        return;
      }

      // Weapon fire. Throttled so builds with many weapons stay readable.
      if (now - this.lastFire < 0.042 || !allow('w_' + id, 0.14)) return;
      this.lastFire = now;
      const j = jitter();
      const tone = (from, to, length, volume, type) => this.tone(from, to, length, volume, type, 0, this.weaponBus);
      const noise = (length, volume, type, freq, q) => this.noiseBurst(length, volume, type, freq, q, 0, this.weaponBus);
      switch (id) {
        case 'sickle':
          tone(420*j,990,.11,.058,'triangle');
          noise(.12,.063,'bandpass',2640,1.8);
          break;
        case 'corona':
          tone(133*j,39,.23,.18,'sine');
          noise(.18,.095,'lowpass',1030,1.5);
          break;
        case 'aegis':
          tone(92*j,40,.15,.15,'triangle');
          tone(580*j,310,.074,.05,'sine');
          noise(.068,.095,'bandpass',1200,1.2);
          break;
        case 'needle':
          tone(1060*j,245,.092,.055,'sawtooth');
          tone(525*j,131,.125,.064,'triangle');
          break;
        case 'rime':
          tone(1620*j,1110,.095,.045,'sine');
          tone(910*j,440,.123,.052,'triangle');
          noise(.048,.038,'highpass',4550,1.6);
          break;
        case 'prism':
          tone(600*j,900,.16,.052,'sine');
          tone(898*j,1340,.13,.032,'triangle');
          break;
        case 'sentry':
          tone(405*j,608,.068,.058,'triangle');
          this.tone(610*j,806,.064,.043,'sine',.062,this.weaponBus);
          break;
        case 'seed':
          tone(105*j,268,.22,.11,'triangle');
          noise(.17,.07,'bandpass',740,1.8);
          break;
        case 'wake':
          tone(358*j,82,.17,.073,'triangle');
          noise(.12,.062,'bandpass',1560,1.6);
          break;
        case 'spark':
          tone(420 * j, 106, .052, .083, 'sawtooth');
          tone(174, 66, .092, .085, 'triangle');
          noise(.022, .055, 'bandpass', 2650, 1.5);
          break;
        case 'shard':
          tone(1280 * j, 520, .056, .071, 'triangle');
          tone(1910 * j, 1120, .093, .031, 'sine');
          noise(.023, .045, 'highpass', 4200, 1.2);
          break;
        case 'lance':
          tone(760 * j, 130, 0.18, 0.11, 'sawtooth');
          tone(1480 * j, 420, 0.14, 0.06, 'sine');
          noise(0.08, 0.09, 'bandpass', 1800, 1.2);
          break;
        case 'arc':
          tone(980 * j, 190, .067, .062, 'square');
          noise(.051, .087, 'highpass', 3200, 1.6);
          this.noiseBurst(.029, .05, 'bandpass', 1850, 2.1, .041, this.weaponBus);
          break;
        case 'pulse':
          tone(132 * j, 34, 0.28, 0.26, 'sine');
          tone(220 * j, 68, 0.16, 0.1, 'triangle');
          noise(0.14, 0.12, 'lowpass', 850, 1.1);
          break;
        case 'nova':
          tone(185 * j, 46, 0.2, 0.17, 'sine');
          noise(0.11, 0.13, 'bandpass', 1400, 1);
          break;
        case 'comet':
          tone(520 * j, 62, 0.28, 0.15, 'triangle');
          noise(0.16, 0.14, 'lowpass', 1200, 0.9);
          break;
        case 'tether':
          tone(255 * j, 196, 0.15, 0.065, 'sine');
          break;
        case 'mine':
          tone(185 * j, 265, 0.09, 0.08, 'triangle');
          break;
      }
    }
  }

  return { Engine };
})();
