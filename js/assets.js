/* 无尽的开船 — 外部 SVG 资源加载（URL / <img>，由服务器提供） */
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const A = (G.Assets = {
    base: 'assets/svg/',
    images: {},
    loading: {},
    ready: false,

    url: function (name) {
      if (window.__SVG_DATA && window.__SVG_DATA[name]) return window.__SVG_DATA[name];
      return this.base + name + '.svg';
    },

    load: function (name) {
      if (this.images[name]) return Promise.resolve(this.images[name]);
      if (this.loading[name]) return this.loading[name];
      const self = this;
      this.loading[name] = new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () {
          self.images[name] = img;
          resolve(img);
        };
        img.onerror = function () {
          if (window.console) console.warn('SVG load failed:', self.url(name));
          resolve(null);
        };
        img.src = self.url(name);
      });
      return this.loading[name];
    },

    preload: function (names) {
      const self = this;
      return Promise.all(names.map(function (n) { return self.load(n); })).then(function () {
        self.ready = true;
      });
    },

    img: function (name) {
      return this.images[name] || null;
    },

    /** 在 Canvas 中绘制一张外部 SVG；未加载时返回 false，由调用方回退到像素画。 */
    draw: function (ctx, name, x, y, w, h, alpha, anchorBottom) {
      const img = this.images[name];
      if (!img) return false;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = alpha === undefined ? 1 : alpha;
      if (anchorBottom) ctx.drawImage(img, x - w / 2, y - h, w, h);
      else ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
      ctx.restore();
      return true;
    },

    weatherIcon: function (name) {
      if (name === '晴') return 'weather-clear';
      if (name === '多云' || name === '阴') return 'weather-cloud';
      if (name === '雨') return 'weather-rain';
      if (name === '风暴') return 'weather-storm';
      if (name === '雾') return 'weather-fog';
      return 'weather-cloud';
    }
  });

  // 海图与海面上的地标使用外部 SVG 绘制；页面加载时就开始预取。
  window.addEventListener('load', function () {
    A.preload(['lighthouse', 'wreck', 'port', 'ruins', 'ghost', 'whale']);
  });
})();
