/**
 * ArenaPro Domain — CheckinPolicy (v3.6.0)
 * Chegada do aluno por QR da turma, carteirinha física (QR fixo) e estado de "Chegou".
 *
 * Funções puras: sem DOM, sem relógio global (o "agora" entra por parâmetro) e sem rede.
 * Este arquivo é IDÊNTICO nos apps Gestão e Aluno (os testes conferem).
 *
 * Tipos de QR (prefixos distintos para um nunca ser confundido com outro):
 *   AP1   carteirinha rotativa do app do aluno:   AP1|<id>|<ts>|<assinatura>        (lida pelo professor)
 *   AP2   carteirinha física, fixa, sem validade:  AP2|<id>|<assinatura>              (lida pelo professor)
 *   APT1  QR da turma, renova a cada 30 s:         APT1|<turma>|<data>|<HHMM>|<ts>|<assinatura> (lido pelo aluno)
 *
 * LIMITE CONHECIDO DO MVP: a chave de assinatura (KEY) está no JavaScript público dos dois apps.
 * Quem ler o código consegue forjar um QR. A assinatura só evita erro e fraude casual;
 * ela NÃO é uma proteção. Antes de produção, a assinatura deve passar a ser gerada e conferida no servidor.
 */
(function (global) {
  'use strict';

  var KEY = 'ARENAPRO-K1';
  var PREFIX_TURMA = 'APT1';
  var PREFIX_CARTEIRINHA = 'AP1';
  var PREFIX_FIXA = 'AP2';
  var TURMA_STEP_S = 30;     // o QR da turma muda a cada 30 s
  var TURMA_MAX_AGE_S = 90;  // vale até 90 s depois de gerado (30 s de janela + tempo de ler + folga)
  var TURMA_MAX_FUTURE_S = 60; // aceita relógio do aluno até 60 s atrás do relógio do professor

  var RE_ID = /^[A-Za-z0-9_-]+$/;
  var RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
  var RE_HHMM = /^\d{4}$/;

  function fnv(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function signRaw(raw) { return fnv(raw + '|' + KEY).toString(36); }

  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hhmmOf = function (nowMs) { var d = new Date(nowMs); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  /** Assinatura da carteirinha rotativa (mesmo algoritmo de AP.sig no DataLayerAdapter). */
  function cardSignature(id, ts) { return signRaw(id + '|' + ts); }
  function turmaSignature(turma, date, hhmm, ts) { return signRaw([PREFIX_TURMA, turma, date, hhmm, ts].join('|')); }
  function fixedSignature(id) { return signRaw(PREFIX_FIXA + '|' + id); }

  /** Início (em segundos) da janela de 30 s que contém "nowMs". */
  function turmaWindow(nowMs) { return Math.floor(nowMs / 1000 / TURMA_STEP_S) * TURMA_STEP_S; }
  /** Segundos que faltam para o QR da turma renovar (1 a 30). */
  function turmaRenewIn(nowMs) { return TURMA_STEP_S - (Math.floor(nowMs / 1000) % TURMA_STEP_S); }

  /**
   * Monta o QR da turma. Devolve null se algum campo for inválido (não gera QR "meio certo").
   * @param {{turma:string,date:string,hora:string,nowMs:number}} o  hora no formato "HH:MM"
   */
  function buildTurmaPayload(o) {
    var turma = o && o.turma, date = o && o.date, hhmm = String((o && o.hora) || '').replace(':', '');
    if (!RE_ID.test(String(turma || '')) || !RE_DATE.test(String(date || '')) || !RE_HHMM.test(hhmm)) return null;
    var ts = turmaWindow(o.nowMs);
    var payload = [PREFIX_TURMA, turma, date, hhmm, ts, turmaSignature(turma, date, hhmm, ts)].join('|');
    return { payload: payload, ts: ts, renovaEm: turmaRenewIn(o.nowMs) };
  }

  function buildFixedPayload(id) {
    if (!RE_ID.test(String(id || ''))) return null;
    return PREFIX_FIXA + '|' + id + '|' + fixedSignature(id);
  }

  /** Lê o texto de um QR e diz de que tipo é (sem conferir assinatura nem validade). */
  function parse(text) {
    var p = String(text == null ? '' : text).trim().split('|');
    if (p[0] === PREFIX_TURMA && p.length === 6) {
      return { kind: 'turma', turma: p[1], date: p[2], hhmm: p[3], ts: Number(p[4]), tsRaw: p[4], sig: p[5] };
    }
    if (p[0] === PREFIX_CARTEIRINHA && p.length === 4) {
      return { kind: 'carteirinha', id: p[1], ts: Number(p[2]), tsRaw: p[2], sig: p[3] };
    }
    if (p[0] === PREFIX_FIXA && p.length === 3) {
      return { kind: 'fixa', id: p[1], sig: p[2] };
    }
    return { kind: 'desconhecido' };
  }

  /** Textos mostrados ao usuário por código de recusa (os dois apps usam os mesmos). */
  var MENSAGENS = {
    'qr-desconhecido': ['QR não reconhecido', 'Este QR não é do ArenaPro. Leia o QR que o professor mostra na tela.'],
    'qr-carteirinha': ['Este é um QR de carteirinha', 'Leia o QR da turma que o professor mostra na tela, não uma carteirinha.'],
    'assinatura': ['QR inválido', 'A assinatura do QR não confere. Leia de novo o QR que o professor mostra na tela.'],
    'vencido': ['QR vencido', 'Esse QR já mudou. Leia o QR que está agora na tela do professor.'],
    'relogio': ['Data e hora do celular', 'O relógio do seu celular está diferente do horário real. Ative a data e hora automáticas e tente de novo.'],
    'sem-aluno': ['Aluno não encontrado', 'Entre de novo no app ou fale com a secretaria.'],
    'cancelado': ['Matrícula cancelada', 'Não é possível marcar presença com a matrícula cancelada. Fale com a secretaria.'],
    'outra-turma': ['QR de outra turma', 'Esse QR é de outra turma. Peça ao professor para registrar sua presença na lista.'],
    'outra-data': ['QR de outro dia', 'Esse QR não é de hoje. Leia o QR do treino de hoje.'],
    'treino-cancelado': ['Treino cancelado', 'O treino de hoje foi cancelado pela escolinha.'],
    'ja-presente': ['Você já está presente', 'O professor já confirmou sua presença neste treino.'],
    'ja-registrado': ['Presença já registrada', 'O professor já registrou sua situação neste treino.'],
    'ja-chegou': ['Chegada já enviada', 'Você já marcou a chegada. Aguarde o professor confirmar.']
  };
  function mensagem(code) { var m = MENSAGENS[code] || ['Não foi possível ler', 'Tente de novo.']; return { titulo: m[0], texto: m[1] }; }

  /** Confere assinatura e janela de tempo de um QR de turma (sem olhar o aluno). */
  function verifyTurma(text, nowMs) {
    var d = parse(text);
    if (d.kind === 'carteirinha' || d.kind === 'fixa') return { ok: false, code: 'qr-carteirinha' };
    if (d.kind !== 'turma') return { ok: false, code: 'qr-desconhecido' };
    if (!RE_ID.test(d.turma) || !RE_DATE.test(d.date) || !RE_HHMM.test(d.hhmm) || !isFinite(d.ts) || String(d.ts) !== d.tsRaw) {
      return { ok: false, code: 'qr-desconhecido' };
    }
    if (turmaSignature(d.turma, d.date, d.hhmm, d.ts) !== d.sig) return { ok: false, code: 'assinatura' };
    var age = nowMs / 1000 - d.ts;
    if (age > TURMA_MAX_AGE_S) return { ok: false, code: 'vencido', ageS: age };
    if (age < -TURMA_MAX_FUTURE_S) return { ok: false, code: 'relogio', ageS: age };
    return { ok: true, data: d, ageS: age };
  }

  var chavePresenca = function (turma, date) { return turma + '|' + date; };
  var chaveChegada = function (alunoId, date) { return alunoId + '|' + date; };

  /**
   * Decide se o aluno pode marcar a chegada com este QR.
   * @param {{text:string,nowMs:number,today:string,aluno:object,cancel:object,reg:object,cheg:object}} c
   * @returns {{ok:boolean,code?:string,key?:string,record?:object,info?:object}}
   */
  function validateArrival(c) {
    var v = verifyTurma(c.text, c.nowMs);
    if (!v.ok) return v;
    var a = c.aluno, d = v.data;
    if (!a || !a.id) return { ok: false, code: 'sem-aluno' };
    if (a.status !== 'ativo') return { ok: false, code: 'cancelado' };
    if (d.turma !== a.turma) return { ok: false, code: 'outra-turma' };
    if (d.date !== c.today) return { ok: false, code: 'outra-data' };
    if (c.cancel && c.cancel[chavePresenca(d.turma, d.date)]) return { ok: false, code: 'treino-cancelado' };
    var reg = c.reg && c.reg[chavePresenca(d.turma, d.date)] && c.reg[chavePresenca(d.turma, d.date)][a.id];
    if (reg) return { ok: false, code: reg.s === 'P' ? 'ja-presente' : 'ja-registrado', info: { s: reg.s, h: reg.h } };
    var ja = c.cheg && c.cheg[chaveChegada(a.id, d.date)];
    if (ja) return { ok: false, code: 'ja-chegou', info: { h: ja.h } };
    var key = chaveChegada(a.id, d.date);
    return { ok: true, key: key, record: { t: d.turma, h: hhmmOf(c.nowMs), em: c.nowMs } };
  }

  /** Confere o QR fixo da carteirinha física. */
  function verifyFixed(text) {
    var d = parse(text);
    if (d.kind !== 'fixa') return { ok: false, code: 'qr-desconhecido' };
    if (!RE_ID.test(d.id) || fixedSignature(d.id) !== d.sig) return { ok: false, code: 'assinatura' };
    return { ok: true, id: d.id };
  }

  /** Confere o QR rotativo da carteirinha do app (mesma regra que a Gestão já usava: até 10 min). */
  function verifyCard(text, nowMs, maxAgeS, maxFutureS) {
    var d = parse(text);
    if (d.kind !== 'carteirinha') return { ok: false, code: 'qr-desconhecido' };
    if (cardSignature(d.id, d.tsRaw) !== d.sig) return { ok: false, code: 'assinatura' };
    var age = nowMs / 1000 - d.ts;
    if (age > (maxAgeS == null ? 600 : maxAgeS) || age < -(maxFutureS == null ? 120 : maxFutureS)) return { ok: false, code: 'vencido' };
    return { ok: true, id: d.id };
  }

  /**
   * Situação de um aluno numa chamada: o que o professor gravou (reg) vale mais que a chegada (cheg).
   * estados: 'presente' | 'registrado' (falta/justificada gravada) | 'chegou' (aguarda o professor) | 'aguardando'
   */
  function arrivalState(st, alunoId, turma, date) {
    var reg = st.reg && st.reg[chavePresenca(turma, date)] && st.reg[chavePresenca(turma, date)][alunoId];
    var ch = st.cheg && st.cheg[chaveChegada(alunoId, date)];
    var chegou = ch && ch.t === turma ? ch : null;
    if (reg) return { estado: reg.s === 'P' ? 'presente' : 'registrado', s: reg.s, h: reg.h, chegouH: chegou ? chegou.h : '' };
    if (chegou) return { estado: 'chegou', h: chegou.h, chegouH: chegou.h };
    return { estado: 'aguardando', chegouH: '' };
  }

  /**
   * Quem o botão "Confirmar N que chegaram" confirma. Quem avisou falta pelo app (just) e mesmo assim chegou
   * é conflito: não entra no lote, o professor decide no botão do aluno.
   */
  function pendingArrivals(alunoIds, st, turma, date) {
    var confirmar = [], conflitos = [];
    (alunoIds || []).forEach(function (id) {
      var s = arrivalState(st, id, turma, date);
      if (s.estado !== 'chegou') return;
      var avisou = st.just && st.just[chaveChegada(id, date)];
      (avisou ? conflitos : confirmar).push({ id: id, h: s.h });
    });
    return { confirmar: confirmar, conflitos: conflitos };
  }

  /**
   * "Marcar quem não veio como falta": só marca quem não tem nenhuma situação E não chegou.
   * Quem chegou continua pendente (o professor confirma antes).
   * @param statusOf função (id) => situação já registrada/derivada ou null
   */
  function absenceCandidates(alunoIds, st, turma, date, statusOf) {
    var marcar = [], pendentesChegada = [];
    (alunoIds || []).forEach(function (id) {
      if (statusOf(id)) return;
      if (arrivalState(st, id, turma, date).estado === 'chegou') pendentesChegada.push(id);
      else marcar.push(id);
    });
    return { marcar: marcar, pendentesChegada: pendentesChegada };
  }

  var api = {
    KEY: KEY, PREFIX_TURMA: PREFIX_TURMA, PREFIX_CARTEIRINHA: PREFIX_CARTEIRINHA, PREFIX_FIXA: PREFIX_FIXA,
    TURMA_STEP_S: TURMA_STEP_S, TURMA_MAX_AGE_S: TURMA_MAX_AGE_S, TURMA_MAX_FUTURE_S: TURMA_MAX_FUTURE_S,
    fnv: fnv, cardSignature: cardSignature, turmaSignature: turmaSignature, fixedSignature: fixedSignature,
    turmaWindow: turmaWindow, turmaRenewIn: turmaRenewIn,
    buildTurmaPayload: buildTurmaPayload, buildFixedPayload: buildFixedPayload,
    parse: parse, mensagem: mensagem, MENSAGENS: MENSAGENS,
    verifyTurma: verifyTurma, verifyFixed: verifyFixed, verifyCard: verifyCard, validateArrival: validateArrival,
    arrivalState: arrivalState, pendingArrivals: pendingArrivals, absenceCandidates: absenceCandidates,
    chaveChegada: chaveChegada
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.APCheckin = api;
})(typeof window !== 'undefined' ? window : globalThis);
