import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const shell = fs.readFileSync(new URL('../src/ui/AppShell.js', import.meta.url), 'utf8');

test('Cliques: a troca de tema não captura o <html>, que também tem data-mode e data-club', () => {
  for (const k of ['mode', 'club']) {
    assert.ok(shell.includes(`closest('[data-${k}]:not(html)')`));
    assert.ok(!shell.includes(`closest('[data-${k}]')`));
  }
});
