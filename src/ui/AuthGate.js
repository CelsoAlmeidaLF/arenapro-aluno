/**
 * ArenaPro AuthGate — Autenticação Usuário/Senha + Desbloqueio Local por PIN (AES-256-GCM)
 * Fluxo:
 *   1º acesso: Usuário + Senha + Criar PIN (6 dígitos) -> cifra credenciais localmente -> acessa BD
 *   Próximos acessos: PIN (6 dígitos) -> descriptografa cofre local -> recupera {user, pass} -> acessa BD
 */
(function (global) {
  'use strict';

  var EYE_OPEN = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg class="i sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
  var LOCK_IC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

  var sessionCreds = null;
  var optsRef = null;

  function ensureStyles() {
    if (document.getElementById('apAuthGateCss')) return;
    var s = document.createElement('style');
    s.id = 'apAuthGateCss';
    s.textContent = [
      '.ap-gate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;background:color-mix(in srgb,var(--bg,#0E1210) 92%,transparent);backdrop-filter:blur(18px) saturate(180%);-webkit-backdrop-filter:blur(18px) saturate(180%);overflow-y:auto}',
      '.ap-gate[hidden]{display:none}',
      '.ap-gate-card{width:100%;max-width:400px;background:var(--surface,#171D1A);border:1px solid var(--border,#2C3733);border-radius:20px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:14px}',
      '.ap-gate-head{display:flex;align-items:center;gap:12px}',
      '.ap-gate-ic{width:44px;height:44px;border-radius:12px;background:color-mix(in srgb,var(--brand,#0F6B3B) 18%,transparent);color:var(--brand,#6FCF97);display:grid;place-items:center;flex:none}',
      '.ap-gate-head h2{margin:0;font-size:18px;font-weight:700;color:var(--text)}',
      '.ap-gate-head p{margin:2px 0 0;font-size:12.5px;color:var(--text-2)}',
      '.ap-pw-wrap{position:relative;display:flex;align-items:center}',
      '.ap-pw-wrap input{width:100%;padding-right:44px}',
      '.ap-pw-eye{position:absolute;right:6px;width:34px;height:34px;border:0;border-radius:8px;background:transparent;color:var(--text-2);display:grid;place-items:center;cursor:pointer}',
      '.ap-pw-eye:hover{color:var(--text);background:color-mix(in srgb,var(--text) 8%,transparent)}',
      '.ap-gate-err{color:#E08585;font-size:12.5px;min-height:16px}',
      '.ap-gate-hint{font-size:12px;color:var(--text-2);background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px 12px;line-height:1.45}',
      '.ap-gate-link{background:none;border:0;color:var(--brand);font:600 13px/1 inherit;cursor:pointer;padding:6px 0;text-align:center}'
    ].join('');
    document.head.appendChild(s);
  }

  function pwField(id, label, placeholder, extraAttrs) {
    return '<label class="field" style="display:flex;flex-direction:column;gap:6px">' +
      '<span class="lbl">' + label + '</span>' +
      '<div class="ap-pw-wrap">' +
      '<input class="inp" id="' + id + '" type="password" placeholder="' + placeholder + '" ' + (extraAttrs || '') + ' required>' +
      '<button type="button" class="ap-pw-eye" data-eye="' + id + '" aria-label="Mostrar ou ocultar">' + EYE_OPEN + '</button>' +
      '</div></label>';
  }

  function mount(mode) {
    ensureStyles();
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
      el.innerHTML =
        '<form class="ap-gate-card" id="apPinForm" autocomplete="off">' +
          '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>Desbloquear ' + title + '</h2><p>Digite seu PIN de 6 dígitos para descriptografar o cofre local.</p></div></div>' +
          pwField('apPinInput', 'PIN de acesso (6 dígitos)', '••••••', 'inputmode="numeric" maxlength="6" pattern="\\d{6}" autocomplete="one-time-code"') +
          '<div class="ap-gate-err" id="apGateErr"></div>' +
          '<button type="submit" class="btn pri btn-block">Desbloquear e acessar BD</button>' +
          '<button type="button" class="ap-gate-link" id="apResetPin">Usar usuário e senha (redefinir PIN)</button>' +
        '</form>';
      var pinInput = document.getElementById('apPinInput');
      if (pinInput) pinInput.focus();
      document.getElementById('apResetPin').onclick = function () {
        global.APVault.clearVault();
        mount('login');
      };
      document.getElementById('apPinForm').onsubmit = async function (ev) {
        ev.preventDefault();
        var err = document.getElementById('apGateErr');
        err.textContent = '';
        var pin = document.getElementById('apPinInput').value.trim();
        try {
          var creds = await global.APVault.open(pin);
          sessionCreds = creds;
          el.hidden = true;
          if (optsRef && optsRef.onUnlock) optsRef.onUnlock(creds);
        } catch (e) {
          err.textContent = e.message || 'PIN incorreto.';
        }
      };
    } else {
      el.innerHTML =
        '<form class="ap-gate-card" id="apLoginForm" autocomplete="off">' +
          '<div class="ap-gate-head"><span class="ap-gate-ic">' + LOCK_IC + '</span><div><h2>Entrar no ' + title + '</h2><p>Autentique-se e defina um PIN local (AES-256-GCM).</p></div></div>' +
          '<label class="field" style="display:flex;flex-direction:column;gap:6px"><span class="lbl">Usuário / Matrícula</span><input class="inp" id="apUserInput" type="text" placeholder="AP-1042" autocomplete="username" required></label>' +
          pwField('apPassInput', 'Senha', 'Sua senha', 'autocomplete="current-password"') +
          pwField('apNewPinInput', 'Criar PIN local (6 dígitos)', 'Ex: 123456', 'inputmode="numeric" maxlength="6" pattern="\\d{6}"') +
          (demoHint ? '<div class="ap-gate-hint">' + demoHint + '</div>' : '') +
          '<div class="ap-gate-err" id="apGateErr"></div>' +
          '<button type="submit" class="btn pri btn-block">Autenticar e criar cofre local</button>' +
        '</form>';
      document.getElementById('apLoginForm').onsubmit = async function (ev) {
        ev.preventDefault();
        var err = document.getElementById('apGateErr');
        err.textContent = '';
        var user = document.getElementById('apUserInput').value.trim();
        var pass = document.getElementById('apPassInput').value;
        var pin = document.getElementById('apNewPinInput').value.trim();
        if (!user || pass.length < 4) { err.textContent = 'Informe usuário e senha (mín. 4 caracteres).'; return; }
        if (!/^\d{6}$/.test(pin)) { err.textContent = 'O PIN deve conter exatamente 6 números.'; return; }
        try {
          if (optsRef && optsRef.validate) {
            var ok = await optsRef.validate(user, pass);
            if (!ok) { err.textContent = 'Usuário ou senha inválidos.'; return; }
          }
          var creds = { user: user, pass: pass, at: new Date().toISOString() };
          await global.APVault.seal(pin, creds);
          sessionCreds = creds;
          el.hidden = true;
          if (optsRef && optsRef.onUnlock) optsRef.onUnlock(creds);
        } catch (e) {
          err.textContent = e.message || 'Falha ao criar cofre local.';
        }
      };
    }

    el.querySelectorAll('[data-eye]').forEach(function (btn) {
      btn.onclick = function () {
        var inp = document.getElementById(btn.dataset.eye);
        if (!inp) return;
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.innerHTML = show ? EYE_OFF : EYE_OPEN;
      };
    });
  }

  function requireAuth(opts) {
    optsRef = opts || {};
    mount(global.APVault.hasVault() ? 'pin' : 'login');
  }

  function lockNow() {
    sessionCreds = null;
    mount(global.APVault.hasVault() ? 'pin' : 'login');
  }

  function logout() {
    sessionCreds = null;
    global.APVault.clearVault();
    mount('login');
  }

  function currentUser() {
    return sessionCreds ? sessionCreds.user : null;
  }

  global.APAuthGate = { requireAuth: requireAuth, lockNow: lockNow, logout: logout, currentUser: currentUser };
})(window);
