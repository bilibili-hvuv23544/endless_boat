/* 无尽的开船 — 船体、进水、设备与自由改装 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  // 三层甲板：上甲板 4 舱、主甲板 4 舱、舱底 3 舱。
  // slot 为详细船体剖面图上的百分比位置（船首朝右）。
  const DECKS = [
    { id: 'upper', name: '上甲板', sub: '露天甲板 · 舱口与绞盘', art: 'deck-upper' },
    { id: 'main', name: '主甲板', sub: '住舱、货舱与走廊', art: 'deck-main' },
    { id: 'hold', name: '舱底', sub: '机舱、底舱与压载', art: 'deck-hold' }
  ];

  const SECTIONS = [
    { id: 'bowP', name: '左舷前舱', short: '左前', row: 0, col: 0, side: 'p', deck: 'main', lx: 11, ly: -3.2,
      slot: { x: 63, y: 26, w: 22, h: 21 } },
    { id: 'bow', name: '船首甲板', short: '船首', row: 0, col: 1, side: 'b', deck: 'upper', lx: 15, ly: 0,
      slot: { x: 69, y: 35, w: 21, h: 30 } },
    { id: 'bowS', name: '右舷前舱', short: '右前', row: 0, col: 2, side: 's', deck: 'main', lx: 11, ly: 3.2,
      slot: { x: 63, y: 53, w: 22, h: 21 } },
    { id: 'midP', name: '左舷甲板', short: '左中', row: 1, col: 0, side: 'p', deck: 'upper', lx: 0, ly: -4.6,
      slot: { x: 43, y: 27, w: 19, h: 27 } },
    { id: 'engine', name: '机舱', short: '机舱', row: 1, col: 1, side: 'c', deck: 'hold', lx: -1, ly: 0,
      slot: { x: 36, y: 38, w: 16, h: 24 } },
    { id: 'midS', name: '右舷甲板', short: '右中', row: 1, col: 2, side: 's', deck: 'upper', lx: 0, ly: 4.6,
      slot: { x: 43, y: 49, w: 19, h: 27 } },
    { id: 'aftP', name: '左舷后舱', short: '左后', row: 2, col: 0, side: 'p', deck: 'main', lx: -10, ly: -3.6,
      slot: { x: 26, y: 26, w: 24, h: 21 } },
    { id: 'stern', name: '船尾甲板', short: '船尾', row: 2, col: 1, side: 'b', deck: 'upper', lx: -15, ly: 0,
      slot: { x: 8, y: 35, w: 20, h: 30 } },
    { id: 'aftS', name: '右舷后舱', short: '右后', row: 2, col: 2, side: 's', deck: 'main', lx: -10, ly: 3.6,
      slot: { x: 26, y: 53, w: 24, h: 21 } },
    { id: 'cargoP', name: '左底舱', short: '左底', row: 3, col: 0, side: 'p', deck: 'hold', lx: -15, ly: -2.6,
      slot: { x: 53, y: 29, w: 22, h: 22 } },
    { id: 'cargoS', name: '右底舱', short: '右底', row: 3, col: 2, side: 's', deck: 'hold', lx: -15, ly: 2.6,
      slot: { x: 53, y: 51, w: 22, h: 22 } }
  ];

  // 水会沿这些通道向邻舱蔓延；玩家可以在详细船体里关闭水密门。
  const ADJ = {
    bowP: ['bow', 'midP', 'cargoP'],
    bow: ['bowP', 'bowS', 'midP', 'midS'],
    bowS: ['bow', 'midS', 'cargoS'],
    midP: ['bowP', 'aftP', 'bow'],
    engine: ['cargoP', 'cargoS', 'aftP', 'bowP'],
    midS: ['bowS', 'aftS', 'bow'],
    aftP: ['midP', 'stern', 'cargoP', 'engine'],
    stern: ['aftP', 'aftS', 'cargoS'],
    aftS: ['midS', 'stern', 'cargoS'],
    cargoP: ['engine', 'bowP', 'aftP', 'cargoS'],
    cargoS: ['engine', 'bowS', 'aftS', 'cargoP']
  };

  const EQUIP = {
    pump: {
      name: '手摇泵', icon: 'pump', desc: '本舱自动排水，不依赖主机。',
      cost: { metal: 4, wood: 2 }
    },
    extinguisher: {
      name: '灭火器', icon: 'fire', desc: '提高本舱与机舱火势扑灭速度。',
      cost: { metal: 3 }
    },
    locker: {
      name: '堵漏箱', icon: 'locker', desc: '本舱堵漏速度 +35%，含木板与麻絮。',
      cost: { wood: 4, metal: 1 }
    },
    ballast: {
      name: '压舱石', icon: 'ballast', desc: '全船横倾回正力 +8%，可移动配重。',
      cost: { metal: 2, wood: 2 }
    },
    still: {
      name: '集水器', icon: 'still', desc: '小雨与海雾也能收集淡水。',
      cost: { metal: 5, wood: 1 }
    }
  };

  const HULLS = {
    clipper: {
      name: '单桅快船', desc: '船身窄、吃水浅，航速最快，但舱容与抗横倾一般。',
      maxSpeed: 8.6, maxFuel: 900, beamFactor: 0.94, lengthFactor: 1.0, capFactor: 1.0, steerFactor: 1.0
    },
    trader: {
      name: '宽体货船', desc: '船体宽、载重大，横倾更稳，但最高航速较慢。',
      maxSpeed: 7.5, maxFuel: 1150, beamFactor: 1.2, lengthFactor: 1.04, capFactor: 1.18, steerFactor: 0.92
    },
    gunboat: {
      name: '重装护卫船', desc: '结构厚实、抗撞，舱容与航速均衡，转向略笨。',
      maxSpeed: 8.0, maxFuel: 1000, beamFactor: 1.08, lengthFactor: 1.0, capFactor: 1.08, steerFactor: 0.95
    }
  };

  const S = (G.Ship = {
    SECTIONS: SECTIONS,
    DECKS: DECKS,
    ADJ: ADJ,
    EQUIP: EQUIP,
    HULLS: HULLS,

    create: function () {
      const sections = SECTIONS.map(function (def) {
        return {
          id: def.id,
          name: def.name,
          short: def.short,
          row: def.row,
          col: def.col,
          side: def.side,
          deck: def.deck,
          slot: def.slot,
          lx: def.lx,
          ly: def.ly,
          integrity: 100,
          water: 0,
          maxWater: (def.id === 'engine' || def.id === 'cargoP' || def.id === 'cargoS') ? 7 : 5.5,
          breaches: [],
          equip: []
        };
      });

      const ship = {
        name: '永宁号',
        pos: { x: 0, y: 0 },
        heading: -Math.PI / 2,
        speed: 0,
        throttle: 0,
        rudder: 0,
        length: 34,
        beam: 10.5,
        maxSpeed: 8.6,
        sections: sections,
        fuel: 900,
        maxFuel: 900,
        engineTemp: 36,
        engineOn: true,
        overheat: 0,
        fire: 0,
        propWear: 0,
        rudderWear: 0,
        rollPhase: U.rand(0, 6),
        heel: 0,
        roll: 0,
        sinking: 0,
        flooded: false,
        emergencyT: 0,
        hull: 'clipper',
        hullName: HULLS.clipper.name,
        beamFactor: HULLS.clipper.beamFactor,
        lengthFactor: HULLS.clipper.lengthFactor,
        capFactor: HULLS.clipper.capFactor,
        steerFactor: HULLS.clipper.steerFactor,
        equipStore: { pump: 2, extinguisher: 1, locker: 2, ballast: 1, still: 1 },
        doors: {},
        marks: [],
        lastHit: -99
      };

      // 初始装配：机舱一台泵与灭火器，前舱一只堵漏箱，左底舱一块压舱石。
      this.installDirect(ship, 'engine', 'pump');
      this.installDirect(ship, 'engine', 'extinguisher');
      this.installDirect(ship, 'bowP', 'locker');
      this.installDirect(ship, 'cargoP', 'ballast');
      ship.equipStore = { pump: 2, extinguisher: 1, locker: 2, ballast: 1, still: 1 };
      return ship;
    },

    section: function (s, id) {
      for (let i = 0; i < s.sections.length; i++) if (s.sections[i].id === id) return s.sections[i];
      return null;
    },

    deckSections: function (s, deckId) {
      return s.sections.filter(function (sec) { return sec.deck === deckId; });
    },

    totalWater: function (s) {
      let w = 0;
      for (let i = 0; i < s.sections.length; i++) w += s.sections[i].water;
      return w;
    },

    totalIntegrity: function (s) {
      let v = 0;
      for (let i = 0; i < s.sections.length; i++) v += s.sections[i].integrity;
      return v / s.sections.length;
    },

    countEquip: function (sec, type) {
      if (!sec || !sec.equip) return 0;
      let n = 0;
      for (let i = 0; i < sec.equip.length; i++) if (sec.equip[i] === type) n++;
      return n;
    },

    shipEquipCount: function (s, type) {
      let n = 0;
      for (let i = 0; i < s.sections.length; i++) n += this.countEquip(s.sections[i], type);
      return n;
    },

    doorKey: function (a, b) {
      return a < b ? a + '|' + b : b + '|' + a;
    },

    doorOpen: function (s, a, b) {
      return s.doors[this.doorKey(a, b)] !== false;
    },

    toggleDoor: function (s, a, b, g) {
      const key = this.doorKey(a, b);
      const open = s.doors[key] !== false;
      if (open && g && !G.Res.spend(g.res, 'metal', 1)) {
        if (g) g.log('金属不足，无法加装水密门。', 'bad');
        return false;
      }
      s.doors[key] = !open;
      if (g) g.log('『' + this.section(s, a).name + '』与『' + this.section(s, b).name + '』之间的水密门已' + (open ? '关闭' : '打开') + '。', 'info');
      return true;
    },

    installDirect: function (s, sectionId, type) {
      const sec = this.section(s, sectionId);
      if (!sec || !sec.equip) return false;
      if (sec.equip.length >= 2) return false;
      sec.equip.push(type);
      return true;
    },

    installEquip: function (s, sectionId, type, g) {
      const sec = this.section(s, sectionId);
      if (!sec || !EQUIP[type]) return false;
      if (sec.equip.length >= 2) {
        if (g) g.log('『' + sec.name + '』的设备位已满（每舱 2 个）。', 'bad');
        return false;
      }
      if ((s.equipStore[type] || 0) <= 0) {
        if (g) g.log('设备库中没有' + EQUIP[type].name + '，先在改装台制作。', 'bad');
        return false;
      }
      s.equipStore[type]--;
      sec.equip.push(type);
      if (g) g.log('把' + EQUIP[type].name + '装进了『' + sec.name + '』。', 'good');
      return true;
    },

    removeEquip: function (s, sectionId, index, g) {
      const sec = this.section(s, sectionId);
      if (!sec || !sec.equip[index]) return false;
      const type = sec.equip.splice(index, 1)[0];
      s.equipStore[type] = (s.equipStore[type] || 0) + 1;
      if (g) g.log('从『' + sec.name + '』拆下了' + EQUIP[type].name + '，收回设备库。', 'info');
      return true;
    },

    craftEquip: function (s, type, g) {
      const def = EQUIP[type];
      if (!def) return false;
      const res = g.res;
      if ((res.metal || 0) < (def.cost.metal || 0) || (res.wood || 0) < (def.cost.wood || 0)) {
        g.log('材料不足：' + def.name + '需要 ' + (def.cost.metal || 0) + ' 金属、' + (def.cost.wood || 0) + ' 木材。', 'bad');
        return false;
      }
      if (def.cost.metal) G.Res.spend(res, 'metal', def.cost.metal);
      if (def.cost.wood) G.Res.spend(res, 'wood', def.cost.wood);
      s.equipStore[type] = (s.equipStore[type] || 0) + 1;
      g.log('改装台做好了一件' + def.name + '，已放入设备库。', 'good');
      return true;
    },

    applyHull: function (s, key, g) {
      const def = HULLS[key];
      if (!def) return false;
      s.hull = key;
      s.hullName = def.name;
      s.maxSpeed = def.maxSpeed;
      s.maxFuel = def.maxFuel;
      s.beamFactor = def.beamFactor;
      s.lengthFactor = def.lengthFactor;
      s.capFactor = def.capFactor;
      s.steerFactor = def.steerFactor;
      s.fuel = Math.min(s.fuel, s.maxFuel);
      for (let i = 0; i < s.sections.length; i++) {
        const sec = s.sections[i];
        const base = (sec.id === 'engine' || sec.id === 'cargoP' || sec.id === 'cargoS') ? 7 : 5.5;
        sec.maxWater = base * def.capFactor;
        sec.water = Math.min(sec.water, sec.maxWater);
      }
      if (g) g.log('船体改装完成：现在的「永宁号」是一艘' + def.name + '。', 'good');
      return true;
    },

    update: function (s, dt, g) {
      const o = g.ocean;
      const res = g.res;
      const free = g.freeMode !== false;
      const engineCrew = G.Crew.sumTask(g.crew, 'engine');
      const running = s.engineOn && s.fuel > 0;
      const extCount = this.shipEquipCount(s, 'extinguisher');
      const pumpEquip = this.shipEquipCount(s, 'pump');
      const ballast = this.shipEquipCount(s, 'ballast');

      if (s.fuel <= 0 && s.engineOn) {
        s.engineOn = false;
        g.log('煤仓见底，主机停转。船正在失去动力。', 'bad');
      }

      // 燃料
      if (running) {
        const burn = (0.10 + s.throttle * 1.02) * dt;
        s.fuel = Math.max(0, s.fuel - burn);
      }

      // 锅炉温度
      let targetTemp = running ? 30 + s.throttle * 72 : 24;
      targetTemp -= Math.min(17, engineCrew * 11);
      const cooling = 1 + (o.s.rain > 0.3 ? 0.2 : 0) + (o.s.weather === 'storm' ? 0.25 : 0);
      s.engineTemp += ((targetTemp - s.engineTemp) / 34) * dt * cooling;
      if (s.fire > 0) {
        s.engineTemp += 6 * dt;
        s.fire = Math.max(0, s.fire - dt * (0.25 + engineCrew * 0.6 + extCount * 0.35));
        if (s.fire <= 0) g.log('机舱火势已被扑灭', 'good');
      }

      if (s.engineTemp > 118) {
        s.overheat += dt;
        if (Math.random() < dt * (0.0025 + (s.engineTemp - 118) * 0.0009)) this.explode(s, g);
      } else {
        s.overheat = Math.max(0, s.overheat - dt);
      }

      // 航速
      const water = this.totalWater(s);
      let loadF = 1 - U.clamp(water / 90, 0, 0.56);
      if (s.flooded) loadF = Math.min(loadF, 0.12);
      if (free) loadF = Math.max(loadF, 0.08);
      const tempF = s.engineTemp > 106 ? 0.78 : 1;
      const seaF = 1 - Math.min(0.2, Math.max(0, o.s.waveAmp - 0.8) * 0.06);
      let target = s.maxSpeed * s.throttle * loadF * tempF * (1 - s.propWear * 0.6) * seaF;
      if (!running) target = 0;
      s.speed = U.lerp(s.speed, target, 1 - Math.exp(-dt / 5.2));

      s.propWear = U.clamp(s.propWear + dt * 0.00045 * s.throttle, 0, 1);

      // 舵
      const steerBase = 0.62 * (s.steerFactor || 1) * (0.3 + 0.7 * Math.min(1, Math.abs(s.speed) / 4.4));
      s.heading += s.rudder * steerBase * (1 - s.rudderWear * 0.65) * dt;
      s.rudderWear = U.clamp(s.rudderWear + dt * 0.00032 * Math.abs(s.rudder), 0, 1);
      s.heading += Math.sin(o.s.time * 0.8 + s.rollPhase) * o.s.waveAmp * 0.003 * Math.min(2.2, s.speed) * dt;

      // 位移
      const cur = o.currentAt(s.pos.x, s.pos.y);
      s.pos.x += (Math.cos(s.heading) * s.speed + cur.x) * dt;
      s.pos.y += (Math.sin(s.heading) * s.speed + cur.y) * dt;

      // 横倾
      let port = 0, star = 0;
      for (let i = 0; i < s.sections.length; i++) {
        const sec = s.sections[i];
        if (sec.side === 'p') port += sec.water;
        else if (sec.side === 's') star += sec.water;
      }
      let heelTarget = U.clamp((port - star) / 32, -1, 1) * 0.3;
      if (ballast > 0) heelTarget *= Math.max(0.55, 0.92 - ballast * 0.08);
      s.heel = U.lerp(s.heel, heelTarget, 1 - Math.exp(-dt / 2.6));
      s.roll = s.heel + Math.sin(o.s.time * 0.9 + s.rollPhase) * o.s.waveAmp * 0.022;

      if (Math.abs(s.heel) > 0.33 && o.s.waveAmp > 2.3 && Math.random() < dt * 0.05) {
        // 自由模式：不会翻船。横浪会把船压到极限，然后由压舱与船员拉回来。
        s.heel *= 0.22;
        s.hullShock = 1;
        g.shake = Math.max(g.shake, 0.9);
        const lost = Math.min(g.res.foodCan, 8);
        if (lost > 0) g.res.foodCan -= lost;
        g.log('一个横浪几乎把船掀翻，甲板货物滑进海里。压舱石与船员把船拉了回来。', 'bad');
        G.Audio.play('wave', 0.8);
      }

      // 进水 / 堵漏 / 排水 / 修复
      const pump = running ? 0.02 : 0;
      for (let i = 0; i < s.sections.length; i++) {
        const sec = s.sections[i];

        let inflow = 0;
        for (let b = 0; b < sec.breaches.length; b++) {
          if (!sec.breaches[b].sealed) inflow += sec.breaches[b].rate;
        }
        if (inflow > 0) {
          sec.water += inflow * dt * (1 + sec.water / sec.maxWater * 0.55);
        }

        const patchEff = G.Crew.sumOn(g.crew, 'patch', sec.id);
        if (patchEff > 0) {
          const boost = 1 + this.countEquip(sec, 'locker') * 0.35;
          for (let b = 0; b < sec.breaches.length; b++) {
            const br = sec.breaches[b];
            if (br.sealed) continue;
            if (G.Res.spend(res, 'wood', 0.03 * patchEff * dt)) {
              br.progress += 0.055 * patchEff * boost * dt;
              if (br.progress >= 1) {
                br.sealed = true;
                g.log('水手用木板堵住了' + sec.name + '的破洞', 'good');
                s.marks.push({ sec: sec.id, type: 'patch' });
                if (s.marks.length > 16) s.marks.shift();
              }
            }
          }
        }

        const bailEff = G.Crew.sumOn(g.crew, 'bail', sec.id);
        if (bailEff > 0 && sec.water > 0) {
          sec.water -= 0.055 * bailEff * dt;
        }

        const repairEff = G.Crew.sumOn(g.crew, 'repair', sec.id);
        if (repairEff > 0 && sec.integrity < 100) {
          if (G.Res.spend(res, 'wood', 0.018 * repairEff * dt)) {
            sec.integrity = Math.min(100, sec.integrity + 0.26 * repairEff * dt);
          }
        }

        if (pump > 0 && sec.water > 0) sec.water = Math.max(0, sec.water - pump * dt * 0.6);
        const localPump = this.countEquip(sec, 'pump');
        if (localPump > 0 && sec.water > 0) sec.water = Math.max(0, sec.water - localPump * 0.018 * dt);

        // 自由模式：结构不会彻底失去浮力，但会以极慢速度自愈。
        if (free && sec.integrity < 30) sec.integrity = Math.min(30, sec.integrity + 0.008 * dt);

        if (sec.water > sec.maxWater * 0.7) {
          const nb = ADJ[sec.id] || [];
          let low = null;
          for (let n = 0; n < nb.length; n++) {
            if (!this.doorOpen(s, sec.id, nb[n])) continue;
            const other = this.section(s, nb[n]);
            if (other && (!low || other.water < low.water)) low = other;
          }
          if (low && low.water < low.maxWater * 0.7) {
            const move = Math.min((sec.water - sec.maxWater * 0.7), 0.5 * dt);
            sec.water -= move;
            low.water += move;
          }
        }

        if (sec.water < 0) sec.water = 0;
      }

      // 船体记忆：每 3200m 有人留下一道刻痕
      const tally = Math.floor(g.distance / 3200);
      if (tally > (s.tally || 0)) {
        s.tally = tally;
        if (s.marks.length < 16) {
          s.marks.push({ sec: 'stern', type: 'graffiti' });
          g.log(U.pick([
            '阿四用刀尖在船尾刻下了一道水线，旁边写着“还活着”。',
            '有人在舷墙上刻了一串歪歪扭扭的日期。',
            '林墨在舵轮旁刻了一个小小的十字，没有解释。'
          ]), 'info');
        }
      }

      // 下沉 / 自由模式应急浮力
      const waterNow = this.totalWater(s);
      if (waterNow > 30) {
        s.sinking += (waterNow - 30) * dt / 150;
        if (s.sinking > 0 && Math.random() < dt * 0.15) g.shake = Math.max(g.shake, 0.3);
      } else {
        s.sinking = Math.max(0, s.sinking - dt * 0.01);
      }

      if (waterNow > 44 && !s.flooded) {
        s.flooded = true;
        s.emergencyT = 0;
        g.shake = 1.2;
        g.log('船身已经沉到舷墙。自由模式启动应急浮力泵：船不会沉，但会变得极慢。', 'bad');
        G.Audio.play('bell');
      }
      if (s.flooded) {
        s.emergencyT += dt;
        s.sinking = Math.min(0.96, s.sinking);
        const overflow = waterNow - 28;
        if (overflow > 0) {
          const take = Math.min(overflow, 0.22 * dt);
          const ratio = take / Math.max(0.001, waterNow);
          for (let i = 0; i < s.sections.length; i++) s.sections[i].water *= (1 - ratio);
        }
        if (this.totalWater(s) < 28) {
          s.flooded = false;
          g.log('应急泵把水排出去了。船重新浮起，主机可以重新点火。', 'good');
        }
      }

      // 自由模式：锅炉不会彻底报废，火灭后可重新点火
      if (free && !s.engineOn && s.fuel > 0 && s.fire <= 0 && s.engineTemp < 80 && s.throttle > 0.05) {
        s.engineOn = true;
        g.log('轮机长重新点燃了锅炉。', 'good');
      }
    },

    addBreach: function (s, id, rate, g) {
      const sec = this.section(s, id);
      if (!sec) return;
      sec.breaches.push({ rate: rate, progress: 0, sealed: false });
      s.marks.push({ sec: id, type: 'hole' });
      if (s.marks.length > 16) s.marks.shift();
      if (g) g.log('『' + sec.name + '』出现破洞，海水正在涌入', 'bad');
    },

    /** 撞击：angle 为撞击物相对世界坐标的方向 */
    hit: function (s, amount, angle, g, source) {
      amount = Math.max(5, amount);
      const rel = U.angleDiff(s.heading, angle);
      const dx = Math.cos(rel), dy = Math.sin(rel);
      let id;
      if (Math.abs(dx) >= Math.abs(dy)) {
        id = dx > 0 ? 'bow' : 'stern';
      } else {
        id = dy > 0 ? (dx > 0 ? 'bowS' : 'aftS') : (dx > 0 ? 'bowP' : 'aftP');
      }
      const sec = this.section(s, id);
      if (!sec) return;
      sec.integrity = Math.max(0, sec.integrity - amount);
      const markType = /炮|海盗/.test(source || '') ? 'shot' : 'hole';
      s.marks.push({ sec: id, type: markType });
      if (s.marks.length > 16) s.marks.shift();
      if (sec.breaches.length < 2 && (sec.integrity <= 0 || (amount >= 24 && Math.random() < 0.45))) {
        this.addBreach(s, id, U.rand(0.22, 0.62), g);
      }
      s.hullShock = 1;
      if (g) {
        g.shake = Math.max(g.shake, U.clamp(amount / 45, 0.2, 1.2));
        g.log((source || '撞击') + '：' + sec.name + '结构受损', 'bad');
        G.Audio.play('crash', U.clamp(amount / 30, 0.4, 1));
      }
    },

    explode: function (s, g) {
      s.fire = Math.max(s.fire, 10);
      s.engineTemp = Math.min(s.engineTemp, 96);
      s.engineOn = false;
      this.hit(s, 42, s.heading + 0.15, g, '锅炉爆炸');
      g.shake = 1.6;
      g.log('锅炉爆炸！主机停转，机舱起火 — 立刻派人灭火', 'bad');
      G.Audio.play('cannon', 1);
      const crew = G.Crew.nearest(g.crew, 'engine');
      if (crew && Math.random() < 0.5) G.Crew.injure(crew, g, '烧伤');
    }
  });
})();
