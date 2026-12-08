/* 无尽的开船 — 程序化海域与地标 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const LANDMARK_DEFS = [
    { type: 'lighthouse', ev: 'lm_lighthouse', name: '断桅灯塔' },
    { type: 'wreck', ev: 'lm_wreck', name: '黑帆残骸' },
    { type: 'ruins', ev: 'lm_ruins', name: '石像礁' },
    { type: 'port', ev: 'lm_port', name: '漂流补给站' },
    { type: 'ghostwater', ev: 'lm_ghost', name: '无风湾' },
    { type: 'whaleground', ev: 'lm_whale', name: '鲸歌海域' }
  ];

  const W = (G.World = {
    CELL: 640,
    seed: 1,
    cells: new Map(),
    landmarks: [],
    lmSeq: 0,
    originCleared: 520,

    init: function (seed) {
      this.seed = (seed === undefined ? Math.floor(Math.random() * 1e9) : seed) | 0;
      this.cells.clear();
      this.landmarks.length = 0;
      this.lmSeq = 0;
    },

    key: function (cx, cy) { return cx + ',' + cy; },

    /** 按格子确定性生成岛屿 / 冰山 / 漂流货箱 */
    cell: function (cx, cy) {
      const k = this.key(cx, cy);
      let c = this.cells.get(k);
      if (c) return c;

      const rng = U.mulberry32(Math.floor(U.hash2(cx, cy, this.seed + 17) * 4294967296));
      const density = U.noise2(cx * 0.42, cy * 0.42, this.seed + 9);

      c = { islands: [], bergs: [], crates: [] };

      let count = 0;
      if (rng() < 0.16 + density * 0.34) count = 1;
      if (rng() < 0.055) count += 1;

      for (let i = 0; i < count; i++) {
        const x = cx * this.CELL + (0.12 + rng() * 0.76) * this.CELL;
        const y = cy * this.CELL + (0.12 + rng() * 0.76) * this.CELL;
        if (U.dist(x, y, 0, 0) < this.originCleared) continue;
        const r = 28 + rng() * 88;
        const pts = [];
        const n = 12;
        for (let p = 0; p < n; p++) {
          const a = (p / n) * Math.PI * 2;
          pts.push({ a: a, k: 0.72 + rng() * 0.5 });
        }
        const palms = [];
        const pc = 2 + Math.floor(rng() * 4);
        for (let p = 0; p < pc; p++) {
          palms.push({
            ox: (rng() - 0.5) * r * 0.9,
            oy: (rng() - 0.5) * r * 0.9,
            h: 4 + rng() * 5
          });
        }
        c.islands.push({ x: x, y: y, r: r, pts: pts, palms: palms, seed: Math.floor(rng() * 1e6) });
      }

      if (rng() < 0.15) {
        const x = cx * this.CELL + rng() * this.CELL;
        const y = cy * this.CELL + rng() * this.CELL;
        if (U.dist(x, y, 0, 0) > 380) {
          c.bergs.push({ x: x, y: y, r: 9 + rng() * 18, seed: Math.floor(rng() * 1e6) });
        }
      }

      if (rng() < 0.11) {
        const x = cx * this.CELL + rng() * this.CELL;
        const y = cy * this.CELL + rng() * this.CELL;
        const crate = { x: x, y: y, key: k + ':' + c.crates.length, bob: rng() * 6 };
        c.crates.push(crate);
      }

      this.cells.set(k, c);
      return c;
    },

    /** 取周围格子的实体集合 */
    nearby: function (x, y, radius) {
      const out = { islands: [], bergs: [], crates: [] };
      const c0 = Math.floor((x - radius) / this.CELL);
      const c1 = Math.floor((x + radius) / this.CELL);
      const r0 = Math.floor((y - radius) / this.CELL);
      const r1 = Math.floor((y + radius) / this.CELL);
      for (let cy = r0; cy <= r1; cy++) {
        for (let cx = c0; cx <= c1; cx++) {
          const c = this.cell(cx, cy);
          for (let i = 0; i < c.islands.length; i++) out.islands.push(c.islands[i]);
          for (let i = 0; i < c.bergs.length; i++) out.bergs.push(c.bergs[i]);
          for (let i = 0; i < c.crates.length; i++) out.crates.push(c.crates[i]);
        }
      }
      return out;
    },

    tooCloseToIsland: function (x, y, pad) {
      const n = this.nearby(x, y, pad + 160);
      for (let i = 0; i < n.islands.length; i++) {
        if (U.dist(x, y, n.islands[i].x, n.islands[i].y) < n.islands[i].r + pad) return true;
      }
      return false;
    },

    /** 在船前方约 620m 处放一个关键地标 */
    spawnLandmark: function (g) {
      const def = LANDMARK_DEFS[this.lmSeq % LANDMARK_DEFS.length];
      let ang = U.rand(0, Math.PI * 2);
      let x = 0, y = 0;
      for (let i = 0; i < 8; i++) {
        x = g.ship.pos.x + Math.cos(ang) * 640;
        y = g.ship.pos.y + Math.sin(ang) * 640;
        if (!this.tooCloseToIsland(x, y, 90)) break;
        ang += Math.PI / 4;
      }
      const lm = {
        id: 'lm' + (++this.lmSeq),
        type: def.type,
        ev: def.ev,
        name: def.name,
        x: x, y: y, r: 42,
        discovered: false,
        born: g.time,
        bob: U.rand(0, 9)
      };
      this.landmarks.push(lm);
      return lm;
    },

    update: function (dt, g) {
      // 地标触发
      for (let i = 0; i < this.landmarks.length; i++) {
        const lm = this.landmarks[i];
        if (lm.discovered) continue;
        if (U.dist(g.ship.pos.x, g.ship.pos.y, lm.x, lm.y) < 100) {
          lm.discovered = true;
          g.nav.discoveries.push({ name: lm.name, time: g.time });
          if (g.nav.log.length > 60) g.nav.log.shift();
          g.nav.log.push('发现 ' + lm.name + '，方位已记录');
          G.Events.trigger(lm.ev, g, { landmark: lm });
        }
      }
      // 清理远去的记录，控制内存
      if (this.landmarks.length > 8) {
        this.landmarks = this.landmarks.filter(function (l) {
          return U.dist(l.x, l.y, g.ship.pos.x, g.ship.pos.y) < 9000 || !l.discovered;
        });
      }
    }
  });
})();
