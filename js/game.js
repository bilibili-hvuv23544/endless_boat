/* 无尽的开船 — 主循环、碰撞、自由模式与 JSON 存档 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const SAVE_KEY = 'endless_sailing_save_v2';
  const LEGACY_KEY = 'endless_sailing_save_v1';
  const BEST_KEY = 'endless_sailing_best_v2';
  const STEP = 1 / 30;

  const Game = (G.Game = {
    g: null,
    input: { left: false, right: false, up: false, down: false },
    acc: 0,
    last: 0,
    audioT: 0,
    lastDirtyMark: -1,
    lastSaveInfo: '',

    init: function () {
      G.Render.init(document.getElementById('sea'));
      const stage = document.getElementById('stage');
      G.Render.resize(stage.clientWidth, stage.clientHeight);
      window.addEventListener('resize', function () {
        G.Render.resize(stage.clientWidth, stage.clientHeight);
      });
      this.input = { left: false, right: false, up: false, down: false };
      this.bindKeys();
      this.newGame(undefined, { title: true, profile: G.Profile.read() });
      G.UI.init(this.g);
      this.bindUnload();
      this._loop = this.loop.bind(this);
      this.last = 0;
      requestAnimationFrame(this._loop);
    },

    bindUnload: function () {
      const self = this;
      window.addEventListener('beforeunload', function (e) {
        const g = self.g;
        if (!g || !g.started || g.over || !g.dirty) return;
        e.preventDefault();
        e.returnValue = '这次航行还有未保存的改动。';
        return e.returnValue;
      });
    },

    bindKeys: function () {
      const self = this;
      window.addEventListener('keydown', function (e) {
        const k = e.key;
        if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'S')) {
          e.preventDefault();
          if (self.g && self.g.started) G.UI.openSaveDialog();
          return;
        }
        if (k === 'a' || k === 'A' || k === 'ArrowLeft') self.input.left = true;
        if (k === 'd' || k === 'D' || k === 'ArrowRight') self.input.right = true;
        if (k === 'w' || k === 'W' || k === 'ArrowUp') self.input.up = true;
        if (k === 's' || k === 'S' || k === 'ArrowDown') self.input.down = true;
        if (k === 'v' || k === 'V') {
          if (self.g && !self.g.over && self.g.started && !self.g.modal && !G.ShipView.openFlag) G.ShipView.open();
        }
        if (k === 'Tab') {
          e.preventDefault();
          if (self.g && !self.g.over && !self.g.modal && self.g.started && !G.ShipView.openFlag) G.UI.toggleCabin();
        }
        if (k === 'q' || k === 'Q') {
          if (self.g && !self.g.over && !self.g.modal && self.g.started && !G.ShipView.openFlag) G.UI.openCabin('nav');
        }
        if (k === 'Escape') {
          if (G.UI.saveOpen) G.UI.closeSaveDialog();
          else if (G.ShipView && G.ShipView.openFlag) G.ShipView.close();
          else if (self.g && self.g.modal && G.UI.sx) G.UI.stopSextant();
          else if (G.UI.cabinOpen) G.UI.closeCabin();
        }
        if (k === ' ' && G.UI.sx) { G.UI.measureSextant(); e.preventDefault(); }
      });
      window.addEventListener('keyup', function (e) {
        const k = e.key;
        if (k === 'a' || k === 'A' || k === 'ArrowLeft') self.input.left = false;
        if (k === 'd' || k === 'D' || k === 'ArrowRight') self.input.right = false;
        if (k === 'w' || k === 'W' || k === 'ArrowUp') self.input.up = false;
        if (k === 's' || k === 'S' || k === 'ArrowDown') self.input.down = false;
      });
    },

    newGame: function (seed, opts) {
      opts = opts || {};
      const s = seed !== undefined && seed !== null ? seed : Math.floor(Math.random() * 1e9);
      const profile = opts.profile || G.Profile.read();
      G.World.init(s);
      G.Ocean.init(s + 31);

      const g = (this.g = {
        seed: s,
        time: 0,
        distance: 0,
        dread: 0,
        shake: 0,
        modal: false,
        paused: false,
        over: false,
        freeMode: true,
        started: false,
        dirty: false,
        gameoverReason: '',
        hitCd: 0,
        wake: [],
        smoke: [],
        picked: {},
        warnings: [],
        messages: [],
        lastLm: 0,
        freeSupplyT: 0,
        prev: { x: 0, y: 0 },
        player: { name: G.Profile.cleanName(profile.player, '船长') },
        profile: null,
        ship: G.Ship.create(),
        crew: G.Crew.createRoster(),
        res: G.Res.create(),
        ocean: G.Ocean,
        nav: G.Nav.create(),
        _near: G.World.nearby(0, 0, 280)
      });

      g.profile = {
        player: g.player.name,
        crew: profile.crew ? profile.crew.slice() : G.Profile.defaults().crew
      };
      for (let i = 0; i < g.crew.length; i++) {
        g.crew[i].name = G.Profile.cleanName(g.profile.crew[i], g.crew[i].name);
        g.profile.crew[i] = g.crew[i].name;
      }

      g.log = function (msg, type) { G.Game.log(msg, type); };
      g.gameOver = function (reason) { G.Game.gameOver(reason); };
      g.prev.x = g.ship.pos.x;
      g.prev.y = g.ship.pos.y;

      // 初始安排：锅炉、瞭望、厨房有人值守（按船员槽位，不依赖姓名）
      G.Crew.assign(g.crew[0], 'engine');
      G.Crew.assign(g.crew[2], 'lookout');
      G.Crew.assign(g.crew[6], 'cook');

      G.Events.init();
      G.UI.g = g;
      G.UI.hideModal();
      G.UI.closeCabin(true);
      if (G.ShipView) G.ShipView.close(true);
      G.Render.cam.x = g.ship.pos.x;
      G.Render.cam.y = g.ship.pos.y;
      G.Render.cam.ready = true;
      this.acc = 0;
      this.lastDirtyMark = -1;
      this.updateWarnings();

      if (opts.title) {
        g.paused = true;
        G.UI.showTitle();
      } else {
        g.started = true;
        g.dirty = true;
        G.UI.hideTitle();
        G.UI.closeSetup();
        g.paused = false;
        this.tutorial();
      }
      return g;
    },

    startNew: function (seed, opts) {
      this.newGame(seed, opts || {});
    },

    toTitle: function () {
      if (this.g) {
        this.g.paused = true;
        this.g.over = false;
      }
      if (G.ShipView) G.ShipView.close(true);
      G.UI.showTitle();
    },

    tutorial: function () {
      const self = this;
      setTimeout(function () {
        if (!self.g || self.g.over || self.g.paused) return;
        const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        G.UI.toast(coarse ? '按 ＋ 推车钟，◀ ▶ 转舵。先让船动起来。' : 'W / S 推车钟，A / D 转舵。先让船动起来。', 'info');
      }, 900);
      setTimeout(function () {
        if (!self.g || self.g.over) return;
        G.UI.toast('Tab 打开船舱；V 进入详细船体，逐层看水、派人、装设备。', 'info');
      }, 8000);
    },

    loop: function (ts) {
      if (!this.last) this.last = ts;
      let dt = (ts - this.last) / 1000;
      this.last = ts;
      dt = U.clamp(dt, 0, 0.1);

      const g = this.g;
      if (g && !g.paused && !g.over) {
        const scale = G.UI.cabinOpen ? 0.62 : 1;
        this.acc += dt * scale;
        let steps = 0;
        while (this.acc >= STEP && steps < 5) {
          this.step(STEP);
          this.acc -= STEP;
          steps++;
        }
        if (steps >= 5) this.acc = 0;
      }

      if (g) {
        G.Render.draw(g, dt);
        G.UI.update(g, dt);
      }

      // 音频跟随
      if (G.Audio.ready) {
        this.audioT += dt;
        const s = g.ship;
        G.Audio.setEngine((s.engineOn && s.fuel > 0) ? s.throttle : 0);
        if (this.audioT > 0.5) {
          this.audioT = 0;
          G.Audio.setWeather(g.ocean.s.waveAmp, g.ocean.s.rain);
        }
      }

      requestAnimationFrame(this._loop);
    },

    step: function (dt) {
      const g = this.g;
      if (!g || g.over) return;

      g.time += dt;
      g.hitCd = Math.max(0, g.hitCd - dt);

      G.Ocean.update(dt, g);
      G.Ship.update(g.ship, dt, g);

      G.Crew.update(dt, g);
      G.Res.update(dt, g);
      G.Nav.update(dt, g);
      G.Events.update(dt, g);
      G.World.update(dt, g);

      this.updateControls(dt);
      this.updateParticles(dt);
      this.updateWorld(dt);
      this.updateWarnings();

      // 自由模式不会结束；每 5 秒标记一次“有未保存改动”。
      const mark = Math.floor(g.time / 5);
      if (mark !== this.lastDirtyMark) {
        this.lastDirtyMark = mark;
        g.dirty = true;
      }
      g.freeSupplyT += dt;
      if (g.freeSupplyT > 300) {
        g.freeSupplyT = 0;
        const food = g.res.foodFresh + g.res.foodCan;
        if (g.res.water < 90 || food < 45 || g.res.coal < 160) {
          G.Res.add(g.res, 'water', 9, g);
          G.Res.add(g.res, 'food', 7, g);
          G.Res.add(g.res, 'coal', 28, g);
          G.Res.add(g.res, 'wood', 2, g);
          g.log('捞起一只漂浮补给箱：淡水 +9 L、食物 +7 kg、煤 +28 kg。自由模式不会让你饿死在海中央。', 'good');
        }
      }
    },

    updateControls: function (dt) {
      const s = this.g.ship;
      const inp = this.input;
      const target = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      s.rudder = U.lerp(s.rudder, target, 1 - Math.exp(-dt / 0.35));
      if (inp.up) s.throttle = U.clamp(s.throttle + dt * 0.55, 0, 1);
      if (inp.down) s.throttle = U.clamp(s.throttle - dt * 0.55, 0, 1);
    },

    updateParticles: function (dt) {
      const g = this.g;
      const s = g.ship;

      const sternX = s.pos.x - Math.cos(s.heading) * 17;
      const sternY = s.pos.y - Math.sin(s.heading) * 17;
      if (s.speed > 1 && Math.random() < dt * 22) {
        g.wake.push({
          x: sternX + U.rand(-3, 3),
          y: sternY + U.rand(-3, 3),
          life: 1
        });
      }
      for (let i = g.wake.length - 1; i >= 0; i--) {
        g.wake[i].life -= dt * 0.55;
        if (g.wake[i].life <= 0) g.wake.splice(i, 1);
      }

      if ((s.engineTemp > 86 || s.fire > 0) && Math.random() < dt * 9) {
        const fx = s.pos.x + Math.cos(s.heading) * 3.2;
        const fy = s.pos.y + Math.sin(s.heading) * 3.2;
        g.smoke.push({
          x: fx, y: fy,
          life: 1,
          fire: s.fire > 0
        });
      }
      const wind = g.ocean.windVector();
      for (let i = g.smoke.length - 1; i >= 0; i--) {
        const p = g.smoke[i];
        p.life -= dt * 0.5;
        p.x += wind.x * 0.035 * dt;
        p.y += wind.y * 0.035 * dt;
        if (p.life <= 0) g.smoke.splice(i, 1);
      }
      if (g.wake.length > 180) g.wake.splice(0, g.wake.length - 180);
      if (g.smoke.length > 120) g.smoke.splice(0, g.smoke.length - 120);
    },

    updateWorld: function (dt) {
      const g = this.g;
      const s = g.ship;

      // 航程
      const dx = s.pos.x - g.prev.x;
      const dy = s.pos.y - g.prev.y;
      const moved = Math.sqrt(dx * dx + dy * dy);
      if (moved < 30) g.distance += moved;
      g.prev.x = s.pos.x;
      g.prev.y = s.pos.y;

      // 生成地标
      if (g.distance - g.lastLm > 1450) {
        g.lastLm = g.distance;
        const lm = G.World.spawnLandmark(g);
        g.nav.log.push('海图上出现新的标记：' + lm.name);
        G.UI.toast('海图上出现一处标记，在约 640 米外。', 'info');
      }

      const near = G.World.nearby(s.pos.x, s.pos.y, 280);
      g._near = near;

      // 礁石 / 冰山碰撞
      if (g.hitCd <= 0) {
        for (let i = 0; i < near.islands.length; i++) {
          const isl = near.islands[i];
          const d = U.dist(s.pos.x, s.pos.y, isl.x, isl.y);
          if (d < isl.r + 13) {
            const ang = Math.atan2(isl.y - s.pos.y, isl.x - s.pos.x);
            G.Ship.hit(s, 6 + s.speed * 5.5, ang, g, '撞上礁石');
            s.speed *= 0.35;
            this.pushOut(s, isl.x, isl.y, isl.r + 15);
            g.hitCd = 1.6;
            break;
          }
        }
        if (g.hitCd <= 0) {
          for (let i = 0; i < near.bergs.length; i++) {
            const b = near.bergs[i];
            const d = U.dist(s.pos.x, s.pos.y, b.x, b.y);
            if (d < b.r + 14) {
              const ang = Math.atan2(b.y - s.pos.y, b.x - s.pos.x);
              G.Ship.hit(s, 12 + s.speed * 7, ang, g, '撞上冰山');
              s.speed *= 0.3;
              this.pushOut(s, b.x, b.y, b.r + 16);
              g.hitCd = 1.8;
              break;
            }
          }
        }
      }

      // 漂流货箱
      for (let i = 0; i < near.crates.length; i++) {
        const c = near.crates[i];
        if (g.picked[c.key]) continue;
        if (U.dist(s.pos.x, s.pos.y, c.x, c.y) < 18) {
          g.picked[c.key] = true;
          const loot = [
            { k: 'wood', v: 12, n: '木料' },
            { k: 'metal', v: 6, n: '金属' },
            { k: 'coal', v: 45, n: '煤' },
            { k: 'water', v: 18, n: '淡水' },
            { k: 'food', v: 12, n: '罐头' },
            { k: 'meds', v: 2, n: '药品' }
          ];
          const l = U.pick(loot);
          G.Res.add(g.res, l.k, l.v, g);
          g.log('打捞到漂流货箱：' + l.n + ' +' + l.v, 'good');
          G.Audio.play('splash', 0.6);
        }
      }
    },

    pushOut: function (s, ox, oy, radius) {
      const ang = Math.atan2(s.pos.y - oy, s.pos.x - ox);
      s.pos.x = ox + Math.cos(ang) * radius;
      s.pos.y = oy + Math.sin(ang) * radius;
      G.Render.cam.x = s.pos.x;
      G.Render.cam.y = s.pos.y;
    },

    updateWarnings: function () {
      const g = this.g;
      if (!g) return;
      const s = g.ship;
      const w = [];
      const water = G.Ship.totalWater(s);
      if (s.flooded) w.push({ text: '船身低浮 · 应急浮力泵排水中（自由模式）', level: 'hard' });
      if (s.engineTemp > 118) w.push({ text: '锅炉压力临界 ' + Math.round(s.engineTemp) + '°C', level: 'hard' });
      else if (s.engineTemp > 102) w.push({ text: '锅炉过热 ' + Math.round(s.engineTemp) + '°C' });
      if (water > 12) w.push({ text: '进水 ' + water.toFixed(1) + ' m³ · 航速下降' });
      else if (water > 3) w.push({ text: '舱内进水 ' + water.toFixed(1) + ' m³' });
      if (Math.abs(s.heel) > 0.2) w.push({ text: '横倾 ' + Math.round(s.heel * 57.3) + '° · 稳住船身' });
      if (s.fire > 0) w.push({ text: '机舱起火' });
      if (s.fuel < 100) w.push({ text: '燃煤不足 ' + Math.round(s.fuel) + ' kg' });
      if (!s.engineOn && s.fuel > 0) w.push({ text: '主机停转' });
      const food = g.res.foodFresh + g.res.foodCan;
      if (food < 20) w.push({ text: '食物告急 ' + Math.round(food) + ' kg', level: 'soft' });
      if (g.res.water < 30) w.push({ text: '淡水告急 ' + Math.round(g.res.water) + ' L', level: 'soft' });
      const morale = G.Crew.avgMorale(g.crew);
      if (morale < 32) w.push({ text: '士气低落 ' + Math.round(morale) + ' · 会有人消极怠工' });
      if (g.nav.error > 260) w.push({ text: '船位误差 ±' + Math.round(g.nav.error) + ' m', level: 'soft' });
      if (g.ocean.isFog()) w.push({ text: '浓雾 · 能见度 ' + Math.round(g.ocean.s.vis) + ' m', level: 'soft' });
      if (G.Ship.totalIntegrity(s) < 55) w.push({ text: '船体结构恶化' });
      g.warnings = w.slice(0, 4);
    },

    log: function (msg, type) {
      const g = this.g;
      if (!g) return;
      g.messages.push({ text: msg, type: type || 'info', t: g.time });
      if (g.messages.length > 60) g.messages.shift();
      G.UI.toast(msg, type);
      if (msg.indexOf('发现') === 0 || msg.indexOf('海图') === 0) {
        g.nav.log.push(msg);
      }
    },

    gameOver: function (reason) {
      // 自由模式不会自动结束。保留此函数仅为兼容旧事件；界面不提供结束路由。
      const g = this.g;
      if (!g || g.over) return;
      if (g.freeMode) {
        g.log('自由模式不会结束这次航行。修好船，继续走。', 'info');
        return;
      }
      g.over = true;
      g.gameoverReason = reason;
      g.paused = true;
      g.modal = true;
      G.UI.showGameOver(g, reason);
    },

    // ——— JSON 存档 ———
    serialize: function () {
      const g = this.g;
      if (!g) return null;
      const s = g.ship;
      return {
        app: 'endless-sailing',
        v: 2,
        savedAt: new Date().toISOString(),
        freeMode: true,
        seed: g.seed,
        player: { name: g.player.name },
        profile: { player: g.profile.player, crew: g.profile.crew.slice() },
        time: g.time,
        distance: g.distance,
        dread: g.dread,
        lastLm: g.lastLm,
        freeSupplyT: g.freeSupplyT,
        res: JSON.parse(JSON.stringify(g.res)),
        nav: JSON.parse(JSON.stringify(g.nav)),
        ocean: JSON.parse(JSON.stringify(g.ocean.s)),
        picked: JSON.parse(JSON.stringify(g.picked)),
        landmarks: JSON.parse(JSON.stringify(G.World.landmarks)),
        crew: JSON.parse(JSON.stringify(g.crew)),
        ship: {
          name: s.name,
          pos: { x: s.pos.x, y: s.pos.y },
          heading: s.heading,
          speed: s.speed,
          throttle: s.throttle,
          fuel: s.fuel,
          maxFuel: s.maxFuel,
          engineTemp: s.engineTemp,
          engineOn: s.engineOn,
          propWear: s.propWear,
          rudderWear: s.rudderWear,
          sinking: s.sinking,
          flooded: s.flooded,
          fire: s.fire,
          marks: JSON.parse(JSON.stringify(s.marks)),
          hull: s.hull,
          hullName: s.hullName,
          beamFactor: s.beamFactor,
          lengthFactor: s.lengthFactor,
          capFactor: s.capFactor,
          steerFactor: s.steerFactor,
          equipStore: JSON.parse(JSON.stringify(s.equipStore)),
          doors: JSON.parse(JSON.stringify(s.doors)),
          sections: s.sections.map(function (sec) {
            return {
              id: sec.id,
              integrity: sec.integrity,
              water: sec.water,
              maxWater: sec.maxWater,
              breaches: JSON.parse(JSON.stringify(sec.breaches)),
              equip: (sec.equip || []).slice()
            };
          })
        }
      };
    },

    saveLocal: function () {
      const g = this.g;
      if (!g) return false;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.serialize()));
        g.dirty = false;
        g.lastSavedAt = Date.now();
        G.UI.refreshContinue();
        return true;
      } catch (e) {
        if (window.console) console.warn('local save failed', e);
        return false;
      }
    },

    saveDownload: function () {
      const g = this.g;
      if (!g) return false;
      try {
        const json = JSON.stringify(this.serialize(), null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const d = new Date();
        const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' +
          String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
        const name = '无尽的开船_' + g.player.name.replace(/[\\/:*?"<>|]/g, '_') + '_' + stamp + '.json';
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 0);
        g.dirty = false;
        g.lastSavedAt = Date.now();
        G.UI.refreshContinue();
        return true;
      } catch (e) {
        if (window.console) console.warn('download failed', e);
        return false;
      }
    },

    // 兼容旧代码里可能残留的 save() 调用：只标记，不自动写盘。
    save: function () {
      return this.serialize();
    },

    hasSave: function () {
      try { return !!(localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_KEY)); } catch (e) { return false; }
    },

    clearSave: function () {
      try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(LEGACY_KEY);
      } catch (e) {}
    },

    loadSave: function () {
      let data = null;
      try {
        const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_KEY);
        if (raw) data = JSON.parse(raw);
      } catch (e) { data = null; }
      if (!data) {
        this.startNew(undefined, { profile: G.Profile.read() });
        return;
      }
      this.loadData(data, { fromLocal: true });
    },

    loadData: function (data, opts) {
      opts = opts || {};
      if (!data || !data.ship || data.seed === undefined) {
        throw new Error('invalid save');
      }
      const profile = data.profile || {
        player: data.player && data.player.name ? data.player.name : '船长',
        crew: data.crew ? data.crew.map(function (c) { return c.name; }) : G.Profile.defaults().crew
      };
      const g = this.newGame(data.seed, { title: true, profile: profile });
      const s = g.ship;
      try {
        g.time = data.time || 0;
        g.distance = data.distance || 0;
        g.dread = data.dread || 0;
        g.lastLm = data.lastLm || 0;
        g.freeSupplyT = data.freeSupplyT || 0;
        if (data.res) Object.assign(g.res, data.res);
        if (data.nav) Object.assign(g.nav, data.nav);
        if (data.ocean) Object.assign(g.ocean.s, data.ocean);
        g.picked = data.picked || {};
        g.prev.x = data.ship.pos.x;
        g.prev.y = data.ship.pos.y;

        s.pos.x = data.ship.pos.x;
        s.pos.y = data.ship.pos.y;
        s.heading = data.ship.heading;
        s.speed = data.ship.speed || 0;
        s.throttle = data.ship.throttle || 0;
        s.fuel = data.ship.fuel === undefined ? s.fuel : data.ship.fuel;
        s.maxFuel = data.ship.maxFuel || s.maxFuel;
        s.engineTemp = data.ship.engineTemp === undefined ? s.engineTemp : data.ship.engineTemp;
        s.engineOn = data.ship.engineOn === undefined ? s.engineOn : data.ship.engineOn;
        s.propWear = data.ship.propWear || 0;
        s.rudderWear = data.ship.rudderWear || 0;
        s.sinking = data.ship.sinking || 0;
        s.flooded = !!data.ship.flooded;
        s.fire = data.ship.fire || 0;
        s.marks = data.ship.marks || [];
        s.hull = G.Ship.HULLS[data.ship.hull] ? data.ship.hull : 'clipper';
        const hullDef = G.Ship.HULLS[s.hull];
        s.hullName = data.ship.hullName || hullDef.name;
        s.beamFactor = data.ship.beamFactor || hullDef.beamFactor;
        s.lengthFactor = data.ship.lengthFactor || hullDef.lengthFactor;
        s.capFactor = data.ship.capFactor || hullDef.capFactor;
        s.steerFactor = data.ship.steerFactor || hullDef.steerFactor;
        s.equipStore = Object.assign({ pump: 0, extinguisher: 0, locker: 0, ballast: 0, still: 0 }, data.ship.equipStore || {});
        s.doors = data.ship.doors || {};

        const legacySave = !data.v || data.v < 2;
        for (let i = 0; i < s.sections.length; i++) {
          const sec = s.sections[i];
          const oldSections = data.ship.sections || [];
          const sd = oldSections.filter(function (x) { return x.id === sec.id; })[0] ||
            (legacySave && oldSections[i] ? oldSections[i] : null);
          if (sd) {
            sec.integrity = sd.integrity === undefined ? sec.integrity : sd.integrity;
            sec.water = sd.water || 0;
            sec.maxWater = sd.maxWater || sec.maxWater;
            sec.breaches = sd.breaches || [];
            sec.equip = sd.equip || [];
          }
        }

        if (data.crew) {
          for (let i = 0; i < g.crew.length; i++) {
            const cd = data.crew.filter(function (x) { return x.id === g.crew[i].id; })[0];
            if (cd) {
              Object.assign(g.crew[i], cd);
              if (!g.crew[i].alive) {
                // 旧版死亡存档在自由模式里改为重伤卧床。
                g.crew[i].alive = true;
                g.crew[i].downed = true;
                g.crew[i].health = Math.max(8, g.crew[i].health);
              }
            }
          }
        }
        if (data.profile && data.profile.player) {
          g.player.name = G.Profile.cleanName(data.profile.player, g.player.name);
          g.profile.player = g.player.name;
        }
        if (data.profile && data.profile.crew) {
          g.profile.crew = data.profile.crew.map(function (n, i) { return G.Profile.cleanName(n, g.crew[i].name); });
        }

        G.World.landmarks = data.landmarks || [];
        G.UI.g = g;
        G.UI.hideTitle();
        G.UI.closeSetup();
        g.paused = false;
        g.started = true;
        g.dirty = false;
        g.over = false;
        G.Render.cam.x = s.pos.x;
        G.Render.cam.y = s.pos.y;
        this.updateWarnings();

        // 已载入的玩家名写回 Cookie，下次开局自动填好。
        if (g.player.name && g.player.name !== '船长') {
          G.Profile.save({ player: g.player.name, crew: g.profile.crew });
        }
        G.UI.toast('回到「' + s.name + '」。' + (opts.fromFile ? 'JSON 存档已展开。' : '海图上的墨迹还没干。'), 'info');
        return true;
      } catch (e) {
        if (window.console) console.warn('load failed', e);
        this.startNew(undefined, { profile: G.Profile.read() });
        return false;
      }
    },

    importData: function (data) {
      return this.loadData(data, { fromFile: true });
    },

    restart: function () {
      this.startNew(undefined, { profile: G.Profile.read() });
    }
  });

  window.addEventListener('load', function () { Game.init(); });
})();
