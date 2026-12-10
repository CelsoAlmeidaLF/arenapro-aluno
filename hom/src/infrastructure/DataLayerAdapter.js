"use strict";
// @ts-nocheck
/* ArenaPro • núcleo compartilhado pelos dois apps (Aluno e Gestão)
   - regras de domínio (presença, assinatura do QR)
   - sincronização por coleção com 3 motores:
         firebase → os dois projetos (Aluno e Gestão) apontam para o mesmo projeto Firebase
       local    → sem servidor: cada app trabalha sozinho com dados de exemplo
   Config do Firebase: arquivo config.js (window.ARENAPRO_FIREBASE), a constante abaixo,
   ou colada na tela de conexão (fica salva no aparelho). */
const AP = (() => {
    // Para produção, cole aqui a config do seu projeto Firebase (ou use a tela "Conexão" do App de Gestão)
    const FIREBASE_CONFIG = null;
    const FB_VER = '10.12.2';
    let PFX = 'ap_';
    const KEY = 'ARENAPRO-K1';
    const pad = n => String(n).padStart(2, '0');
    const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const today = () => ymd(new Date());
    function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    } return h >>> 0; }
    const seedStatus = (id, date) => { const h = fnv(id + '|' + date) % 100; return h < 82 ? 'P' : h < 92 ? 'F' : 'J'; };
    const sig = (id, ts) => fnv(id + '|' + ts + '|' + KEY).toString(36);
    // Situação de um aluno num treino: chamada feita > falta avisada pelo aluno > histórico de exemplo
    function presenca(st, a, t, d) {
        const r = st.reg?.[t + '|' + d]?.[a.id];
        if (r)
            return r;
        if (a.turma !== t)
            return null;
        const j = st.just?.[a.id + '|' + d];
        if (j)
            return { s: 'J', m: 'aviso', motivo: j.motivo, obs: j.obs };
        if (a.seed && d < today() && !st.cancel?.[t + '|' + d] && d >= (a.desde || ''))
            return { s: seedStatus(a.id, d), m: 'qr' };
        return null;
    }
    /* ---------- dados de exemplo (usados pela Gestão e pelo modo demonstração do Aluno) ---------- */
    const uid = () => Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-4);
    const CAMPOS = ['Campo 1 • Grama sintética', 'Campo 2 • Grama natural', 'Quadra coberta'];
    const FORMAS = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Transferência'];
    const MSN = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const mesNome = r => { const [y, m] = r.split('-'); return MSN[m - 1] + '/' + y; };
    function seed() {
        const profs = [{ id: 'p1', nome: 'Ricardo Mendes', tel: '(11) 95555-1010', email: 'ricardo@arenapro.example', cref: '012345-G/SP', espec: 'Técnico de linha' },
            { id: 'p2', nome: 'Ana Beatriz Costa', tel: '(11) 95555-2020', email: 'ana@arenapro.example', cref: '023456-G/SP', espec: 'Técnico de linha' },
            { id: 'p3', nome: 'Diego Fernandes', tel: '(11) 95555-3030', email: 'diego@arenapro.example', cref: '034567-G/SP', espec: 'Preparador de goleiros' }];
        const turmas = [{ id: 't9', nome: 'Sub-9 Tarde', cat: 'Sub-9', dias: [1, 3], ini: '15:00', fim: '16:00', campo: CAMPOS[1], prof: 'p2', vagas: 16, valor: 160 },
            { id: 't11', nome: 'Sub-11 Manhã', cat: 'Sub-11', dias: [2, 4], ini: '09:00', fim: '10:15', campo: CAMPOS[0], prof: 'p1', vagas: 18, valor: 180 },
            { id: 't13', nome: 'Sub-13 Noite', cat: 'Sub-13', dias: [1, 3], ini: '18:30', fim: '19:45', campo: CAMPOS[0], prof: 'p1', vagas: 20, valor: 200 }];
        const L = [['AP-1057', 'Pedro Silva', 't9', 'Carlos Silva', '2018-03-14'], ['AP-1061', 'Miguel Rocha', 't9', 'Paula Rocha', '2018-07-02'], ['AP-1063', 'Arthur Lima', 't9', 'Renato Lima', '2017-11-21'], ['AP-1066', 'Heitor Souza', 't9', 'Juliana Souza', '2018-01-09'], ['AP-1070', 'Davi Nunes', 't9', 'Marcos Nunes', '2017-09-30'], ['AP-1072', 'Gael Pereira', 't9', 'Fernanda Pereira', '2018-05-17'],
            ['AP-1042', 'Lucas Silva', 't11', 'Carlos Silva', '2016-02-11'], ['AP-1043', 'Enzo Martins', 't11', 'Cláudia Martins', '2015-10-03'], ['AP-1045', 'Rafael Costa', 't11', 'André Costa', '2016-06-25'], ['AP-1048', 'Bernardo Alves', 't11', 'Simone Alves', '2015-12-12'], ['AP-1050', 'Theo Ribeiro', 't11', 'Bruno Ribeiro', '2016-04-08'], ['AP-1051', 'Lívia Gomes', 't11', 'Patrícia Gomes', '2016-08-19'], ['AP-1053', 'Samuel Dias', 't11', 'Tatiane Dias', '2015-11-27'],
            ['AP-1031', 'Gustavo Araújo', 't13', 'Roberto Araújo', '2013-05-05'], ['AP-1033', 'Felipe Moura', 't13', 'Daniela Moura', '2014-01-22'], ['AP-1035', 'João Pedro Melo', 't13', 'Sérgio Melo', '2013-09-14'], ['AP-1036', 'Nicolas Teixeira', 't13', 'Vanessa Teixeira', '2013-12-01'], ['AP-1038', 'Matheus Cardoso', 't13', 'Luciana Cardoso', '2014-03-18']];
        const POS = ['Goleiro', 'Zagueiro', 'Lateral', 'Volante', 'Meia', 'Meia-atacante', 'Ponta', 'Atacante'], SG = ['O+', 'A+', 'B+', 'O-', 'A-', 'AB+'];
        const alunos = L.map(([id, nome, turma, resp, nasc], i) => ({ id, nome, turma, resp, nasc, pos: id === 'AP-1042' ? 'Meia-atacante' : POS[fnv(id) % POS.length], camisa: id === 'AP-1042' ? '10' : String(1 + fnv(nome) % 23), sangue: id === 'AP-1042' ? 'O+' : SG[fnv(id + nome) % SG.length], tel: `(11) 9${String(fnv(id) % 9000 + 1000)}-${String(fnv(nome) % 9000 + 1000)}`, email: '', obs: '', status: 'ativo', desde: '2024-02-01', seed: true }));
        const cob = [], atraso = new Set(['AP-1066|2026-11', 'AP-1036|2026-10', 'AP-1036|2026-11', 'AP-1042|2026-12', 'AP-1057|2026-12']);
        alunos.forEach(a => {
            const t = turmas.find(x => x.id === a.turma);
            for (let m = 7; m <= 12; m++) {
                const ref = `2026-${pad(m)}`, k = a.id + '|' + ref;
                let paga = !atraso.has(k);
                if (m === 12 && fnv(k) % 2 === 0)
                    paga = false;
                const dia = m === 12 ? 1 + fnv(k) % 8 : 3 + fnv(k) % 9;
                cob.push({ id: uid(), aluno: a.id, ref, desc: 'Mensalidade ' + mesNome(ref), valor: t.valor, venc: ref + '-10', status: paga ? 'paga' : 'aberta', pagoEm: paga ? `${ref}-${pad(dia)}` : '', forma: paga ? FORMAS[fnv(k) % 3] : '' });
            }
        });
        const desp = [];
        for (let m = 7; m <= 12; m++) {
            const r = `2026-${pad(m)}`;
            desp.push({ id: uid(), desc: 'Aluguel dos campos', cat: 'Aluguel de campo', valor: 2400, data: r + '-05' }, { id: uid(), desc: 'Salários dos professores', cat: 'Salários', valor: 6500, data: r + '-05' });
        }
        desp.push({ id: uid(), desc: 'Bolas e coletes', cat: 'Material esportivo', valor: 380, data: '2026-08-14' }, { id: uid(), desc: 'Uniformes de jogo', cat: 'Uniformes', valor: 1200, data: '2026-08-20' }, { id: uid(), desc: 'Inscrição Copa Zona Sul', cat: 'Arbitragem e inscrições', valor: 240, data: '2026-11-10' }, { id: uid(), desc: 'Reparo de rede do gol', cat: 'Manutenção', valor: 300, data: '2026-10-07' });
        const eventos = [{ id: uid(), titulo: 'Reunião de pais', tipo: 'Reunião', turma: '', data: '2026-12-12', ini: '10:00', fim: '11:00', local: 'Sala de reuniões' },
            { id: uid(), titulo: 'Avaliação física', tipo: 'Avaliação', turma: 't13', data: '2026-12-14', ini: '18:30', fim: '19:45', local: CAMPOS[0] },
            { id: uid(), titulo: 'Festival de fim de ano', tipo: 'Evento', turma: '', data: '2026-12-19', ini: '08:00', fim: '12:00', local: CAMPOS[0] }];
        const camps = [{ id: 'c1', nome: 'Copa Zona Sul', turma: 't11', local: 'Clube Vila Mariana', ini: '2026-11-21', fim: '2026-12-13', jogos: [
                    { id: uid(), data: '2026-11-21', hora: '10:00', adv: 'EC Vila Mariana', mando: 'Casa', fase: 'Fase de grupos', gp: 3, gc: 1 },
                    { id: uid(), data: '2026-11-28', hora: '09:00', adv: 'Pequenos Craques', mando: 'Fora', fase: 'Fase de grupos', gp: 1, gc: 1 },
                    { id: uid(), data: '2026-12-05', hora: '10:00', adv: 'Juventus da Mooca', mando: 'Casa', fase: 'Quartas', gp: 2, gc: 0 },
                    { id: uid(), data: '2026-12-12', hora: '09:00', adv: 'Atlético Saúde', mando: 'Fora', fase: 'Semifinal', gp: '', gc: '' }
                ] },
            { id: 'c2', nome: 'Liga Paulistana de Base', turma: 't13', local: 'Centro Esportivo Ibirapuera', ini: '2027-02-06', fim: '2027-05-29', jogos: [] }];
        const avisos = [{ id: uid(), titulo: 'Festival de fim de ano', msg: 'Sábado, 19/12, a partir das 8h no Campo 1. Todas as categorias jogam.', dest: 'todos', alvo: alunos.map(a => a.id), em: '2026-12-08T18:20' },
            { id: uid(), titulo: 'Recesso', msg: 'Não haverá treinos de 21/12 a 04/01.', dest: 'todos', alvo: alunos.map(a => a.id), em: '2026-12-05T10:00' }];
        return { profs, turmas, alunos, cob, desp, eventos, camps, avisos, reg: {}, cancel: {}, just: {}, comp: {} };
    }
    /* ---------- sincronização ---------- */
    const LIST = ['alunos', 'turmas', 'profs', 'cob', 'desp', 'eventos', 'camps', 'avisos'], MAP = ['reg', 'cancel', 'just', 'comp'];
    const enc = k => k.replace(/\|/g, '~'), dec = k => k.replace(/~/g, '|');
    let mode = 'local', api = null, cols = [], writable = [], onData = () => { }, onStatus = () => { };
    const loaded = new Set(), synced = {}, queue = [];
    let running = 0;
    let remoteFbCfg = null;
    const fbConfig = () => { if (remoteFbCfg && remoteFbCfg.projectId)
        return remoteFbCfg; if (window.ARENAPRO_FIREBASE && window.ARENAPRO_FIREBASE.projectId)
        return window.ARENAPRO_FIREBASE; if (FIREBASE_CONFIG)
        return FIREBASE_CONFIG; return null; };
    async function loadServerConfig() {
        try {
            const r = await fetch('firebase-config.json', { cache: 'no-store' });
            if (!r.ok)
                return null;
            const j = await r.json();
            if (j && j.tenantId)
                PFX = String(j.tenantId).replace(/[^a-zA-Z0-9_-]/g, '') + '_ap_';
            if (j && j.enabled && j.firebase && j.firebase.projectId) {
                remoteFbCfg = j.firebase;
                return remoteFbCfg;
            }
            if (j && j.projectId) {
                remoteFbCfg = j;
                return remoteFbCfg;
            }
        }
        catch (e) { }
        return null;
    }
    const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    function firebaseApi() {
        const fs = firebase.firestore();
        return { sub(col, next, err) { fs.collection(PFX + col).onSnapshot({ includeMetadataChanges: true }, s => next(s.docs.map(d => ({ id: d.id, data: d.data() })), s.metadata.fromCache), e => err(e.code || 'unavailable')); },
            set: (c, i, d) => fs.collection(PFX + c).doc(i).set(d), del: (c, i) => fs.collection(PFX + c).doc(i).delete() };
    }
    function received(col, docs) {
        const prev = {};
        let val;
        if (MAP.includes(col)) {
            val = {};
            docs.forEach(d => { const v = d.data?.v; val[dec(d.id)] = v; prev[d.id] = JSON.stringify({ v }); });
        }
        else {
            val = docs.map(d => { const it = Object.assign({}, d.data); it.id = d.id; return it; });
            val.forEach(it => prev[it.id] = JSON.stringify(it));
        }
        synced[col] = prev;
        return val;
    }
    function serial(col, val) {
        const out = {};
        if (MAP.includes(col))
            for (const [k, v] of Object.entries(val || {})) {
                if (v !== undefined)
                    out[enc(k)] = JSON.stringify({ v });
            }
        else
            (val || []).forEach(it => { if (it && it.id)
                out[it.id] = JSON.stringify(it); });
        return out;
    }
    function pump() {
        while (running < 4 && queue.length) {
            const job = queue.shift();
            running++;
            const p = job.op === 'set' ? api.set(job.col, job.id, job.data) : api.del(job.col, job.id);
            Promise.resolve(p).catch(e => onStatus('werr', (e && e.code) || 'erro')).finally(() => { running--; pump(); if (!running && !queue.length)
                onStatus('saved'); });
        }
    }
    const isReady = () => mode !== 'local' && loaded.size >= cols.length;
    function push(state) {
        if (!isReady())
            return 0;
        let n = 0;
        for (const col of writable) {
            const cur = serial(col, state[col]), prev = synced[col] || {};
            for (const id in cur)
                if (cur[id] !== prev[id]) {
                    queue.push({ op: 'set', col, id, data: JSON.parse(cur[id]) });
                    n++;
                }
            for (const id in prev)
                if (!(id in cur)) {
                    queue.push({ op: 'del', col, id });
                    n++;
                }
            synced[col] = cur;
        }
        if (n) {
            onStatus('saving');
            pump();
        }
        return n;
    }
    async function start(o) {
        cols = o.cols;
        writable = o.writable;
        onData = o.onData;
        onStatus = o.onStatus || onStatus;
        {
            await loadServerConfig();
            const cfg = fbConfig();
            if (!cfg) {
                mode = 'local';
                onStatus('local');
                return mode;
            }
            try {
                await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-compat.js`);
                await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore-compat.js`);
                if (!firebase.apps.length)
                    firebase.initializeApp(cfg);
                try {
                    firebase.firestore().enablePersistence({ synchronizeTabs: true }).catch(() => { });
                }
                catch (e) { }
                api = firebaseApi();
                mode = 'firebase';
            }
            catch (e) {
                mode = 'local';
                onStatus('fbfail');
                return mode;
            }
        }
        onStatus('connecting');
        const timer = setTimeout(() => { if (loaded.size < cols.length)
            onStatus('slow'); }, 10000);
        cols.forEach(col => api.sub(col, (docs, fromCache) => {
            const val = received(col, docs);
            if (!fromCache && !loaded.has(col)) {
                loaded.add(col);
                if (loaded.size === cols.length) {
                    clearTimeout(timer);
                    onStatus('online');
                }
            }
            onData(col, val, !fromCache);
        }, code => { clearTimeout(timer); onStatus('error', code); }));
        return mode;
    }
    return { KEY, pad, ymd, today, fnv, seedStatus, sig, presenca, LIST, MAP,
        seed, sync: { start, push, mode: () => mode, ready: isReady, hasFirebase: () => !!fbConfig(), fixedConfig: () => !!(window.ARENAPRO_FIREBASE && window.ARENAPRO_FIREBASE.projectId) || !!FIREBASE_CONFIG,
            setFirebase(cfg) { try {
                cfg ? localStorage.setItem('arenapro_firebase', JSON.stringify(cfg)) : localStorage.removeItem('arenapro_firebase');
            }
            catch (e) { } } } };
})();
