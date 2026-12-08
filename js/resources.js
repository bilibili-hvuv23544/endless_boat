/* 无尽的开船 — 物资、消耗与腐败 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const R = (G.Res = {
    create: function () {
      return {
        coal: 900,
        water: 240,
        foodCan: 105,
        foodFresh: 26,
        meds: 8,
        wood: 46,
        metal: 22,
        flags: {}
      };
    },

    maxWater: 320,
    maxCoal: 1400,

    spend: function (res, key, amount) {
      if (!res) return false;
      if (key === 'food') {
        if (res.foodFresh >= amount) { res.foodFresh -= amount; return true; }
        if (res.foodCan >= amount) { res.foodCan -= amount; return true; }
        return false;
      }
      if ((res[key] || 0) < amount) return false;
      res[key] -= amount;
      return true;
    },

    add: function (res, key, amount, g) {
      if (key === 'food') {
        res.foodCan = Math.min(400, res.foodCan + amount);
        return;
      }
      if (key === 'water') { res.water = Math.min(this.maxWater, res.water + amount); return; }
      if (key === 'coal') { res.coal = Math.min(this.maxCoal, res.coal + amount); return; }
      res[key] = (res[key] || 0) + amount;
    },

    /** 供船员消耗的食物总量（罐装优先保底） */
    eat: function (res, amount) {
      let need = amount;
      if (res.foodFresh > 0) {
        const take = Math.min(res.foodFresh, need);
        res.foodFresh -= take;
        need -= take;
      }
      if (need > 0 && res.foodCan > 0) {
        const take = Math.min(res.foodCan, need);
        res.foodCan -= take;
        need -= take;
      }
      return need <= 0;
    },

    refuel: function (g, amount) {
      const s = g.ship;
      const res = g.res;
      amount = amount || 100;
      const space = Math.max(0, s.maxFuel - s.fuel);
      const take = Math.min(amount, space, res.coal || 0);
      if (take <= 0) {
        g.log(space <= 0 ? '锅炉煤仓已经满了。' : '货舱里没有可用的煤了。', 'info');
        return 0;
      }
      s.fuel += take;
      res.coal -= take;
      g.res.flags.coal = res.coal < 120;
      g.log('司炉工把 ' + Math.round(take) + ' kg 煤送进锅炉仓。', 'good');
      if (!s.engineOn && s.fuel > 0) s.engineOn = true;
      return take;
    },

    update: function (dt, g) {
      const res = g.res;
      const alive = G.Crew.countAlive(g.crew);
      if (alive <= 0) return;
      const free = g.freeMode !== false;

      const waterNeed = 0.0115 * alive * dt * (free ? 0.72 : 1);
      const foodNeed = 0.0078 * alive * dt * (free ? 0.8 : 1);

      if (res.water > 0) {
        res.water = Math.max(0, res.water - waterNeed);
      } else {
        for (let i = 0; i < g.crew.length; i++) {
          if (g.crew[i].alive) g.crew[i].health = Math.max(0, g.crew[i].health - 0.02 * dt);
        }
      }

      const fed = this.eat(res, foodNeed);
      if (!fed) {
        for (let i = 0; i < g.crew.length; i++) {
          if (g.crew[i].alive) {
            g.crew[i].health = Math.max(0, g.crew[i].health - 0.018 * dt);
            g.crew[i].morale = Math.max(0, g.crew[i].morale - 0.004 * dt);
          }
        }
      }

      // 腐败
      const heat = g.ocean.lightLevel() > 0.6 ? 1.25 : 0.85;
      res.foodFresh = Math.max(0, res.foodFresh - dt * 0.0075 * heat);
      res.foodCan = Math.max(0, res.foodCan - dt * 0.0006);

      // 下雨收淡水
      if (g.ocean.s.rain > 0.15) {
        res.water = Math.min(this.maxWater, res.water + dt * g.ocean.s.rain * 0.03);
      }

      // 自由模式：海雾冷凝与集水器提供极缓慢的淡水，避免完全断水后无解。
      if (free) {
        const stills = g.ship && G.Ship.shipEquipCount ? G.Ship.shipEquipCount(g.ship, 'still') : 0;
        const mist = g.ocean.s.vis < 420 ? 0.012 : 0.004;
        res.water = Math.min(this.maxWater, res.water + dt * (0.006 + stills * 0.02 + mist));
      }

      // 钓鱼与做饭
      const fishEff = G.Crew.sumTask(g.crew, 'fish');
      if (fishEff > 0 && res.water > 0) {
        res.foodFresh = Math.min(80, res.foodFresh + dt * 0.042 * fishEff);
        if (Math.random() < dt * 0.02 * fishEff) g.log('钓上来一条银光闪闪的鱼。', 'good');
      }

      const cookEff = G.Crew.sumTask(g.crew, 'cook');
      if (cookEff > 0 && res.foodFresh > 0 && res.water > 3) {
        res.water = Math.max(0, res.water - dt * 0.012 * cookEff);
        if (Math.random() < dt * 0.004 * cookEff) {
          g.log('厨房飘出杂鱼汤的味道，士气 +', 'good');
          for (let i = 0; i < g.crew.length; i++) {
            if (g.crew[i].alive) g.crew[i].morale = Math.min(100, g.crew[i].morale + 2.5);
          }
        }
      }

      // 一次性警告
      if (res.foodFresh + res.foodCan < 20 && !res.flags.food) {
        res.flags.food = true;
        g.log('食物储备不足两成，开始配给。', 'bad');
      }
      if (res.foodFresh + res.foodCan > 60) res.flags.food = false;

      if (res.water < 30 && !res.flags.water) {
        res.flags.water = true;
        g.log('淡水告急。派人收集雨水，或尽快靠岸。', 'bad');
      }
      if (res.water > 80) res.flags.water = false;

      if (res.coal < 120 && !res.flags.coal) {
        res.flags.coal = true;
        g.log('煤仓低于一成半。省着烧，或找补给。', 'bad');
      }
      if (res.coal > 250) res.flags.coal = false;

      if (res.wood < 8 && !res.flags.wood) {
        res.flags.wood = true;
        g.log('修船木料快用完了。', 'bad');
      }
      if (res.wood > 20) res.flags.wood = false;
    }
  });
})();
