/* 无尽的开船 — 基础工具库 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = (G.U = {});

  U.PI2 = Math.PI * 2;

  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.rand = function (a, b) {
    if (b === undefined) { b = a; a = 0; }
    return a + Math.random() * (b - a);
  };
  U.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.chance = function (p) { return Math.random() < p; };
  U.dist = function (x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  };

  U.wrapAngle = function (a) {
    a = (a + Math.PI) % U.PI2;
    if (a < 0) a += U.PI2;
    return a - Math.PI;
  };
  U.angleDiff = function (from, to) { return U.wrapAngle(to - from); };

  /** 32 位整数哈希，返回 0..1 */
  U.hash2 = function (ix, iy, seed) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed | 0, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };

  U.noise2 = function (x, y, seed) {
    seed = seed || 0;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = U.hash2(ix, iy, seed);
    const b = U.hash2(ix + 1, iy, seed);
    const c = U.hash2(ix, iy + 1, seed);
    const d = U.hash2(ix + 1, iy + 1, seed);
    return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v);
  };

  U.fbm = function (x, y, seed, oct) {
    oct = oct || 3;
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += U.noise2(x * freq, y * freq, seed + i * 101) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  };

  U.mulberry32 = function (a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  U.fmt = function (n, d) {
    d = d === undefined ? 0 : d;
    if (!isFinite(n)) return '0';
    return (+n).toFixed(d);
  };

  U.pad2 = function (n) { return n < 10 ? '0' + n : '' + n; };

  /** 把 0..1 的日内相位换算成 24 小时制 */
  U.timeStr = function (phase) {
    const total = (phase % 1) * 24 * 60;
    const h = Math.floor(total / 60);
    const m = Math.floor(total % 60);
    return U.pad2(h) + ':' + U.pad2(m);
  };

  /** 航向角转罗盘文字 */
  U.compass = function (headingRad) {
    // 0° = 正北（屏幕上为 -y），顺时针增大
    const deg = (headingRad * 180 / Math.PI + 90 + 360) % 360;
    const names = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    const idx = Math.round(deg / 45) % 8;
    return { deg: deg, name: names[idx] };
  };

  U.km = function (m) {
    if (m >= 1000) return (m / 1000).toFixed(1) + ' km';
    return Math.round(m) + ' m';
  };

  /** 一条简短的海况描述，用于 HUD */
  U.beaufort = function (waveAmp) {
    if (waveAmp < 0.8) return '微浪';
    if (waveAmp < 1.3) return '轻浪';
    if (waveAmp < 1.9) return '中浪';
    if (waveAmp < 2.7) return '大浪';
    return '巨浪';
  };
})();
