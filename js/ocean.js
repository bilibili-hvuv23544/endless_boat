/* 无尽的开船 — 海洋、风、洋流、潮汐与天气 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const WEATHER = {
    clear: { name: '晴', windMin: 5, windMax: 11, wave: 0.65, vis: 1000, rain: 0, dur: [110, 200] },
    overcast: { name: '阴', windMin: 9, windMax: 17, wave: 1.15, vis: 640, rain: 0.02, dur: [90, 160] },
    rain: { name: '雨', windMin: 13, windMax: 22, wave: 1.9, vis: 420, rain: 0.62, dur: [70, 130] },
    storm: { name: '风暴', windMin: 23, windMax: 33, wave: 3.35, vis: 260, rain: 0.95, dur: [60, 110] },
    fog: { name: '浓雾', windMin: 3, windMax: 9, wave: 0.85, vis: 105, rain: 0.04, dur: [80, 150] }
  };

  const TRANS = {
    clear: { overcast: 3.6, rain: 1.5, fog: 1.8, storm: 0.35 },
    overcast: { clear: 2.6, rain: 3.8, fog: 2.0, storm: 0.9 },
    rain: { overcast: 3.0, storm: 2.8, clear: 1.0, fog: 0.6 },
    storm: { rain: 3.2, overcast: 3.0, clear: 0.4 },
    fog: { clear: 2.8, overcast: 2.2, rain: 0.9, storm: 0.3 }
  };

  const O = (G.Ocean = {
    s: null,
    seed: 1,

    init: function (seed) {
      this.seed = (seed === undefined ? 7 : seed) | 0;
      this.s = {
        time: 0,
        phase: 0.36,
        weather: 'clear',
        weatherT: 130,
        windDir: -0.9,
        windSpeed: 8,
        windTarget: 8,
        waveAmp: 0.7,
        vis: 1000,
        rain: 0,
        flash: 0,
        lightningT: 12,
        tide: 0,
        finalWave: 0.7
      };
    },

    nextWeather: function (g) {
      const s = this.s;
      const dist = g ? g.distance : 0;
      const extraStorm = Math.min(2.6, dist / 28000);
      const row = TRANS[s.weather] || TRANS.clear;
      let total = 0;
      const pool = [];
      for (const k in row) {
        let w = row[k];
        if (k === 'storm') w += extraStorm;
        if (k === s.weather) w *= 0.15;
        if (w <= 0) continue;
        total += w;
        pool.push({ k: k, w: w });
      }
      let r = Math.random() * total;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].w;
        if (r <= 0) { this.setWeather(pool[i].k, g); return; }
      }
      this.setWeather('overcast', g);
    },

    setWeather: function (key, g) {
      const s = this.s;
      const p = WEATHER[key] || WEATHER.clear;
      s.weather = key;
      s.weatherT = U.rand(p.dur[0], p.dur[1]);
      s.windTarget = U.rand(p.windMin, p.windMax);
      if (g) {
        const label = p.name;
        g.log('天气转为「' + label + '」', key === 'storm' ? 'bad' : 'info');
        if (key === 'storm' && g.audio) G.Audio.play('thunder', 0.8);
      }
    },

    update: function (dt, g) {
      const s = this.s;
      s.time += dt;
      s.phase = (s.phase + dt / 470) % 1;
      s.tide = Math.sin(s.time / 230 * U.PI2) * 0.35 + 0.65;

      s.weatherT -= dt;
      if (s.weatherT <= 0) this.nextWeather(g);

      const p = WEATHER[s.weather] || WEATHER.clear;
      const gust = (U.noise2(s.time * 0.04, 3.1, this.seed + 3) - 0.5) * 3.4;
      s.windSpeed = U.lerp(s.windSpeed, s.windTarget + gust, 1 - Math.exp(-dt / 8));
      s.windDir += (U.noise2(s.time * 0.02, 1.7, this.seed + 11) - 0.5) * 0.05 * dt;
      s.waveAmp = U.lerp(s.waveAmp, p.wave + (s.weather === 'storm' ? Math.sin(s.time * 0.7) * 0.25 : 0), 1 - Math.exp(-dt / 15));
      s.finalWave = s.waveAmp;
      s.vis = U.lerp(s.vis, p.vis, 1 - Math.exp(-dt / 20));
      s.rain = U.lerp(s.rain, p.rain, 1 - Math.exp(-dt / 12));

      if (s.weather === 'storm') {
        s.lightningT -= dt;
        if (s.lightningT <= 0) {
          s.flash = 1;
          s.lightningT = U.rand(6, 16);
          G.Audio.play('thunder', 0.7);
        }
      }
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 3.2);
    },

    lightLevel: function () {
      const s = this.s;
      const alt = Math.sin((s.phase - 0.25) * U.PI2);
      return U.clamp(0.5 + 0.5 * alt, 0.06, 1);
    },

    isNight: function () { return this.lightLevel() < 0.41; },

    isStorm: function () { return this.s.weather === 'storm'; },

    isFog: function () { return this.s.weather === 'fog'; },

    weatherName: function () { return (WEATHER[this.s.weather] || WEATHER.clear).name; },

    /** 洋流：大尺度流场 + 潮汐调制，返回 m/s */
    currentAt: function (x, y) {
      const s = this.s;
      const a = U.fbm(x * 0.0013, y * 0.0013, this.seed + 41, 3) * U.PI2 * 1.6 + 0.7;
      const mag = 0.12 + 0.62 * U.fbm(x * 0.0028 + 9.2, y * 0.0028, this.seed + 23, 2);
      const tidal = 0.55 + 0.45 * s.tide;
      const m = mag * tidal;
      return { x: Math.cos(a) * m, y: Math.sin(a) * m, mag: m, dir: a };
    },

    windVector: function () {
      const s = this.s;
      return {
        x: Math.cos(s.windDir) * s.windSpeed,
        y: Math.sin(s.windDir) * s.windSpeed,
        mag: s.windSpeed,
        dir: s.windDir
      };
    },

    /** 某一坐标的波高（米），用于渲染与船体摇晃 */
    waveHeightAt: function (x, y, t) {
      const s = this.s;
      const d = s.windDir;
      const phase = (x * Math.cos(d) + y * Math.sin(d)) * 0.035 - t * 1.1;
      const n = U.noise2(x * 0.02, y * 0.02, 77);
      return s.waveAmp * (0.55 + 0.45 * Math.sin(phase) + 0.25 * (n - 0.5));
    }
  });
})();
