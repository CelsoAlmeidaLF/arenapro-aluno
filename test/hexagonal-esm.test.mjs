import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { StoragePort } from '../src/application/ports/StoragePort.js';
import { SecurityPort } from '../src/application/ports/SecurityPort.js';
import { UnlockSessionUseCase } from '../src/application/use-cases/UnlockSessionUseCase.js';
import { GeneratePixChargeUseCase } from '../src/application/use-cases/GeneratePixChargeUseCase.js';
import { EvaluateAthleteUseCase } from '../src/application/use-cases/EvaluateAthleteUseCase.js';

test('Padrao Systekna ESM: index.html usa script type="module" src="src/Program.js"', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<script\s+type="module"\s+src="src\/Program\.js/);
});

test('Ports: StoragePort e SecurityPort definem contratos abstratos', () => {
  const sp = new StoragePort();
  assert.throws(() => sp.start(), /não implementado/);
  const sec = new SecurityPort();
  assert.throws(() => sec.hasVault(), /não implementado/);
});

test('UseCases: UnlockSession, GeneratePixCharge e EvaluateAthlete operam com injecao de dependencia', async () => {
  const unlock = new UnlockSessionUseCase({ open: async pin => ({ user: 'ok', pin }) });
  await assert.rejects(() => unlock.execute('123'), /6 dígitos/);
  assert.equal((await unlock.execute('123456')).user, 'ok');

  const pixUc = new GeneratePixChargeUseCase({ generate: o => `PIX:${o.key}:${o.amount}` });
  assert.equal(pixUc.execute({ key: '', amount: 100 }), '');
  assert.equal(pixUc.execute({ key: 'a@b.com', amount: 180 }), 'PIX:a@b.com:180');

  const evalUc = new EvaluateAthleteUseCase({
    clamp: v => Number(v),
    average: () => 8.5,
    medicalStatus: () => ({ status: 'ok', label: 'Atestado em dia' }),
    radarSvg: () => '<svg></svg>'
  });
  const res = evalUc.execute({ passe: 8, drible: 9, finalizacao: 8, fisico: 8, disciplina: 9, atestadoVal: '2027-01-01' });
  assert.equal(res.average, 8.5);
  assert.equal(res.medical.status, 'ok');
});
