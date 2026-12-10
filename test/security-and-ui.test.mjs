import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

function makeStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
}

function loadScript(relPath, extraCtx = {}) {
  const code = fs.readFileSync(new URL(relPath, import.meta.url), 'utf8');
  const storage = extraCtx.localStorage || makeStorage();
  const win = {
    localStorage: storage,
    crypto: webcrypto,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    document: extraCtx.document || { documentElement: { dataset: {} } },
    matchMedia: () => ({ matches: false }),
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    dispatchEvent: () => true,
    ...extraCtx.win
  };
  const ctx = { window: win, globalThis: win, localStorage: storage, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, document: win.document, matchMedia: win.matchMedia, CustomEvent: win.CustomEvent };
  vm.runInNewContext(code, ctx);
  return { win, storage };
}

test('CryptoVault: sela e abre cofre AES-256-GCM e rejeita PIN incorreto', async () => {
  const { win } = loadScript('../src/infrastructure/CryptoVault.js');
  const vault = win.APVault;
  assert.equal(vault.hasVault(), false);

  await assert.rejects(() => vault.seal('123', { user: 'a' }), /6 dígitos/);
  const rec = await vault.seal('123456', { user: 'AP-1042', pass: 'Arena@2026' });
  assert.equal(rec.alg, 'AES-256-GCM');
  assert.equal(vault.hasVault(), true);

  const opened = await vault.open('123456');
  assert.equal(opened.user, 'AP-1042');
  assert.equal(opened.pass, 'Arena@2026');

  await assert.rejects(() => vault.open('654321'), /PIN incorreto/);
  vault.clearVault();
  assert.equal(vault.hasVault(), false);
});

test('Icons: catalogo Lucide 24x24 valido e zero emojis', () => {
  const { win } = loadScript('../src/ui/Icons.js');
  const icons = win.APIcons;
  const names = Object.keys(icons.PATHS);
  assert.ok(names.length >= 25);
  for (const name of names) {
    const svg = icons.svg(name);
    assert.ok(svg.includes('viewBox="0 0 24 24"'), name);
    assert.ok(svg.includes('stroke-width="2"'), name);
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(svg), 'emoji encontrado em ' + name);
  }
});

test('ThemeSwitcher: alterna 4 temas de clube e modo claro/escuro', () => {
  const { win } = loadScript('../src/ui/ThemeSwitcher.js');
  const theme = win.APTheme;
  assert.equal(theme.CLUBS.length, 4);
  theme.setClub('volt');
  assert.equal(theme.getClub(), 'volt');
  theme.setMode('dark');
  assert.equal(theme.getMode(), 'dark');
  theme.toggleMode();
  assert.equal(theme.getMode(), 'light');
});
