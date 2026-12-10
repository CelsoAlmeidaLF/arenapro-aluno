import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FormatUtils } from '../src/domain/FormatUtils.js';
import { AttendancePolicy } from '../src/domain/AttendancePolicy.js';
import { BillingPolicy } from '../src/domain/BillingPolicy.js';
import { ThemeService } from '../src/application/ThemeService.js';

test('FormatUtils: escapa HTML malicioso, formata BRL e normaliza código de carteirinha', () => {
  assert.equal(FormatUtils.escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(FormatUtils.normalizeCardCode(' ap-1042! '), 'AP-1042');
  assert.equal(FormatUtils.formatBrl(149.9), 'R$ 149,90');
  assert.equal(FormatUtils.formatDateBr('2026-12-10'), '10/12/2026');
});

test('AttendancePolicy: calcula frequência %, janela de 1h para falta e validade de 10min do QR', () => {
  const rate = AttendancePolicy.calculateRate(['p', 'p', 'j', 'f']);
  assert.equal(rate.present, 2);
  assert.equal(rate.excused, 1);
  assert.equal(rate.absent, 1);
  assert.equal(rate.percent, 50);

  const now = 1_700_000_000_000;
  assert.equal(AttendancePolicy.canJustifyAbsence(now + 90 * 60_000, now), true);
  assert.equal(AttendancePolicy.canJustifyAbsence(now + 30 * 60_000, now), false);

  assert.equal(AttendancePolicy.isQrTokenValid(now - 5 * 60_000, now), true);
  assert.equal(AttendancePolicy.isQrTokenValid(now - 15 * 60_000, now), false);
});

test('BillingPolicy: classifica pago, pendente e atrasado e consolida totais', () => {
  const sum = BillingPolicy.summarizeBilling([
    { valor: 150, pago: true, venc: '2026-12-05' },
    { valor: 150, pago: false, venc: '2026-12-01' },
    { valor: 150, pago: false, venc: '2026-12-20' }
  ], '2026-12-10');
  assert.equal(sum.paid, 1);
  assert.equal(sum.overdue, 1);
  assert.equal(sum.pending, 1);
  assert.equal(sum.totalPaidBrl, 150);
  assert.equal(sum.totalOpenBrl, 300);
});

test('ThemeService: normaliza os 4 temas de clube e resolve modo claro/escuro', () => {
  assert.equal(ThemeService.normalizeClub('royal'), 'royal');
  assert.equal(ThemeService.normalizeClub('invalido'), 'gramado');
  assert.equal(ThemeService.resolveMode('auto', true), 'dark');
  assert.equal(ThemeService.resolveMode('light', true), 'light');
});

test('Arquitetura Hexagonal: index.html sem style/script inline e camadas presentes', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(/<style[\s>]/i.test(html), false);
  const inlineScripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/\bsrc\s*=/.test(m[1]) && m[2].trim());
  assert.equal(inlineScripts.length, 0);
  assert.ok(html.includes('src/ui/styles/design-system.css'));
  assert.ok(html.includes('src/infrastructure/DataLayerAdapter.js'));
  assert.ok(html.includes('src/ui/AppShell.js'));
});
