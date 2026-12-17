/**
 * ArenaPro AuthGate — controle de acesso por tipo de aparelho.
 *  - CELULAR (Android/iOS): usuário/senha na criação, PIN de 6 dígitos (teclado próprio),
 *    biometria opcional, cofre do PIN (PBKDF2 + AES-256-GCM).
 *  - NÃO CELULAR (computador/tablet): usuário e senha locais do aparelho (mín. 8), seladas
 *    por PBKDF2 + AES-GCM em chave própria. Nunca PIN, nunca biometria.
 *  - 2FA (TOTP RFC 6238) em todos os aparelhos: teclado no celular, campo de texto no computador.
 * O tipo vem de window.APDevice (DeviceProfile.js).
 */
(function (global) {
  'use strict';

  var EYE_OPEN = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
  var LOCK_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  var BIO_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>';
  var BACK_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/></svg>';

  var CFG = {
    ID: 'aluno',
    SESS_KEY: 'arenapro_aluno_session',
    LOCK_KEY: 'arenapro_aluno_autolock_min',
    CRED_KEY: 'arenapro_aluno_devcred_v1',
    THROTTLE_KEY: 'arenapro_aluno_gate_throttle',
    USE_TOTP: false,
    LOGIN_SUB: 'Entre com sua matrícula e senha para continuar.',
    USER_LABEL: 'Matrícula (ex.: AP-1042)',
    USER_PH: 'AP-1042',
    // Dados deste app guardados no aparelho (apagados em "esqueci a senha"). Nunca por prefixo
    // amplo: Aluno e Gestão podem dividir a origem e o mesmo localStorage.
    WIPE: ['arenapro_aluno_cache', 'arenapro_aluno_id', 'arenapro_aluno_prefs', 'arenapro_aluno_bio_v2', 'arenapro_aluno_vault_v1',
           'arenapro_aluno_devcred_v1', 'arenapro_aluno_gate_throttle'],
    WIPE_PREFIX: ['arenapro_lidos_']
  };
  var MIN_PASS = 8;
  var sessionCreds = null;
  var pendingCreds = null;
  var draftLogin = null;
  var migrateUser = null;
  var optsRef = null;
  var keyHandler = null;
  var SESS_KEY = CFG.SESS_KEY;

  function isPhone() { return !!(global.APDevice && global.APDevice.isPhone && global.APDevice.isPhone()); }
  function hasCred() { try { return !!localStorage.getItem(CFG.CRED_KEY); } catch (e) { return false; } }
  function hasPinVault() { return !!(global.APVault && global.APVault.hasVault()); }
  function entryMode() {
    if (isPhone()) return hasPinVault() ? 'pin' : 'login';
    return hasCred() ? 'd-login' : (hasPinVault() ? 'd-migrate' : 'd-setup');
  }
  function hasAccess() { return isPhone() ? hasPinVault() : hasCred(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function normUser(u) { return String(u || '').trim().toLowerCase(); }
  function credSecret(user, pass) { return normUser(user) + '\u0000' + pass; }

  /* Limite de tentativas por tipo (pw, pin, totp), persistido: F5 não zera.
     5 erros seguidos travam 30 s, dobrando até 5 min. */
  var throttle = {
    read: function () { try { return JSON.parse(localStorage.getItem(CFG.THROTTLE_KEY) || '{}') || {}; } catch (e) { return {}; } },
    write: function (v) { try { localStorage.setItem(CFG.THROTTLE_KEY, JSON.stringify(v)); } catch (e) {} },
    check: function (name) {
      var t = this.read()[name] || {}, left = Math.ceil(((t.until || 0) - Date.now()) / 1000);
      if (left > 0) throw new Error('Muitas tentativas. Aguarde ' + left + ' s e tente de novo.');
    },
    fail: function (name) {
      var all = this.read(), n = ((all[name] || {}).n || 0) + 1, o = { n: n };
      if (n >= 5) o.until = Date.now() + Math.min(30 * Math.pow(2, n - 5), 300) * 1000;
      all[name] = o;
      this.write(all);
    },
    ok: function (name) {
      var all = this.read();
      delete all[name];
      this.write(all);
    }
  };

  function wipeLocalData() {
    try {
      CFG.WIPE.forEach(function (k) { localStorage.removeItem(k); });
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      keys.forEach(function (k) {
        if (CFG.WIPE_PREFIX.some(function (p) { return k && k.indexOf(p) === 0; })) localStorage.removeItem(k);
      });
    } catch (e) {}
    try { sessionStorage.removeItem(SESS_KEY); } catch (e) {}
  }

  // A sessão guarda só quem é (user) e como entrou. A senha nunca vai para o sessionStorage.
  function safeCreds(c) { return c && c.user ? { user: String(c.user), via: c.via || 'session' } : null; }
  function saveSession(creds) {
    sessionCreds = safeCreds(creds);
    if (!sessionCreds) return;
    try {
      sessionStorage.setItem(SESS_KEY, JSON.stringify({ creds: sessionCreds, lastActivity: Date.now() }));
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
      return safeCreds(data.creds);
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
      '.ap-gate-err{color:var(--down,#E08585);font-size:12.5px;font-weight:600;min-height:18px;text-align:center}',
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
      '.ap-gate-card.desk{max-width:460px;padding:36px 36px 30px;border-radius:20px;gap:18px}',
      '.ap-gate-card.desk .ap-gate-head h2{font-size:22px}',
      '.ap-gate-card.desk .inp{min-height:44px}',
      '.ap-gate-card.desk .btn{min-height:46px}',
      '.ap-gate .inp:focus-visible,.ap-gate button:focus-visible{outline:2px solid var(--brand,#6FCF97);outline-offset:2px}',
      '.ap-gate-note{font-size:12.5px;color:var(--text-2);line-height:1.5;margin:0}',
      '.ap-gate-actions{display:flex;flex-direction:column;gap:6px}',
      '.ap-gate-card.desk .ap-gate-link{align-self:center}',
      '.ap-gate-danger{background:var(--down,#E08585);color:#1a0d0d;border:0;border-radius:12px;min-height:46px;font:700 14px/1 inherit;cursor:pointer;padding:0 16px}',
      '.ap-gate-danger:disabled{opacity:.45;cursor:not-allowed}',
      '.ap-pin-key.bio{color:var(--brand);background:color-mix(in srgb,var(--brand) 12%,transparent);border-color:color-mix(in srgb,var(--brand) 28%,transparent)}',
      '@media(max-height:480px){.ap-gate{align-items:start;overflow:auto}.ap-gate-card.pin-mode{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:20px;row-gap:6px;max-width:640px;padding:14px 20px;align-content:center;margin:auto}.ap-gate-card.pin-mode>.ap-pin-pad{grid-column:2;grid-row:1/span 6;margin:0;max-width:none;gap:8px}.ap-gate-card.pin-mode>:not(.ap-pin-pad){grid-column:1}.ap-gate-card.pin-mode .ap-pin-key{height:48px;border-radius:14px;font-size:20px}.ap-gate-card.pin-mode .ap-gate-head{gap:6px}}'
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
      '<button type="button" class="ap-pw-eye" data-eye="' + id + '" aria-label="Mostrar" aria-pressed="false">' + EYE_OPEN + '</button>' +
      '</div></label>';
  }

  function renderPinPad(el, cfg) {
    var digits = '';
    var hasBio = !!cfg.showBio;
    el.innerHTML =
      '<div class="ap-gate-card pin-mode">' +
      '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>' + cfg.title + '</h2><p>' + cfg.sub + '</p></div></div>' +
      '<div class="ap-pin-dots" id="apPinDots">' + [0, 1, 2, 3, 4, 5].map(function () { return '<span class="ap-pin-dot"></span>'; }).join('') + '</div>' +
      '<div class="ap-gate-err" id="apGateErr"></div>' +
      '<div class="ap-pin-pad">' +
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(function (d) { return '<button type="button" class="ap-pin-key" data-digit="' + d + '">' + d + '</button>'; }).join('') +
      (hasBio ? '<button type="button" class="ap-pin-key fn bio" id="apBioBtn" aria-label="Desbloquear com Biometria">' + BIO_IC + '</button>' : '<span></span>') +
      '<button type="button" class="ap-pin-key" data-digit="0">0</button>' +
      '<button type="button" class="ap-pin-key fn" id="apPinBack" aria-label="Apagar">' + BACK_IC + '</button>' +
      '</div>' +
      (cfg.linkText ? '<button type="button" class="ap-gate-link" id="apPinLink">' + cfg.linkText + '</button>' : '') +
      '</div>';

    var dots = el.querySelectorAll('.ap-pin-dot');
    var err = document.getElementById('apGateErr');

    function syncDots() {
      dots.forEach(function (d, i) { d.classList.toggle('on', i < digits.length); });
    }

    async function pushDigit(d) {
      if (digits.length >= 6) return;
      err.textContent = '';
      digits += d;
      syncDots();
      if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) { }
      if (digits.length === 6) {
        var code = digits;
        try {
          await cfg.onComplete(code);
        } catch (e) {
          digits = '';
          syncDots();
          var dotsWrap = document.getElementById('apPinDots');
          if (dotsWrap) { dotsWrap.classList.remove('shake'); void dotsWrap.offsetWidth; dotsWrap.classList.add('shake'); }
          err.textContent = e.message || 'PIN incorreto.';
          if (navigator.vibrate) try { navigator.vibrate([40, 40, 40]); } catch (x) { }
        }
      }
    }

    function popDigit() {
      if (!digits.length) return;
      digits = digits.slice(0, -1);
      syncDots();
    }

    el.querySelectorAll('[data-digit]').forEach(function (b) {
      b.onclick = function () { pushDigit(b.dataset.digit); };
    });
    document.getElementById('apPinBack').onclick = popDigit;
    if (cfg.onLink && document.getElementById('apPinLink')) {
      document.getElementById('apPinLink').onclick = cfg.onLink;
    }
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

  function bindEyes(root) {
    root.querySelectorAll('[data-eye]').forEach(function (btn) {
      btn.onclick = function () {
        var inp = document.getElementById(btn.dataset.eye);
        if (!inp) return;
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.innerHTML = show ? EYE_OFF : EYE_OPEN;
        btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        btn.setAttribute('aria-label', show ? 'Ocultar' : 'Mostrar');
      };
    });
  }

  function trapTab(el) {
    clearKeyHandler();
    keyHandler = function (ev) {
      if (el.hidden || ev.key !== 'Tab') return;
      var f = [].filter.call(el.querySelectorAll('input,button,a[href]'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1], cur = document.activeElement;
      if (!el.contains(cur)) { ev.preventDefault(); first.focus(); }
      else if (ev.shiftKey && cur === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && cur === last) { ev.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keyHandler);
  }

  function resolveHint(h) {
    if (h && typeof h === 'object') return (isPhone() ? h.phone : h.desktop) || '';
    return h || '';
  }

  function mount(mode) {
    ensureStyles();
    clearKeyHandler();
    // Guarda de aparelho: PIN/biometria nunca aparecem fora do celular, mesmo se pedirem direto.
    if (isPhone()) { if (/^d-/.test(mode)) mode = entryMode(); }
    else if (mode === 'totp') mode = 'd-totp';
    else if (/^(pin|create-pin|login)$/.test(mode)) mode = entryMode();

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
    el.setAttribute('aria-label', title);
    var demoHint = resolveHint(optsRef && optsRef.demoHint);

    function completeUnlock(creds) {
      clearKeyHandler();
      saveSession(creds);
      el.hidden = true;
      if (optsRef && optsRef.onUnlock) optsRef.onUnlock(creds);
    }

    function finishUnlock(creds) {
      if (CFG.USE_TOTP && global.APSecurity2FA && global.APSecurity2FA.is2FAEnabled()) {
        pendingCreds = creds;
        mount('totp');
        return;
      }
      completeUnlock(creds);
    }

    // ---------- helpers de tela de computador ----------
    function head(h, p) {
      return '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>' + h + '</h2><p>' + p + '</p></div></div>';
    }
    function userField(value, extra) {
      return '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">' + CFG.USER_LABEL + '</span>' +
        '<input class="inp" id="apUserInput" type="text" placeholder="' + CFG.USER_PH + '" autocomplete="username" maxlength="120" ' +
        (value ? 'value="' + esc(value) + '" ' : '') + (extra || '') + ' required></label>';
    }
    function deskForm(id, inner) {
      el.innerHTML = '<form class="ap-gate-card desk" id="' + id + '" novalidate>' + inner + '</form>';
      bindEyes(el);
      trapTab(el);
      setTimeout(function () { var f = el.querySelector('[data-autofocus]'); if (f) f.focus(); }, 0);
      return document.getElementById(id);
    }
    function errBox() { return '<div class="ap-gate-err" id="apGateErr" role="alert" aria-live="polite"></div>'; }
    function setErr(m) { var e = document.getElementById('apGateErr'); if (e) e.textContent = m || ''; }
    function busy(form, on) { var b = form.querySelector('button[type=submit]'); if (b) b.disabled = !!on; }
    function passRules(pass, confirm) {
      if (pass.length < MIN_PASS) return 'A senha precisa ter pelo menos ' + MIN_PASS + ' caracteres.';
      if (pass !== confirm) return 'A confirmação não confere com a senha.';
      return '';
    }
    function pwCreateFields() {
      return pwField('apPassInput', 'Senha (mín. ' + MIN_PASS + ' caracteres)', 'Crie uma senha', 'autocomplete="new-password" minlength="' + MIN_PASS + '"') +
        pwField('apPassConfirm', 'Confirmar senha', 'Repita a senha', 'autocomplete="new-password" minlength="' + MIN_PASS + '"');
    }
    var SCOPE_NOTE = 'A senha vale só neste aparelho: ela não é enviada a ninguém e não dá para recuperá-la depois.';

    // ---------- TOTP (celular: teclado numérico próprio; computador: campo de texto) ----------
    if (mode === 'totp') {
      renderPinPad(el, {
        title: 'Verificação em 2 Etapas',
        sub: 'Digite o código de 6 dígitos do seu aplicativo autenticador.',
        showBio: false,
        linkText: 'Voltar ao PIN',
        onLink: function () { pendingCreds = null; mount('pin'); },
        onComplete: async function (code) {
          throttle.check('totp');
          var cfg2 = global.APSecurity2FA.get2FA();
          var ok = cfg2 && await global.APSecurity2FA.verifyTotp(cfg2.secret, code, 1);
          if (!ok) { throttle.fail('totp'); throw new Error('Código 2FA inválido ou expirado.'); }
          throttle.ok('totp');
          var unlocked = pendingCreds;
          pendingCreds = null;
          completeUnlock(unlocked);
        }
      });
    } else if (mode === 'd-totp') {
      var tf = deskForm('apTotpForm',
        head('Verificação em 2 etapas', 'Digite o código de 6 dígitos do seu aplicativo autenticador.') +
        '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">Código de 6 dígitos</span>' +
        '<input class="inp" id="apTotpInput" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" data-autofocus required style="font-family:var(--mono,monospace);letter-spacing:.3em;text-align:center"></label>' +
        errBox() +
        '<div class="ap-gate-actions"><button type="submit" class="btn pri btn-block">Verificar</button>' +
        '<button type="button" class="ap-gate-link" id="apTotpBack">Voltar ao login</button></div>');
      var ti = document.getElementById('apTotpInput');
      ti.oninput = function () { ti.value = ti.value.replace(/\D/g, '').slice(0, 6); };
      document.getElementById('apTotpBack').onclick = function () { pendingCreds = null; mount('d-login'); };
      tf.onsubmit = async function (ev) {
        ev.preventDefault();
        setErr('');
        var code = ti.value;
        if (!/^\d{6}$/.test(code)) { setErr('Digite os 6 dígitos do código.'); return; }
        try { throttle.check('totp'); } catch (e) { setErr(e.message); return; }
        busy(tf, true);
        var ok = false;
        try {
          var cfg2 = global.APSecurity2FA.get2FA();
          ok = !!(cfg2 && await global.APSecurity2FA.verifyTotp(cfg2.secret, code, 1));
        } catch (e) { ok = false; }
        busy(tf, false);
        if (!ok || !pendingCreds) { throttle.fail('totp'); ti.value = ''; setErr('Código 2FA inválido ou expirado.'); ti.focus(); return; }
        throttle.ok('totp');
        var unlocked = pendingCreds;
        pendingCreds = null;
        completeUnlock(unlocked);
      };

    // ---------- CELULAR: PIN, criar PIN, login (como antes) ----------
    } else if (mode === 'pin') {
      var hasBio = !!(global.APSecurity2FA && global.APSecurity2FA.isBiometricEnabled());
      renderPinPad(el, {
        title: 'PIN — ' + title,
        sub: 'Toque nos números para liberar o acesso.',
        showBio: hasBio,
        linkText: 'Usar usuário e senha (redefinir PIN)',
        onLink: function () { global.APVault.clearVault(); mount('login'); },
        onBio: async function () {
          var res = await global.APSecurity2FA.verifyBiometric();
          finishUnlock(res);
        },
        onComplete: async function (pin) {
          var creds = await global.APVault.open(pin);
          finishUnlock(creds);
        }
      });
    } else if (mode === 'create-pin') {
      renderPinPad(el, {
        title: 'Criar PIN de Acesso',
        sub: 'Escolha 6 números para proteger sua conta neste aparelho.',
        showBio: false,
        linkText: 'Voltar ao login',
        onLink: function () { mount('login'); },
        onComplete: async function (pin) {
          var creds = { user: draftLogin.user, pass: draftLogin.pass, at: new Date().toISOString() };
          await global.APVault.seal(pin, creds);
          draftLogin = null;
          completeUnlock(creds);
        }
      });
    } else if (mode === 'login') {
      el.innerHTML =
        '<form class="ap-gate-card" id="apLoginForm" autocomplete="off">' +
          '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>Entrar no ' + esc(title) + '</h2><p>' + CFG.LOGIN_SUB + '</p></div></div>' +
          '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">' + CFG.USER_LABEL + '</span><input class="inp" id="apUserInput" type="text" placeholder="' + CFG.USER_PH + '" autocomplete="username" required></label>' +
          pwField('apPassInput', 'Senha', 'Sua senha', 'autocomplete="current-password"') +
          (demoHint ? '<div class="ap-gate-hint">' + demoHint + '</div>' : '') +
          '<div class="ap-gate-err" id="apGateErr"></div>' +
          '<button type="submit" class="btn pri btn-block">Continuar para criar PIN</button>' +
        '</form>';
      bindEyes(el);
      document.getElementById('apLoginForm').onsubmit = async function (ev) {
        ev.preventDefault();
        var err = document.getElementById('apGateErr');
        err.textContent = '';
        var user = document.getElementById('apUserInput').value.trim();
        var pass = document.getElementById('apPassInput').value;
        if (!user || pass.length < 4) { err.textContent = 'Informe usuário e senha (mín. 4 caracteres).'; return; }
        if (optsRef && optsRef.validate) {
          var ok = await optsRef.validate(user, pass);
          if (!ok) { err.textContent = 'Usuário ou senha inválidos.'; return; }
        }
        draftLogin = { user: user, pass: pass };
        mount('create-pin');
      };

    // ---------- COMPUTADOR / TABLET: usuário e senha locais, sem PIN e sem biometria ----------
    } else if (mode === 'd-login') {
      var lf = deskForm('apLoginForm',
        head('Entrar no ' + esc(title), 'Use o usuário e a senha deste aparelho.') +
        userField('', 'data-autofocus') +
        pwField('apPassInput', 'Senha', 'Sua senha', 'autocomplete="current-password"') +
        errBox() +
        '<div class="ap-gate-actions"><button type="submit" class="btn pri btn-block">Entrar</button>' +
        '<button type="button" class="ap-gate-link" id="apForgot">Esqueci a senha</button></div>' +
        '<p class="ap-gate-note">A senha vale só neste aparelho.</p>');
      document.getElementById('apForgot').onclick = function () { mount('d-forgot'); };
      lf.onsubmit = async function (ev) {
        ev.preventDefault();
        setErr('');
        var user = document.getElementById('apUserInput').value.trim();
        var pass = document.getElementById('apPassInput').value;
        if (!user || !pass) { setErr('Informe usuário e senha.'); return; }
        try { throttle.check('pw'); } catch (e) { setErr(e.message); return; }
        busy(lf, true);
        var rec = null;
        try {
          rec = await global.APVault.openSecret(credSecret(user, pass), CFG.CRED_KEY);
          if (!rec || normUser(rec.user) !== normUser(user)) rec = null;
        } catch (e) { rec = null; }
        busy(lf, false);
        if (!rec) {
          throttle.fail('pw');
          document.getElementById('apPassInput').value = '';
          setErr('Usuário ou senha incorretos.');
          document.getElementById('apPassInput').focus();
          return;
        }
        throttle.ok('pw');
        finishUnlock({ user: rec.user, via: 'password' });
      };
    } else if (mode === 'd-setup') {
      var sf = deskForm('apSetupForm',
        head('Primeiro acesso', CFG.ID === 'aluno' ? 'O usuário é a sua matrícula (ex.: AP-1042). Crie uma senha para proteger o ' + esc(title) + ' neste aparelho.' : 'Crie o usuário e a senha que protegem o ' + esc(title) + ' neste computador.') +
        userField('', 'data-autofocus') +
        pwCreateFields() +
        (demoHint ? '<div class="ap-gate-hint">' + demoHint + '</div>' : '') +
        errBox() +
        '<button type="submit" class="btn pri btn-block">Criar acesso e entrar</button>' +
        '<p class="ap-gate-note">' + SCOPE_NOTE + ' Se esquecer, será preciso apagar os dados guardados neste aparelho.</p>');
      sf.onsubmit = async function (ev) {
        ev.preventDefault();
        setErr('');
        var user = document.getElementById('apUserInput').value.trim();
        var pass = document.getElementById('apPassInput').value;
        var conf = document.getElementById('apPassConfirm').value;
        if (!user) { setErr(CFG.ID === 'aluno' ? 'Informe a matrícula.' : 'Informe o usuário.'); return; }
        // Primeiro acesso do Aluno: o usuário é a matrícula (quem já criou credencial continua entrando pelo d-login, sem esta regra)
        if (CFG.ID === 'aluno' && !/^AP-?\d+$/i.test(user)) { setErr('No Aluno, o usuário é a sua matrícula, por exemplo AP-1042.'); return; }
        var rule = passRules(pass, conf);
        if (rule) { setErr(rule); return; }
        if (hasCred()) { mount('d-login'); return; }
        busy(sf, true);
        try {
          await global.APVault.sealSecret(credSecret(user, pass), { user: user, at: new Date().toISOString() }, CFG.CRED_KEY);
        } catch (e) { busy(sf, false); setErr('Não foi possível salvar o acesso neste aparelho.'); return; }
        finishUnlock({ user: user, via: 'password' });
      };
    } else if (mode === 'd-migrate') {
      if (!migrateUser) {
        var mf = deskForm('apMigrateForm',
          head('Acesso neste computador', 'O PIN agora vale só no celular. Confirme o PIN que você usava aqui e crie uma senha.') +
          '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">PIN atual (6 dígitos)</span>' +
          '<div class="ap-pw-wrap"><input class="inp" id="apPinInput" type="password" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" placeholder="000000" data-autofocus required>' +
          '<button type="button" class="ap-pw-eye" data-eye="apPinInput" aria-label="Mostrar" aria-pressed="false">' + EYE_OPEN + '</button></div></label>' +
          errBox() +
          '<div class="ap-gate-actions"><button type="submit" class="btn pri btn-block">Continuar</button>' +
          '<button type="button" class="ap-gate-link" id="apForgot">Esqueci o PIN</button></div>' +
          '<p class="ap-gate-note">Você digita o PIN só desta vez. Depois, o acesso neste computador é por usuário e senha.</p>');
        var pi = document.getElementById('apPinInput');
        pi.oninput = function () { pi.value = pi.value.replace(/\D/g, '').slice(0, 6); };
        document.getElementById('apForgot').onclick = function () { mount('d-forgot'); };
        mf.onsubmit = async function (ev) {
          ev.preventDefault();
          setErr('');
          if (!/^\d{6}$/.test(pi.value)) { setErr('Digite os 6 dígitos do PIN.'); return; }
          try { throttle.check('pin'); } catch (e) { setErr(e.message); return; }
          busy(mf, true);
          var old = null;
          try { old = await global.APVault.open(pi.value); } catch (e) { old = null; }
          busy(mf, false);
          if (!old || !old.user) { throttle.fail('pin'); pi.value = ''; setErr('PIN incorreto.'); pi.focus(); return; }
          throttle.ok('pin');
          migrateUser = String(old.user);
          mount('d-migrate');
        };
      } else {
        var m2 = deskForm('apMigrateForm2',
          head('Crie sua senha', 'PIN confirmado. Agora defina a senha deste computador.') +
          userField(migrateUser, 'readonly') +
          pwCreateFields() +
          errBox() +
          '<div class="ap-gate-actions"><button type="submit" class="btn pri btn-block">Salvar senha e entrar</button>' +
          '<button type="button" class="ap-gate-link" id="apMigCancel">Cancelar</button></div>' +
          '<p class="ap-gate-note">' + SCOPE_NOTE + '</p>');
        setTimeout(function () { var p = document.getElementById('apPassInput'); if (p) p.focus(); }, 0);
        document.getElementById('apMigCancel').onclick = function () { migrateUser = null; mount('d-migrate'); };
        m2.onsubmit = async function (ev) {
          ev.preventDefault();
          setErr('');
          var pass = document.getElementById('apPassInput').value;
          var conf = document.getElementById('apPassConfirm').value;
          var rule = passRules(pass, conf);
          if (rule) { setErr(rule); return; }
          busy(m2, true);
          var user = migrateUser;
          try {
            await global.APVault.sealSecret(credSecret(user, pass), { user: user, at: new Date().toISOString(), from: 'pin' }, CFG.CRED_KEY);
          } catch (e) { busy(m2, false); setErr('Não foi possível salvar a senha neste aparelho.'); return; }
          // Só depois de a senha estar gravada: o cofre do PIN e a biometria deixam de existir neste computador.
          global.APVault.clearVault();
          if (global.APSecurity2FA && global.APSecurity2FA.disableBiometric) global.APSecurity2FA.disableBiometric();
          migrateUser = null;
          finishUnlock({ user: user, via: 'password' });
        };
      }
    } else if (mode === 'd-forgot') {
      var ff = deskForm('apForgotForm',
        head('Apagar dados e recomeçar', 'Este aparelho não consegue recuperar a senha.') +
        '<p class="ap-gate-note">Para entrar de novo é preciso <b>apagar os dados do ' + esc(title) + ' guardados neste aparelho</b> (cadastros, cache, preferências, usuário/senha, 2 etapas). ' +
        'O que já foi sincronizado com o servidor pode voltar; o que existe só aqui, sem backup, será perdido. Nada é aberto sem usuário e senha.</p>' +
        '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">Digite APAGAR para confirmar</span>' +
        '<input class="inp" id="apWipeInput" type="text" autocomplete="off" autocapitalize="characters" data-autofocus></label>' +
        errBox() +
        '<div class="ap-gate-actions"><button type="submit" class="ap-gate-danger" id="apWipeBtn" disabled>Apagar dados e recomeçar</button>' +
        '<button type="button" class="ap-gate-link" id="apWipeCancel">Cancelar</button></div>');
      var wi = document.getElementById('apWipeInput'), wb = document.getElementById('apWipeBtn');
      wi.oninput = function () { wb.disabled = wi.value.trim().toUpperCase() !== 'APAGAR'; };
      document.getElementById('apWipeCancel').onclick = function () { migrateUser = null; mount(entryMode()); };
      ff.onsubmit = function (ev) {
        ev.preventDefault();
        if (wi.value.trim().toUpperCase() !== 'APAGAR') return;
        clearSession();
        wipeLocalData();
        location.reload();
      };
    }
  }

  function requireAuth(opts) {
    optsRef = opts || {};
    var restored = hasAccess() ? loadSession() : null;
    if (restored) {
      saveSession(restored);
      var el = document.getElementById('apAuthGate');
      if (el) el.hidden = true;
      if (optsRef && optsRef.onUnlock) optsRef.onUnlock(restored);
      return;
    }
    mount(entryMode());
  }

  function lockNow() {
    clearSession();
    pendingCreds = null;
    migrateUser = null;
    mount(entryMode());
  }

  // Celular: sair apaga o cofre do PIN (como sempre). Computador: sair NÃO apaga a credencial
  // local, senão o próximo "primeiro acesso" entraria sem provar nada.
  function logout() {
    clearSession();
    pendingCreds = null;
    migrateUser = null;
    if (isPhone()) global.APVault.clearVault();
    mount(entryMode());
  }

  function currentUser() {
    return sessionCreds ? sessionCreds.user : null;
  }

  var LOCK_KEY = CFG.LOCK_KEY;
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
        try { sessionStorage.setItem(SESS_KEY, JSON.stringify({ creds: safeCreds(sessionCreds), lastActivity: now })); } catch (e) {}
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
