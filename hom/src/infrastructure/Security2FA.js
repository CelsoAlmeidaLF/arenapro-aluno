/**
 * ArenaPro Security2FA — Biometria (WebAuthn Platform) + 2FA TOTP (RFC 6238)
 * 100% Web Crypto API & WebAuthn — zero dependências externas.
 */
(function (global) {
  'use strict';

  var TOTP_KEY = 'arenapro_gestao_2fa_v1';
  var BIO_KEY = 'arenapro_aluno_bio_v2';
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  function b32Encode(bytes) {
    var bits = 0, val = 0, out = '';
    for (var i = 0; i < bytes.length; i++) {
      val = (val << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        out += B32[(val >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) out += B32[(val << (5 - bits)) & 31];
    return out;
  }

  function b32Decode(str) {
    var clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    var bits = 0, val = 0, out = [];
    for (var i = 0; i < clean.length; i++) {
      var idx = B32.indexOf(clean[i]);
      if (idx < 0) continue;
      val = (val << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        out.push((val >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return new Uint8Array(out);
  }

  function generateSecret() {
    var bytes = crypto.getRandomValues(new Uint8Array(20));
    return b32Encode(bytes);
  }

  function otpauthUri(secret, account, issuer) {
    var iss = issuer || 'ArenaPro Aluno';
    var acc = account || 'diretor@arenapro.com';
    return 'otpauth://totp/' + encodeURIComponent(iss + ':' + acc) +
      '?secret=' + encodeURIComponent(secret) +
      '&issuer=' + encodeURIComponent(iss) +
      '&algorithm=SHA1&digits=6&period=30';
  }

  async function totpAt(secret, counter) {
    var keyBytes = b32Decode(secret);
    var key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    var buf = new ArrayBuffer(8);
    var view = new DataView(buf);
    view.setUint32(0, Math.floor(counter / 4294967296), false);
    view.setUint32(4, counter >>> 0, false);
    var sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
    var offset = sig[sig.length - 1] & 0x0f;
    var bin = ((sig[offset] & 0x7f) << 24) |
      ((sig[offset + 1] & 0xff) << 16) |
      ((sig[offset + 2] & 0xff) << 8) |
      (sig[offset + 3] & 0xff);
    return String(bin % 1000000).padStart(6, '0');
  }

  async function verifyTotp(secret, code, windowSteps) {
    var c = String(code || '').replace(/\D/g, '');
    if (c.length !== 6) return false;
    var win = windowSteps == null ? 1 : windowSteps;
    var nowStep = Math.floor(Date.now() / 1000 / 30);
    for (var d = -win; d <= win; d++) {
      if ((await totpAt(secret, nowStep + d)) === c) return true;
    }
    return false;
  }

  function get2FA() {
    try { return JSON.parse(localStorage.getItem(TOTP_KEY) || 'null'); } catch (e) { return null; }
  }
  function is2FAEnabled() { var d = get2FA(); return !!(d && d.enabled && d.secret); }
  function enable2FA(secret) { localStorage.setItem(TOTP_KEY, JSON.stringify({ enabled: true, secret: secret, at: new Date().toISOString() })); }
  function disable2FA() { localStorage.removeItem(TOTP_KEY); }

  /* ---------- WebAuthn Biometria (Digital / Face ID / Windows Hello) ---------- */
  function toB64(buf) {
    var bytes = new Uint8Array(buf), s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }
  function fromB64(str) {
    var bin = atob(str), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  // Biometria só em celular (Android/iOS). Sem APDevice, falha fechado: não é celular.
  function phoneOnly() { return !!(global.APDevice && global.APDevice.isPhone && global.APDevice.isPhone()); }
  var NOT_PHONE_MSG = 'Biometria disponível só no celular.';

  async function isBiometricSupported() {
    if (!phoneOnly()) return false;
    try {
      if (!global.PublicKeyCredential || !navigator.credentials) return false;
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (e) { return false; }
  }

  function getBio() {
    try { return JSON.parse(localStorage.getItem(BIO_KEY) || 'null'); } catch (e) { return null; }
  }
  function isBiometricEnabled() { if (!phoneOnly()) return false; var b = getBio(); return !!(b && b.credId); }

  async function registerBiometric(userLabel) {
    if (!phoneOnly()) throw new Error(NOT_PHONE_MSG);
    var ok = await isBiometricSupported();
    if (!ok) throw new Error('Biometria indisponível neste aparelho.');
    var cred = await navigator.credentials.create({
      publicKey: {
        rp: { name: 'ArenaPro Aluno' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'arenapro-aluno', displayName: 'ArenaPro Aluno' },
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        attestation: 'none',
        timeout: 60000
      }
    });
    if (!cred || !cred.rawId) throw new Error('Registro biométrico cancelado.');
    localStorage.setItem(BIO_KEY, JSON.stringify({ credId: toB64(cred.rawId), user: userLabel || 'arenapro-aluno', at: new Date().toISOString() }));
    return true;
  }

  async function verifyBiometric() {
    if (!phoneOnly()) throw new Error(NOT_PHONE_MSG);
    var b = getBio();
    if (!b || !b.credId) throw new Error('Biometria não configurada.');
    var a = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: fromB64(b.credId), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!a) throw new Error('Verificação biométrica cancelada.');
    return { user: b.user, via: 'biometric' };
  }

  function disableBiometric() { localStorage.removeItem(BIO_KEY); }

  global.APSecurity2FA = {
    generateSecret: generateSecret,
    otpauthUri: otpauthUri,
    verifyTotp: verifyTotp,
    get2FA: get2FA,
    is2FAEnabled: is2FAEnabled,
    enable2FA: enable2FA,
    disable2FA: disable2FA,
    isBiometricSupported: isBiometricSupported,
    isBiometricEnabled: isBiometricEnabled,
    registerBiometric: registerBiometric,
    verifyBiometric: verifyBiometric,
    disableBiometric: disableBiometric
  };
})(window);
