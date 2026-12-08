/* 无尽的开船 — 界面与交互 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const UI = (G.UI = {
    g: null,
    tab: 'hull',
    selected: 'engine',
    cabinOpen: false,
    saveOpen: false,
    _savePrevPaused: false,
    hudT: 0,
    miniT: 0,
    refreshT: 0,
    warnSig: '',
    sxTimer: null,
    sx: null,

    init: function (g) {
      this.g = g;

      document.getElementById('btn-new').addEventListener('click', function () {
        G.Audio.init();
        UI.openSetup();
      });
      document.getElementById('btn-continue').addEventListener('click', function () {
        G.Audio.init();
        G.Game.loadSave();
      });
      document.getElementById('btn-import').addEventListener('click', function () {
        UI.openImport();
      });
      document.getElementById('file-import').addEventListener('change', function () {
        UI.importFile(this);
      });
      document.getElementById('btn-save').addEventListener('click', function () {
        G.Audio.init();
        UI.openSaveDialog();
      });
      document.getElementById('btn-shipview').addEventListener('click', function () {
        G.ShipView.open();
      });
      document.getElementById('btn-close-shipview').addEventListener('click', function () {
        G.ShipView.close();
      });
      document.getElementById('btn-sv-refit').addEventListener('click', function () {
        G.ShipView.toggleRefit();
      });
      document.getElementById('btn-sound').addEventListener('click', function () {
        G.Audio.init();
        const on = G.Audio.toggle();
        this.textContent = on ? '♪' : '✕';
        this.style.color = on ? '' : '#d9695a';
        G.Audio.play('click');
      });
      document.getElementById('btn-full').addEventListener('click', function () {
        const stage = document.getElementById('stage');
        if (document.fullscreenElement) document.exitFullscreen();
        else if (stage.requestFullscreen) stage.requestFullscreen().catch(function () {});
      });

      document.getElementById('btn-cabin').addEventListener('click', function () { UI.toggleCabin(); });
      document.getElementById('btn-close-cabin').addEventListener('click', function () { UI.closeCabin(); });
      document.getElementById('minimap-wrap').addEventListener('click', function () { UI.openCabin('nav'); });

      document.getElementById('setup-back').addEventListener('click', function () {
        UI.closeSetup();
      });
      document.getElementById('setup-start').addEventListener('click', function () {
        UI.startFromSetup();
      });
      document.getElementById('save-cancel').addEventListener('click', function () {
        UI.closeSaveDialog();
      });
      document.getElementById('save-local').addEventListener('click', function () {
        UI.saveLocal();
      });
      document.getElementById('save-download').addEventListener('click', function () {
        UI.saveDownload();
      });
      const saveWrap = document.getElementById('save-wrap');
      if (saveWrap) saveWrap.addEventListener('click', function (e) {
        if (e.target === saveWrap) UI.closeSaveDialog();
      });
      document.getElementById('btn-install').addEventListener('click', function () {
        G.PWA.promptInstall();
      });
      document.getElementById('btn-install-title').addEventListener('click', function () {
        G.PWA.promptInstall();
      });

      const tabs = document.querySelectorAll('.tab');
      for (let i = 0; i < tabs.length; i++) {
        tabs[i].addEventListener('click', function () {
          UI.setTab(this.getAttribute('data-tab'));
        });
      }

      this.bindTouch();
      this.buildSetupCrew(G.Profile.read());
      this.refreshContinue();
      G.PWA.init();
    },

    buildSetupCrew: function (profile) {
      const box = document.getElementById('setup-crew');
      if (!box) return;
      const roster = G.Crew.ROSTER;
      let html = '';
      const hasProfile = G.Profile.hasCookie() || !!(profile && profile.player && profile.player !== '船长');
      for (let i = 0; i < roster.length; i++) {
        html += '<label class="crew-name-row"><span>' + roster[i].role + '</span>' +
          '<input class="crew-name-input" data-crew-index="' + i + '" maxlength="12" autocomplete="off" placeholder="' + roster[i].name + '" value="' +
          (hasProfile && profile && profile.crew ? profile.crew[i] : '') + '"></label>';
      }
      box.innerHTML = html;
      const p = document.getElementById('setup-player');
      if (p) p.value = (profile && profile.player && (G.Profile.hasCookie() || profile.player !== '船长')) ? profile.player : '';
    },

    openSetup: function () {
      const p = G.Profile.read();
      this.buildSetupCrew(p);
      const wrap = document.getElementById('setup-wrap');
      if (wrap) wrap.classList.remove('hidden');
      const input = document.getElementById('setup-player');
      if (input) setTimeout(function () { input.focus(); }, 60);
    },

    closeSetup: function () {
      const wrap = document.getElementById('setup-wrap');
      if (wrap) wrap.classList.add('hidden');
    },

    startFromSetup: function () {
      const pInput = document.getElementById('setup-player');
      const player = G.Profile.cleanName(pInput && pInput.value, '');
      if (!player) {
        this.toast('先给船长起个名字。', 'bad');
        if (pInput) pInput.focus();
        return;
      }
      const inputs = document.querySelectorAll('.crew-name-input');
      const defaults = G.Profile.defaults();
      const crew = defaults.crew.slice();
      for (let i = 0; i < inputs.length; i++) {
        const idx = parseInt(inputs[i].getAttribute('data-crew-index'), 10);
        crew[idx] = G.Profile.cleanName(inputs[i].value, defaults.crew[idx]);
      }
      const profile = G.Profile.save({ player: player, crew: crew });
      this.closeSetup();
      G.Game.startNew(undefined, { profile: profile });
      this.toast('名册已记下。' + player + '，自由海域没有尽头。', 'good');
    },

    openImport: function () {
      const f = document.getElementById('file-import');
      if (f) f.click();
    },

    importFile: function (input) {
      const file = input && input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      const self = this;
      reader.onload = function () {
        try {
          const data = JSON.parse(reader.result);
          const ok = G.Game.loadData(data, { fromFile: true });
          if (ok) self.toast('JSON 存档已载入。', 'good');
          else self.toast('存档内容不完整，已为你开始一局新航行。', 'bad');
        } catch (e) {
          self.toast('这个文件不是有效的《无尽的开船》JSON 存档。', 'bad');
        }
        input.value = '';
      };
      reader.readAsText(file);
    },

    openSaveDialog: function () {
      const g = this.g;
      if (!g || this.saveOpen) return;
      this.saveOpen = true;
      this._savePrevPaused = g.paused;
      g.paused = true;
      const info = document.getElementById('save-info');
      if (info) {
        info.textContent = '当前航程 ' + G.Nav.nm(g.distance).toFixed(1) + ' 海里 · ' +
          (g.dirty ? '有未保存的改动' : '刚刚保存过');
      }
      const wrap = document.getElementById('save-wrap');
      if (wrap) wrap.classList.remove('hidden');
      G.Audio.play('click');
    },

    closeSaveDialog: function () {
      const wrap = document.getElementById('save-wrap');
      if (wrap) wrap.classList.add('hidden');
      if (!this.saveOpen) return;
      this.saveOpen = false;
      const g = this.g;
      if (g && !g.over) g.paused = this._savePrevPaused;
    },

    saveLocal: function () {
      const ok = G.Game.saveLocal();
      if (!ok) { this.toast('浏览器拒绝了 localStorage 写入。', 'bad'); return; }
      this.toast('已存入浏览器 localStorage。', 'good');
      this.updateSaveInfo('已存入 localStorage');
      const self = this;
      setTimeout(function () { self.closeSaveDialog(); }, 900);
    },

    saveDownload: function () {
      const ok = G.Game.saveDownload();
      if (!ok) { this.toast('下载失败。', 'bad'); return; }
      this.toast('JSON 存档已开始下载。', 'good');
      this.updateSaveInfo('JSON 文件已下载');
      const self = this;
      setTimeout(function () { self.closeSaveDialog(); }, 900);
    },

    updateSaveInfo: function (extra) {
      const g = this.g;
      const info = document.getElementById('save-info');
      if (!info || !g) return;
      info.textContent = extra + ' · ' + G.Nav.nm(g.distance).toFixed(1) + ' 海里';
    },

    bindTouch: function () {
      const input = G.Game.input;
      const bind = function (id, on, off) {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          G.Audio.init();
          on();
        });
        el.addEventListener('pointerup', function () { off(); });
        el.addEventListener('pointerleave', function () { off(); });
        el.addEventListener('pointercancel', function () { off(); });
      };
      bind('t-left', function () { input.left = true; }, function () { input.left = false; });
      bind('t-right', function () { input.right = true; }, function () { input.right = false; });
      bind('t-up', function () { input.up = true; }, function () { input.up = false; });
      bind('t-down', function () { input.down = true; }, function () { input.down = false; });
    },

    refreshContinue: function () {
      const btn = document.getElementById('btn-continue');
      if (!btn) return;
      const has = G.Game.hasSave && G.Game.hasSave();
      btn.classList.toggle('hidden', !has);
    },

    showTitle: function () {
      document.getElementById('title-screen').classList.remove('hidden');
      document.getElementById('hud').classList.add('hidden');
      this.closeSetup();
      this.closeSaveDialog();
      if (G.ShipView) G.ShipView.close(true);
      this.refreshContinue();
      this.closeCabin(true);
      this.hideModal();
    },

    hideTitle: function () {
      document.getElementById('title-screen').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      this.closeSetup();
    },

    toggleCabin: function (tab) {
      if (this.cabinOpen) this.closeCabin();
      else this.openCabin(tab);
    },

    openCabin: function (tab) {
      if (!this.g || this.g.over) return;
      if (G.ShipView && G.ShipView.openFlag) G.ShipView.close(true);
      this.cabinOpen = true;
      document.body.classList.add('cabin-open');
      document.getElementById('cabin').classList.remove('hidden');
      if (tab) this.tab = tab;
      this.syncTabs();
      this.build();
      G.Audio.play('click');
    },

    closeCabin: function (silent) {
      this.cabinOpen = false;
      document.body.classList.remove('cabin-open');
      document.getElementById('cabin').classList.add('hidden');
      if (!silent) G.Audio.play('click');
    },

    setTab: function (tab) {
      this.tab = tab || 'hull';
      this.syncTabs();
      this.build();
    },

    syncTabs: function () {
      const tabs = document.querySelectorAll('.tab');
      for (let i = 0; i < tabs.length; i++) {
        tabs[i].classList.toggle('active', tabs[i].getAttribute('data-tab') === this.tab);
      }
    },

    build: function () {
      if (!this.g) return;
      const body = document.getElementById('cabin-body');
      const scroll = body.scrollTop;
      const g = this.g;
      document.getElementById('cabin-sub').textContent =
        '十一舱 · ' + G.Crew.countAlive(g.crew) + ' 人 · 进水 ' + G.Ship.totalWater(g.ship).toFixed(1) + ' m³';
      if (this.tab === 'hull') body.innerHTML = this.hullHTML();
      else if (this.tab === 'crew') body.innerHTML = this.crewHTML();
      else if (this.tab === 'stores') body.innerHTML = this.storesHTML();
      else body.innerHTML = this.navHTML();
      body.scrollTop = scroll;
    },

    hullHTML: function () {
      const g = this.g;
      const sections = g.ship.sections;
      let cells = '';
      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        const breach = sec.breaches.some(function (b) { return !b.sealed; });
        const assigned = g.crew.filter(function (c) { return c.alive && c.section === sec.id && c.task !== 'idle'; });
        const waterPct = Math.min(100, sec.water / sec.maxWater * 100);
        const cls = [
          'hull-cell',
          sec.id === this.selected ? 'selected' : '',
          sec.water > 0.4 ? 'wet' : '',
          sec.integrity < 40 || breach ? 'critical' : ''
        ].join(' ');
        cells += '<button class="' + cls + '" data-sec="' + sec.id + '" onclick="G.UI.selectSection(\'' + sec.id + '\')">' +
          '<div class="hc-top"><span class="hc-name">' + sec.name + '</span><span class="hc-int">' + Math.round(sec.integrity) + '%</span></div>' +
          '<div class="hc-bar"><i class="' + barClass(sec.integrity) + '" style="width:' + sec.integrity + '%"></i></div>' +
          '<div class="hc-bar wat"><i style="width:' + waterPct + '%"></i></div>' +
          (breach ? '<div class="hc-breach"></div>' : '') +
          '<div class="hc-crew">' + assigned.map(function (c) { return c.name; }).join(' ') + '</div>' +
          '</button>';
      }

      const sec = G.Ship.section(g.ship, this.selected) || g.ship.sections[4];
      const openBreaches = sec.breaches.filter(function (b) { return !b.sealed; });
      let assignedHere = g.crew.filter(function (c) { return c.alive && c.section === sec.id && c.task !== 'idle'; });
      if (sec.id === 'engine') {
        const engineCrew = g.crew.filter(function (c) { return c.alive && c.task === 'engine'; });
        assignedHere = assignedHere.concat(engineCrew);
      }

      let pick = '';
      for (let i = 0; i < g.crew.length; i++) {
        const c = g.crew[i];
        if (!c.alive) continue;
        const skill = Math.round((c.skills.patch || 0.1) * 100);
        const here = c.task !== 'idle' && c.section === sec.id;
        const elsewhere = c.task !== 'idle' && c.section !== sec.id;
        pick += '<div class="pick-row">' +
          '<div class="pick-info"><b>' + c.name + '</b><span>' + c.role +
          (elsewhere ? ' · 正在' + G.Crew.TASKS[c.task].label + (c.section ? '·' + (G.Ship.section(g.ship, c.section) || {}).name : '') : '') +
          '</span></div>' +
          '<button class="pick-btn' + (here && c.task === 'patch' ? ' on' : '') + '" onclick="G.UI.assign(\'' + c.id + '\',\'patch\')" ' + (openBreaches.length ? '' : 'disabled') + '>堵漏</button>' +
          '<button class="pick-btn' + (here && c.task === 'bail' ? ' on' : '') + '" onclick="G.UI.assign(\'' + c.id + '\',\'bail\')" ' + (sec.water > 0.05 ? '' : 'disabled') + '>排水</button>' +
          '<button class="pick-btn' + (here && c.task === 'repair' ? ' on' : '') + '" onclick="G.UI.assign(\'' + c.id + '\',\'repair\')" ' + (sec.integrity < 99.9 ? '' : 'disabled') + '>修复</button>' +
          '</div>';
      }

      return '' +
        '<div class="hull-quick">' +
        '<button class="quick-btn" onclick="G.UI.quickBail()">全员排水</button>' +
        '<button class="quick-btn warn" onclick="G.UI.quickPatch()">紧急堵漏</button>' +
        '<button class="quick-btn" onclick="G.UI.quickRepair()">修复船体</button>' +
        '<button class="quick-btn detail" onclick="G.ShipView.open()">详细船体 · 分层布置</button>' +
        '</div>' +
        '<div class="hull-grid">' + cells + '</div>' +
        memoryBar(g) +
        '<div class="hull-detail">' +
        '<div class="hd-title"><b>' + sec.name + '</b><span>' + (assignedHere.length ? assignedHere.length + ' 人值守' : '无人值守') + '</span></div>' +
        '<div class="hd-stats">' +
        '<div>结构<b>' + Math.round(sec.integrity) + '%</b></div>' +
        '<div>进水<b>' + sec.water.toFixed(1) + ' / ' + sec.maxWater + ' m³</b></div>' +
        '<div>破洞<b style="color:' + (openBreaches.length ? '#d9695a' : '#7fbf8f') + '">' + openBreaches.length + ' 处</b></div>' +
        '</div>' +
        '<div class="hd-sub">' + sectionNote(sec) + '</div>' +
        '<div class="crew-pick">' + pick + '</div>' +
        '</div>';
    },

    crewHTML: function () {
      const g = this.g;
      let html = '<div class="crew-list">';
      for (let i = 0; i < g.crew.length; i++) {
        const c = g.crew[i];
        if (!c.alive) {
          html += '<div class="crew-card dead"><div class="cc-head"><span class="cc-name">' + c.name +
            '<small>' + c.role + '</small></span><span class="cc-task">已故</span></div>' +
            '<div class="cc-bio">' + c.bio + '</div></div>';
          continue;
        }
        const taskLabel = c.downed ? '重伤卧床' : (G.Crew.TASKS[c.task] ? G.Crew.TASKS[c.task].label : '待命');
        const sec = c.section ? G.Ship.section(g.ship, c.section) : null;
        let opts = '';
        for (const k in G.Crew.TASKS) {
          opts += '<option value="' + k + '"' + (c.task === k ? ' selected' : '') + '>' + G.Crew.TASKS[k].label + '</option>';
        }
        html += '<div class="crew-card' + (c.downed ? ' downed' : '') + '" data-crew="' + c.id + '">' +
          '<div class="cc-head"><span class="cc-name">' + c.name + '<small>' + c.role + '</small></span>' +
          '<span class="cc-task">' + taskLabel + (sec ? ' · ' + sec.name : '') + '</span></div>' +
          '<div class="cc-bio">' + c.bio + '</div>' +
          '<div class="cc-rows">' +
          '<div class="cc-row"><span>士气</span><div class="mbar"><i class="' + barClass(c.morale) + '" data-morale style="width:' + c.morale + '%"></i></div></div>' +
          '<div class="cc-row"><span>疲劳</span><div class="mbar"><i class="' + barClass(100 - c.fatigue) + '" data-fatigue style="width:' + c.fatigue + '%"></i></div></div>' +
          '<div class="cc-row"><span>健康</span><div class="mbar"><i class="' + barClass(c.health) + '" data-health style="width:' + c.health + '%"></i></div></div>' +
          '<div class="cc-row"><span>效率</span><div class="mbar"><i style="background:#8fd0d6;width:' + Math.round(G.Crew.efficiency(c) * 100) + '%"></i></div></div>' +
          '</div>' +
          (c.ailment ? '<div class="cc-alert">' + c.ailment.type + ' · 需要药品与休息</div>' : '') +
          '<div class="cc-actions"><select onchange="G.UI.setTask(\'' + c.id + '\', this.value)" ' + (c.downed ? 'disabled' : '') + '>' + opts + '</select></div>' +
          '</div>';
      }
      html += '</div>';
      return html;
    },

    storesHTML: function () {
      const r = this.g.res;
      const food = r.foodFresh + r.foodCan;
      return '<div class="store-section"><h4>给养</h4>' +
        line('食物', food, 140, '#c9a25e', '含鲜食 ' + r.foodFresh.toFixed(0) + ' kg') +
        line('淡水', r.water, 320, '#5b93b8', '雨水可收集') +
        line('药品', r.meds, 24, '#9f7fc0', '治疗疾病与外伤') +
        '</div>' +
        '<div class="store-section"><h4>修船与燃料</h4>' +
        line('燃煤', r.coal, 1400, '#c9a25e', '货舱煤仓 · 锅炉仓 ' + Math.round(this.g.ship.fuel) + ' kg') +
        '<button class="quick-btn" onclick="G.UI.refuel()" ' + (r.coal >= 10 && this.g.ship.fuel < this.g.ship.maxFuel ? '' : 'disabled') + '>向锅炉加煤 100 kg</button>' +
        line('木材', r.wood, 90, '#a8724a', '堵漏、修复都需要') +
        line('金属', r.metal, 60, '#8fa3ad', '换补给、修锅炉') +
        '</div>' +
        '<div class="store-section"><h4>消耗</h4>' +
        '<div class="note">' +
        '八名船员每天消耗约 ' + (0.0042 * 8 * 60).toFixed(1) + ' kg 食物与 ' + (0.0065 * 8 * 60).toFixed(1) + ' L 淡水（游戏内分钟）。<br>' +
        '鲜食会腐败，罐头更耐放；钓鱼与捕鲸可补充鲜食。<br>' +
        '下雨时甲板会收集淡水，风暴里收集得最快。<br>' +
        '燃煤见底，主机会停转 —— 那时只能靠洋流漂。' +
        '</div></div>';
    },

    navHTML: function () {
      const g = this.g;
      const can = G.Nav.canFix(g);
      const log = g.nav.log.slice(-14).reverse().map(function (t) { return '<div>' + t + '</div>'; }).join('');
      const disc = g.nav.discoveries.slice(-6).reverse().map(function (d) {
        return '<div class="discovery">◆ ' + d.name + '</div>';
      }).join('');

      const cur = g.ocean.currentAt(g.ship.pos.x, g.ship.pos.y);
      const wind = g.ocean.windVector();
      const tide = g.ocean.s;
      const tidalWord = Math.cos(tide.time / 230 * U.PI2) > 0 ? '涨潮' : '落潮';
      const tideStr = tidalWord + ' · ' + Math.round(tide.tide * 10) + ' 成';
      const curStr = (cur.mag * 1.944).toFixed(1) + ' 节 · 流向' + U.compass(cur.dir).name;
      const windStr = Math.round(tide.windSpeed) + ' 节 · 吹向' + U.compass(wind.dir).name;
      const waveStr = (tide.waveAmp * 0.9).toFixed(1) + ' m';
      const prop = Math.round(g.ship.propWear * 100);
      const rud = Math.round(g.ship.rudderWear * 100);

      return '<div class="nav-box">' +
        '<div class="nav-big">' + G.Nav.nm(g.distance).toFixed(1) + '<small>海里</small></div>' +
        '<div class="nav-row"><span>定位误差</span><b>± ' + Math.round(g.nav.error) + ' m</b></div>' +
        '<div class="nav-row"><span>六分仪定位</span><b>' + g.nav.fixes + ' 次</b></div>' +
        '<div class="nav-row"><span>天候</span><b>' + g.ocean.weatherName() + ' · 能见度 ' + Math.round(tide.vis) + ' m</b></div>' +
        '<button class="nav-btn" onclick="G.UI.openSextant()" ' + (can.ok ? '' : 'disabled') + '>' +
        (can.ok ? '测 星 · 六分仪' : can.why) + '</button>' +
        '</div>' +
        '<div class="store-section"><h4>海况与流</h4>' +
        '<div class="env-grid">' +
        '<div class="env-cell"><label>洋流</label><b>' + curStr + '</b></div>' +
        '<div class="env-cell"><label>潮汐</label><b>' + tideStr + '</b></div>' +
        '<div class="env-cell"><label>风</label><b>' + windStr + '</b></div>' +
        '<div class="env-cell"><label>浪高</label><b>' + waveStr + '</b></div>' +
        '</div>' +
        '<div class="note">顺流省煤，逆流拖慢船；涌浪会让船横摇，浓雾里只能减速听声。</div>' +
        '</div>' +
        '<div class="store-section"><h4>船机磨损</h4>' +
        wearLine('螺旋桨', prop) + wearLine('舵机', rud) +
        '<div class="nav-row"><span>主机</span><b>' + (g.ship.engineOn ? '运转 · 炉温 ' + Math.round(g.ship.engineTemp) + '°' : '熄火') + '</b></div>' +
        '</div>' +
        '<div class="store-section"><h4>发现</h4>' + (disc || '<div class="note">还没有值得记录的发现。</div>') + '</div>' +
        '<div class="store-section"><h4>航海日志</h4><div class="nav-log">' + (log || '<div>空白。</div>') + '</div></div>';
    },

    selectSection: function (id) {
      this.selected = id;
      this.build();
      G.Audio.play('click');
    },

    assign: function (crewId, task) {
      const g = this.g;
      const c = g.crew.find(function (x) { return x.id === crewId; });
      if (!c) return;
      G.Crew.assign(c, task, this.selected);
      G.Audio.play('click');
      this.build();
    },

    setTask: function (crewId, task) {
      const g = this.g;
      const c = g.crew.find(function (x) { return x.id === crewId; });
      if (!c) return;
      let section = null;
      if (G.Crew.TASKS[task] && G.Crew.TASKS[task].site) {
        section = c.section || worstSection(g);
      }
      G.Crew.assign(c, task, section);
      this.build();
      G.Audio.play('click');
    },

    quickBail: function () {
      const g = this.g;
      const targets = g.ship.sections.slice().sort(function (a, b) { return b.water - a.water; });
      let n = 0;
      for (let i = 0; i < g.crew.length; i++) {
        const c = g.crew[i];
        if (!c.alive || c.task !== 'idle') continue;
        if (targets[n % targets.length].water > 0) {
          G.Crew.assign(c, 'bail', targets[n % targets.length].id);
          n++;
        }
      }
      this.build();
      this.toast(n ? '已派 ' + n + ' 人去排水' : '没有空闲的人手', n ? 'good' : 'bad');
    },

    quickPatch: function () {
      const g = this.g;
      const breaches = g.ship.sections.filter(function (s) {
        return s.breaches.some(function (b) { return !b.sealed; });
      }).sort(function (a, b) { return b.water - a.water; });
      if (!breaches.length) { this.toast('船壳没有破洞', 'info'); return; }
      const crew = g.crew.filter(function (c) { return c.alive && c.task === 'idle'; })
        .sort(function (a, b) { return (b.skills.patch || 0) - (a.skills.patch || 0); });
      let n = 0;
      for (let i = 0; i < crew.length && i < breaches.length * 2; i++) {
        G.Crew.assign(crew[i], 'patch', breaches[n % breaches.length].id);
        n++;
      }
      this.build();
      this.toast(n ? '已派 ' + n + ' 人堵漏' : '没有空闲的人手', n ? 'good' : 'bad');
    },

    quickRepair: function () {
      const g = this.g;
      const worst = g.ship.sections.slice().sort(function (a, b) { return a.integrity - b.integrity; })[0];
      const crew = g.crew.filter(function (c) { return c.alive && c.task === 'idle'; })
        .sort(function (a, b) { return (b.skills.repair || 0) - (a.skills.repair || 0); });
      if (!crew.length) { this.toast('没有空闲的人手', 'bad'); return; }
      G.Crew.assign(crew[0], 'repair', worst.id);
      this.build();
      this.toast(crew[0].name + '去修' + worst.name, 'good');
    },

    refuel: function () {
      if (!this.g) return;
      G.Res.refuel(this.g, 100);
      this.build();
    },

    // ——— HUD ———
    update: function (g, dt) {
      this.g = g;
      this.hudT += dt;
      this.miniT += dt;
      this.refreshT += dt;
      if (this.hudT >= 0.12) {
        this.hudT = 0;
        this.updateHUD(g);
      }
      if (this.miniT >= 0.28) {
        this.miniT = 0;
        G.Render.drawMinimap(document.getElementById('minimap'), g);
      }
      if (this.cabinOpen && this.refreshT >= 0.7) {
        this.refreshT = 0;
        this.refreshCabin(g);
      }
    },

    updateHUD: function (g) {
      const s = g.ship;
      const o = g.ocean;
      document.getElementById('top-nm').textContent = G.Nav.nm(g.distance).toFixed(1);
      document.getElementById('top-clock').textContent = U.timeStr(o.s.phase);
      const wname = o.weatherName();
      document.getElementById('top-weather').textContent = wname;
      const wico = document.getElementById('top-weather-icon');
      if (wico) {
        const want = G.Assets.url(G.Assets.weatherIcon(wname));
        if (wico.getAttribute('src') !== want) wico.setAttribute('src', want);
      }
      document.getElementById('top-wind').textContent = Math.round(o.s.windSpeed);
      const playerEl = document.getElementById('top-player');
      if (playerEl) playerEl.textContent = g.player && g.player.name ? g.player.name : '船长';
      const saveBtn = document.getElementById('btn-save');
      if (saveBtn) saveBtn.classList.toggle('dirty', !!g.dirty);
      const tThr = document.getElementById('t-throttle');
      if (tThr) tThr.textContent = Math.round(s.throttle * 100) + '%';

      const knots = s.speed * 1.944;
      document.getElementById('g-speed').textContent = knots.toFixed(1);
      const comp = U.compass(s.heading);
      document.getElementById('g-head').textContent = (Math.round(comp.deg) % 360) + '°';
      document.getElementById('g-head-name').textContent = comp.name;

      const heelDeg = Math.round(s.heel * 57.29);
      document.getElementById('g-heel').textContent = heelDeg + '°';
      document.getElementById('g-heel-box').classList.toggle('warn', Math.abs(heelDeg) >= 15);

      const water = G.Ship.totalWater(s);
      document.getElementById('g-water').textContent = water.toFixed(1);
      document.getElementById('g-water-box').classList.toggle('warn', water > 8);

      const hull = G.Ship.totalIntegrity(s);
      const fuelPct = s.fuel / s.maxFuel * 100;
      const tempPct = Math.min(100, s.engineTemp / 130 * 100);

      setBar('bar-hull', 'val-hull', hull, hull.toFixed(0) + '%');
      setBar('bar-fuel', 'val-fuel', fuelPct, Math.round(fuelPct) + '%');
      setBar('bar-temp', 'val-temp', tempPct, Math.round(s.engineTemp) + '°', tempClass(s.engineTemp));

      const r = g.res;
      const food = r.foodFresh + r.foodCan;
      setStore('food', food / 140 * 100, Math.round(food));
      setStore('water', r.water / 320 * 100, Math.round(r.water));
      setStore('meds', r.meds / 24 * 100, Math.round(r.meds));
      setStore('wood', r.wood / 90 * 100, Math.round(r.wood));
      setStore('metal', r.metal / 60 * 100, Math.round(r.metal));

      document.getElementById('throttle-fill').style.height = Math.round(s.throttle * 100) + '%';
      document.getElementById('throttle-num').textContent = Math.round(s.throttle * 100) + '%';
      document.getElementById('rudder-needle').style.left = (50 + s.rudder * 45) + '%';

      const warns = g.warnings || [];
      const sig = warns.map(function (w) { return w.text; }).join('|');
      if (sig !== this.warnSig) {
        this.warnSig = sig;
        const box = document.getElementById('warnbar');
        if (!warns.length) box.innerHTML = '<span class="warn-ok">船况平稳</span>';
        else box.innerHTML = warns.map(function (w) {
          return '<span class="warn-item' + (w.level === 'soft' ? ' soft' : '') + '">' + w.text + '</span>';
        }).join('');
      }
    },

    refreshCabin: function (g) {
      if (!this.cabinOpen) return;
      if (this.tab === 'hull') {
        const sig = g.ship.sections.map(function (s) {
          return s.integrity.toFixed(0) + ':' + (s.breaches.some(function (b) { return !b.sealed; }) ? 1 : 0);
        }).join('|');
        if (sig !== this._breachSig) {
          this._breachSig = sig;
          this.build();
          return;
        }
        const cells = document.querySelectorAll('.hull-cell');
        for (let i = 0; i < cells.length; i++) {
          const id = cells[i].getAttribute('data-sec');
          const sec = G.Ship.section(g.ship, id);
          if (!sec) continue;
          const bars = cells[i].querySelectorAll('.hc-bar i');
          if (bars[0]) bars[0].style.width = sec.integrity + '%';
          if (bars[1]) bars[1].style.width = Math.min(100, sec.water / sec.maxWater * 100) + '%';
          const intEl = cells[i].querySelector('.hc-int');
          if (intEl) intEl.textContent = Math.round(sec.integrity) + '%';
        }
        const sub = document.getElementById('cabin-sub');
        if (sub) sub.textContent = '十一舱 · ' + G.Crew.countAlive(g.crew) + ' 人 · 进水 ' + G.Ship.totalWater(g.ship).toFixed(1) + ' m³';
      } else if (this.tab === 'crew') {
        const cards = document.querySelectorAll('.crew-card[data-crew]');
        for (let i = 0; i < cards.length; i++) {
          const c = g.crew.find(function (x) { return x.id === cards[i].getAttribute('data-crew'); });
          if (!c || !c.alive) continue;
          const mo = cards[i].querySelector('[data-morale]');
          const fa = cards[i].querySelector('[data-fatigue]');
          const he = cards[i].querySelector('[data-health]');
          if (mo) { mo.style.width = c.morale + '%'; mo.className = barClass(c.morale); }
          if (fa) { fa.style.width = c.fatigue + '%'; fa.className = barClass(100 - c.fatigue); }
          if (he) { he.style.width = c.health + '%'; he.className = barClass(c.health); }
        }
      } else if (this.tab === 'nav') {
        const can = G.Nav.canFix(g);
        const big = document.querySelector('.nav-big');
        if (big) big.innerHTML = G.Nav.nm(g.distance).toFixed(1) + '<small>海里</small>';
        const err = document.querySelector('.nav-row b');
        if (err) err.textContent = '± ' + Math.round(g.nav.error) + ' m';
        const btn = document.querySelector('.nav-btn');
        if (btn) {
          btn.disabled = !can.ok;
          btn.textContent = can.ok ? '测 星 · 六分仪' : can.why;
        }
      }
    },

    // ——— 事件 ———
    showEvent: function (def, g, data) {
      const wrap = document.getElementById('modal-wrap');
      document.getElementById('modal-kicker').textContent = def.landmark ? '地标 · 海上发现' : '海上事件';
      document.getElementById('modal-title').textContent = def.title;
      const text = typeof def.text === 'function' ? def.text(g, data) : def.text;
      document.getElementById('modal-text').textContent = text;

      let html = '';
      for (let i = 0; i < def.choices.length; i++) {
        const ch = def.choices[i];
        const ok = ch.req ? ch.req(g) : true;
        html += '<button class="choice" ' + (ok ? '' : 'disabled') + ' onclick="G.UI.choose(' + i + ')">' +
          '<span class="choice-label">' + ch.label + '</span>' +
          (ch.hint ? '<span class="choice-hint">' + ch.hint + (ok ? '' : '（条件不足）') + '</span>' : '') +
          '</button>';
      }
      document.getElementById('modal-choices').innerHTML = html;
      wrap.classList.remove('hidden');
      g.modal = true;
      g.paused = true;
    },

    choose: function (i) {
      if (!this.g) return;
      G.Events.choose(i, this.g);
    },

    showResult: function (text) {
      document.getElementById('modal-kicker').textContent = '结果';
      document.getElementById('modal-text').textContent = text;
      document.getElementById('modal-choices').innerHTML =
        '<button class="continue-btn" onclick="G.UI.finishEvent()">继 续</button>';
      document.getElementById('modal-wrap').classList.remove('hidden');
    },

    finishEvent: function () {
      this.stopSextant();
      G.Events.finish(this.g);
    },

    closeEvent: function (g) {
      this.hideModal();
      if (g) {
        g.modal = false;
        if (!g.over) g.paused = false;
      }
    },

    hideModal: function () {
      document.getElementById('modal-wrap').classList.add('hidden');
      this.stopSextant();
    },

    // ——— 六分仪 ———
    openSextant: function () {
      const g = this.g;
      const can = G.Nav.canFix(g);
      if (!can.ok) { this.toast(can.why, 'bad'); return; }
      const wrap = document.getElementById('modal-wrap');
      document.getElementById('modal-kicker').textContent = '航海 · 测星';
      document.getElementById('modal-title').textContent = '六分仪';
      document.getElementById('modal-text').innerHTML =
        '把星体拉到水天线，读下刻度。指针停得越靠中间，船位越准。' +
        '<div class="sextant">' +
        '<div class="sx-bar"><div class="sx-zone"></div><div class="sx-needle" id="sx-needle"></div></div>' +
        '<div class="sx-hint">星体在水天线附近移动 —— 找准时机</div>' +
        '<div class="sx-readout" id="sx-readout">读数：—</div>' +
        '</div>';
      document.getElementById('modal-choices').innerHTML =
        '<button class="continue-btn" onclick="G.UI.measureSextant()">测 定</button>';
      wrap.classList.remove('hidden');
      g.modal = true;
      g.paused = true;
      this.sx = { pos: U.rand(0.15, 0.85), dir: Math.random() < 0.5 ? -1 : 1, speed: U.rand(0.22, 0.4) };
      const self = this;
      this.sxTimer = setInterval(function () {
        if (!self.sx) return;
        self.sx.pos += self.sx.dir * self.sx.speed * 0.05;
        if (self.sx.pos > 1) { self.sx.pos = 1; self.sx.dir = -1; }
        if (self.sx.pos < 0) { self.sx.pos = 0; self.sx.dir = 1; }
        const needle = document.getElementById('sx-needle');
        if (needle) needle.style.left = (self.sx.pos * 100) + '%';
        const readout = document.getElementById('sx-readout');
        if (readout) readout.textContent = '读数：' + (30 + self.sx.pos * 30).toFixed(1) + '°';
      }, 50);
      G.Audio.play('sextant');
    },

    measureSextant: function () {
      if (!this.sx) return;
      const acc = 1 - Math.min(1, Math.abs(this.sx.pos - 0.5) * 2);
      this.stopSextant();
      const rating = acc > 0.85 ? '极准' : acc > 0.55 ? '可用' : '勉强';
      G.Nav.fix(this.g, acc);
      this.showResult('星位测定完成 —— ' + rating + '。船位误差收窄到 ±' + Math.round(this.g.nav.error) + ' 米。' +
        (acc > 0.85 ? '林墨在航海日志上画了一个很工整的叉。' : acc > 0.55 ? '海面在晃，读数勉强能用。' : '云缝太窄，这一笔记得很勉强。'));
    },

    stopSextant: function () {
      if (this.sxTimer) { clearInterval(this.sxTimer); this.sxTimer = null; }
      this.sx = null;
    },

    // ——— 结局 ———
    showGameOver: function (g, reason) {
      const titles = {
        sink: '永宁号沉没了',
        capsize: '船翻了',
        mutiny: '船员弃船',
        dead: '全船无人'
      };
      const texts = {
        sink: '水从破洞涌进来，先漫过脚踝，再漫过膝盖。最后船身向右一沉，海面合拢，什么也没留下。',
        capsize: '横倾越来越大，甲板上的东西一起滑进海里。船翻过去的时候，锅炉还在响。',
        mutiny: '他们把救生艇放下去，没有叫你。你站在空甲板上，看着船一点点被海接管。',
        dead: '最后一个人也倒下了。船还在烧着煤，朝着没有人的方向继续走。'
      };
      document.getElementById('modal-kicker').textContent = '航行结束';
      document.getElementById('modal-title').textContent = titles[reason] || '航行结束';
      document.getElementById('modal-text').innerHTML =
        (texts[reason] || '') +
        '<div class="gameover-stats">' +
        '<div><span>航程</span><b>' + G.Nav.nm(g.distance).toFixed(1) + ' 海里</b></div>' +
        '<div><span>航行时间</span><b>' + fmtDur(g.time) + '</b></div>' +
        '<div><span>生还船员</span><b>' + G.Crew.countAlive(g.crew) + ' / 8</b></div>' +
        '<div><span>发现地标</span><b>' + g.nav.discoveries.length + '</b></div>' +
        '<div><span>六分仪</span><b>' + g.nav.fixes + ' 次</b></div>' +
        '<div><span>船体补丁</span><b>' + g.ship.marks.filter(function (m) { return m.type === 'patch'; }).length + '</b></div>' +
        '</div>';
      document.getElementById('modal-choices').innerHTML =
        '<button class="choice" onclick="G.Game.startNew()"><span class="choice-label">重新起航</span><span class="choice-hint">换一片海，换一场风</span></button>' +
        '<button class="choice" onclick="G.Game.toTitle()"><span class="choice-label">回到标题</span><span class="choice-hint">保存这次航行的成绩</span></button>';
      document.getElementById('modal-wrap').classList.remove('hidden');
      g.modal = true;
      g.paused = true;
      g.over = true;
      G.Audio.play('bell');
    },

    toast: function (msg, type) {
      const box = document.getElementById('toasts');
      if (!box) return;
      const el = document.createElement('div');
      el.className = 'toast ' + (type || 'info');
      el.textContent = msg;
      box.appendChild(el);
      while (box.children.length > 4) box.removeChild(box.firstChild);
      setTimeout(function () {
        el.classList.add('out');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 700);
      }, 3800);
    }
  });

  function barClass(v) {
    if (v < 30) return 'low';
    if (v < 60) return 'mid';
    return '';
  }

  function setBar(barId, valId, pct, text, forceCls) {
    const bar = document.getElementById(barId);
    const val = document.getElementById(valId);
    if (bar) {
      bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
      bar.className = forceCls === undefined ? barClass(pct) : forceCls;
    }
    if (val) val.textContent = text;
  }

  function tempClass(t) {
    if (t > 114) return 'low';
    if (t > 100) return 'mid';
    return '';
  }

  function setStore(key, pct, num) {
    const fill = document.getElementById('s-' + key);
    const v = document.getElementById('v-' + key);
    if (fill) {
      fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
      fill.className = pct < 20 ? 'low' : pct < 45 ? 'mid' : '';
    }
    if (v) v.textContent = num;
  }

  function line(label, value, max, color, note) {
    const pct = Math.max(0, Math.min(100, value / max * 100));
    return '<div class="store-line"><label>' + label + '</label><div class="sbar"><i style="width:' + pct + '%;background:' + color + '"></i></div>' +
      '<b>' + Math.round(value) + '</b><small>' + note + '</small></div>';
  }

  function sectionNote(sec) {
    const parts = [];
    if (sec.integrity < 35) parts.push('结构濒临失效，撞一下就会裂开。');
    else if (sec.integrity < 70) parts.push('肋骨变形，需要木料与铁件加固。');
    else parts.push('结构尚可。');
    if (sec.water > 0.2) parts.push('舱内积水 ' + sec.water.toFixed(1) + ' m³，船正在变重。');
    if (sec.breaches.some(function (b) { return !b.sealed; })) parts.push('有未封堵的破洞，必须先堵漏再排水。');
    else if (sec.water > 0.2) parts.push('破洞已封死，可以集中排水。');
    return parts.join('');
  }

  function worstSection(g) {
    let worst = g.ship.sections[4];
    for (let i = 0; i < g.ship.sections.length; i++) {
      const s = g.ship.sections[i];
      const score = s.water * 2 + (100 - s.integrity) + (s.breaches.length ? 20 : 0);
      const wscore = worst.water * 2 + (100 - worst.integrity) + (worst.breaches.length ? 20 : 0);
      if (score > wscore) worst = s;
    }
    return worst;
  }

  function wearLine(label, pct) {
    const good = 100 - pct;
    return '<div class="wear-line"><span>' + label + '</span>' +
      '<div class="mbar"><i class="' + barClass(good) + '" style="width:' + pct + '%"></i></div>' +
      '<b>' + pct + '%</b></div>';
  }

  function memoryBar(g) {
    const marks = g.ship.marks;
    const shot = marks.filter(function (m) { return m.type === 'shot'; }).length;
    const hole = marks.filter(function (m) { return m.type === 'hole'; }).length;
    const patch = marks.filter(function (m) { return m.type === 'patch'; }).length;
    const graffiti = marks.filter(function (m) { return m.type === 'graffiti'; }).length;
    if (!marks.length) return '<div class="ship-memory empty">船体还很干净，没有留下任何痕迹。</div>';
    let out = '<div class="ship-memory"><span class="sm-title">船体记忆</span>';
    if (shot) out += '<b>炮痕 ' + shot + '</b>';
    if (hole) out += '<b>破口 ' + hole + '</b>';
    if (patch) out += '<b>补丁 ' + patch + '</b>';
    if (graffiti) out += '<b>刻痕 ' + graffiti + '</b>';
    out += '</div>';
    return out;
  }

  function fmtDur(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ' 分 ' + s + ' 秒';
  }
})();
