/* 无尽的开船 — 详细船体：三层甲板、布置船员与设备、自由改装 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const V = (G.ShipView = {
    openFlag: false,
    deck: 'upper',
    selected: 'bow',
    pendingCrew: null,
    pendingEquip: null,
    refitOpen: false,
    _prevPaused: false,

    open: function () {
      const g = G.Game.g;
      if (!g) return;
      if (g.modal) { G.UI.toast('先处理完当前的海上事件。', 'info'); return; }
      if (this.openFlag) return;
      G.Audio.init();
      G.Audio.play('click');
      G.UI.closeCabin(true);
      this._prevPaused = g.paused;
      g.paused = true;
      this.openFlag = true;
      document.body.classList.add('shipview-open');
      document.getElementById('shipview').classList.remove('hidden');
      const sec = g.ship.sections.filter(function (s) { return s.id === V.selected; })[0];
      if (sec) this.deck = sec.deck;
      else { this.selected = 'bow'; this.deck = 'upper'; }
      this.pendingCrew = null;
      this.pendingEquip = null;
      this.refitOpen = false;
      const refit = document.getElementById('sv-refit');
      if (refit) refit.classList.add('hidden');
      this.render();
      G.UI.toast('详细船体已打开，时间暂停。可以逐层查看、布置与改装。', 'info');
    },

    close: function (silent) {
      if (!this.openFlag) return;
      this.openFlag = false;
      document.body.classList.remove('shipview-open');
      const el = document.getElementById('shipview');
      if (el) el.classList.add('hidden');
      this.pendingCrew = null;
      this.pendingEquip = null;
      const g = G.Game.g;
      if (g && !g.over) g.paused = this._prevPaused;
      if (!silent) G.Audio.play('click');
    },

    setDeck: function (id) {
      if (this.deck === id) return;
      this.deck = id;
      const g = G.Game.g;
      const section = g ? g.ship.sections.filter(function (s) { return s.deck === id; })[0] : null;
      if (section) this.selected = section.id;
      G.Audio.play('click');
      this.render();
    },

    select: function (id) {
      this.selected = id;
      this.pendingCrew = null;
      this.pendingEquip = null;
      G.Audio.play('click');
      this.render();
    },

    render: function () {
      const g = G.Game.g;
      if (!g || !this.openFlag) return;
      const deck = G.Ship.DECKS.filter(function (d) { return d.id === V.deck; })[0] || G.Ship.DECKS[0];
      const art = document.getElementById('sv-art');
      if (art) art.setAttribute('src', G.Assets.url(deck.art));
      const label = document.getElementById('sv-plan-label');
      if (label) label.textContent = deck.name + ' / ' + deck.sub;
      const hn = document.getElementById('sv-hullname');
      if (hn) hn.textContent = g.ship.hullName + ' · ' + g.ship.name;
      this.renderDecks();
      this.renderRooms();
      this.renderSide();
      this.renderDock();
      if (this.refitOpen) {
        const refit = document.getElementById('sv-refit');
        if (refit) refit.classList.remove('hidden');
        this.renderRefit();
      }
    },

    renderDecks: function () {
      const box = document.getElementById('sv-decks');
      if (!box) return;
      let html = '';
      for (let i = 0; i < G.Ship.DECKS.length; i++) {
        const d = G.Ship.DECKS[i];
        const secs = G.Ship.deckSections(G.Game.g.ship, d.id);
        const water = secs.reduce(function (v, s) { return v + s.water; }, 0);
        html += '<button class="sv-deck-tab' + (d.id === this.deck ? ' active' : '') + '" onclick="G.ShipView.setDeck(\'' + d.id + '\')">' +
          '<span class="num">0' + (i + 1) + '</span><span><b>' + d.name + '</b><small>' + d.sub +
          (water > 0.2 ? ' · 进水 ' + water.toFixed(1) + 'm³' : '') + '</small></span></button>';
      }
      box.innerHTML = html;
    },

    renderRooms: function () {
      const box = document.getElementById('sv-rooms');
      const g = G.Game.g;
      if (!box) return;
      let html = '';
      const secs = G.Ship.deckSections(g.ship, this.deck);
      for (let i = 0; i < secs.length; i++) {
        const sec = secs[i];
        const openBreach = sec.breaches.filter(function (b) { return !b.sealed; }).length;
        const waterPct = Math.min(100, sec.water / sec.maxWater * 100);
        const crew = this.crewIn(sec.id);
        const eq = (sec.equip || []).map(function (t) {
          return '<img src="' + G.Assets.url(G.Ship.EQUIP[t].icon) + '" title="' + G.Ship.EQUIP[t].name + '" alt="">';
        }).join('');
        const dots = crew.map(function (c) {
          return '<i class="sv-crew-dot' + (c.downed ? ' down' : '') + '" title="' + c.name + '">' + c.name.slice(0, 1) + '</i>';
        }).join('');
        html += '<button class="sv-room' + (sec.id === this.selected ? ' selected' : '') +
          (sec.integrity < 40 || openBreach ? ' critical' : '') + '" ' +
          'style="left:' + sec.slot.x + '%;top:' + sec.slot.y + '%;width:' + sec.slot.w + '%;height:' + sec.slot.h + '%" ' +
          'onclick="G.ShipView.roomClick(event,\'' + sec.id + '\')" ' +
          'ondragover="G.ShipView.dragOver(event)" ondrop="G.ShipView.dropOn(event,\'' + sec.id + '\')" ' +
          'ondragleave="G.ShipView.dragLeave(event)">' +
          '<i class="rw" style="height:' + waterPct + '%"></i>' +
          '<div class="rt"><span class="rn">' + sec.name + '</span><span class="ri">' + Math.round(sec.integrity) + '%</span></div>' +
          (openBreach ? '<span class="rb">破 ' + openBreach + '</span>' : '') +
          '<div class="rc">' + dots + '</div>' +
          '<div class="re">' + eq + '</div>' +
          '<span class="rg">' + sec.water.toFixed(1) + ' / ' + sec.maxWater.toFixed(1) + 'm³</span>' +
          '</button>';
      }
      box.innerHTML = html;
    },

    crewIn: function (sectionId) {
      const g = G.Game.g;
      const out = [];
      for (let i = 0; i < g.crew.length; i++) {
        const c = g.crew[i];
        if (c.section === sectionId) out.push(c);
        else if (sectionId === 'engine' && (c.task === 'engine' || c.task === 'medical')) out.push(c);
      }
      return out;
    },

    renderSide: function () {
      const g = G.Game.g;
      const side = document.getElementById('sv-side');
      if (!side) return;
      const sec = G.Ship.section(g.ship, this.selected) || g.ship.sections[0];
      const openBreach = sec.breaches.filter(function (b) { return !b.sealed; }).length;
      const crewHere = this.crewIn(sec.id);
      const adj = G.Ship.ADJ[sec.id] || [];
      let note = '结构完好，舱内干燥。';
      if (sec.integrity < 35) note = '结构濒临失效，再撞一下就会裂开。';
      else if (sec.integrity < 70) note = '肋骨变形，需要木料与铁件加固。';
      if (sec.water > 0.2) note += ' 积水 ' + sec.water.toFixed(1) + ' m³，船正在变重。';
      if (openBreach) note += ' 还有 ' + openBreach + ' 处未封堵的破洞。';

      let slots = '';
      for (let i = 0; i < 2; i++) {
        const type = sec.equip[i];
        if (type) {
          slots += '<div class="sv-slot"><img src="' + G.Assets.url(G.Ship.EQUIP[type].icon) + '" alt="">' +
            '<b>' + G.Ship.EQUIP[type].name + '</b><small>' + G.Ship.EQUIP[type].desc.split('，')[0] + '</small>' +
            '<button onclick="G.ShipView.removeEquip(' + i + ')">拆下</button></div>';
        } else {
          slots += '<div class="sv-slot empty">空设备位 · 从底部设备库拖入</div>';
        }
      }

      let crewRows = '';
      for (let i = 0; i < g.crew.length; i++) {
        const c = g.crew[i];
        const task = c.downed ? '重伤卧床' : (G.Crew.TASKS[c.task] ? G.Crew.TASKS[c.task].label : '待命');
        const here = c.section === sec.id || (sec.id === 'engine' && c.task === 'engine');
        crewRows += '<div class="sv-crew-row' + (here ? ' here' : '') + (c.downed ? ' down' : '') + '">' +
          '<div class="sv-cr-name"><b>' + c.name + '</b><span>' + c.role + ' · ' + task + '</span></div>' +
          (c.downed ? '<span class="sv-cr-down">卧床</span>' :
            '<div class="sv-cr-btns">' +
            '<button class="' + (c.task === 'patch' && c.section === sec.id ? 'on' : '') + '" onclick="G.ShipView.assignTask(\'' + c.id + '\',\'patch\')" ' + (openBreach ? '' : 'disabled') + '>堵</button>' +
            '<button class="' + (c.task === 'bail' && c.section === sec.id ? 'on' : '') + '" onclick="G.ShipView.assignTask(\'' + c.id + '\',\'bail\')" ' + (sec.water > 0.05 ? '' : 'disabled') + '>排</button>' +
            '<button class="' + (c.task === 'repair' && c.section === sec.id ? 'on' : '') + '" onclick="G.ShipView.assignTask(\'' + c.id + '\',\'repair\')" ' + (sec.integrity < 99.9 ? '' : 'disabled') + '>修</button>' +
            '<button class="' + (c.task === 'idle' ? 'on' : '') + '" onclick="G.ShipView.assignTask(\'' + c.id + '\',\'idle\')">待</button>' +
            '</div>') + '</div>';
      }

      let doors = '';
      for (let i = 0; i < adj.length; i++) {
        const other = G.Ship.section(g.ship, adj[i]);
        if (!other) continue;
        const open = G.Ship.doorOpen(g.ship, sec.id, adj[i]);
        doors += '<div class="sv-door-row"><span>' + other.name + '</span>' +
          '<small>' + (open ? '连通' : '水密') + '</small>' +
          '<button class="' + (open ? '' : 'closed') + '" onclick="G.ShipView.toggleDoor(\'' + sec.id + '\',\'' + adj[i] + '\')">' +
          (open ? '关闭水密门' : '打开水密门') + '</button></div>';
      }

      side.innerHTML = '<div class="sv-side-title"><b>' + sec.name + '</b><span>' + (g.ship.sections.indexOf(sec) + 1) + ' / ' + g.ship.sections.length + ' 舱</span></div>' +
        '<div class="sv-stats">' +
        '<div class="sv-stat"><label>结构</label><b>' + Math.round(sec.integrity) + '%</b></div>' +
        '<div class="sv-stat"><label>进水</label><b>' + sec.water.toFixed(1) + 'm³</b></div>' +
        '<div class="sv-stat"><label>破洞</label><b>' + openBreach + ' 处</b></div>' +
        '</div>' +
        '<div class="sv-note">' + note + '</div>' +
        '<div class="sv-subhead">在舱人员<span>' + (crewHere.length ? crewHere.length + ' 人' : '无人值守') + '</span></div>' +
        '<div class="sv-here">' + (crewHere.length ? crewHere.map(function (c) { return '<span>' + c.name + '</span>'; }).join('') : '<span>无</span>') + '</div>' +
        '<div class="sv-subhead">设备位<span>' + sec.equip.length + ' / 2</span></div>' +
        '<div class="sv-slot-list">' + slots + '</div>' +
        '<div class="sv-subhead">水密门<span>关闭可阻止串水（1 金属）</span></div>' +
        '<div class="sv-door-list">' + doors + '</div>' +
        '<div class="sv-subhead">指派这里的人手<span>点按钮直接派工</span></div>' +
        '<div class="sv-crew-list">' + crewRows + '</div>';
    },

    renderDock: function () {
      const g = G.Game.g;
      const roster = document.getElementById('sv-roster');
      const equip = document.getElementById('sv-equip');
      if (roster) {
        let html = '';
        for (let i = 0; i < g.crew.length; i++) {
          const c = g.crew[i];
          const task = c.downed ? '重伤卧床' : (G.Crew.TASKS[c.task] ? G.Crew.TASKS[c.task].label : '待命');
          const here = c.section ? (G.Ship.section(g.ship, c.section) || {}).short : '';
          html += '<button class="sv-crew-chip' + (this.pendingCrew === c.id ? ' selected' : '') + (c.downed ? ' down' : '') + '" ' +
            'draggable="' + (c.downed ? 'false' : 'true') + '" ondragstart="G.ShipView.dragCrew(event,\'' + c.id + '\')" ' +
            'onclick="G.ShipView.pickCrew(\'' + c.id + '\')">' +
            '<b>' + c.name + '</b><small>' + c.role + ' · ' + task + (here ? '·' + here : '') + '</small>' +
            '<div class="mini"><i style="width:' + Math.round(c.health) + '%"></i></div></button>';
        }
        roster.innerHTML = html;
      }
      if (equip) {
        let html = '';
        const store = g.ship.equipStore || {};
        for (const key in G.Ship.EQUIP) {
          const def = G.Ship.EQUIP[key];
          html += '<button class="sv-equip-chip' + (this.pendingEquip === key ? ' selected' : '') + '" ' +
            'draggable="' + ((store[key] || 0) > 0 ? 'true' : 'false') + '" ondragstart="G.ShipView.dragEquip(event,\'' + key + '\')" ' +
            'onclick="G.ShipView.pickEquip(\'' + key + '\')">' +
            '<img src="' + G.Assets.url(def.icon) + '" alt="">' +
            '<span><b>' + def.name + '</b><small>拖入舱室</small></span><span class="cnt">×' + (store[key] || 0) + '</span></button>';
        }
        equip.innerHTML = html;
      }
    },

    renderRefit: function () {
      const g = G.Game.g;
      const box = document.getElementById('sv-refit');
      if (!box) return;
      const s = g.ship;
      let hulls = '';
      for (const key in G.Ship.HULLS) {
        const h = G.Ship.HULLS[key];
        hulls += '<button class="hull-card' + (s.hull === key ? ' on' : '') + '" onclick="G.ShipView.setHull(\'' + key + '\')">' +
          '<b>' + h.name + (s.hull === key ? ' · 当前' : '') + '</b>' +
          '<small>' + h.desc + '</small>' +
          '<i>航速 ' + h.maxSpeed.toFixed(1) + ' m/s · 煤仓 ' + h.maxFuel + ' kg · 舱容 ×' + h.capFactor.toFixed(2) + '</i></button>';
      }
      let craft = '';
      for (const key in G.Ship.EQUIP) {
        const d = G.Ship.EQUIP[key];
        craft += '<button class="craft-card" onclick="G.ShipView.craftEquip(\'' + key + '\')">' +
          '<img src="' + G.Assets.url(d.icon) + '" alt="">' +
          '<span><b>' + d.name + '</b><small>' + d.desc + '</small>' +
          '<span class="cost">' + (d.cost.metal ? d.cost.metal + ' 金属 ' : '') + (d.cost.wood ? d.cost.wood + ' 木材' : '') + '</span></span></button>';
      }
      box.innerHTML = '<div class="sv-refit-head"><b>船体改装台</b><button class="x-btn" onclick="G.ShipView.toggleRefit()">×</button></div>' +
        '<div class="sv-note">自由改装不会重置航程。换船型会改变最高航速、煤仓容量与各舱进水上限；已装设备和破洞会保留。</div>' +
        '<div class="sv-subhead">船型<span>点击切换</span></div>' + hulls +
        '<div class="sv-subhead">制作设备<span>消耗物资</span></div>' +
        '<div class="craft-grid">' + craft + '</div>' +
        '<div class="sv-subhead">当前参数<span>实时</span></div>' +
        '<div class="sv-stats"><div class="sv-stat"><label>最高航速</label><b>' + s.maxSpeed.toFixed(1) + '</b></div>' +
        '<div class="sv-stat"><label>煤仓</label><b>' + Math.round(s.maxFuel) + '</b></div>' +
        '<div class="sv-stat"><label>舱容</label><b>×' + s.capFactor.toFixed(2) + '</b></div></div>' +
        '<div class="sv-note">水密门与设备位置在左侧舱室详情中调整。关闭水密门每次消耗 1 金属；开门不消耗。</div>';
    },

    toggleRefit: function () {
      this.refitOpen = !this.refitOpen;
      const box = document.getElementById('sv-refit');
      if (box) box.classList.toggle('hidden', !this.refitOpen);
      if (this.refitOpen) this.renderRefit();
      G.Audio.play('click');
    },

    roomClick: function (ev, id) {
      if (ev && ev.preventDefault) ev.preventDefault();
      if (this.pendingCrew) {
        this.assignCrewTo(this.pendingCrew, id);
        this.pendingCrew = null;
        return;
      }
      if (this.pendingEquip) {
        this.installEquip(id, this.pendingEquip);
        this.pendingEquip = null;
        return;
      }
      this.select(id);
    },

    pickCrew: function (id) {
      const c = G.Game.g.crew.filter(function (x) { return x.id === id; })[0];
      if (c && c.downed) { G.UI.toast(c.name + '重伤卧床，不能派工。', 'bad'); return; }
      this.pendingCrew = this.pendingCrew === id ? null : id;
      this.pendingEquip = null;
      G.Audio.play('click');
      this.renderDock();
      this.renderRooms();
    },

    pickEquip: function (type) {
      const s = G.Game.g.ship;
      if ((s.equipStore[type] || 0) <= 0) {
        G.UI.toast(G.Ship.EQUIP[type].name + '库存为 0，先在改装台制作。', 'bad');
        return;
      }
      this.pendingEquip = this.pendingEquip === type ? null : type;
      this.pendingCrew = null;
      G.Audio.play('click');
      this.renderDock();
      this.renderRooms();
    },

    dragCrew: function (ev, id) {
      const c = G.Game.g.crew.filter(function (x) { return x.id === id; })[0];
      if (c && c.downed) { ev.preventDefault(); return; }
      ev.dataTransfer.setData('text/plain', 'crew:' + id);
      ev.dataTransfer.effectAllowed = 'move';
      this.pendingCrew = id;
      this.pendingEquip = null;
      this.renderDock();
    },

    dragEquip: function (ev, type) {
      if ((G.Game.g.ship.equipStore[type] || 0) <= 0) { ev.preventDefault(); return; }
      ev.dataTransfer.setData('text/plain', 'equip:' + type);
      ev.dataTransfer.effectAllowed = 'copy';
      this.pendingEquip = type;
      this.pendingCrew = null;
      this.renderDock();
    },

    dragOver: function (ev) {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'move';
      ev.currentTarget.classList.add('drag-over');
    },

    dragLeave: function (ev) {
      ev.currentTarget.classList.remove('drag-over');
    },

    dropOn: function (ev, sectionId) {
      ev.preventDefault();
      ev.currentTarget.classList.remove('drag-over');
      const data = ev.dataTransfer.getData('text/plain') || '';
      if (data.indexOf('crew:') === 0) this.assignCrewTo(data.slice(5), sectionId);
      else if (data.indexOf('equip:') === 0) this.installEquip(sectionId, data.slice(6));
      else if (this.pendingCrew) this.assignCrewTo(this.pendingCrew, sectionId);
      else if (this.pendingEquip) this.installEquip(sectionId, this.pendingEquip);
      this.pendingCrew = null;
      this.pendingEquip = null;
    },

    assignCrewTo: function (crewId, sectionId) {
      const g = G.Game.g;
      const c = g.crew.filter(function (x) { return x.id === crewId; })[0];
      const sec = G.Ship.section(g.ship, sectionId);
      if (!c || !sec || c.downed) return;
      let task = 'idle';
      if (sec.breaches.some(function (b) { return !b.sealed; })) task = 'patch';
      else if (sec.water > 0.05) task = 'bail';
      else if (sec.integrity < 99.9) task = 'repair';
      G.Crew.assign(c, task, sectionId);
      if (task === 'idle') c.section = sectionId;
      g.dirty = true;
      G.UI.toast(c.name + ' → ' + sec.name + ' · ' + G.Crew.TASKS[task].label, 'good');
      this.selected = sectionId;
      this.render();
    },

    assignTask: function (crewId, task) {
      const g = G.Game.g;
      const c = g.crew.filter(function (x) { return x.id === crewId; })[0];
      const sec = G.Ship.section(g.ship, this.selected);
      if (!c || !sec || c.downed) return;
      const site = G.Crew.TASKS[task] && G.Crew.TASKS[task].site;
      G.Crew.assign(c, task, site ? sec.id : null);
      if (task === 'idle') c.section = sec.id;
      g.dirty = true;
      this.render();
    },

    installEquip: function (sectionId, type) {
      const g = G.Game.g;
      if (!G.Ship.installEquip(g.ship, sectionId, type, g)) {
        this.render();
        return;
      }
      g.dirty = true;
      this.selected = sectionId;
      this.render();
    },

    removeEquip: function (index) {
      const g = G.Game.g;
      if (!G.Ship.removeEquip(g.ship, this.selected, index, g)) return;
      g.dirty = true;
      this.render();
    },

    toggleDoor: function (a, b) {
      const g = G.Game.g;
      if (!G.Ship.toggleDoor(g.ship, a, b, g)) return;
      g.dirty = true;
      this.render();
    },

    setHull: function (key) {
      const g = G.Game.g;
      if (g.ship.hull === key) return;
      if (!G.Ship.applyHull(g.ship, key, g)) return;
      g.dirty = true;
      this.render();
    },

    craftEquip: function (type) {
      const g = G.Game.g;
      if (!G.Ship.craftEquip(g.ship, type, g)) return;
      g.dirty = true;
      this.render();
    }
  });
})();
