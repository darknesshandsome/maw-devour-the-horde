const AudioKit = (() => {
  'use strict';

  // D Dorian progression: 16 bars, two bars per chord.
  // Frequencies in Hz
  const CHORDS = [
    // Section A: Dm9 -> Bbmaj7 -> Cadd9 -> Am7
    { bass: 73.42, pad: [146.83, 220.00, 261.63, 329.63], arp: [293.66, 349.23, 440.00, 523.25, 659.25, 523.25, 440.00, 349.23] },
    { bass: 58.27, pad: [116.54, 174.61, 220.00, 293.66], arp: [233.08, 293.66, 349.23, 440.00, 587.33, 440.00, 349.23, 293.66] },
    { bass: 65.41, pad: [130.81, 196.00, 246.94, 293.66], arp: [261.63, 329.63, 392.00, 493.88, 587.33, 493.88, 392.00, 329.63] },
    { bass: 55.00, pad: [110.00, 164.81, 196.00, 261.63], arp: [220.00, 261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 261.63] },
    // Section B: Gm9 -> Dm9/F -> Ebmaj7 -> A7sus4
    { bass: 49.00, pad: [146.83, 174.61, 196.00, 220.00], arp: [293.66, 349.23, 392.00, 440.00, 587.33, 440.00, 392.00, 349.23] },
    { bass: 87.31, pad: [146.83, 220.00, 261.63, 349.23], arp: [349.23, 440.00, 523.25, 659.25, 587.33, 523.25, 440.00, 349.23] },
    { bass: 77.78, pad: [155.56, 233.08, 293.66, 349.23], arp: [311.13, 392.00, 466.16, 587.33, 622.25, 587.33, 466.16, 392.00] },
    { bass: 55.00, pad: [110.00, 164.81, 220.00, 293.66], arp: [220.00, 293.66, 329.63, 440.00, 554.37, 440.00, 329.63, 277.18] }
  ];

  // D minor pentatonic steps, one per swallow in a chain.
  const EAT_SCALE = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46];
  const volume = value => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;

  class Engine {
    constructor() {
      this.ac = null;
      this.sfxMuted = false;
      this.musicMuted = false;
      this.sfxVolume = 1;
      this.musicVolume = 1;
      this.mode = 'menu'; // 'menu' | 'combat' | 'boss' | 'muffled' | 'result'
      this.intensity = 0; // 0..1 wave intensity
      this.stepIndex = 0;
      this.nextStepTime = 0;
      this.schedulerId = 0;
      this.noiseBuffer = null;
      this.lastSfx = {};
      this.lastFire = -1;
      this.weaponDucked = false;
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

      // Master bus. The compressor keeps dense combat from clipping.
      this.comp = ac.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 6;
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

      // Music bus. Its low-pass opens and closes between menu, combat and pause.
      this.musicMaster = ac.createGain();
      this.musicMaster.gain.value = 0;
      this.musicFilter = ac.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1600;
      this.musicFilter.Q.value = 0.7;
      this.musicFilter.connect(this.musicMaster);
      this.musicMaster.connect(this.comp);

      // Stereo delay send for the music bus.
      this.spaceSend = ac.createGain();
      this.spaceSend.gain.value = 0.42;
      const dL = ac.createDelay(1.0); dL.delayTime.value = 0.36;
      const dR = ac.createDelay(1.0); dR.delayTime.value = 0.51;
      const fbL = ac.createGain(); fbL.gain.value = 0.36;
      const fbR = ac.createGain(); fbR.gain.value = 0.36;
      const damp = ac.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2100;
      const merger = ac.createChannelMerger(2);
      this.spaceSend.connect(dL);
      this.spaceSend.connect(dR);
      dL.connect(damp);
      dR.connect(damp);
      damp.connect(fbL); fbL.connect(dR);
      damp.connect(fbR); fbR.connect(dL);
      dL.connect(merger, 0, 0);
      dR.connect(merger, 0, 1);
      const wetGain = ac.createGain(); wetGain.gain.value = 0.35;
      merger.connect(wetGain);
      wetGain.connect(this.musicFilter);

      // Low hum that plays while a run is active.
      this.droneGain = ac.createGain();
      this.droneGain.gain.value = 0;
      const droneFilter = ac.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 180;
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

      // One 1.5 s white-noise buffer shared by percussion and impacts.
      const len = Math.floor(ac.sampleRate * 1.5);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      // Start music sequencer
      this.nextStepTime = ac.currentTime + 0.08;
      this.applyBusTargets();
      this.startScheduler();
      return true;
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

    setSuspended(hidden) {
      const ac = this.ac;
      if (!ac) return;
      if (hidden) {
        ac.suspend().catch(() => {});
      } else {
        // The public state can lag behind a queued suspend request.
        ac.resume().then(() => {
          this.nextStepTime = ac.currentTime + 0.06;
        }).catch(() => {});
      }
    }

    setMusicState(mode, intensity = this.intensity) {
      intensity = Math.max(0, Math.min(1, intensity));
      if (this.mode === mode && this.intensity === intensity) return;
      this.mode = mode;
      this.intensity = intensity;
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

      let targetGain = 0.25;
      let targetFreq = 2200;
      if (this.mode === 'menu') { targetGain = 0.23; targetFreq = 1650; }
      else if (this.mode === 'combat') { targetGain = 0.26; targetFreq = 2100 + this.intensity * 1900; }
      else if (this.mode === 'boss') { targetGain = 0.30; targetFreq = 4800; }
      else if (this.mode === 'muffled') { targetGain = 0.15; targetFreq = 370; }
      else if (this.mode === 'result') { targetGain = 0.20; targetFreq = 1200; }

      targetGain *= this.musicVolume;
      if (targetGain !== this.musicGainTarget) {
        this.musicMaster.gain.setTargetAtTime(targetGain, now, 0.28);
        this.musicGainTarget = targetGain;
      }
      if (targetFreq !== this.musicFilterTarget) {
        this.musicFilter.frequency.setTargetAtTime(targetFreq, now, 0.24);
        this.musicFilterTarget = targetFreq;
      }
    }

    setHum(playing, mass = 100) {
      if (!this.ac || !this.droneGain) return;
      const now = this.ac.currentTime;
      const gain = playing && !this.sfxMuted ? 0.045 : 0;
      if (this.humGainTarget !== gain) {
        this.droneGain.gain.setTargetAtTime(gain, now, 0.18);
        this.humGainTarget = gain;
      }
      if (!playing) return;
      const ratio = 1 - Math.min(0.24, mass / 6000);
      if (this.humRatio !== ratio) {
        this.droneOscs.forEach((osc, i) => osc.frequency.setTargetAtTime((i ? 82.5 : 55) * ratio, now, 0.35));
        this.humRatio = ratio;
      }
    }

    startScheduler() {
      if (this.schedulerId) return;
      this.schedulerId = window.setInterval(() => {
        if (!this.ac || this.ac.state !== 'running') return;
        const horizon = this.ac.currentTime + 0.15;
        // Prevent catch-up flood after tab backgrounding
        if (this.nextStepTime < this.ac.currentTime - 0.35) {
          this.nextStepTime = this.ac.currentTime + 0.05;
        }
        while (this.nextStepTime < horizon) {
          this.scheduleStep(this.stepIndex, this.nextStepTime);
          const bpm = this.mode === 'boss' ? 112 : this.mode === 'combat' ? 104 + this.intensity * 4 : 92;
          const sixteenth = 60 / bpm / 4;
          this.nextStepTime += sixteenth;
          this.stepIndex = (this.stepIndex + 1) % 256; // 16 bars * 16 sixteenths
        }
      }, 45);
    }

    scheduleStep(step, t) {
      if (this.musicMuted) return;
      const chordIdx = Math.floor(step / 32) % CHORDS.length; // 2 bars (32 sixteenths) per chord
      const chord = CHORDS[chordIdx];
      const barStep = step % 16;
      const phraseStep = step % 32;
      const isCombat = this.mode === 'combat' || this.mode === 'boss' || this.mode === 'muffled';
      const isBoss = this.mode === 'boss';

      // Pad, retriggered every two bars.
      if (phraseStep === 0) {
        const dur = this.mode === 'menu' ? 5.8 : 4.9;
        this.playPadChord(chord.pad, t, dur, isBoss ? 0.068 : 0.056);
      }

      // Bells on the menu and result screens, sent through the delay.
      if (!isCombat) {
        if (barStep === 0 || barStep === 6 || barStep === 11) {
          const note = chord.arp[(Math.floor(step / 3) + chordIdx) % chord.arp.length];
          const oct = barStep === 11 ? 2 : 1;
          this.playBell(note * oct, t, 1.4, barStep === 0 ? 0.065 : 0.042);
        }
        if (phraseStep === 0) {
          this.playSubNote(chord.bass, t, 3.6, 0.11);
        }
        return;
      }

      // Bass: eighth notes in combat, a sixteenth-note gallop for bosses.
      const bassPattern = isBoss
        ? (barStep % 2 === 0 || barStep === 7 || barStep === 15)
        : (barStep % 2 === 0);
      if (bassPattern) {
        const accent = (barStep % 4 === 0) ? 1 : 0.72;
        const octaveJump = (isBoss && (barStep === 6 || barStep === 14)) ? 2 : 1;
        this.playBassPulse(chord.bass * octaveJump, t, isBoss ? 0.14 : 0.19, (0.14 + this.intensity * 0.05) * accent, isBoss);
      }

      // Arpeggio. Starts sparse and fills in as the waves advance.
      const arpHit = isBoss
        ? (barStep % 2 === 0 || barStep === 3 || barStep === 11)
        : (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14);
      if (arpHit && (this.intensity > 0.06 || isBoss || step >= 32)) {
        const note = chord.arp[(step + chordIdx * 2) % chord.arp.length];
        const oct = (isBoss && barStep % 4 === 2) ? 2 : 1;
        const vol = isBoss ? 0.056 : 0.032 + this.intensity * 0.025;
        this.playArpPluck(note * oct, t, 0.24, vol);
      }

      // Boss only: a brass fifth on each downbeat.
      if (isBoss && barStep === 0 && (phraseStep === 0 || phraseStep === 16)) {
        this.playBrassHit(chord.bass * 2, t, 0.9, 0.08);
        this.playBrassHit(chord.bass * 3, t, 0.85, 0.06);
      }

      // Percussion.
      // Kick on 1 and 3; four-on-the-floor for bosses and late waves.
      const kickHit = isBoss || this.intensity > 0.45
        ? (barStep % 4 === 0)
        : (barStep === 0 || barStep === 8 || (barStep === 14 && phraseStep >= 16));
      if (kickHit) this.playKick(t, isBoss ? 0.23 : 0.16 + this.intensity * 0.05);

      // Hi-hat.
      if ((this.intensity > 0.15 || isBoss) && barStep % 2 === 1) {
        const hatAccent = barStep % 4 === 2 ? 0.036 : 0.022;
        this.playHat(t, isBoss ? hatAccent * 1.45 : hatAccent);
      }

      // Snare on 2 and 4 from mid combat onward, and for bosses.
      if ((this.intensity > 0.28 || isBoss) && (barStep === 4 || barStep === 12)) {
        this.playRim(t, isBoss ? 0.095 : 0.055 + this.intensity * 0.03);
      }
    }

    playPadChord(notes, t, dur, vol) {
      const ac = this.ac;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 1.15);
      g.gain.setValueAtTime(vol * 0.85, t + dur - 1.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(this.musicFilter);
      g.connect(this.spaceSend);
      let remaining = notes.length;
      notes.forEach((freq, idx) => {
        const osc = ac.createOscillator();
        osc.type = idx % 2 ? 'triangle' : 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = (idx - 1.5) * 6;
        const nf = ac.createBiquadFilter();
        nf.type = 'lowpass';
        nf.frequency.value = 780;
        osc.connect(nf);
        nf.connect(g);
        osc.start(t);
        osc.stop(t + dur + 0.05);
        osc.onended = () => {
          osc.disconnect();
          nf.disconnect();
          if (--remaining === 0) g.disconnect();
        };
      });
    }

    playSubNote(freq, t, dur, vol) {
      const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.musicFilter);
      o.start(t); o.stop(t + dur + 0.04);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }

    playBell(freq, t, dur, vol) {
      const ac = this.ac, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      o2.type = 'triangle'; o2.frequency.value = freq * 2;
      const g2 = ac.createGain(); g2.gain.value = 0.22;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g2); g2.connect(g);
      g.connect(this.musicFilter); g.connect(this.spaceSend);
      o.start(t); o2.start(t); o.stop(t + dur + 0.04); o2.stop(t + dur + 0.04);
      o.onended = () => { o.disconnect(); o2.disconnect(); g2.disconnect(); g.disconnect(); };
    }

    playBassPulse(freq, t, dur, vol, bright) {
      const ac = this.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = freq;
      f.type = 'lowpass'; f.Q.value = bright ? 4.2 : 2.6;
      f.frequency.setValueAtTime(bright ? 920 : 560, t);
      f.frequency.exponentialRampToValueAtTime(140, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.musicFilter);
      o.start(t); o.stop(t + dur + 0.03);
      o.onended = () => { o.disconnect(); f.disconnect(); g.disconnect(); };
    }

    playArpPluck(freq, t, dur, vol) {
      const ac = this.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(2400, t);
      f.frequency.exponentialRampToValueAtTime(600, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g);
      g.connect(this.musicFilter); g.connect(this.spaceSend);
      o.start(t); o.stop(t + dur + 0.03);
      o.onended = () => { o.disconnect(); f.disconnect(); g.disconnect(); };
    }

    playBrassHit(freq, t, dur, vol) {
      const ac = this.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = freq;
      f.type = 'lowpass'; f.Q.value = 1.6;
      f.frequency.setValueAtTime(320, t);
      f.frequency.exponentialRampToValueAtTime(1450, t + 0.14);
      f.frequency.exponentialRampToValueAtTime(420, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.musicFilter); g.connect(this.spaceSend);
      o.start(t); o.stop(t + dur + 0.04);
      o.onended = () => { o.disconnect(); f.disconnect(); g.disconnect(); };
    }

    playKick(t, vol) {
      const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(125, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); g.connect(this.musicFilter);
      o.start(t); o.stop(t + 0.18);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }

    playHat(t, vol) {
      const ac = this.ac, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = this.noiseBuffer;
      f.type = 'highpass'; f.frequency.value = 6800;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      src.connect(f); f.connect(g); g.connect(this.musicFilter);
      src.start(t); src.stop(t + 0.06);
      src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    }

    playRim(t, vol) {
      const ac = this.ac, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = this.noiseBuffer;
      f.type = 'bandpass'; f.frequency.value = 1850; f.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      src.connect(f); f.connect(g); g.connect(this.musicFilter);
      src.start(t); src.stop(t + 0.11);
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
      if (!this.ac || this.sfxMuted) return;
      const now = this.ac.currentTime;
      const allow = (key, gap) => {
        if (now - (this.lastSfx[key] ?? -1) < gap) return false;
        this.lastSfx[key] = now;
        return true;
      };
      const jitter = () => 0.94 + Math.random() * 0.12;

      if (id === 'hit') {
        if (!allow('hit', 0.05)) return;
        const heavy = (meta.dmg || 0) >= 24;
        this.tone((heavy ? 185 : 240) * jitter(), 62, heavy ? 0.075 : 0.048, heavy ? 0.14 : 0.08, 'triangle', 0, this.weaponBus);
        this.noiseBurst(heavy ? 0.042 : 0.025, heavy ? 0.12 : 0.065, 'bandpass', heavy ? 1600 : 2800, 1.8, 0, this.weaponBus);
        return;
      }

      if (id === 'kill') {
        if (!allow('kill', 0.06)) return;
        const elite = Boolean(meta.elite);
        this.tone((elite ? 150 : 210) * jitter(), 46, elite ? 0.2 : 0.095, elite ? 0.24 : 0.13, 'sine');
        this.noiseBurst(elite ? 0.16 : 0.065, elite ? 0.2 : 0.11, 'bandpass', elite ? 980 : 1900, 1.1);
        if (elite) this.tone(440, 880, 0.2, 0.09, 'triangle', 0.02);
        return;
      }

      if (id === 'eat') {
        if (!allow('eat', 0.065)) return;
        const step = Math.min(EAT_SCALE.length - 1, meta.chain || 0);
        const note = EAT_SCALE[step];
        // Swallow: a pentatonic blip over a low thump.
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
        // Collapse detonation.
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

      if (id === 'warp') {
        this.tone(180, 920, 0.1, 0.13, 'sine');
        this.tone(940, 190, 0.17, 0.13, 'triangle', 0.07);
        this.noiseBurst(0.11, 0.1, 'highpass', 2200, 1.2);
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
        this.tone(82, 46, 1.0, 0.28, 'sawtooth');
        this.tone(110, 62, 0.95, 0.2, 'triangle', 0.06);
        this.noiseBurst(0.75, 0.16, 'lowpass', 620, 1);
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
        this.tone(180, 520, 0.16, 0.17, 'triangle');
        this.tone(110, 42, 0.28, 0.24, 'sine');
        this.noiseBurst(0.16, 0.18, 'bandpass', 1400, 1.2);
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
      const tone = (from,to,length,volume,type) => this.tone(from,to,length,volume,type,0,this.weaponBus);
      const noise = (length,volume,type,freq,q) => this.noiseBurst(length,volume,type,freq,q,0,this.weaponBus);
      switch (id) {
        case 'spark':
          tone(360 * j, 96, 0.065, 0.095, 'sawtooth');
          noise(0.028, 0.06, 'bandpass', 2400, 1.5);
          break;
        case 'shard':
          tone(1280 * j, 520, 0.06, 0.085, 'triangle');
          noise(0.024, 0.05, 'highpass', 4200, 1.2);
          break;
        case 'lance':
          tone(760 * j, 130, 0.18, 0.11, 'sawtooth');
          tone(1480 * j, 420, 0.14, 0.06, 'sine');
          noise(0.08, 0.09, 'bandpass', 1800, 1.2);
          break;
        case 'arc':
          tone(980 * j, 190, 0.08, 0.085, 'square');
          noise(0.055, 0.095, 'highpass', 3200, 1.6);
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
