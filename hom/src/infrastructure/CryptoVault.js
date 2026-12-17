/**
 * ArenaPro CryptoVault — Cofre Local Zero-Knowledge (PBKDF2-SHA256 + AES-256-GCM)
 * Fluxo: PIN -> deriva chave (PBKDF2) -> descriptografa cofre local -> recupera {user, pass} -> acessa BD.
 * A senha NUNCA é armazenada em texto puro no localStorage.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'arenapro_aluno_vault_v1';
  var ITERATIONS = 120000;
  var SECRET_ITERATIONS = 210000; // senha de computador: mais custosa que o PIN de 6 dígitos

  function toB64(buf) {
    var bytes = new Uint8Array(buf);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function fromB64(str) {
    var bin = atob(str);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function deriveKey(pin, saltBytes, iterations) {
    var enc = new TextEncoder();
    var baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(String(pin)),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBytes, iterations: iterations || ITERATIONS, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function seal(pin, payload, keyName) {
    var k = keyName || STORAGE_KEY;
    if (!/^\d{6}$/.test(String(pin))) throw new Error('O PIN deve ter exatamente 6 dígitos numéricos.');
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var aesKey = await deriveKey(pin, salt);
    var plain = new TextEncoder().encode(JSON.stringify(payload));
    var ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, aesKey, plain);
    var record = { v: 1, alg: 'AES-256-GCM', iter: ITERATIONS, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) };
    localStorage.setItem(k, JSON.stringify(record));
    return record;
  }

  async function open(pin, keyName) {
    var k = keyName || STORAGE_KEY;
    var raw = localStorage.getItem(k);
    if (!raw) throw new Error('Cofre local não encontrado.');
    var rec = JSON.parse(raw);
    var salt = fromB64(rec.salt);
    var iv = fromB64(rec.iv);
    var ct = fromB64(rec.ct);
    var aesKey = await deriveKey(pin, salt, Number(rec.iter) || ITERATIONS);
    try {
      var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, aesKey, ct);
      return JSON.parse(new TextDecoder().decode(plain));
    } catch (e) {
      throw new Error('PIN incorreto.');
    }
  }

  /**
   * Cofre por segredo livre (senha), para o acesso de computador. Exige chave de storage
   * explícita e própria: nunca grava na chave do cofre de PIN. Autenticado por AES-GCM:
   * segredo errado = falha de decifragem, sem comparar nada em texto.
   */
  async function sealSecret(secret, payload, keyName) {
    if (!keyName || keyName === STORAGE_KEY) throw new Error('Informe uma chave de storage própria.');
    if (typeof secret !== 'string' || secret.length < 8) throw new Error('Segredo curto demais.');
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var aesKey = await deriveKey(secret, salt, SECRET_ITERATIONS);
    var plain = new TextEncoder().encode(JSON.stringify(payload));
    var ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, aesKey, plain);
    var record = { v: 1, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter: SECRET_ITERATIONS, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) };
    localStorage.setItem(keyName, JSON.stringify(record));
    return true;
  }

  async function openSecret(secret, keyName) {
    if (!keyName || keyName === STORAGE_KEY) throw new Error('Informe uma chave de storage própria.');
    var raw = localStorage.getItem(keyName);
    if (!raw) throw new Error('Acesso local não encontrado.');
    var rec = JSON.parse(raw);
    var aesKey = await deriveKey(String(secret), fromB64(rec.salt), Number(rec.iter) || SECRET_ITERATIONS);
    try {
      var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(rec.iv) }, aesKey, fromB64(rec.ct));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch (e) {
      throw new Error('Usuário ou senha incorretos.');
    }
  }

  function hasVault(keyName) {
    try { return !!localStorage.getItem(keyName || STORAGE_KEY); } catch (e) { return false; }
  }

  function clearVault(keyName) {
    try { localStorage.removeItem(keyName || STORAGE_KEY); } catch (e) {}
  }

  global.APVault = { STORAGE_KEY: STORAGE_KEY, seal: seal, open: open, sealSecret: sealSecret, openSecret: openSecret, hasVault: hasVault, clearVault: clearVault };
})(window);
