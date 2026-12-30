/* Realistic Procedural Web Audio Engine for VoxelCraft:
   - Algorithmic Stereo Convolution Reverb + Master Dynamics Compressor + Underwater Lowpass Filter
   - Continuous Reactive Nature Soundscape: Stereo Breeze, Lapping Lake Water, Songbirds, Night Crickets, Cave Drips, Torch Crackle
   - Multi-Layered Material Foley: Footsteps, Mining, Crumbling Debris Break, Glass Shards, Jump/Land, Swing Whoosh, Eat Crunch, Craft, TNT Fuse & Sub-Bass Explosion
   - 3D Stereo-Panned Mob Vocalizations: Sheep Bleat, Pig Oink, Cow Moo, Zombie Groan
   - C418-Inspired Generative Felt-Piano + Airy Pad Soundtrack */
(function (global) {
  'use strict';

  class RealisticSoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicEnabled = true;

      // Audio graph buses
      this.masterGain = null;
      this.sfxBus = null;
      this.musicBus = null;
      this.ambBus = null;
      this.reverbNode = null;
      this.reverbSend = null;
      this.underwaterFilter = null;

      // Pre-computed noise buffers
      this.whiteBuf = null;
      this.pinkBuf = null;
      this.brownBuf = null;

      // Continuous ambient loops
      this.windGain = null;
      this.windFilter = null;
      this.waterGain = null;
      this.waterFilter = null;
      this.caveGain = null;
      this.uwGain = null;
      this.rainGain = null;
      this.rainFilter = null;

      // Timers
      this.birdTimer = 2.0;
      this.cricketTimer = 0.5;
      this.dripTimer = 3.0;
      this.torchTimer = 0.2;
      this.thunderTimer = 9.0;
      this.musicTimer = 2.2;
      this.chordIndex = 0;
      this.envPhase = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      // Master Chain: Buses -> Underwater Filter -> Soft Compressor -> Master Gain -> Destination
      this.underwaterFilter = ctx.createBiquadFilter();
      this.underwaterFilter.type = 'lowpass';
      this.underwaterFilter.frequency.value = 20000;
      this.underwaterFilter.Q.value = 0.7;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.92;

      this.underwaterFilter.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      // Sub-buses
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.95;
      this.sfxBus.connect(this.underwaterFilter);

      this.ambBus = ctx.createGain();
      this.ambBus.gain.value = 0.85;
      this.ambBus.connect(this.underwaterFilter);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.65 : 0;
      this.musicBus.connect(this.underwaterFilter);

      // Algorithmic Stereo Convolution Reverb (smooth natural outdoor/hall tail)
      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this._createReverbImpulse(ctx, 2.3, 2.8);
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.underwaterFilter);

      // Generate White, Pink (1/f), and Brown (1/f^2) Noise Buffers (2 seconds each)
      this._buildNoiseBuffers(ctx);
      // Spin up continuous stereo ambient beds (initially muted until updateAmbience fades them in)
      this._initAmbientBeds(ctx);
    }

    _createReverbImpulse(ctx, duration, decay) {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * duration);
      const buf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, decay);
          // Warm damped air absorption (lowpass smooths tail)
          const raw = (Math.random() * 2 - 1) * env;
          lp += (raw - lp) * (0.35 * (1 - t * 0.65));
          d[i] = lp;
        }
      }
      return buf;
    }

    _buildNoiseBuffers(ctx) {
      const sr = ctx.sampleRate;
      const len = sr * 2;
      this.whiteBuf = ctx.createBuffer(2, len, sr);
      this.pinkBuf = ctx.createBuffer(2, len, sr);
      this.brownBuf = ctx.createBuffer(2, len, sr);

      for (let ch = 0; ch < 2; ch++) {
        const w = this.whiteBuf.getChannelData(ch);
        const p = this.pinkBuf.getChannelData(ch);
        const b = this.brownBuf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        let lastB = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          w[i] = white;
          // Paul Kellet refined pink noise filter
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;

          lastB = (lastB + 0.02 * white) / 1.02;
          b[i] = lastB * 3.2;
        }
      }
    }

    _initAmbientBeds(ctx) {
      const makeLoop = (buf, filterType, freq, q) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = filterType;
        flt.frequency.value = freq;
        flt.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        src.connect(flt);
        flt.connect(g);
        g.connect(this.ambBus);
        src.start();
        return { src, flt, g };
      };

      // 1. Soft Forest Wind / Breeze
      const wind = makeLoop(this.pinkBuf, 'bandpass', 420, 0.9);
      this.windFilter = wind.flt;
      this.windGain = wind.g;

      // 2. Gentle Lapping Shoreline Water
      const water = makeLoop(this.pinkBuf, 'bandpass', 620, 1.4);
      this.waterFilter = water.flt;
      this.waterGain = water.g;

      // 3. Underground Deep Cavern Air
      const cave = makeLoop(this.brownBuf, 'lowpass', 140, 1.2);
      this.caveGain = cave.g;

      // 4. Underwater Muffled Pressure Wash
      const uw = makeLoop(this.brownBuf, 'bandpass', 180, 0.8);
      this.uwGain = uw.g;

      // 5. Realistic Stereo Falling Rain Patters
      const rain = makeLoop(this.pinkBuf, 'bandpass', 1850, 0.55);
      this.rainFilter = rain.flt;
      this.rainGain = rain.g;
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime, 0.04);
      }
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = !!enabled;
      if (this.musicBus && this.ctx) {
        this.musicBus.gain.setTargetAtTime(this.musicEnabled ? 0.65 : 0, this.ctx.currentTime, 0.15);
      }
    }

    // Helper: route to SFX bus + optional stereo panner + optional reverb send
    _makeOut(pan = 0, wet = 0.22) {
      const ctx = this.ctx;
      const node = ctx.createGain();
      if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-0.95, Math.min(0.95, pan));
        node.connect(p);
        p.connect(this.sfxBus);
        if (wet > 0) {
          const wg = ctx.createGain();
          wg.gain.value = wet;
          p.connect(wg);
          wg.connect(this.reverbSend);
        }
      } else {
        node.connect(this.sfxBus);
        if (wet > 0) {
          const wg = ctx.createGain();
          wg.gain.value = wet;
          node.connect(wg);
          wg.connect(this.reverbSend);
        }
      }
      return node;
    }

    _noiseBurst(opts) {
      if (this.muted || !this.ctx || !this.whiteBuf) return;
      const ctx = this.ctx;
      const now = ctx.currentTime + (opts.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = opts.buf === 'pink' ? this.pinkBuf : (opts.buf === 'brown' ? this.brownBuf : this.whiteBuf);
      // Random start offset inside the 2s noise buffer so every hit sounds unique!
      const offset = Math.random() * 1.4;

      const flt = ctx.createBiquadFilter();
      flt.type = opts.type || 'bandpass';
      flt.frequency.setValueAtTime(opts.freq || 1000, now);
      if (opts.freqEnd) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), now + (opts.dur || 0.1));
      }
      flt.Q.value = opts.q || 1.2;

      const g = ctx.createGain();
      const att = opts.attack || 0.004;
      const dur = opts.dur || 0.1;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(opts.vol || 0.15, now + att);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const out = this._makeOut(opts.pan || 0, opts.wet !== undefined ? opts.wet : 0.18);
      src.connect(flt);
      flt.connect(g);
      g.connect(out);
      src.start(now, offset, dur + 0.03);
    }

    _tone(opts) {
      if (this.muted || !this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.12;
      const osc = ctx.createOscillator();
      osc.type = opts.wave || 'triangle';
      osc.frequency.setValueAtTime(opts.f0 || 220, now);
      if (opts.f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), now + dur);
      }
      let chain = osc;
      if (opts.lp) {
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = opts.lp;
        osc.connect(flt);
        chain = flt;
      }
      const g = ctx.createGain();
      const att = opts.attack || 0.004;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(opts.vol || 0.14, now + att);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const out = this._makeOut(opts.pan || 0, opts.wet !== undefined ? opts.wet : 0.20);
      chain.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    // =========================================================================
    // 1. CONTINUOUS REACTIVE NATURE & ENVIRONMENT SOUNDSCAPE
    // =========================================================================
    updateAmbience(dt, env) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      this.envPhase += dt;

      const { underwater, inCave, nearWater, isNight, altitude, holdingTorch, raining } = env;

      // Smooth underwater lowpass muffling!
      const targetCutoff = underwater ? 360 : 20000;
      this.underwaterFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
      // Deeper cavern reverb when underground
      this.reverbSend.gain.setTargetAtTime(inCave ? 0.68 : 0.30, now, 0.25);

      // 1. Forest Wind / Mountain Breeze (LFO-modulated pitch & gust swell)
      const gust = 0.65 + 0.35 * Math.sin(this.envPhase * 0.37) * Math.cos(this.envPhase * 0.21);
      const altBoost = Math.max(0, Math.min(1, (altitude - 26) / 24)) * 0.055;
      const windVol = (underwater || inCave) ? 0.0001 : ((raining ? 0.07 : 0.042) + altBoost) * gust;
      this.windGain.gain.setTargetAtTime(windVol, now, 0.35);
      this.windFilter.frequency.setTargetAtTime(320 + gust * 340 + altBoost * 1800, now, 0.4);

      // 2. Lapping Lake / Shoreline Water Waves
      const waveCycle = 0.55 + 0.45 * Math.sin(this.envPhase * 1.15);
      const waterVol = (!underwater && nearWater > 0) ? Math.min(0.11, nearWater * 0.095) * waveCycle : 0.0001;
      this.waterGain.gain.setTargetAtTime(waterVol, now, 0.25);
      this.waterFilter.frequency.setTargetAtTime(420 + waveCycle * 520, now, 0.25);

      // 3. Cave Drone & Underwater Pressure Wash
      this.caveGain.gain.setTargetAtTime(inCave && !underwater ? 0.14 : 0.0001, now, 0.4);
      this.uwGain.gain.setTargetAtTime(underwater ? 0.22 : 0.0001, now, 0.12);

      // 4. Falling Rain Ambience (muffled inside caves)
      if (this.rainGain) {
        const rVol = (raining && !underwater) ? (inCave ? 0.032 : 0.16) : 0.0001;
        this.rainGain.gain.setTargetAtTime(rVol, now, 0.35);
        this.rainFilter.frequency.setTargetAtTime(inCave ? 480 : 1950 + gust * 450, now, 0.35);
      }

      if (this.muted || underwater) return;

      // Distant rolling thunder during rainstorms
      if (raining && !inCave) {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.thunderTimer = 11 + Math.random() * 14;
          const pan = (Math.random() - 0.5) * 1.4;
          this._noiseBurst({ buf: 'brown', type: 'lowpass', freq: 140, freqEnd: 42, dur: 2.6, attack: 0.18, vol: 0.26, pan, wet: 0.85 });
          this._tone({ f0: 68, f1: 28, dur: 1.6, attack: 0.08, vol: 0.14, wave: 'sine', pan, wet: 0.75 });
        }
      }

      // 5. Songbirds chirping in sunny daytime outdoors!
      if (!isNight && !inCave && !raining) {
        this.birdTimer -= dt;
        if (this.birdTimer <= 0) {
          this.birdTimer = 3.2 + Math.random() * 5.8;
          this._playBirdChirp();
        }
      }

      // 5. Nighttime Crickets gently stridulating in stereo!
      if (isNight && !inCave) {
        this.cricketTimer -= dt;
        if (this.cricketTimer <= 0) {
          this.cricketTimer = 0.9 + Math.random() * 1.8;
          this._playCricket();
        }
      }

      // 6. Echoing Cave Water Drips when underground!
      if (inCave) {
        this.dripTimer -= dt;
        if (this.dripTimer <= 0) {
          this.dripTimer = 2.4 + Math.random() * 4.5;
          const pan = (Math.random() - 0.5) * 1.5;
          const f = 920 + Math.random() * 680;
          this._tone({ f0: f * 0.72, f1: f * 1.45, dur: 0.075, vol: 0.065, wave: 'sine', pan, wet: 0.95 });
        }
      }

      // 7. Delicate crackling flame when holding a Torch!
      if (holdingTorch) {
        this.torchTimer -= dt;
        if (this.torchTimer <= 0) {
          this.torchTimer = 0.14 + Math.random() * 0.34;
          this._noiseBurst({
            buf: 'white', type: 'highpass', freq: 3400 + Math.random() * 2400,
            dur: 0.018 + Math.random() * 0.016, vol: 0.022 + Math.random() * 0.02,
            pan: 0.35, wet: 0.12
          });
        }
      }
    }

    _playBirdChirp() {
      const pan = (Math.random() - 0.5) * 1.6;
      const base = 2400 + Math.random() * 1500;
      const notes = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < notes; i++) {
        const up = Math.random() < 0.6;
        const f0 = base * (0.85 + Math.random() * 0.3);
        const f1 = up ? f0 * (1.25 + Math.random() * 0.25) : f0 * 0.78;
        this._tone({
          f0, f1, dur: 0.065 + Math.random() * 0.045,
          delay: i * (0.09 + Math.random() * 0.04),
          vol: 0.026 + Math.random() * 0.016,
          wave: 'sine', pan, wet: 0.55
        });
      }
    }

    _playCricket() {
      const pan = (Math.random() - 0.5) * 1.7;
      const freq = 4150 + Math.random() * 480;
      const pulses = 3 + ((Math.random() * 3) | 0);
      for (let i = 0; i < pulses; i++) {
        this._tone({
          f0: freq, f1: freq * 1.02, dur: 0.032,
          delay: i * 0.052, vol: 0.014, wave: 'sine', pan, wet: 0.38
        });
      }
    }

    // =========================================================================
    // 2. MULTI-LAYERED REALISTIC FOLEY SFX
    // =========================================================================
    playStep(material, sprinting = false) {
      if (this.muted) return;
      this.init();
      const j = 0.88 + Math.random() * 0.24;
      const mult = sprinting ? 1.25 : 1.0;
      const pan = (Math.random() - 0.5) * 0.22;

      if (material === 'grass') {
        // Soft earth heel + rustling grass blades
        this._tone({ f0: 95 * j, f1: 42, dur: 0.065, vol: 0.08 * mult, wave: 'sine', pan, wet: 0.12 });
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 1450 * j, freqEnd: 800, q: 1.1, dur: 0.085, vol: 0.11 * mult, pan, wet: 0.16 });
        this._noiseBurst({ buf: 'white', type: 'highpass', freq: 3200 * j, dur: 0.045, vol: 0.045 * mult, delay: 0.015, pan, wet: 0.12 });
      } else if (material === 'wood') {
        // Warm hollow timber knock
        this._tone({ f0: 210 * j, f1: 110, dur: 0.065, vol: 0.12 * mult, wave: 'triangle', lp: 750, pan, wet: 0.22 });
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 640 * j, q: 3.2, dur: 0.055, vol: 0.10 * mult, pan, wet: 0.20 });
      } else if (material === 'sand') {
        // Crisp granular sand crunch
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 2100 * j, freqEnd: 1200, q: 0.8, dur: 0.11, vol: 0.12 * mult, pan, wet: 0.12 });
        this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 4200 * j, q: 1.5, dur: 0.065, vol: 0.05 * mult, delay: 0.012, pan, wet: 0.10 });
      } else if (material === 'water') {
        // Bubbly wading splash
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 520 * j, freqEnd: 1350, q: 1.3, dur: 0.16, vol: 0.15 * mult, pan, wet: 0.30 });
        this._tone({ f0: 280 * j, f1: 680 * j, dur: 0.08, vol: 0.06 * mult, wave: 'sine', delay: 0.02, pan, wet: 0.25 });
      } else {
        // Mineral stone tap + grit
        this._tone({ f0: 155 * j, f1: 68, dur: 0.05, vol: 0.09 * mult, wave: 'triangle', pan, wet: 0.25 });
        this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 1850 * j, q: 2.2, dur: 0.055, vol: 0.095 * mult, pan, wet: 0.25 });
      }
    }

    playJump() {
      if (this.muted) return;
      this.init();
      this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 380, freqEnd: 780, q: 1.1, dur: 0.09, vol: 0.075, wet: 0.10 });
      this._tone({ f0: 110, f1: 185, dur: 0.075, vol: 0.055, wave: 'sine', wet: 0.08 });
    }

    playLand(material, impactSpeed = 8) {
      if (this.muted) return;
      this.init();
      const power = Math.min(1.6, Math.max(0.55, impactSpeed / 12));
      this._tone({ f0: 115, f1: 36, dur: 0.11, vol: 0.16 * power, wave: 'sine', wet: 0.18 });
      this.playStep(material, true);
      if (impactSpeed > 13) {
        this._noiseBurst({ buf: 'brown', type: 'lowpass', freq: 280, dur: 0.15, vol: 0.18 * power, wet: 0.25 });
      }
    }

    playSwing(isSword = false) {
      if (this.muted) return;
      this.init();
      const j = 0.9 + Math.random() * 0.2;
      this._noiseBurst({
        buf: 'pink', type: 'bandpass',
        freq: (isSword ? 1300 : 880) * j,
        freqEnd: (isSword ? 360 : 280) * j,
        q: 1.8, dur: isSword ? 0.12 : 0.09,
        vol: isSword ? 0.13 : 0.085, pan: 0.25, wet: 0.14
      });
    }

    playMineHit(material) {
      if (this.muted) return;
      this.init();
      const j = 0.86 + Math.random() * 0.28;
      if (material === 'wood') {
        this._tone({ f0: 260 * j, f1: 115, dur: 0.075, vol: 0.14, wave: 'triangle', lp: 900, wet: 0.22 });
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 950 * j, q: 2.2, dur: 0.06, vol: 0.11, wet: 0.18 });
      } else if (material === 'grass' || material === 'sand') {
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 1350 * j, freqEnd: 650, q: 1.0, dur: 0.08, vol: 0.13, wet: 0.15 });
        this._tone({ f0: 110 * j, f1: 54, dur: 0.055, vol: 0.07, wave: 'sine', wet: 0.12 });
      } else if (material === 'glass') {
        this._tone({ f0: 2600 * j, f1: 2100 * j, dur: 0.06, vol: 0.07, wave: 'sine', wet: 0.35 });
      } else {
        // Metallic pickaxe clink against rock!
        this._tone({ f0: 540 * j, f1: 210, dur: 0.065, vol: 0.12, wave: 'triangle', wet: 0.28 });
        this._tone({ f0: 2450 * j, f1: 1700 * j, dur: 0.04, vol: 0.05, wave: 'sine', wet: 0.30 });
        this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 2200 * j, q: 2.0, dur: 0.055, vol: 0.10, wet: 0.24 });
      }
    }

    playBreak(material) {
      if (this.muted) return;
      this.init();
      const j = 0.85 + Math.random() * 0.3;
      if (material === 'glass') {
        // Sparkling multi-shard glass shatter!
        this._noiseBurst({ buf: 'white', type: 'highpass', freq: 3800, dur: 0.18, vol: 0.19, wet: 0.42 });
        for (let i = 0; i < 6; i++) {
          const f = 1900 + Math.random() * 3400;
          this._tone({
            f0: f, f1: f * 0.86, dur: 0.09 + Math.random() * 0.08,
            delay: i * 0.018 + Math.random() * 0.02,
            vol: 0.055, wave: 'sine', pan: (Math.random() - 0.5) * 0.7, wet: 0.48
          });
        }
      } else if (material === 'wood') {
        // Deep hollow snap + splintering timber grains
        this._tone({ f0: 195 * j, f1: 58, dur: 0.14, vol: 0.22, wave: 'triangle', lp: 650, wet: 0.26 });
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 720 * j, q: 1.6, dur: 0.14, vol: 0.18, wet: 0.24 });
        this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 2100 * j, q: 2.5, dur: 0.07, vol: 0.09, delay: 0.03, wet: 0.22 });
      } else if (material === 'grass' || material === 'sand') {
        // Earth tear + cascading dirt grains
        this._tone({ f0: 130 * j, f1: 48, dur: 0.10, vol: 0.14, wave: 'sine', wet: 0.16 });
        for (let i = 0; i < 3; i++) {
          this._noiseBurst({
            buf: 'pink', type: 'bandpass', freq: (1000 + i * 380) * j, freqEnd: 520,
            q: 0.9, dur: 0.10, vol: 0.14 - i * 0.03, delay: i * 0.025, wet: 0.18
          });
        }
      } else {
        // Rock fracture + crumbling gravel cascade!
        this._tone({ f0: 155 * j, f1: 46, dur: 0.15, vol: 0.24, wave: 'triangle', lp: 550, wet: 0.34 });
        this._noiseBurst({ buf: 'brown', type: 'bandpass', freq: 420 * j, q: 1.0, dur: 0.17, vol: 0.20, wet: 0.32 });
        for (let i = 0; i < 3; i++) {
          this._noiseBurst({
            buf: 'white', type: 'bandpass', freq: (1400 + Math.random() * 1400),
            q: 2.2, dur: 0.065, vol: 0.09, delay: 0.02 + i * 0.03,
            pan: (Math.random() - 0.5) * 0.4, wet: 0.28
          });
        }
      }
    }

    playPlace(material) {
      if (this.muted) return;
      this.init();
      const j = 0.90 + Math.random() * 0.2;
      if (material === 'wood') {
        this._tone({ f0: 250 * j, f1: 118, dur: 0.085, vol: 0.17, wave: 'triangle', lp: 850, wet: 0.22 });
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 680 * j, q: 2.4, dur: 0.055, vol: 0.10, wet: 0.20 });
      } else if (material === 'grass' || material === 'sand') {
        this._tone({ f0: 145 * j, f1: 72, dur: 0.075, vol: 0.12, wave: 'sine', wet: 0.16 });
        this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 950 * j, q: 1.2, dur: 0.085, vol: 0.15, wet: 0.18 });
      } else if (material === 'glass') {
        this._tone({ f0: 1750 * j, f1: 1380 * j, dur: 0.075, vol: 0.09, wave: 'sine', wet: 0.34 });
      } else {
        this._tone({ f0: 220 * j, f1: 98, dur: 0.08, vol: 0.17, wave: 'triangle', lp: 720, wet: 0.26 });
        this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 1550 * j, q: 2.2, dur: 0.05, vol: 0.10, wet: 0.24 });
      }
    }

    playPop() {
      if (this.muted) return;
      this.init();
      const j = 0.9 + Math.random() * 0.25;
      this._tone({ f0: 420 * j, f1: 980 * j, dur: 0.068, vol: 0.13, wave: 'sine', wet: 0.22 });
    }

    playEat() {
      if (this.muted) return;
      this.init();
      for (let i = 0; i < 3; i++) {
        this._noiseBurst({
          buf: 'pink', type: 'bandpass', freq: 1200 + i * 220, freqEnd: 550,
          q: 1.5, dur: 0.085, vol: 0.16, delay: i * 0.11, wet: 0.12
        });
        this._tone({ f0: 180 + i * 25, f1: 90, dur: 0.06, vol: 0.08, delay: i * 0.11, wave: 'triangle', wet: 0.10 });
      }
      // Subtle warm healing chime after eating
      this._tone({ f0: 523.25, f1: 659.25, dur: 0.18, delay: 0.32, vol: 0.07, wave: 'sine', wet: 0.45 });
    }

    playCraft() {
      if (this.muted) return;
      this.init();
      this._tone({ f0: 310, f1: 180, dur: 0.06, vol: 0.13, wave: 'triangle', wet: 0.22 });
      this._tone({ f0: 587.33, f1: 880, dur: 0.11, delay: 0.04, vol: 0.09, wave: 'sine', wet: 0.35 });
    }

    playHurt() {
      if (this.muted) return;
      this.init();
      this._tone({ f0: 175, f1: 62, dur: 0.16, vol: 0.24, wave: 'sawtooth', lp: 600, wet: 0.25 });
      this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 520, freqEnd: 200, q: 1.1, dur: 0.14, vol: 0.20, wet: 0.22 });
    }

    playSplash(heavy = true) {
      if (this.muted) return;
      this.init();
      const m = heavy ? 1.0 : 0.55;
      this._noiseBurst({ buf: 'pink', type: 'lowpass', freq: 920, freqEnd: 280, dur: 0.34, vol: 0.26 * m, wet: 0.35 });
      this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 1850, freqEnd: 600, q: 0.9, dur: 0.22, vol: 0.14 * m, delay: 0.02, wet: 0.32 });
      for (let i = 0; i < 4; i++) {
        this._tone({
          f0: 260 + i * 90, f1: 620 + i * 160, dur: 0.085,
          delay: 0.04 + i * 0.045, vol: 0.07 * m, wave: 'sine',
          pan: (Math.random() - 0.5) * 0.7, wet: 0.35
        });
      }
    }

    playFuse() {
      if (this.muted) return;
      this.init();
      this._noiseBurst({ buf: 'white', type: 'highpass', freq: 2800, freqEnd: 4600, dur: 0.95, vol: 0.14, wet: 0.22 });
    }

    playExplosion() {
      if (this.muted) return;
      this.init();
      // Massive sub-bass boom + concussive crack + tumbling debris rumble + cavernous echo!
      this._tone({ f0: 118, f1: 22, dur: 0.78, vol: 0.44, wave: 'sine', wet: 0.55 });
      this._tone({ f0: 84, f1: 26, dur: 0.62, vol: 0.28, wave: 'sawtooth', lp: 240, wet: 0.45 });
      this._noiseBurst({ buf: 'brown', type: 'lowpass', freq: 380, freqEnd: 65, dur: 1.05, vol: 0.42, wet: 0.68 });
      this._noiseBurst({ buf: 'white', type: 'bandpass', freq: 1100, freqEnd: 180, q: 0.7, dur: 0.42, vol: 0.30, wet: 0.52 });
      for (let i = 0; i < 4; i++) {
        this._noiseBurst({
          buf: 'pink', type: 'bandpass', freq: 700 + Math.random() * 900,
          dur: 0.14, vol: 0.11, delay: 0.18 + i * 0.11,
          pan: (Math.random() - 0.5) * 1.4, wet: 0.45
        });
      }
    }

    // =========================================================================
    // 3. 3D STEREO-PANNED MOB VOCALIZATIONS (Sheep, Pig, Cow, Zombie)
    // =========================================================================
    playMobSound(type, hurt = false, pan = 0, dist = 6) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const atten = Math.max(0.08, Math.min(1.0, 1.0 - dist / 28));
      const vol = (hurt ? 0.17 : 0.11) * atten;
      const now = this.ctx.currentTime;

      if (type === 'sheep') {
        // Authentic nasal vibrato bleat ("Baa-a-a!")
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoG = this.ctx.createGain();
        osc.type = 'sawtooth';
        const fBase = (hurt ? 360 : 285) + Math.random() * 45;
        osc.frequency.setValueAtTime(fBase, now);
        osc.frequency.linearRampToValueAtTime(fBase * 0.84, now + 0.36);
        lfo.frequency.value = 17;
        lfoG.gain.value = 14;
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);

        const formant = this.ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(920, now);
        formant.Q.value = 3.6;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

        osc.connect(formant);
        formant.connect(g);
        g.connect(this._makeOut(pan, 0.30));
        osc.start(now); lfo.start(now);
        osc.stop(now + 0.40); lfo.stop(now + 0.40);
      } else if (type === 'pig') {
        // Snorty double "Oink-oink!"
        const snorts = hurt ? 1 : 2;
        for (let i = 0; i < snorts; i++) {
          const d = i * 0.13;
          const f = (hurt ? 390 : 195) + Math.random() * 30;
          this._tone({ f0: f * 0.78, f1: f * 1.35, dur: 0.095, delay: d, vol: vol * 1.1, wave: 'sawtooth', lp: 680, pan, wet: 0.25 });
          this._noiseBurst({ buf: 'pink', type: 'bandpass', freq: 520, q: 3.0, dur: 0.08, vol: vol * 0.7, delay: d, pan, wet: 0.20 });
        }
      } else if (type === 'cow') {
        // Deep resonant formant "Moooo~"
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        const f = (hurt ? 168 : 122) + Math.random() * 18;
        osc.frequency.setValueAtTime(f * 1.06, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.76, now + 0.62);

        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(420, now);
        flt.frequency.linearRampToValueAtTime(260, now + 0.6);
        flt.Q.value = 2.8;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol * 1.3, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);

        osc.connect(flt);
        flt.connect(g);
        g.connect(this._makeOut(pan, 0.36));
        osc.start(now);
        osc.stop(now + 0.68);
      } else if (type === 'zombie') {
        // Raspy eerie low undead groan
        const f = (hurt ? 128 : 88) + Math.random() * 16;
        this._tone({ f0: f, f1: f * 0.74, dur: 0.48, vol: vol * 1.1, wave: 'sawtooth', lp: 380, pan, wet: 0.48 });
        this._tone({ f0: f * 1.04, f1: f * 0.78, dur: 0.46, vol: vol * 0.75, wave: 'square', lp: 320, pan, wet: 0.48 });
        this._noiseBurst({ buf: 'brown', type: 'bandpass', freq: 260, q: 2.5, dur: 0.40, vol: vol * 0.75, pan, wet: 0.45 });
      }
    }

    // =========================================================================
    // 4. LUSH C418-INSPIRED GENERATIVE FELT-PIANO & WARM PAD SOUNDTRACK
    // =========================================================================
    _playFeltPianoNote(freq, delay, vol, dur) {
      if (!this.ctx || this.muted || !this.musicEnabled) return;
      const ctx = this.ctx;
      const now = ctx.currentTime + delay;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2.002, now);

      // Warm felt hammer lowpass decay
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(freq * 4.5, now);
      flt.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.3), now + dur * 0.8);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(vol, now + 0.035);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(vol * 0.22, now + 0.02);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.55);

      osc1.connect(flt);
      osc2.connect(g2);
      flt.connect(g1);
      g2.connect(flt);

      g1.connect(this.musicBus);
      // Generous stereo hall reverb on felt piano!
      const wet = ctx.createGain();
      wet.gain.value = 0.72;
      g1.connect(wet);
      wet.connect(this.reverbSend);

      osc1.start(now); osc2.start(now);
      osc1.stop(now + dur + 0.05); osc2.stop(now + dur + 0.05);
    }

    updateMusic(dt, isNight = false) {
      if (this.muted || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.musicTimer -= dt;
      if (this.musicTimer > 0) return;

      // Expressive C418-style peaceful harmonic progressions
      const dayChords = [
        [261.63, 329.63, 392.00, 493.88, 587.33], // Cmaj9
        [220.00, 261.63, 329.63, 392.00, 493.88], // Am9
        [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
        [196.00, 246.94, 293.66, 392.00, 440.00]  // G6add9
      ];
      const nightChords = [
        [220.00, 261.63, 329.63, 493.88], // Am9
        [146.83, 220.00, 261.63, 329.63], // Dm9
        [164.81, 246.94, 293.66, 392.00], // Em7
        [174.61, 220.00, 261.63, 329.63]  // Fmaj7
      ];

      const bank = isNight ? nightChords : dayChords;
      const chord = bank[this.chordIndex % bank.length];
      this.chordIndex++;

      // Gentle breathing felt-piano arpeggio (2 to 4 sparse notes)
      const root = chord[0] * 0.5;
      this._playFeltPianoNote(root, 0, 0.055, 5.2);
      const count = 2 + ((Math.random() * 2) | 0);
      for (let i = 0; i < count; i++) {
        const note = chord[(Math.random() * chord.length) | 0];
        this._playFeltPianoNote(note, 0.45 + i * (0.75 + Math.random() * 0.45), 0.044, 4.0);
      }

      this.musicTimer = 5.5 + Math.random() * 5.0;
    }
  }

  global.MCAudio = new RealisticSoundEngine();
})(window);
