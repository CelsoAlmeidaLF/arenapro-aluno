import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadBrowserScript(relPath, globalKey) {
  const code = fs.readFileSync(new URL(relPath, import.meta.url), 'utf8');
  const ctx = { window: {} };
  ctx.globalThis = ctx.window;
  vm.runInNewContext(code, ctx);
  return ctx.window[globalKey];
}

const Pix = loadBrowserScript('../src/domain/PixBrCode.js', 'APPix');
const Eval = loadBrowserScript('../src/domain/EvaluationPolicy.js', 'APEval');

test('PixBrCode: gera BR Code EMV valido com CRC16-CCITT', () => {
  const code = Pix.generate({ key: 'escolinha@arenapro.com', name: 'ArenaPro Escolinha', city: 'São Paulo', amount: 180, txid: 'AP1042' });
  assert.ok(code.startsWith('000201'));
  assert.ok(code.includes('br.gov.bcb.pix'));
  assert.ok(code.includes('5406180.00'));
  assert.match(code, /6304[0-9A-F]{4}$/);
  const body = code.slice(0, -4);
  assert.equal(code.slice(-4), Pix.crc16(body));
});

test('EvaluationPolicy: calcula media, status de atestado medico e gera Radar SVG', () => {
  const ev = { passe: 8, drible: 7.5, finalizacao: 9, fisico: 8, disciplina: 10 };
  assert.equal(Eval.average(ev), 8.5);
  assert.equal(Eval.medicalStatus('', '2026-12-10').status, 'pendente');
  assert.equal(Eval.medicalStatus('2026-12-01', '2026-12-10').status, 'vencido');
  assert.equal(Eval.medicalStatus('2026-12-25', '2026-12-10').status, 'alerta');
  assert.equal(Eval.medicalStatus('2027-06-10', '2026-12-10').status, 'ok');
  const svg = Eval.radarSvg(ev, 200);
  assert.ok(svg.includes('<svg') && svg.includes('<polygon'));
});

test('Infraestrutura: firebase-config.json valido e ativo para arenapro-test-stk', () => {
  const cfg = JSON.parse(fs.readFileSync(new URL('../firebase-config.json', import.meta.url), 'utf8'));
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.firebase.projectId, 'arenapro-test-stk');
});
