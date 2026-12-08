/* 无尽的开船 — 定位、六分仪与航迹 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const N = (G.Nav = {
    // 世界距离压缩：300m 记作 1 海里，保证一局节奏
    METERS_PER_NM: 300,

    create: function () {
      return {
        error: 120,
        fixes: 0,
        lastFix: -999,
        log: [],
        discoveries: []
      };
    },

    nm: function (meters) { return meters / this.METERS_PER_NM; },

    update: function (dt, g) {
      const o = g.ocean;
      let rate = 0.05;
      if (o.isStorm()) rate += 0.1;
      if (o.isFog()) rate += 0.02;
      if (g.dread > 60) rate += 0.05;
      // 没有航海长瞭望时，误差涨得更快
      const lookout = G.Crew.sumTask(g.crew, 'lookout');
      rate *= (1.15 - Math.min(0.6, lookout * 0.45));
      g.nav.error = Math.min(1400, g.nav.error + rate * dt);
    },

    canFix: function (g) {
      const o = g.ocean;
      if (o.isStorm()) return { ok: false, why: '风暴中看不见星' };
      if (o.isFog()) return { ok: false, why: '浓雾遮蔽星空' };
      if (!o.isNight()) return { ok: false, why: '要等天黑才能测星' };
      return { ok: true, why: '' };
    },

    fix: function (g, accuracy) {
      const before = g.nav.error;
      const factor = 0.15 + 0.55 * (1 - accuracy);
      g.nav.error = Math.max(9, before * factor);
      g.nav.fixes++;
      g.nav.lastFix = g.time;
      g.nav.log.push('六分仪定位：误差 ' + Math.round(before) + 'm → ' + Math.round(g.nav.error) + 'm');
      if (g.nav.log.length > 60) g.nav.log.shift();
      g.log('测星完成，定位误差收窄至 ' + Math.round(g.nav.error) + ' 米', 'good');
      G.Audio.play('sextant');
    },

    /** 地标处的人工定位（灯塔、补给站） */
    groundFix: function (g, radius) {
      g.nav.error = Math.min(g.nav.error, radius || 30);
      g.nav.log.push('依靠地标修正了船位');
      g.log('以地标为参照修正船位，误差 ' + Math.round(g.nav.error) + ' 米', 'good');
    }
  });
})();
