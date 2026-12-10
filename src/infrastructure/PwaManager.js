/**
 * Systekna PwaManager — Instalar PWA + Atualizar App em 1 Toque (Mobile Android/iOS & Desktop)
 */
(function (global) {
  'use strict';

  var deferredPrompt = null;

  global.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    global.dispatchEvent(new CustomEvent('stk:pwa-install-ready'));
  });

  function isStandalone() {
    return (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      global.navigator.standalone === true;
  }

  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
  }

  async function install() {
    if (isStandalone()) return { ok: true, msg: 'Aplicativo já está instalado neste aparelho.' };
    if (deferredPrompt) {
      deferredPrompt.prompt();
      var choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      return choice && choice.outcome === 'accepted'
        ? { ok: true, msg: 'Instalação iniciada!' }
        : { ok: false, msg: 'Instalação cancelada.' };
    }
    if (isIOS()) {
      return { ok: false, msg: 'No iPhone/iPad: toque em Compartilhar e escolha "Adicionar à Tela de Início".' };
    }
    return { ok: false, msg: 'Abra o menu do navegador (⋮) e toque em "Instalar app" ou "Adicionar à tela inicial".' };
  }

  async function forceUpdate() {
    try {
      if ('caches' in global) {
        var keys = await caches.keys();
        await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }
      if ('serviceWorker' in navigator) {
        var regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(function (r) { return r.unregister().catch(function () {}); }));
      }
      try { await fetch(global.location.pathname, { cache: 'reload' }); } catch (x) {}
    } catch (e) {}
    global.location.reload();
  }

  global.APPwa = {
    isStandalone: isStandalone,
    canPrompt: function () { return !!deferredPrompt; },
    install: install,
    forceUpdate: forceUpdate
  };
})(window);
