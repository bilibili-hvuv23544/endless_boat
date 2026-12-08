/* 无尽的开船 — PWA 安装与 Service Worker */
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  const PWA = (G.PWA = {
    deferred: null,
    installed: false,

    init: function () {
      const self = this;
      if (window.__NO_PWA) { this.showButtons(false); return; }
      if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
        navigator.serviceWorker.register('sw.js').catch(function (e) {
          if (window.console) console.warn('SW register failed', e);
        });
      }
      window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        self.deferred = e;
        self.showButtons(true);
      });
      window.addEventListener('appinstalled', function () {
        self.installed = true;
        self.deferred = null;
        self.showButtons(false);
        if (G.UI) G.UI.toast('已安装到桌面。下次可以从图标直接出海。', 'good');
      });
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
        self.installed = true;
        self.showButtons(false);
      } else if (location.protocol === 'http:' || location.protocol === 'https:') {
        // 即使浏览器暂未给出 beforeinstallprompt，也保留入口并提示手动安装。
        const b = document.getElementById('btn-install-title');
        if (b) b.classList.remove('hidden');
      }
    },

    showButtons: function (show) {
      const a = document.getElementById('btn-install');
      const b = document.getElementById('btn-install-title');
      if (a) a.classList.toggle('hidden', !show);
      if (b) b.classList.toggle('hidden', !show);
    },

    promptInstall: function () {
      const self = this;
      if (this.deferred) {
        this.deferred.prompt();
        this.deferred.userChoice.then(function (res) {
          if (res && res.outcome === 'accepted') self.showButtons(false);
          self.deferred = null;
        });
        return;
      }
      if (this.installed || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)) {
        if (G.UI) G.UI.toast('已经在独立窗口里运行了。', 'info');
        return;
      }
      if (location.protocol === 'file:') {
        if (G.UI) G.UI.toast('PWA 需要从本地服务器打开：python3 start_server.py，然后访问 http://localhost:8000。', 'bad');
        return;
      }
      if (G.UI) {
        G.UI.toast('在浏览器菜单里选择「安装应用」或「添加到主屏幕」。Chrome 需要 HTTPS 或 localhost。', 'info');
      }
    }
  });
})();
