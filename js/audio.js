/* 无尽的开船 — 程序化音效（WebAudio，无外部素材） */
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const A = (G.Audio = {
    ctx: null,
    master: null,
    noiseBuf: null,
    engine: null,
    waveGain: null,
    rainGain: null,
    enabled: true,
    ready: false,

    init: function () {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.enabled ? 0.85 : 0;
      master.connect(ctx.destination);
      this.master = master;

      // 噪声缓冲：海浪、雨、雷、撞击共用
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * 2.5);
      const buf = ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = white * 0.7 + last * 0.6;
      }
      this.noiseBuf = buf;

      // 海浪环境声
      const wSrc = ctx.createBufferSource();
      wSrc.buffer = buf;
      wSrc.loop = true;
      const wFilter = ctx.createBiquadFilter();
      wFilter.type = 'lowpass';
      wFilter.frequency.value = 460;
      const wGain = ctx.createGain();
      wGain.gain.value = 0.05;
      wSrc.connect(wFilter);
      wFilter.connect(wGain);
      wGain.connect(master);
      wSrc.start();
      this.waveGain = wGain;

      // 雨声
      const rSrc = ctx.createBufferSource();
      rSrc.buffer = buf;
      rSrc.loop = true;
      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'highpass';
      rFilter.frequency.value = 2600;
      const rGain = ctx.createGain();
      rGain.gain.value = 0;
      rSrc.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(master);
      rSrc.start();
      this.rainGain = rGain;

      // 引擎低鸣
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 32;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 160;
      const eGain = ctx.createGain();
      eGain.gain.value = 0;
      osc.connect(lp);
      lp.connect(eGain);
      eGain.connect(master);
      osc.start();
      this.engine = { osc: osc, gain: eGain, filter: lp };

      this.ready = true;
    },

    setEnabled: function (on) {
      this.enabled = !!on;
      if (this.master) this.master.gain.value = on ? 0.85 : 0;
      return this.enabled;
    },

    toggle: function () {
      return this.setEnabled(!this.enabled);
    },

    setEngine: function (level) {
      if (!this.engine) return;
      const g = this.engine.gain;
      const osc = this.engine.osc;
      const target = 0.012 + level * 0.085;
      g.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
      osc.frequency.setTargetAtTime(26 + level * 34, this.ctx.currentTime, 0.3);
    },

    setWeather: function (waveAmp, rain) {
      if (!this.ctx) return;
      if (this.waveGain) {
        this.waveGain.gain.setTargetAtTime(0.03 + Math.min(0.12, waveAmp * 0.03), this.ctx.currentTime, 0.5);
      }
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(Math.min(0.16, rain * 0.14), this.ctx.currentTime, 0.5);
      }
    },

    tone: function (freq, dur, type, vol, slideTo) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },

    noise: function (dur, freq, vol, type, q) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type || 'lowpass';
      f.frequency.value = freq;
      if (q) f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    },

    play: function (name, vol) {
      if (!this.ready || !this.enabled) return;
      vol = vol === undefined ? 1 : vol;
      switch (name) {
        case 'click':
          this.tone(720, 0.04, 'square', 0.06 * vol);
          break;
        case 'creak':
          this.tone(150, 0.6, 'sawtooth', 0.09 * vol, 60);
          this.noise(0.5, 380, 0.05 * vol, 'bandpass', 2);
          break;
        case 'crash':
          this.noise(0.7, 900, 0.24 * vol, 'lowpass');
          this.tone(90, 0.5, 'sine', 0.16 * vol, 40);
          break;
        case 'splash':
          this.noise(0.45, 2400, 0.12 * vol, 'highpass');
          break;
        case 'alarm':
          this.tone(880, 0.12, 'square', 0.09 * vol);
          setTimeout(function () { G.Audio.tone(660, 0.16, 'square', 0.08 * vol); }, 150);
          break;
        case 'bell':
          this.tone(880, 0.7, 'sine', 0.1 * vol);
          setTimeout(function () { G.Audio.tone(1320, 0.5, 'sine', 0.05 * vol); }, 60);
          break;
        case 'thunder':
          this.noise(1.6, 180, 0.3 * vol, 'lowpass');
          setTimeout(function () { G.Audio.noise(0.8, 90, 0.24 * vol, 'lowpass'); }, 320);
          break;
        case 'cannon':
          this.noise(0.35, 700, 0.26 * vol, 'lowpass');
          this.tone(60, 0.4, 'sine', 0.2 * vol, 30);
          break;
        case 'sextant':
          this.tone(520, 0.3, 'triangle', 0.06 * vol, 900);
          break;
        case 'dread':
          this.tone(220, 1.8, 'sine', 0.05 * vol, 160);
          break;
        default:
          this.tone(440, 0.08, 'square', 0.05 * vol);
      }
    }
  });
})();
