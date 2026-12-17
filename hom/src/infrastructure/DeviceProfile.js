/**
 * ArenaPro DeviceProfile — que tipo de aparelho é este: 'phone', 'tablet' ou 'desktop'.
 * Decide RECURSOS: PIN, biometria e instalar/atualizar só no celular;
 * leitor de QR da chamada no celular e no tablet.
 * O LAYOUT não usa isto: segue a largura da tela, por media query.
 * Usa o aparelho (screen, ponteiro, UA), nunca innerWidth: janela estreita no
 * computador continua sendo desktop.
 */
(function (global) {
  'use strict';

  function detect(env) {
    var ua = env.ua || '';
    if (env.uaMobile === true || /iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /Mobile/i.test(ua))) return 'phone';
    var touchOnly = !!(env.coarse && env.noHover);
    // Celular em "Site para computador": o UA muda, o ponteiro e a tela não.
    if (touchOnly && env.minScreen > 0 && env.minScreen < 600) return 'phone';
    if (/iPad|Android/i.test(ua) || (env.platform === 'MacIntel' && env.touchPoints > 1) || touchOnly) return 'tablet';
    return 'desktop';
  }

  function read() {
    var mm = function (q) { return !!(global.matchMedia && global.matchMedia(q).matches); };
    var n = global.navigator || {}, s = global.screen || {};
    return {
      ua: n.userAgent, uaMobile: n.userAgentData && n.userAgentData.mobile, platform: n.platform,
      touchPoints: n.maxTouchPoints || 0, coarse: mm('(pointer: coarse)'), noHover: mm('(hover: none)'),
      minScreen: Math.min(s.width || 0, s.height || 0)
    };
  }

  var kind = detect(read());
  if (global.document) global.document.documentElement.setAttribute('data-device', kind);

  global.APDevice = {
    detect: detect,
    kind: function () { return kind; },
    isPhone: function () { return kind === 'phone'; },
    // Chamada por QR: celular e tablet (decisão de 16/12/2026). Desktop nunca.
    canScan: function () { return kind === 'phone' || kind === 'tablet'; }
  };
})(window);
