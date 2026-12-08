/* 无尽的开船 — 玩家名 / 船员名的长期 Cookie */
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const P = (G.Profile = {
    KEY: 'endless_sailing_profile_v2',
    MIRROR: 'endless_sailing_profile_v2',
    MAX_AGE: 315360000, // 10 年；部分浏览器会把 Cookie 上限截到约 400 天

    defaults: function () {
      const crew = (G.Crew && G.Crew.ROSTER ? G.Crew.ROSTER : []).map(function (r) { return r.name; });
      while (crew.length < 8) crew.push('水手' + (crew.length + 1));
      return { player: '船长', crew: crew.slice(0, 8) };
    },

    cleanName: function (name, fallback) {
      const s = String(name || '').replace(/[<>"'\r\n\t]/g, ' ').trim().slice(0, 12);
      return s || fallback;
    },

    read: function () {
      const fallback = this.defaults();
      let raw = null;
      try {
        const m = document.cookie.match(new RegExp('(?:^|; )' + this.KEY + '=([^;]*)'));
        if (m) raw = decodeURIComponent(m[1]);
      } catch (e) { raw = null; }
      if (!raw) {
        try { raw = localStorage.getItem(this.MIRROR); } catch (e) { raw = null; }
      }
      if (!raw) return fallback;
      try {
        const p = JSON.parse(raw);
        return {
          player: this.cleanName(p.player, fallback.player),
          crew: fallback.crew.map(function (n, i) {
            return P.cleanName(p.crew && p.crew[i], n);
          })
        };
      } catch (e) {
        return fallback;
      }
    },

    save: function (profile) {
      const fallback = this.defaults();
      const p = {
        player: this.cleanName(profile && profile.player, fallback.player),
        crew: fallback.crew.map(function (n, i) {
          return P.cleanName(profile && profile.crew && profile.crew[i], n);
        }),
        saved: Date.now()
      };
      const raw = JSON.stringify(p);
      try {
        document.cookie = this.KEY + '=' + encodeURIComponent(raw) +
          '; Max-Age=' + this.MAX_AGE + '; Path=/; SameSite=Lax';
      } catch (e) {}
      try { localStorage.setItem(this.MIRROR, raw); } catch (e) {}
      return p;
    },

    hasCookie: function () {
      try { return document.cookie.indexOf(this.KEY + '=') >= 0; } catch (e) { return false; }
    }
  });
})();
