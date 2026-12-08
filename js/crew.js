/* 无尽的开船 — 船员、士气、疾病与任务 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const ROSTER = [
    { name: '老陈', role: '轮机长', skills: { engine: 1.0, repair: 0.55, patch: 0.2 }, bio: '在锅炉房干了二十年，右耳已经听不见高频。' },
    { name: '阿海', role: '水手长', skills: { bail: 0.9, patch: 0.8, lookout: 0.4 }, bio: '能在浪里走钢丝，最讨厌别人碰他的缆绳。' },
    { name: '林墨', role: '航海长', skills: { lookout: 0.95, engine: 0.2, medical: 0.15 }, bio: '迷信星象，六分仪擦得比脸干净。' },
    { name: '苏禾', role: '船医', skills: { medical: 1.0, cook: 0.3 }, bio: '从一艘被烧毁的医疗船上逃出来，药箱从不离身。' },
    { name: '铁柱', role: '木匠', skills: { repair: 1.0, patch: 0.75 }, bio: '修了三十年船，闻一闻木头就知道还能撑多久。' },
    { name: '阿四', role: '水手', skills: { fish: 0.85, lookout: 0.6, bail: 0.4 }, bio: '话少，鱼叉准，夜里总盯着海面发呆。' },
    { name: '阿秀', role: '厨娘', skills: { cook: 1.0, medical: 0.3 }, bio: '一锅杂鱼汤能把一船人的心捞回来。' },
    { name: '二狗', role: '水手', skills: { bail: 0.95, patch: 0.55, repair: 0.3 }, bio: '年轻，怕黑，但泵水最卖力。' }
  ];

  const TASKS = {
    idle: { label: '待命', skill: null, site: false },
    patch: { label: '堵漏', skill: 'patch', site: true },
    bail: { label: '排水', skill: 'bail', site: true },
    repair: { label: '修复', skill: 'repair', site: true },
    engine: { label: '锅炉', skill: 'engine', site: false },
    medical: { label: '医疗', skill: 'medical', site: false },
    lookout: { label: '瞭望', skill: 'lookout', site: false },
    rest: { label: '休息', skill: null, site: false },
    fish: { label: '钓鱼', skill: 'fish', site: false },
    cook: { label: '做饭', skill: 'cook', site: false }
  };

  const C = (G.Crew = {
    TASKS: TASKS,
    ROSTER: ROSTER,

    createRoster: function () {
      return ROSTER.map(function (r, i) {
        return {
          id: 'c' + i,
          name: r.name,
          role: r.role,
          bio: r.bio,
          skills: Object.assign({}, r.skills),
          morale: 64 + Math.random() * 18,
          fatigue: 12 + Math.random() * 20,
          health: 100,
          ailment: null,
          task: 'idle',
          section: null,
          alive: true
        };
      });
    },

    skill: function (c, task) {
      const def = TASKS[task];
      if (!def || !def.skill) return 0.3;
      return 0.25 + (c.skills[def.skill] || 0.12);
    },

    efficiency: function (c) {
      if (!c.alive) return 0;
      const m = c.morale >= 80 ? 1.08 : c.morale >= 60 ? 1 : c.morale >= 40 ? 0.85 : c.morale >= 20 ? 0.65 : 0.36;
      const f = 1 - U.clamp(c.fatigue, 0, 100) * 0.005;
      const h = 0.45 + c.health / 100 * 0.55;
      return m * f * h;
    },

    efficiencyFor: function (c, task) {
      if (!c || !c.alive) return 0;
      return this.efficiency(c) * this.skill(c, task);
    },

    sumTask: function (roster, task) {
      let v = 0;
      for (let i = 0; i < roster.length; i++) {
        const c = roster[i];
        if (c.alive && c.task === task) v += this.efficiencyFor(c, task);
      }
      return v;
    },

    sumOn: function (roster, task, sectionId) {
      let v = 0;
      for (let i = 0; i < roster.length; i++) {
        const c = roster[i];
        if (c.alive && c.task === task && c.section === sectionId) v += this.efficiencyFor(c, task);
      }
      return v;
    },

    assign: function (c, task, section) {
      if (!c || !c.alive || c.downed) return false;
      c.task = task || 'idle';
      c.section = TASKS[c.task] && TASKS[c.task].site ? (section || c.section) : null;
      return true;
    },

    countAlive: function (roster) {
      let n = 0;
      for (let i = 0; i < roster.length; i++) if (roster[i].alive) n++;
      return n;
    },

    avgMorale: function (roster) {
      let v = 0, n = 0;
      for (let i = 0; i < roster.length; i++) {
        if (roster[i].alive) { v += roster[i].morale; n++; }
      }
      return n ? v / n : 0;
    },

    nearest: function (roster, task) {
      for (let i = 0; i < roster.length; i++) {
        if (roster[i].alive && roster[i].task === task) return roster[i];
      }
      for (let i = 0; i < roster.length; i++) if (roster[i].alive) return roster[i];
      return null;
    },

    injure: function (c, g, type) {
      if (!c || !c.alive) return;
      c.health = Math.max(8, c.health - U.rand(8, 22));
      c.ailment = { type: type || '外伤', t: U.rand(90, 150), med: true };
      if (g) g.log(c.name + '受了' + (type || '外伤'), 'bad');
      if (c.health <= 8) this.kill(c, g, '伤重倒下');
    },

    // 自由模式没有永久死亡：倒下的人会被抬进住舱，缓慢恢复。
    kill: function (c, g, reason) {
      if (!c.alive) return;
      c.health = Math.max(6, c.health);
      c.downed = true;
      c.task = 'rest';
      c.section = null;
      c.fatigue = Math.max(c.fatigue, 92);
      if (!c.ailment) c.ailment = { type: '重伤', t: 160, med: true };
      if (g) {
        g.log(c.name + '倒下了（' + (reason || '伤势过重') + '）。自由模式：还有气，抬进住舱慢慢养。', 'bad');
        for (let i = 0; i < g.crew.length; i++) {
          if (g.crew[i].alive) g.crew[i].morale = Math.max(0, g.crew[i].morale - 6);
        }
        g.dread = U.clamp(g.dread + 3, 0, 100);
      }
    },

    update: function (dt, g) {
      const res = g.res;
      const medEff = this.sumTask(g.crew, 'medical');
      const cookEff = this.sumTask(g.crew, 'cook');
      const storm = g.ocean.isStorm();

      for (let i = 0; i < g.crew.length; i++) {
        const c = g.crew[i];
        if (!c.alive) continue;

        // 疲劳
        let rate = 0.004;
        if (c.task === 'rest') rate = -0.07;
        else if (c.task === 'lookout') rate = 0.012;
        else if (c.task === 'medical') rate = 0.011;
        else if (c.task === 'cook') rate = 0.012;
        else if (c.task === 'engine') rate = 0.022;
        else if (c.task === 'patch' || c.task === 'bail' || c.task === 'repair' || c.task === 'fish') rate = 0.026;
        c.fatigue = U.clamp(c.fatigue + rate * dt, 0, 100);

        // 士气
        let dm = 0;
        if (c.task === 'rest') dm += 0.012;
        if (c.ailment) dm -= 0.004;
        if (g.dread > 55) dm -= 0.005;
        if (storm) dm -= 0.006;
        if (res.water < 32) dm -= 0.012;
        else if (res.foodFresh + res.foodCan < 26) dm -= 0.009;
        else dm += 0.0015;
        if (cookEff > 0 && (res.foodFresh > 0 || res.foodCan > 0)) dm += 0.004 * cookEff;
        if (g.freeMode !== false && !c.ailment && res.water > 30 && res.foodFresh + res.foodCan > 26) dm += 0.003;
        c.morale = U.clamp(c.morale + dm * dt, 0, 100);

        // 自由模式：重伤者卧床会缓慢恢复，不会永久死亡。
        if (c.downed) {
          c.health = Math.min(100, c.health + dt * (0.012 + medEff * 0.03));
          if (c.health > 62 && !c.ailment) {
            c.downed = false;
            g.log(c.name + '能下地走路了。', 'good');
          }
        }

        // 疾病
        if (c.ailment) {
          c.health = Math.max(c.downed ? 6 : 0, c.health - 0.012 * dt);
          const care = medEff * 0.14 + 0.015;
          c.ailment.t -= care * dt;
          if (medEff > 0 && res.meds > 0) G.Res.spend(res, 'meds', 0.018 * medEff * dt);
          if (c.ailment.t <= 0) {
            g.log(c.name + '的' + c.ailment.type + '痊愈了', 'good');
            c.ailment = null;
            c.morale = U.clamp(c.morale + 6, 0, 100);
          }
        } else if (c.fatigue > 82 && Math.random() < dt * 0.0012) {
          c.ailment = { type: '风寒', t: 130, med: true };
          g.log(c.name + '发起高烧，需要休息与药物', 'bad');
        } else if (res.foodFresh <= 0 && res.foodCan <= 0 && Math.random() < dt * 0.0006) {
          c.ailment = { type: '坏血病', t: 200, med: true };
          g.log(c.name + '牙龈出血 —— 坏血病。需要新鲜食物或药物', 'bad');
        }

        if (c.health <= 6 && !c.downed) this.kill(c, g, c.ailment ? c.ailment.type : '衰竭');
      }
    }
  });
})();
