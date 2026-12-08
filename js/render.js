/* 无尽的开船 — 像素海面渲染 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  let W = 512, H = 288;

  // 用二次曲线把多边形海岸线磨圆，避免生硬的直边
  function islandPath(ctx, x, y, pts, r, kx, ky, dy) {
    const n = pts.length;
    const px = function (i) { const pt = pts[i % n]; return [x + Math.cos(pt.a) * r * pt.k * kx, y + Math.sin(pt.a) * r * pt.k * ky + dy]; };
    const last = px(n - 1), first = px(0);
    ctx.beginPath();
    ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
    for (let i = 0; i < n; i++) {
      const cur = px(i), nxt = px(i + 1);
      ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) / 2, (cur[1] + nxt[1]) / 2);
    }
    ctx.closePath();
  }

  const R = (G.Render = {
    canvas: null,
    ctx: null,
    zoom: 1.12,
    cam: { x: 0, y: 0, ready: false },
    shakeX: 0,
    shakeY: 0,

    init: function (canvas) {
      this.canvas = canvas;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      this.ctx = ctx;
    },

    /** 随窗口比例调整内部横向视野，避免宽屏出现黑边 */
    resize: function (cssW, cssH) {
      if (!this.canvas || !cssW || !cssH) return;
      const h = 288;
      const w = Math.max(420, Math.min(760, Math.round(h * cssW / cssH)));
      if (w === W && h === H) return;
      W = w; H = h;
      this.canvas.width = W;
      this.canvas.height = H;
      this.ctx.imageSmoothingEnabled = false;
      this._vig = null;
      if (G.UI && G.UI.g) G.Render.drawMinimap(document.getElementById('minimap'), G.UI.g);
    },

    sx: function (g, x) { return W / 2 + (x - this.cam.x) * this.zoom; },
    sy: function (g, y) { return H / 2 + (y - this.cam.y) * this.zoom; },

    draw: function (g, dt) {
      const ctx = this.ctx;
      if (!ctx) return;
      const s = g.ship;
      const k = 1 - Math.exp(-dt * 5);
      // 镜头略微前探，留出前方海面
      const ax = s.pos.x + Math.cos(s.heading) * 44;
      const ay = s.pos.y + Math.sin(s.heading) * 44;
      this.cam.x += (ax - this.cam.x) * k;
      this.cam.y += (ay - this.cam.y) * k;

      if (g.shake > 0) {
        g.shake = Math.max(0, g.shake - dt * 1.6);
        this.shakeX = (Math.random() - 0.5) * g.shake * 7;
        this.shakeY = (Math.random() - 0.5) * g.shake * 7;
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
      }

      const o = g.ocean;
      const light = o.lightLevel();
      const seaBase = mix([7, 22, 35], [18, 52, 72], light * 0.85);
      ctx.fillStyle = seaBase;
      ctx.fillRect(0, 0, W, H);

      this.drawDepth(g, light);
      this.drawSwell(g, light);
      this.drawWaves(g, light);
      this.drawIslands(g);
      this.drawBergs(g);
      this.drawCrates(g);
      this.drawLandmarks(g);
      this.drawBirds(g, light);
      this.drawWake(g);
      this.drawSmoke(g);
      this.drawShip(g, light);
      this.drawWeather(g, light);
      this.drawDread(g);
      this.drawVignette(g, light);
    },

    /** 大块深浅水色，让海面不是一块平布 */
    drawDepth: function (g, light) {
      const ctx = this.ctx;
      const cell = 360;
      const cx0 = Math.floor(this.cam.x / cell);
      const cy0 = Math.floor(this.cam.y / cell);
      for (let cy = cy0 - 1; cy <= cy0 + 1; cy++) {
        for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) {
          const h = U.hash2(cx, cy, 571);
          const h2 = U.hash2(cx, cy, 733);
          const wx = (cx + 0.15 + h * 0.7) * cell;
          const wy = (cy + 0.15 + h2 * 0.7) * cell;
          const sx = this.sx(g, wx);
          const sy = this.sy(g, wy);
          const rad = cell * (0.5 + h2 * 0.35) * this.zoom;
          if (sx < -rad || sx > W + rad || sy < -rad || sy > H + rad) continue;
          const deep = h > 0.5;
          const a = (deep ? 0.05 : 0.045) * (0.35 + light * 0.75);
          const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
          grad.addColorStop(0, deep ? 'rgba(3,12,22,' + a.toFixed(3) + ')' : 'rgba(40,105,115,' + a.toFixed(3) + ')');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
        }
      }
    },

    drawSwell: function (g, light) {
      const ctx = this.ctx;
      const t = g.time;
      ctx.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        const base = ((i * 52 + t * 6) % (H + 120)) - 60;
        ctx.strokeStyle = 'rgba(120,180,190,' + (0.035 + light * 0.05) + ')';
        ctx.beginPath();
        for (let x = -10; x <= W + 10; x += 10) {
          const y = base + Math.sin(x * 0.021 + t * 0.9 + i * 1.7) * (5 + g.ocean.s.waveAmp * 1.6);
          if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },

    drawWaves: function (g, light) {
      const ctx = this.ctx;
      const t = g.time;
      const o = g.ocean;
      const amp = o.s.waveAmp;
      const ang = o.s.windDir;
      const cos = Math.cos(ang), sin = Math.sin(ang);
      const step = 14;

      const body = [];
      const foam = [];
      for (let sy = -step * 2; sy < H + step * 2; sy += step) {
        for (let sx = -step * 2; sx < W + step * 2; sx += step) {
          const wx = this.cam.x + (sx - W / 2) / this.zoom;
          const wy = this.cam.y + (sy - H / 2) / this.zoom;
          const n = U.noise2(wx * 0.034, wy * 0.042, 91);
          const phase = (wx * cos + wy * sin) * 0.085 - t * 1.45 + n * 3.2;
          const sp = Math.sin(phase);
          if (sp < 0.52) continue;
          const len = 2.4 + (sp - 0.52) * 8 + amp * 1.8;
          const bx = sx - cos * len * 0.5;
          const by = sy - sin * len * 0.5 + Math.sin(phase * 0.5) * 1.2;
          body.push([bx, by, cos * len, sin * len, sp]);

          if (sp > 0.82 && amp > 1.2 && n > 0.44) {
            foam.push([bx + cos * len * 0.3, by + sin * len * 0.3, cos * len * 0.45, sin * len * 0.45]);
          }
        }
      }

      ctx.lineWidth = amp > 2.2 ? 1.6 : 1;
      ctx.strokeStyle = 'rgba(' + Math.round(90 + light * 55) + ',' + Math.round(150 + light * 45) + ',168,' + (0.16 + light * 0.14).toFixed(2) + ')';
      ctx.beginPath();
      for (let i = 0; i < body.length; i++) {
        const b = body[i];
        ctx.moveTo(Math.round(b[0]), Math.round(b[1]));
        ctx.lineTo(Math.round(b[0] + b[2]), Math.round(b[1] + b[3]));
      }
      ctx.stroke();

      if (foam.length) {
        ctx.strokeStyle = 'rgba(214,238,238,' + (0.16 + light * 0.2).toFixed(2) + ')';
        ctx.beginPath();
        for (let i = 0; i < foam.length; i++) {
          const f = foam[i];
          ctx.moveTo(Math.round(f[0]), Math.round(f[1]));
          ctx.lineTo(Math.round(f[0] + f[2]), Math.round(f[1] + f[3]));
        }
        ctx.stroke();
      }

      // 阳光下的碎光
      if (light > 0.5) {
        ctx.fillStyle = 'rgba(230,244,238,' + (0.10 * light).toFixed(2) + ')';
        for (let i = 0; i < body.length; i += 7) {
          const b = body[i];
          if (b[4] < 0.8) continue;
          ctx.fillRect(Math.round(b[0]), Math.round(b[1]), 1, 1);
        }
      }
    },

    drawBirds: function (g, light) {
      if (light < 0.35 || g.ocean.isStorm()) return;
      const ctx = this.ctx;
      const t = g.time;
      for (let i = 0; i < 3; i++) {
        const x = ((t * 11 + i * 173) % (W + 60)) - 30;
        const y = 30 + i * 26 + Math.sin(t * 1.7 + i * 2) * 7;
        const flap = Math.sin(t * 5 + i) * 1.5;
        ctx.strokeStyle = 'rgba(200,220,215,' + (0.35 * light).toFixed(2) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 3, y + flap);
        ctx.lineTo(x, y);
        ctx.lineTo(x + 3, y + flap);
        ctx.stroke();
      }
    },

    drawIslands: function (g) {
      const ctx = this.ctx;
      const list = g._near ? g._near.islands : [];
      for (let i = 0; i < list.length; i++) {
        const isl = list[i];
        const x = this.sx(g, isl.x), y = this.sy(g, isl.y);
        if (x < -200 || x > W + 200 || y < -200 || y > H + 200) continue;
        const r = isl.r * this.zoom;

        ctx.fillStyle = 'rgba(52,120,132,0.3)';
        ctx.beginPath();
        ctx.ellipse(x, y, r + 12, r * 0.92 + 10, 0, 0, U.PI2);
        ctx.fill();

        // 外缘浪花：沿岸一圈浅色碎线
        const rng = U.mulberry32(isl.seed);
        ctx.strokeStyle = 'rgba(216,238,236,0.3)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x, y, r + 4, r * 0.9 + 3, 0, 0, U.PI2);
        ctx.stroke();
        for (let i = 0; i < 14; i++) {
          const a = rng() * U.PI2;
          const px = x + Math.cos(a) * (r + 2 + rng() * 8);
          const py = y + Math.sin(a) * (r * 0.9 + 1 + rng() * 7);
          ctx.fillStyle = 'rgba(220,240,238,' + (0.16 + rng() * 0.16).toFixed(2) + ')';
          ctx.fillRect(px, py, 2 + rng() * 3, 1);
        }

        islandPath(ctx, x, y, isl.pts, r, 1, 0.86, 0);
        ctx.fillStyle = '#b39a6d';
        ctx.fill();
        ctx.strokeStyle = '#6d5d3f';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 沙地上的礁石与湿痕
        for (let i = 0; i < 9; i++) {
          const a = rng() * U.PI2;
          const rr = r * (0.82 + rng() * 0.12);
          ctx.fillStyle = rng() > 0.6 ? 'rgba(90,78,55,0.65)' : 'rgba(176,155,112,0.6)';
          ctx.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.86, 1 + rng() * 2, 1);
        }

        islandPath(ctx, x, y, isl.pts, r, 0.82, 0.67, -r * 0.03);
        ctx.fillStyle = '#3f6a4a';
        ctx.fill();

        // 林间深色斑块
        for (let i = 0; i < 4; i++) {
          const a = rng() * U.PI2;
          const rr = r * rng() * 0.4;
          ctx.fillStyle = 'rgba(40,86,58,0.7)';
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7, 3 + rng() * 6, 2 + rng() * 4, 0, 0, U.PI2);
          ctx.fill();
        }

        // 棕榈
        for (let p = 0; p < isl.palms.length; p++) {
          const palm = isl.palms[p];
          const px = x + palm.ox * this.zoom * 0.8;
          const py = y + palm.oy * this.zoom * 0.65;
          const hh = palm.h * this.zoom * 0.6;
          ctx.strokeStyle = '#2d3a26';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + 1, py - hh);
          ctx.stroke();
          ctx.fillStyle = '#4d7d4f';
          ctx.fillRect(px + 0.5, py - hh - 1, 3.4, 1);
          ctx.fillRect(px - 1, py - hh + 0.2, 1.8, 1);
          ctx.fillRect(px + 1, py - hh + 1, 2, 0.8);
        }
      }
    },

    drawBergs: function (g) {
      const ctx = this.ctx;
      const list = g._near ? g._near.bergs : [];
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const x = this.sx(g, b.x), y = this.sy(g, b.y);
        if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
        const r = Math.max(5, b.r * this.zoom);
        const rng = U.mulberry32(b.seed);
        ctx.fillStyle = 'rgba(40,110,125,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, r * 1.15, r * 0.7, 0, 0, U.PI2);
        ctx.fill();
        ctx.beginPath();
        for (let p = 0; p < 7; p++) {
          const a = p / 7 * U.PI2;
          const rr = r * (0.65 + rng() * 0.5);
          const px = x + Math.cos(a) * rr;
          const py = y + Math.sin(a) * rr * 0.8 - 2;
          if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#d7e6e8';
        ctx.fill();
        ctx.strokeStyle = '#9dbcc4';
        ctx.stroke();
        ctx.fillStyle = 'rgba(140,185,195,0.6)';
        ctx.fillRect(x - r * 0.3, y + 1, r * 0.5, 1);
      }
    },

    drawCrates: function (g) {
      const ctx = this.ctx;
      const list = g._near ? g._near.crates : [];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (g.picked && g.picked[c.key]) continue;
        const x = this.sx(g, c.x);
        const y = this.sy(g, c.y) + Math.sin(g.time * 1.6 + c.bob) * 1.5;
        if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
        ctx.fillStyle = '#1b2f39';
        ctx.fillRect(Math.round(x) - 4, Math.round(y) + 1, 9, 3);
        ctx.fillStyle = '#7a5a34';
        ctx.fillRect(Math.round(x) - 4, Math.round(y) - 3, 8, 6);
        ctx.fillStyle = '#4d3820';
        ctx.fillRect(Math.round(x) - 4, Math.round(y) - 1, 8, 1);
        ctx.fillStyle = '#b08a52';
        ctx.fillRect(Math.round(x) - 3, Math.round(y) - 4, 6, 1);
      }
    },

    drawLandmarks: function (g) {
      const ctx = this.ctx;
      const lms = G.World.landmarks;
      for (let i = 0; i < lms.length; i++) {
        const lm = lms[i];
        const x = this.sx(g, lm.x), y = this.sy(g, lm.y) + Math.sin(g.time * 0.8 + lm.bob) * 1;
        if (x < -100 || x > W + 100 || y < -100 || y > H + 100) continue;

        // 大部分非像素地标由外部 SVG 文件绘制（HTML/URL 获取）。
        let art = null, aw = 0, ah = 0, alpha = 1, bottom = false;
        if (lm.type === 'lighthouse') { art = 'lighthouse'; aw = 43; ah = 58; bottom = true; }
        else if (lm.type === 'wreck') { art = 'wreck'; aw = 76; ah = 38; }
        else if (lm.type === 'ruins') { art = 'ruins'; aw = 56; ah = 38; }
        else if (lm.type === 'port') { art = 'port'; aw = 84; ah = 52; bottom = true; }
        else if (lm.type === 'ghostwater') { art = 'ghost'; aw = 48; ah = 42; alpha = 0.55; }
        else if (lm.type === 'whaleground') { art = 'whale'; aw = 68; ah = 32; alpha = 0.65; }
        if (art && G.Assets && G.Assets.draw(ctx, art, x, y, aw, ah, alpha, bottom)) continue;

        if (lm.type === 'lighthouse') {
          ctx.fillStyle = 'rgba(70,130,140,0.32)';
          ctx.beginPath(); ctx.ellipse(x, y + 3, 22, 15, 0, 0, U.PI2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x, y, 17, 12, 0, 0, U.PI2);
          ctx.fillStyle = '#a99a76'; ctx.fill();
          ctx.fillStyle = '#6f6a5e';
          ctx.fillRect(x - 11, y - 1, 7, 2);
          ctx.fillRect(x + 4, y + 1, 8, 2);
          ctx.fillStyle = '#c7bda2';
          ctx.fillRect(x - 3, y + 2, 3, 1);
          ctx.fillStyle = '#8e8a7d';
          ctx.fillRect(x - 4, y - 34, 8, 30);
          ctx.fillStyle = '#c9c4b4';
          ctx.fillRect(x - 4, y - 30, 8, 2);
          ctx.fillStyle = '#b04a3c';
          ctx.fillRect(x - 4, y - 24, 8, 2);
          ctx.fillStyle = '#c9c4b4';
          ctx.fillRect(x - 4, y - 18, 8, 2);
          ctx.fillStyle = '#e8c07a';
          const blink = 0.55 + 0.45 * Math.sin(g.time * 1.4 + lm.id.length);
          ctx.globalAlpha = blink;
          ctx.fillRect(x - 2, y - 38, 4, 4);
          ctx.globalAlpha = 1;
        } else if (lm.type === 'wreck') {
          ctx.fillStyle = 'rgba(50,95,105,0.35)';
          ctx.beginPath(); ctx.ellipse(x, y + 2, 42, 26, 0, 0, U.PI2); ctx.fill();
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(0.35);
          ctx.fillStyle = '#3b2d20';
          ctx.fillRect(-26, -7, 46, 13);
          ctx.fillStyle = '#241b12';
          ctx.fillRect(-26, -7, 46, 2);
          ctx.fillStyle = '#5a452c';
          ctx.fillRect(-20, -2, 32, 1);
          ctx.fillStyle = '#2a2118';
          ctx.fillRect(6, -20, 2, 14);
          ctx.fillRect(16, -16, 2, 10);
          ctx.restore();
        } else if (lm.type === 'ruins') {
          ctx.beginPath(); ctx.ellipse(x, y, 26, 18, 0, 0, U.PI2);
          ctx.fillStyle = '#b6a074'; ctx.fill();
          ctx.fillStyle = '#8d907f';
          const px = [-14, -4, 8, 15];
          for (let p = 0; p < px.length; p++) {
            const hh = 9 + (p % 3) * 4;
            ctx.fillRect(x + px[p], y - hh, 4, hh);
          }
        } else if (lm.type === 'port') {
          ctx.fillStyle = 'rgba(50,95,105,0.3)';
          ctx.beginPath(); ctx.ellipse(x, y + 2, 34, 18, 0, 0, U.PI2); ctx.fill();
          ctx.fillStyle = '#6b5133';
          ctx.fillRect(x - 26, y - 3, 52, 8);
          ctx.fillStyle = '#8e7048';
          for (let p = 0; p < 6; p++) ctx.fillRect(x - 26 + p * 9, y - 3, 6, 1);
          ctx.fillStyle = '#3c2c1d';
          ctx.fillRect(x - 6, y - 14, 12, 11);
          ctx.fillStyle = '#c9a25e';
          ctx.fillRect(x - 6, y - 15, 12, 2);
          ctx.fillStyle = '#9a3f37';
          ctx.fillRect(x + 21, y - 24, 1, 20);
          ctx.fillRect(x + 22, y - 24, 7, 4);
        } else if (lm.type === 'ghostwater') {
          ctx.strokeStyle = 'rgba(170,220,220,0.25)';
          for (let r = 0; r < 3; r++) {
            ctx.beginPath();
            ctx.ellipse(x, y, 20 + r * 12, 8 + r * 5, g.time * 0.1 + r, 0, U.PI2);
            ctx.stroke();
          }
        } else if (lm.type === 'whaleground') {
          ctx.fillStyle = 'rgba(25,60,72,0.6)';
          ctx.beginPath();
          ctx.ellipse(x, y + 6, 26, 9, 0.15, 0, U.PI2);
          ctx.fill();
          ctx.fillStyle = 'rgba(200,240,240,0.4)';
          ctx.fillRect(x + 18, y - 10, 1, 5);
          ctx.fillRect(x + 21, y - 13, 1, 6);
        }
      }
    },

    drawWake: function (g) {
      const ctx = this.ctx;
      const parts = g.wake;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.life <= 0) continue;
        const x = this.sx(g, p.x), y = this.sy(g, p.y);
        if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
        ctx.fillStyle = 'rgba(180,220,222,' + (p.life * 0.5).toFixed(2) + ')';
        const sz = p.life > 0.6 ? 2 : 1;
        ctx.fillRect(Math.round(x), Math.round(y), sz, 1);
      }
    },

    drawSmoke: function (g) {
      const ctx = this.ctx;
      for (let i = 0; i < g.smoke.length; i++) {
        const p = g.smoke[i];
        if (p.life <= 0) continue;
        const x = this.sx(g, p.x), y = this.sy(g, p.y);
        ctx.fillStyle = p.fire
          ? 'rgba(230,140,70,' + (p.life * 0.5).toFixed(2) + ')'
          : 'rgba(130,140,145,' + (p.life * 0.4).toFixed(2) + ')';
        const sz = p.life > 0.6 ? 3 : 2;
        ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
      }
    },

    drawShip: function (g, light) {
      const ctx = this.ctx;
      const s = g.ship;
      const x = this.sx(g, s.pos.x) + this.shakeX;
      const y = this.sy(g, s.pos.y) + this.shakeY;

      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(s.heading);
      ctx.scale(this.zoom, this.zoom);
      ctx.scale(s.lengthFactor || 1, s.beamFactor || 1);

      // 船影
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(1, 3, 18.6, 6.4, 0, 0, U.PI2);
      ctx.fill();

      const heelShift = U.clamp(s.heel, -0.4, 0.4) * 2.4;
      // 船体
      ctx.beginPath();
      ctx.moveTo(17.2, 0);
      ctx.lineTo(13, 5.2);
      ctx.lineTo(7, 5.7);
      ctx.lineTo(-11, 5.5);
      ctx.lineTo(-16, 3.4);
      ctx.lineTo(-16, -3.4);
      ctx.lineTo(-11, -5.5);
      ctx.lineTo(7, -5.7);
      ctx.lineTo(13, -5.2);
      ctx.closePath();
      ctx.fillStyle = '#4a3423';
      ctx.fill();
      ctx.strokeStyle = '#1b130c';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // 甲板
      ctx.beginPath();
      ctx.moveTo(14.6, 0);
      ctx.lineTo(11, 4.1 + heelShift * 0.2);
      ctx.lineTo(6, 4.5);
      ctx.lineTo(-9.8, 4.3);
      ctx.lineTo(-14.1, 2.6);
      ctx.lineTo(-14.1, -2.6);
      ctx.lineTo(-9.8, -4.3);
      ctx.lineTo(6, -4.5);
      ctx.lineTo(11, -4.1 + heelShift * 0.2);
      ctx.closePath();
      ctx.fillStyle = '#8a6640';
      ctx.fill();

      // 甲板木纹
      ctx.fillStyle = 'rgba(70,48,28,0.35)';
      for (let i = -2; i <= 3; i++) {
        ctx.fillRect(-13, i * 1.7 - 0.3, 26, 0.35);
      }
      ctx.fillStyle = 'rgba(220,190,140,0.18)';
      ctx.fillRect(-13, -4.1, 27, 0.5);

      // 舱室
      ctx.fillStyle = '#5f4329';
      ctx.fillRect(-7.5, -3.3, 8.4, 6.6);
      ctx.fillStyle = '#a97f4e';
      ctx.fillRect(-7.5, -3.3, 8.4, 1.4);
      ctx.fillStyle = '#2b1f14';
      ctx.fillRect(-4.2, -1.2, 2.2, 2.4);
      ctx.fillStyle = '#d8b06e';
      ctx.fillRect(-3.8, -0.9, 1.2, 1.6);

      // 烟囱
      ctx.fillStyle = '#232328';
      ctx.beginPath();
      ctx.arc(3.2, 0, 2.2, 0, U.PI2);
      ctx.fill();
      ctx.fillStyle = '#8a3a30';
      ctx.fillRect(1.6, -1.8, 3.2, 0.8);
      ctx.fillStyle = '#15151a';
      ctx.fillRect(2.4, -0.4, 1.6, 1.4);

      // 桅杆
      ctx.fillStyle = '#d9c08c';
      ctx.beginPath(); ctx.arc(9.2, 0, 1.1, 0, U.PI2); ctx.fill();
      ctx.fillStyle = '#6b5133';
      ctx.beginPath(); ctx.arc(9.2, 0, 1.9, 0, U.PI2); ctx.fill();
      ctx.fillStyle = 'rgba(210,190,150,0.7)';
      ctx.fillRect(7.4, -3.6, 4.4, 0.8);
      ctx.fillRect(7.4, 2.8, 4.4, 0.8);

      // 船首斜桁
      ctx.strokeStyle = '#7a5a36';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(21, 0);
      ctx.stroke();

      // 弹痕 / 补丁
      for (let i = 0; i < s.marks.length; i++) {
        const m = s.marks[i];
        const def = G.Ship.SECTIONS.find(function (d) { return d.id === m.sec; });
        if (!def) continue;
        const jitter = (i % 3 - 1) * 0.6;
        if (m.type === 'graffiti') {
          ctx.fillStyle = 'rgba(228,208,164,0.55)';
          ctx.fillRect(def.lx - 4.2, def.ly + jitter, 2.4, 0.7);
          ctx.fillRect(def.lx - 3.4, def.ly + jitter + 1.1, 1.6, 0.6);
        } else if (m.type === 'shot') {
          ctx.fillStyle = 'rgba(30,16,10,0.85)';
          ctx.fillRect(def.lx - 1.4, def.ly + jitter - 1, 3.2, 2.4);
          ctx.fillStyle = 'rgba(196,120,70,0.35)';
          ctx.fillRect(def.lx - 2, def.ly + jitter - 1.5, 0.7, 0.7);
        } else if (m.type === 'hole') {
          ctx.fillStyle = '#140e08';
          ctx.fillRect(def.lx - 1, def.ly + jitter - 0.5, 2.2, 1.6);
          ctx.fillStyle = 'rgba(20,14,8,0.6)';
          ctx.fillRect(def.lx - 1.6, def.ly + jitter + 0.8, 3, 0.6);
        } else if (m.type === 'patch') {
          ctx.fillStyle = '#b08b55';
          ctx.fillRect(def.lx - 2, def.ly + jitter - 1, 4, 2);
          ctx.fillStyle = 'rgba(60,42,25,0.5)';
          ctx.fillRect(def.lx - 2, def.ly + jitter - 1, 4, 0.4);
        }
      }

      // 船头浪花
      if (s.speed > 2.2) {
        const n = Math.round(s.speed / 2);
        for (let i = 0; i < n; i++) {
          const yy = (i - n / 2) * 1.4;
          ctx.fillStyle = 'rgba(210,235,235,' + (0.35 * light).toFixed(2) + ')';
          ctx.fillRect(17 + Math.random() * 2, yy, 1.2, 0.8);
        }
      }

      // 舷灯
      if (light < 0.4) {
        ctx.fillStyle = '#e8c07a';
        ctx.fillRect(6, -4.6, 1, 1);
        ctx.fillStyle = '#8fc8d8';
        ctx.fillRect(6, 4.0, 1, 1);
      }

      // 船首破浪
      if (s.speed > 1.2) {
        ctx.strokeStyle = 'rgba(220,242,242,' + (0.25 + light * 0.25).toFixed(2) + ')';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(17.6, -3.6);
        ctx.quadraticCurveTo(21.6, 0, 17.6, 3.6);
        ctx.stroke();
        ctx.fillStyle = 'rgba(220,242,242,0.35)';
        ctx.fillRect(19.6, -0.6, 1.2, 1.2);
      }

      // 甲板上的人
      const dots = [[1.2, -1.4], [-1.6, 2.1], [-9.5, 1.2], [7.6, 1.9]];
      for (let i = 0; i < dots.length; i++) {
        ctx.fillStyle = i % 2 ? '#3d4b52' : '#5b4a3a';
        ctx.fillRect(dots[i][0], dots[i][1], 0.9, 0.9);
        ctx.fillStyle = '#d8b08a';
        ctx.fillRect(dots[i][0], dots[i][1] - 0.5, 0.9, 0.5);
      }

      ctx.restore();
    },

    drawWeather: function (g, light) {
      const ctx = this.ctx;
      const o = g.ocean;
      const s = o.s;

      // 雨
      if (s.rain > 0.12) {
        const n = Math.floor(s.rain * 130);
        ctx.strokeStyle = 'rgba(175,205,215,' + (0.35 * light + 0.15).toFixed(2) + ')';
        ctx.lineWidth = 1;
        for (let i = 0; i < n; i++) {
          const x = (Math.random() * (W + 80)) - 40;
          const y = Math.random() * H;
          const len = 4 + Math.random() * 6;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 2.2, y + len);
          ctx.stroke();
        }
      }

      // 雾
      if (s.weather === 'fog' || s.vis < 380) {
        const strength = U.clamp((380 - s.vis) / 300, 0, 1);
        for (let i = 0; i < 5; i++) {
          const cx = ((i * 97 + g.time * 6) % (W + 160)) - 80;
          const cy = ((i * 61 + g.time * 3.5) % (H + 120)) - 60;
          const rad = 70 + i * 12;
          const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
          grad.addColorStop(0, 'rgba(210,225,225,' + (0.10 + strength * 0.12).toFixed(2) + ')');
          grad.addColorStop(1, 'rgba(210,225,225,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        }
        // 以船为中心向外加浓，越远越看不见
        const fx = this.sx(g, g.ship.pos.x), fy = this.sy(g, g.ship.pos.y);
        const inner = 58;
        const outer = Math.max(W, H) * 0.52;
        const fogGrad = ctx.createRadialGradient(fx, fy, inner, fx, fy, outer);
        const edge = s.weather === 'fog' ? (0.62 + strength * 0.26) : (0.18 + strength * 0.22);
        fogGrad.addColorStop(0, 'rgba(190,210,212,0)');
        fogGrad.addColorStop(0.35, 'rgba(190,210,212,' + (edge * 0.35).toFixed(2) + ')');
        fogGrad.addColorStop(1, 'rgba(188,208,210,' + edge.toFixed(2) + ')');
        ctx.fillStyle = fogGrad;
        ctx.fillRect(0, 0, W, H);
      }

      // 风暴压暗
      if (s.weather === 'storm') {
        ctx.fillStyle = 'rgba(10,18,28,0.16)';
        ctx.fillRect(0, 0, W, H);
      }

      // 夜色
      if (light < 0.55) {
        ctx.fillStyle = 'rgba(5,12,32,' + Math.min(0.4, (0.55 - light) * 0.8).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
        // 船灯
        const lxp = this.sx(g, g.ship.pos.x), lyp = this.sy(g, g.ship.pos.y);
        const grad = ctx.createRadialGradient(lxp, lyp, 2, lxp, lyp, 108);
        grad.addColorStop(0, 'rgba(240,190,110,0.26)');
        grad.addColorStop(1, 'rgba(240,190,110,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(lxp - 108, lyp - 108, 216, 216);
      }

      if (s.flash > 0) {
        ctx.fillStyle = 'rgba(230,240,255,' + (s.flash * 0.18).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    },

    drawDread: function (g) {
      if (g.dread <= 45) return;
      const ctx = this.ctx;
      const a = (g.dread - 45) / 55;
      ctx.fillStyle = 'rgba(30,10,35,' + (a * 0.22).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) {
        const x = ((i * 131 + g.time * 2) % (W + 80)) - 40;
        const y = ((i * 73 + g.time * 1.2) % (H + 40)) - 20;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 40);
        grad.addColorStop(0, 'rgba(20,5,25,' + (a * 0.18).toFixed(2) + ')');
        grad.addColorStop(1, 'rgba(20,5,25,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - 40, y - 40, 80, 80);
      }
    },

    drawVignette: function (g, light) {
      const ctx = this.ctx;
      if (!this._vig) {
        const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.45)');
        this._vig = grad;
      }
      ctx.fillStyle = this._vig;
      ctx.fillRect(0, 0, W, H);
    },

    drawMinimap: function (canvas, g) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#081722';
      ctx.fillRect(0, 0, w, h);

      const scale = 0.045; // px / m，约 1400m 半径
      const cx = w / 2, cy = h / 2;
      const ship = g.ship;

      ctx.strokeStyle = 'rgba(70,120,130,0.28)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, i * 14, 0, U.PI2);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();

      // 误差圆
      ctx.strokeStyle = 'rgba(224,160,90,0.55)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w, h) / 2 - 4, 0, U.PI2);
      ctx.stroke();
      ctx.setLineDash([]);

      const near = g._near;
      if (near) {
        for (let i = 0; i < near.islands.length; i++) {
          const isl = near.islands[i];
          const x = cx + (isl.x - ship.pos.x) * scale;
          const y = cy + (isl.y - ship.pos.y) * scale;
          if (x < -8 || x > w + 8 || y < -8 || y > h + 8) continue;
          ctx.fillStyle = '#b39a6d';
          ctx.beginPath();
          ctx.arc(x, y, Math.max(1.5, isl.r * scale), 0, U.PI2);
          ctx.fill();
        }
        for (let i = 0; i < near.bergs.length; i++) {
          const b = near.bergs[i];
          const x = cx + (b.x - ship.pos.x) * scale;
          const y = cy + (b.y - ship.pos.y) * scale;
          ctx.fillStyle = '#d7e6e8';
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
        for (let i = 0; i < near.crates.length; i++) {
          const c = near.crates[i];
          if (g.picked && g.picked[c.key]) continue;
          const x = cx + (c.x - ship.pos.x) * scale;
          const y = cy + (c.y - ship.pos.y) * scale;
          ctx.fillStyle = '#c9a25e';
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
      }

      for (let i = 0; i < G.World.landmarks.length; i++) {
        const lm = G.World.landmarks[i];
        const x = cx + (lm.x - ship.pos.x) * scale;
        const y = cy + (lm.y - ship.pos.y) * scale;
        if (x < 0 || x > w || y < 0 || y > h) continue;
        ctx.fillStyle = lm.discovered ? '#6fbf8a' : '#e8c07a';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        ctx.strokeStyle = 'rgba(232,192,122,0.6)';
        ctx.strokeRect(x - 3.5, y - 3.5, 7, 7);
      }

      // 船
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ship.heading);
      ctx.fillStyle = '#e8c07a';
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, 3);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-3, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(150,190,195,0.55)';
      ctx.font = '7px monospace';
      ctx.fillText('N', cx - 2, 8);
    }
  });

  function mix(a, b, t) {
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g2 = Math.round(a[1] + (b[1] - a[1]) * t);
    const b2 = Math.round(a[2] + (b[2] - a[2]) * t);
    return 'rgb(' + r + ',' + g2 + ',' + b2 + ')';
  }
})();
