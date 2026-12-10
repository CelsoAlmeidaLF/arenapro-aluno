// @ts-nocheck
/**
 * ArenaPro AuthGate — Login Usuário/Senha + Tela de PIN Dedicada (sem teclado do celular)
 * + Cofre Local AES-256-GCM
 */
(function (global) {
  'use strict';

  var EYE_OPEN = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
  var LOCK_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  var BIO_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>';
  var BACK_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/></svg>';

  var sessionCreds = null;
  var draftLogin = null;
  var optsRef = null;
  var keyHandler = null;
  var SESS_KEY = 'arenapro_aluno_session';

  function saveSession(creds) {
    sessionCreds = creds;
    try {
      sessionStorage.setItem(SESS_KEY, JSON.stringify({ creds: creds, lastActivity: Date.now() }));
    } catch (e) {}
    resetIdleTimer();
  }
  function clearSession() {
    sessionCreds = null;
    clearTimeout(idleTimer);
    try { sessionStorage.removeItem(SESS_KEY); } catch (e) {}
  }
  function loadSession() {
    try {
      var raw = sessionStorage.getItem(SESS_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.creds) return null;
      var m = getAutoLockMinutes();
      if (m > 0 && data.lastActivity && (Date.now() - data.lastActivity) > m * 60000) {
        clearSession();
        return null;
      }
      return data.creds;
    } catch (e) { return null; }
  }

  function ensureStyles() {
    if (document.getElementById('apAuthGateCss')) return;
    var s = document.createElement('style');
    s.id = 'apAuthGateCss';
    s.textContent = [
      '.ap-gate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:max(20px,env(safe-area-inset-top)) 20px max(20px,env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 18%,color-mix(in srgb,var(--brand,#0F6B3B) 14%,transparent),transparent 62%),var(--bg,#0E1210);backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%);overflow-y:auto}',
      '.ap-gate[hidden]{display:none}',
      '.ap-gate-card{width:100%;max-width:360px;background:color-mix(in srgb,var(--surface,#171D1A) 88%,transparent);backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%);border:1px solid color-mix(in srgb,var(--border,#2C3733) 85%,transparent);border-radius:28px;padding:28px 22px 24px;box-shadow:0 24px 60px rgba(0,0,0,.22);display:flex;flex-direction:column;gap:16px}',
      '.ap-gate-card.pin-mode{align-items:center;text-align:center}',
      '.ap-gate-head{display:flex;align-items:center;gap:12px}',
      '.ap-gate-card.pin-mode .ap-gate-head{flex-direction:column;gap:10px;text-align:center}',
      '.ap-gate-ic{width:54px;height:54px;border-radius:18px;background:linear-gradient(145deg,color-mix(in srgb,var(--brand,#0F6B3B) 22%,transparent),color-mix(in srgb,var(--brand,#0F6B3B) 8%,transparent));border:1px solid color-mix(in srgb,var(--brand,#0F6B3B) 32%,transparent);color:var(--brand,#6FCF97);display:grid;place-items:center;flex:none;box-shadow:0 8px 24px color-mix(in srgb,var(--brand,#0F6B3B) 18%,transparent)}',
      '.ap-gate-head h2{margin:0;font-size:19px;font-weight:700;letter-spacing:-.01em;color:var(--text)}',
      '.ap-gate-head p{margin:4px 0 0;font-size:13px;color:var(--text-2);line-height:1.4}',
      '.ap-pw-wrap{position:relative;display:flex;align-items:center}',
      '.ap-pw-wrap input{width:100%;padding-right:44px}',
      '.ap-pw-eye{position:absolute;right:6px;width:34px;height:34px;border:0;border-radius:8px;background:transparent;color:var(--text-2);display:grid;place-items:center;cursor:pointer}',
      '.ap-gate-err{color:#E08585;font-size:12.5px;font-weight:600;min-height:18px;text-align:center}',
      '.ap-gate-hint{font-size:12px;color:var(--text-2);background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:10px 12px;line-height:1.45}',
      '.ap-gate-link{background:none;border:0;color:var(--brand);font:600 13px/1.2 inherit;cursor:pointer;padding:8px 12px;border-radius:10px;text-align:center;transition:background .15s}',
      '.ap-gate-link:active{background:color-mix(in srgb,var(--brand) 12%,transparent)}',
      '.ap-pin-dots{display:flex;justify-content:center;gap:14px;padding:6px 0 2px}',
      '.ap-pin-dots.shake{animation:apShake .36s cubic-bezier(.36,.07,.19,.97)}',
      '@keyframes apShake{15%,85%{transform:translateX(-4px)}30%,70%{transform:translateX(6px)}45%,55%{transform:translateX(-6px)}}',
      '.ap-pin-dot{width:14px;height:14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--text-2) 45%,transparent);background:transparent;transition:transform .14s cubic-bezier(.34,1.56,.64,1),background .14s,border-color .14s,box-shadow .14s}',
      '.ap-pin-dot.on{background:var(--brand);border-color:var(--brand);transform:scale(1.22);box-shadow:0 0 12px color-mix(in srgb,var(--brand) 48%,transparent)}',
      '.ap-pin-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;max-width:276px;margin:4px auto 0;width:100%}',
      '.ap-pin-key{height:64px;border-radius:20px;border:1px solid color-mix(in srgb,var(--border) 90%,transparent);background:color-mix(in srgb,var(--bg) 78%,var(--surface));color:var(--text);font:600 24px/1 var(--mono,monospace);font-variant-numeric:tabular-nums;display:grid;place-items:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;box-shadow:0 2px 8px rgba(0,0,0,.06);transition:transform .08s,background .12s,border-color .12s}',
      '.ap-pin-key:active{transform:scale(.92);background:color-mix(in srgb,var(--brand) 20%,var(--bg));border-color:var(--brand)}',
      '.ap-pin-key.fn{background:transparent;border-color:transparent;box-shadow:none;color:var(--text-2)}',
      '.ap-pin-key.bio{color:var(--brand);background:color-mix(in srgb,var(--brand) 12%,transparent);border-color:color-mix(in srgb,var(--brand) 28%,transparent)}'
    ].join('');
    document.head.appendChild(s);
  }

  function clearKeyHandler() {
    if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
  }

  function pwField(id, label, placeholder, extraAttrs) {
    return '<label class="field" style="display:flex;flex-direction:column;gap:6px">' +
      '<span class="lbl">' + label + '</span>' +
      '<div class="ap-pw-wrap">' +
      '<input class="inp" id="' + id + '" type="password" placeholder="' + placeholder + '" ' + (extraAttrs || '') + ' required>' +
      '<button type="button" class="ap-pw-eye" data-eye="' + id + '" aria-label="Mostrar ou ocultar">' + EYE_OPEN + '</button>' +
      '</div></label>';
  }

  function renderPinPad(el, cfg) {
    var digits = '';
    var hasBio = !!cfg.showBio;
    el.innerHTML =
      '<div class="ap-gate-card pin-mode">' +
        '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>' + cfg.title + '</h2><p>' + cfg.sub + '</p></div></div>' +
        '<div class="ap-pin-dots" id="apPinDots">' + [0,1,2,3,4,5].map(function () { return '<span class="ap-pin-dot"></span>'; }).join('') + '</div>' +
        '<div class="ap-gate-err" id="apGateErr"></div>' +
        '<div class="ap-pin-pad">' +
          ['1','2','3','4','5','6','7','8','9'].map(function (d) { return '<button type="button" class="ap-pin-key" data-digit="' + d + '">' + d + '</button>'; }).join('') +
          (hasBio ? '<button type="button" class="ap-pin-key fn bio" id="apBioBtn" aria-label="Desbloquear com Biometria">' + BIO_IC + '</button>' : '<span></span>') +
          '<button type="button" class="ap-pin-key" data-digit="0">0</button>' +
          '<button type="button" class="ap-pin-key fn" id="apPinBack" aria-label="Apagar">' + BACK_IC + '</button>' +
        '</div>' +
        (cfg.linkText ? '<button type="button" class="ap-gate-link" id="apPinLink">' + cfg.linkText + '</button>' : '') +
      '</div>';

    var dots = el.querySelectorAll('.ap-pin-dot');
    var err = document.getElementById('apGateErr');
    function syncDots() { dots.forEach(function (d, i) { d.classList.toggle('on', i < digits.length); }); }

    async function pushDigit(d) {
      if (digits.length >= 6) return;
      err.textContent = '';
      digits += d;
      syncDots();
      if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
      if (digits.length === 6) {
        var code = digits;
        try { await cfg.onComplete(code); } catch (e) {
          digits = ''; syncDots();
          var dotsWrap = document.getElementById('apPinDots');
          if (dotsWrap) { dotsWrap.classList.remove('shake'); void dotsWrap.offsetWidth; dotsWrap.classList.add('shake'); }
          err.textContent = e.message || 'PIN incorreto.';
          if (navigator.vibrate) try { navigator.vibrate([40, 40, 40]); } catch (x) {}
        }
      }
    }
    function popDigit() { if (!digits.length) return; digits = digits.slice(0, -1); syncDots(); }

    el.querySelectorAll('[data-digit]').forEach(function (b) { b.onclick = function () { pushDigit(b.dataset.digit); }; });
    document.getElementById('apPinBack').onclick = popDigit;
    if (cfg.onLink && document.getElementById('apPinLink')) document.getElementById('apPinLink').onclick = cfg.onLink;
    if (hasBio && cfg.onBio && document.getElementById('apBioBtn')) {
      document.getElementById('apBioBtn').onclick = function () {
        err.textContent = '';
        cfg.onBio().catch(function (e) { err.textContent = e.message || 'Falha na biometria.'; });
      };
    }

    clearKeyHandler();
    keyHandler = function (ev) {
      if (el.hidden) return;
      if (/^\d$/.test(ev.key)) { ev.preventDefault(); pushDigit(ev.key); }
      else if (ev.key === 'Backspace') { ev.preventDefault(); popDigit(); }
    };
    document.addEventListener('keydown', keyHandler);
  }

  function mount(mode) {
    ensureStyles();
    clearKeyHandler();
    var el = document.getElementById('apAuthGate');
    if (!el) {
      el = document.createElement('div');
      el.id = 'apAuthGate';
      el.className = 'ap-gate';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      document.body.appendChild(el);
    }
    el.hidden = false;
    var title = (optsRef && optsRef.title) || 'ArenaPro';
    var demoHint = (optsRef && optsRef.demoHint) || '';

    if (mode === 'pin') {
      var hasBio = !!(global.AndroidBiometric && global.AndroidBiometric.isAvailable() && global.APSecurity2FA && global.APSecurity2FA.isBiometricEnabled());
      renderPinPad(el, {
        title: 'PIN — ' + title,
        sub: 'Toque nos números para liberar o acesso.',
        showBio: hasBio,
        linkText: 'Usar usuário e senha (redefinir PIN)',
        onLink: function () { global.APVault.clearVault(); mount('login'); },
        onBio: async function () {
          var res = await global.APSecurity2FA.verifyBiometric();
          clearKeyHandler();
          saveSession(res);
          el.hidden = true;
          if (optsRef && optsRef.onUnlock) optsRef.onUnlock(res);
        },
        onComplete: async function (pin) {
          var creds = await global.APVault.open(pin);
          clearKeyHandler();
          saveSession(creds);
          el.hidden = true;
          if (optsRef && optsRef.onUnlock) optsRef.onUnlock(creds);
        }
      });
    } else if (mode === 'create-pin') {
      renderPinPad(el, {
        title: 'Criar PIN de Acesso',
        sub: 'Escolha 6 números para proteger sua conta neste aparelho.',
        linkText: 'Voltar ao login',
        onLink: function () { mount('login'); },
        onComplete: async function (pin) {
          var creds = { user: draftLogin.user, pass: draftLogin.pass, at: new Date().toISOString() };
          await global.APVault.seal(pin, creds);
          draftLogin = null;
          clearKeyHandler();
          saveSession(creds);
          el.hidden = true;
          if (optsRef && optsRef.onUnlock) optsRef.onUnlock(creds);
        }
      });
    } else {
      el.innerHTML =
        '<form class="ap-gate-card" id="apLoginForm" autocomplete="off">' +
          '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>Entrar no ' + title + '</h2><p>Entre com sua matrícula e senha para continuar.</p></div></div>' +
          '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">Usuário / Matrícula</span><input class="inp" id="apUserInput" type="text" placeholder="AP-1042" autocomplete="username" required></label>' +
          pwField('apPassInput', 'Senha', 'Sua senha', 'autocomplete="current-password"') +
          (demoHint ? '<div class="ap-gate-hint">' + demoHint + '</div>' : '') +
          '<div class="ap-gate-err" id="apGateErr"></div>' +
          '<button type="submit" class="btn pri btn-block">Continuar para criar PIN</button>' +
        '</form>';
      el.querySelectorAll('[data-eye]').forEach(function (btn) {
        btn.onclick = function () {
          var inp = document.getElementById(btn.dataset.eye);
          if (!inp) return;
          var show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          btn.innerHTML = show ? EYE_OFF : EYE_OPEN;
        };
      });
      document.getElementById('apLoginForm').onsubmit = async function (ev) {
        ev.preventDefault();
        var err = document.getElementById('apGateErr');
        err.textContent = '';
        var user = document.getElementById('apUserInput').value.trim();
        var pass = document.getElementById('apPassInput').value;
        if (!user || pass.length < 4) { err.textContent = 'Informe usuário e senha (mín. 4 caracteres).'; return; }
        draftLogin = { user: user, pass: pass };
        mount('create-pin');
      };
    }
  }

  function requireAuth(opts) {
    optsRef = opts || {};
    var restored = global.APVault.hasVault() ? loadSession() : null;
    if (restored) {
      saveSession(restored);
      var el = document.getElementById('apAuthGate');
      if (el) el.hidden = true;
      if (optsRef && optsRef.onUnlock) optsRef.onUnlock(restored);
      return;
    }
    mount(global.APVault.hasVault() ? 'pin' : 'login');
  }
  function lockNow() { clearSession(); mount(global.APVault.hasVault() ? 'pin' : 'login'); }
  function logout() { clearSession(); global.APVault.clearVault(); mount('login'); }
  function currentUser() { return sessionCreds ? sessionCreds.user : null; }

  var LOCK_KEY = 'arenapro_aluno_autolock_min';
  var idleTimer = null;
  var lastTouchAt = 0;
  function getAutoLockMinutes() { try { return Number(localStorage.getItem(LOCK_KEY) || 0); } catch (e) { return 0; } }
  function resetIdleTimer() {
    clearTimeout(idleTimer);
    var m = getAutoLockMinutes();
    if (sessionCreds) {
      var now = Date.now();
      if (now - lastTouchAt > 5000) {
        lastTouchAt = now;
        try { sessionStorage.setItem(SESS_KEY, JSON.stringify({ creds: sessionCreds, lastActivity: now })); } catch (e) {}
      }
      if (m > 0) idleTimer = setTimeout(function () { lockNow(); }, m * 60000);
    }
  }
  function setAutoLockMinutes(m) {
    try { localStorage.setItem(LOCK_KEY, String(Number(m) || 0)); } catch (e) {}
    resetIdleTimer();
  }
  ['pointerdown', 'keydown', 'touchstart', 'touchmove', 'scroll', 'click', 'input'].forEach(function (ev) {
    document.addEventListener(ev, resetIdleTimer, { passive: true, capture: true });
  });

  global.APAuthGate = { requireAuth: requireAuth, lockNow: lockNow, logout: logout, currentUser: currentUser, getAutoLockMinutes: getAutoLockMinutes, setAutoLockMinutes: setAutoLockMinutes };
})(window);
