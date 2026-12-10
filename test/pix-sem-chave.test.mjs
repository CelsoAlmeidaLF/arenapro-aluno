import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const shell = ler('../src/ui/AppShell.js');

// Executa a função real do app com um localStorage controlado.
function codigoPix(cfg) {
  const ini = shell.indexOf('function codigoPix(');
  const fonte = shell.slice(ini, shell.indexOf('function pagar(', ini));
  const ctx = { localStorage: { getItem: () => cfg } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(ler('../src/domain/PixBrCode.js'), ctx);
  vm.runInContext(fonte, ctx);
  return ctx.codigoPix({ valor: 180, aluno: 'AP-1042' });
}

test('Pix: sem chave configurada nenhum código é gerado', () => {
  for (const cfg of [null, '{}', 'null', '{"key":""}', '{"key":"   "}', '{"name":"X"}', 'json quebrado']) {
    assert.equal(codigoPix(cfg), '', `cfg=${cfg}`);
  }
});

test('Pix: com chave configurada o código usa essa chave e o valor', () => {
  const code = codigoPix('{"key":"chave-teste@example.com","name":"Escolinha Teste","city":"Santos"}');
  assert.ok(code.includes('chave-teste@example.com') && code.includes('5406180.00'));
});

test('Pix: a tela não tem chave fixa no código', () => {
  assert.doesNotMatch(shell, /generate\(\{\s*key:\s*['"`]/);
});
