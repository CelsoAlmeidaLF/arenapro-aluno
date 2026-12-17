{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
/* RECURSOS seguem o aparelho (DeviceProfile); o LAYOUT segue a largura, por CSS. */
const PHONE=!!(window.APDevice&&window.APDevice.isPhone&&window.APDevice.isPhone());
$$('.phone-only').forEach(e=>{e.hidden=!PHONE});$$('.no-phone').forEach(e=>{e.hidden=PHONE});
const {pad,ymd,today,presenca,sync}=AP;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pd=s=>{const [y,m,d]=String(s).split('-');return new Date(+y,m-1,+(d||1))};
const br=s=>{if(!s)return'';const d=typeof s==='string'?pd(s):s;return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`};
const brl=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const DS=['dom','seg','ter','qua','qui','sex','sáb'],DL=['domingo','segunda','terça','quarta','quinta','sexta','sábado'],MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const ini=n=>String(n).trim().split(/\s+/).filter(Boolean).map((p,i,a)=>i===0||i===a.length-1?p[0]:'').join('').slice(0,2).toUpperCase();
const CORES=['var(--av-1)','var(--av-2)','var(--av-3)','var(--av-4)','var(--av-5)','var(--av-6)'],cor=id=>CORES[AP.fnv(id)%CORES.length];
const at=(d,t)=>{const [h,m]=String(t||'00:00').split(':');const x=new Date(d);x.setHours(+h,+m,0,0);return x};
const ECOR={'Aula extra':'#22d3ee','Avaliação':'#fbbf24','Reunião':'#a78bfa','Amistoso':'#f472b6','Evento':'#60a5fa',jogo:'#f87171',cancel:'#f87171'};
const STEP=30;
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

const COLS=['alunos','turmas','profs','cob','eventos','camps','avisos','reg','cancel','just','comp','cheg'];
let st=Object.assign({alunos:[],turmas:[],profs:[],cob:[],eventos:[],camps:[],avisos:[],reg:{},cancel:{},just:{},comp:{},cheg:{}},store.get('arenapro_aluno_cache',{}));
let me=store.get('arenapro_aluno_id',null),conn='connecting',got=new Set(),demo=false;
const A=()=>st.alunos.find(a=>a.id===me),T=()=>st.turmas.find(t=>t.id===A()?.turma),P=id=>st.profs.find(p=>p.id===id);
function salvar(){store.set('arenapro_aluno_cache',st);return sync.push(st)}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.k);toast.k=setTimeout(()=>t.classList.remove('on'),2600)}
let sheetFrom=null;
function openSheet(h){const pan=$('#shpan'),sh=$('#sh');if(!sh.classList.contains('on'))sheetFrom=document.activeElement;
  pan.innerHTML=`<button type="button" class="sheet-x" data-close aria-label="Fechar">${APIcons.svg('x')}</button>`+h;
  const t=pan.querySelector('h3');sh.setAttribute('aria-label',t?t.textContent:'Detalhes');sh.classList.add('on');pan.scrollTop=0;
  const first=pan.querySelector('form input:not([type=hidden]),form select,form textarea')||pan.querySelector('.btn.pri')||pan.querySelector('.sheet-x');setTimeout(()=>first&&first.focus({preventScroll:true}),30)}
function closeSheet(){const sh=$('#sh');if(!sh.classList.contains('on'))return;sh.classList.remove('on');const f=sheetFrom;sheetFrom=null;if(f&&document.contains(f)&&f.focus)f.focus({preventScroll:true})}
document.addEventListener('keydown',e=>{if(e.key!=='Tab'||!$('#sh').classList.contains('on'))return;
  const f=[...$('#shpan').querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}});
const emptyIc=(ic,t,sub)=>`<div class="empty has-ic">${APIcons.svg(ic)}<b>${t}</b>${sub?`<span>${sub}</span>`:''}</div>`;

/* ---------- conexão ---------- */
const CONN={connecting:['','Conectando à escolinha…'],slow:['warn','A escolinha está demorando a responder; os dados podem estar desatualizados'],online:['on','Conectado à escolinha • atualizado em tempo real'],saving:['on','Enviando…'],saved:['on','Conectado • tudo enviado'],
  local:['warn','Modo demonstração (sem servidor)'],fbfail:['warn','Não foi possível carregar o Firebase'],error:['warn','Erro de conexão com a escolinha'],werr:['warn','Não foi possível enviar: verifique sua permissão de acesso']};
function setConn(s,code){conn=s;const [k,t]=CONN[s]||CONN.connecting;['#conn','#lconn'].forEach(sel=>{const el=$(sel);el.classList.remove('c-on','c-warn');if(k)el.classList.add('c-'+k);el.querySelector('span').textContent=t+(s==='error'&&code?` (${code})`:'')});
  if(s==='werr')toast(CONN.werr[1]);
  $('#demohint').hidden=sync.mode()==='firebase';
  if(['local','fbfail'].includes(s)&&!st.alunos.length){demo=true;Object.assign(st,AP.seed())}
  if(s==='saved')envioConcluido();if(s==='werr')envioFalhou();
  if(['local','fbfail','error'].includes(s))render()}

/* ---------- regras ---------- */
function proximo(){const t=T();if(!t)return null;const now=new Date();for(let i=0;i<21;i++){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+i);if(!t.dias.includes(d.getDay()))continue;if(at(d,t.fim)>now)return d}return null}
function historico(){const a=A(),t=T();if(!a||!t)return[];const out=[];for(let i=0;i<60;i++){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);const k=ymd(d);
  if(!t.dias.includes(d.getDay())||st.cancel[t.id+'|'+k]||k<(a.desde||''))continue;if(i===0&&!st.reg[t.id+'|'+k]?.[a.id])continue;
  const r=presenca(st,a,t.id,k);if(r)out.push({d,k,...r})}return out}
const freqPct=h=>{const p=h.filter(x=>x.s==='P').length,f=h.filter(x=>x.s==='F').length;return p+f?Math.round(p*100/(p+f)):null};
const cst=c=>c.status==='paga'?'paga':c.status==='cancelada'?'cancelada':c.venc<today()?'atrasada':'aberta';
const minhas=()=>st.cob.filter(c=>c.aluno===me);
const abertas=()=>minhas().filter(c=>['aberta','atrasada'].includes(cst(c))).sort((a,b)=>a.venc.localeCompare(b.venc));
const pagas=()=>minhas().filter(c=>c.status==='paga').sort((a,b)=>(b.pagoEm||'').localeCompare(a.pagoEm||''));
const meusAvisos=()=>st.avisos.filter(v=>(v.alvo||[]).includes(me)).sort((a,b)=>(b.em||'').localeCompare(a.em||''));
const lidos=()=>store.get('arenapro_lidos_'+me,[]);
function agenda(){const a=A(),t=T();if(!a)return[];const h=today(),lim=new Date();lim.setDate(lim.getDate()+21);const L=ymd(lim),out=[];
  st.eventos.filter(e=>(!e.turma||e.turma===a.turma)&&e.data>=h&&e.data<=L).forEach(e=>out.push({d:e.data,h:e.ini,t:e.titulo,s:`${e.tipo} • ${e.ini}–${e.fim} • ${e.local||''}`,c:ECOR[e.tipo]||'#60a5fa'}));
  st.camps.filter(c=>c.turma===a.turma).forEach(c=>(c.jogos||[]).filter(j=>j.data>=h&&j.data<=L).forEach(j=>out.push({d:j.data,h:j.hora,t:`${c.nome}: ArenaPro x ${j.adv}`,s:`${j.fase} • ${j.hora} • ${j.mando==='Casa'?'em casa':'fora'}`,c:ECOR.jogo})));
  if(t)Object.keys(st.cancel).forEach(k=>{const [tid,d]=k.split('|');if(tid===t.id&&d>=h&&d<=L)out.push({d,h:t.ini,t:'Treino cancelado',s:`${st.cancel[k]} • ${t.ini}`,c:ECOR.cancel})});
  return out.sort((x,y)=>(x.d+x.h).localeCompare(y.d+y.h))}

/* ---------- telas ---------- */
function rInicio(){
  const a=A(),t=T(),h=historico(),fq=freqPct(h),n=proximo(),now=new Date();
  let html=a.status==='cancelado'?`<div class="alert bad"><span><b>Matrícula cancelada</b> em ${br(a.cancelEm)}. Fale com a secretaria para reativar.</span></div>`:'';
  const hr=now.getHours(),sauda=hr<12?'Bom dia':hr<18?'Boa tarde':'Boa noite';
  html=`<div><h2 class="page-title">${sauda}, ${esc(a.nome.split(' ')[0])}</h2><p class="page-sub">${DL[now.getDay()][0].toUpperCase()+DL[now.getDay()].slice(1)}, ${now.getDate()} de ${['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][now.getMonth()]}</p></div>`+html;
  html+=`<div class="cols"><div class="hero"><div class="who"><span class="av lg" style="background:${cor(a.id)}">${esc(ini(a.nome))}</span><div><h2>${esc(a.nome)}</h2><p class="sub">${t?`${esc(t.nome)} · ${t.dias.map(x=>DS[x]).join('/')} ${t.ini}`:'Sem turma'}</p></div></div>
  <div class="metrics"><div><b>${fq==null?'—':fq+'%'}</b><span>Frequência</span></div><div><b class="txt">${esc(a.pos||'—')}</b><span>Posição</span></div><div><b>${esc(a.camisa||'—')}</b><span>Camisa</span></div></div>
  ${marcarPresencaHtml(a,t)}
  <a class="btn${PHONE&&a.status==='ativo'?'':' pri'} btn-block" href="#carteirinha">${APIcons.svg('qr','sm')}Mostrar QR Code</a></div>`;
  if(t&&n&&a.status!=='cancelado'){const k=ymd(n),j=st.just[a.id+'|'+k],cx=st.cancel[t.id+'|'+k],ini_=at(n,t.ini),lim=new Date(ini_-36e5),pode=now<lim&&!cx;
    const am=new Date();am.setDate(am.getDate()+1);const q=k===today()?'Hoje':k===ymd(am)?'Amanhã':DL[n.getDay()][0].toUpperCase()+DL[n.getDay()].slice(1)+', '+br(n).slice(0,5);
    const reg=st.reg[t.id+'|'+k]?.[a.id],ch=APCheckin.arrivalState(st,a.id,t.id,k);
    const badge=cx?'<span class="pill sF">Cancelado</span>':reg?.s==='P'?'<span class="pill sP">Presente</span>':ch.estado==='chegou'?'<span class="pill sC">Chegou</span>':j?'<span class="pill sJ">Falta avisada</span>':'<span class="pill sP">Confirmado</span>';
    html+=`<div class="card"><div class="card-h"><h3>Próximo treino</h3>${badge}</div>
    <div class="when">${q}, ${t.ini}–${t.fim}</div><div class="place">${esc(t.campo)}</div>
    ${cx?`<div class="alert bad" style="margin-top:var(--s-3)"><span>Cancelado pela escolinha: ${esc(cx)}</span></div>`:''}
    ${j&&!cx?`<div class="alert warn" style="margin-top:var(--s-3)"><span><b>Falta avisada:</b> ${esc(j.motivo)}</span></div>`:''}
    ${ch.estado==='chegou'&&!cx?`<p class="sm" role="status" style="margin:var(--s-3) 0 0"><b>Chegada enviada às ${esc(ch.h)}.</b> Aguardando o professor confirmar.</p>`:''}
    ${cx?'':`<div class="btns" style="margin-top:var(--s-4)">${j?`<button class="btn" data-act="undo" ${pode?'':'disabled'}>Vou comparecer</button>`:`<button class="btn" data-act="just" ${pode?'':'disabled'}>Avisar falta</button>`}</div>
    <p class="deadline">${pode?`Avisos até ${pad(lim.getHours())}:${pad(lim.getMinutes())}${k===today()?' de hoje':' de '+br(n).slice(0,5)}`:'Prazo para avisar falta encerrado'}</p>`}</div>`}
  const ab=abertas(),c0=ab[0];
  if(c0)html+=`<a class="card" href="#financeiro" style="text-decoration:none;color:inherit;display:block"><div class="card-h"><h3>Mensalidade</h3>${pillCob(c0)}</div><div class="split"><div class="grow"><div class="amount">${brl(c0.valor)}</div><div class="place truncate">Vence ${br(c0.venc)}${ab.length>1?` · +${ab.length-1} em aberto`:''}</div></div>${APIcons.svg('chevronRight')}</div></a>`;
  const ag=agenda().slice(0,3);
  if(a.eval&&window.APEval){const med=APEval.medicalStatus(a.atestadoVal);html+=`<div class="card"><div class="card-h"><h3>Evolução Técnica</h3><span class="pill sP">Média ${APEval.average(a.eval)}/10</span></div>${APEval.radarSvg(a.eval,200)}<p class="xs mu" style="text-align:center;margin-top:6px">Atestado médico: <b>${med.label}</b>${a.atestadoVal?' · até '+br(a.atestadoVal):''}</p></div>`}
  if(a.plano||a.convenio||a.condicaoMedica){html+=`<div class="card"><div class="card-h"><h3>Matrícula, Saúde e Contrato</h3><button type="button" class="btn" style="padding:4px 10px;font-size:12px" onclick="window.print()">PDF / GOV.BR</button></div>${a.plano?`<p class="sm"><b>Plano:</b> ${esc(a.plano)}</p>`:''}${a.convenio?`<p class="sm"><b>Convênio:</b> ${esc(a.convenio)}</p>`:''}${a.condicaoMedica?`<p class="sm"><b>Alerta Médico:</b> <span class="pill sF">${esc(a.condicaoMedica)}</span></p>`:''}</div>`}
  html+=`<div class="card"><div class="card-h"><h3>Agenda</h3></div>${ag.length?ag.map(x=>{const d=pd(x.d);return `<div class="ag"><div class="date" style="--c:${x.c}"><b>${pad(d.getDate())}</b><span>${MS[d.getMonth()]}</span></div><div class="grow"><div class="strong truncate">${esc(x.t)}</div><div class="sm mu truncate">${esc(x.s)}</div></div></div>`}).join(''):emptyIc('calendar','Sem eventos nas próximas semanas','Treinos, jogos e avisos da escolinha aparecem aqui.')}</div>`;
  html+='</div>';$('#inicio-conteudo').innerHTML=html;
}
const pitch=`<svg class="pitch" viewBox="0 0 320 202" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-width="1.6"><rect x="8" y="8" width="304" height="186" rx="2"/><line x1="160" y1="8" x2="160" y2="194"/><circle cx="160" cy="101" r="30"/><rect x="8" y="56" width="40" height="90"/><rect x="272" y="56" width="40" height="90"/></svg>`;
function rCard(){
  const a=A(),t=T(),off=a.status!=='ativo',ds=a.desde?br(a.desde).slice(3):'—';
  $('#front').className='face front'+(off?' off':'');
  $('#front').innerHTML=`${pitch}<div class="f-top"><div><b>ARENAPRO</b><small>Carteira digital do atleta</small></div><span class="chip">${off?'INATIVA':'ATIVO'}</span></div>
  <div class="f-mid"><div class="photo" style="background:${cor(a.id)}">${esc(ini(a.nome))}</div><div><h2>${esc(a.nome)}</h2><p>${esc(a.pos||'Atleta')}</p><p>${esc(t?.nome||'Sem turma')}</p></div><div class="f-num">${esc(a.camisa||'')}</div></div>
  <div class="f-bot"><div>Matrícula<b>${esc(a.id)}</b></div><div>Desde<b>${ds}</b></div><div>Validade<b>12/${new Date().getFullYear()+1}</b></div></div>`;
  $('#back').innerHTML=`<div class="f-top"><div><b>DADOS DO ATLETA</b><small>Em caso de emergência</small></div></div>
  <dl class="kv"><dt>Responsável</dt><dd>${esc(a.resp)}</dd><dt>Telefone</dt><dd>${esc(a.tel||'—')}</dd><dt>Sangue</dt><dd>${esc(a.sangue||'—')}</dd><dt>Professor</dt><dd>${esc(P(t?.prof)?.nome||'—')}</dd></dl><span></span>`;
  $('#qrbox').hidden=off;$('#bfull').disabled=off;
  $('#qcode').textContent=$('#fcode').textContent=a.id;$('#fname').textContent=a.nome;lastP='';drawQR();
  const cm=$('#cart-marcar');if(cm)cm.innerHTML=PHONE?marcarPresencaHtml(a,t,true):'<p class="hint" style="margin:0;text-align:center">Marcar presença com o QR da turma funciona só no celular. Aqui você mostra a carteirinha ao professor.</p>';
}
let lastP='';
function drawQR(){const a=A();if(!a||a.status!=='ativo')return;const ts=Math.floor(Date.now()/1000/STEP)*STEP,p=`AP1|${a.id}|${ts}|${AP.sig(a.id,ts)}`;
  if(p!==lastP){lastP=p;try{const q=qrcode(0,'M');q.addData(p);q.make();const s=q.createSvgTag({cellSize:4,margin:2,scalable:true});$('#qr').innerHTML=s;$('#qr2').innerHTML=s}catch(e){$('#qr').textContent='Não foi possível gerar o QR.'}}
  const left=STEP-Math.floor(Date.now()/1000)%STEP;$('#qbar').style.width=(left/STEP*100)+'%';$('#qtime').textContent=$('#ftime').textContent=`Renova em ${left}s`}
function rFreq(){
  const h=historico(),fq=freqPct(h),c={P:0,F:0,J:0};h.forEach(x=>c[x.s]++);
  const MN={qr:'QR na entrada',cart:'carteirinha',turma:'QR da turma, confirmado pelo professor',foto:'QR por foto',codigo:'código digitado',manual:'pelo professor',aviso:'avisada pelo app'};
  $('#freq').innerHTML=`<div class="card stack"><div class="big"><b>${fq==null?'—':fq+'%'}</b><p>de presença em ${h.length} treinos</p></div>
  <div class="counts"><div><b class="sP">${c.P}</b><span>Presenças</span></div><div><b class="sF">${c.F}</b><span>Faltas</span></div><div><b class="sJ">${c.J}</b><span>Justificadas</span></div></div>
  <div class="dots" aria-hidden="true">${h.slice().reverse().map(x=>`<i class="${x.s}" title="${br(x.d)}"></i>`).join('')}</div>
  <p class="xs mu">Faltas justificadas não contam contra a frequência.</p></div>
  <div class="card"><div class="card-h"><h3>Últimos treinos</h3></div><div class="list">${h.slice(0,10).map(x=>`<div class="item"><div class="dleft"><b>${pad(x.d.getDate())}</b><span>${DS[x.d.getDay()]}</span></div><div class="body"><span class="t">${{P:'Presente',F:'Falta',J:'Justificada'}[x.s]}</span><span class="s">${x.h?x.h+' · ':''}${MN[x.m]||''}</span></div><span class="pill s${x.s}">${x.s==='P'?'✓':x.s==='F'?'Falta':'Just.'}</span></div>`).join('')||emptyIc('chart','Nenhum treino registrado ainda','A presença aparece aqui depois do primeiro treino.')}</div></div>`;
}
function pillCob(c){const cp=st.comp[c.id];if(cp?.status==='analise')return '<span class="pill sC">Em análise</span>';if(cp?.status==='recusado')return '<span class="pill sF">Comprovante recusado</span>';
  const s=cst(c);if(s==='atrasada')return '<span class="pill sF">Atrasada</span>';const d=Math.round((pd(c.venc)-pd(today()))/864e5);return `<span class="pill ${d<=3?'sJ':'sP'}">${d===0?'Vence hoje':d===1?'Vence amanhã':'Vence em '+d+' dias'}</span>`}
let verTodos=false;
const rot=d=>{const m=String(d).match(/^Mensalidade (.+)$/i);return m?m[1].replace(/^./,x=>x.toUpperCase()):d};
function rFin(){
  const a=A(),t=T(),ab=abertas(),pg=pagas(),ano=String(new Date().getFullYear());
  const tot=ab.reduce((s,c)=>s+c.valor,0),noAno=pg.filter(c=>(c.pagoEm||'').startsWith(ano)).reduce((s,c)=>s+c.valor,0);
  const lista=verTodos?pg:pg.slice(0,4);
  $('#fin').innerHTML=`<div class="sum"><span class="lb">Em aberto</span><span class="vl">${brl(tot)}</span><span class="nx">${ab[0]?'Próximo vencimento '+br(ab[0].venc):'Tudo em dia'}</span>
  <div class="row2"><div><b>${brl(noAno)}</b><span>Pago em ${ano}</span></div><div><b>${t?brl(t.valor):'—'}</b><span>Mensalidade</span></div></div></div>
  ${ab.length?`<div class="card"><div class="card-h"><h3>Para pagar</h3></div>${ab.map(c=>{const cp=st.comp[c.id];return `<div class="bill"><div class="split"><div class="grow"><div class="strong truncate">${esc(c.desc)}</div><div class="sm mu">Vence ${br(c.venc)}</div></div><div class="amount" style="font-size:var(--fs-lg)">${brl(c.valor)}</div></div>
    ${cp?.status==='recusado'?`<div class="alert bad"><span>Comprovante recusado: ${esc(cp.motivo||'sem motivo')}. Envie outro.</span></div>`:''}
    <div class="split">${pillCob(c)}${cp?.status==='analise'?`<span class="xs mu">Enviado ${br(cp.at.slice(0,10))}</span>`:`<button class="btn pri btn-sm" data-pagar="${esc(c.id)}">Pagar</button>`}</div></div>`}).join('')}</div>`:''}
  <div class="card"><div class="card-h"><h3>Pagamentos</h3>${pg.length>4?`<button class="btn btn-ghost btn-sm" data-act="vertodos">${verTodos?'Ver menos':'Ver todos'}</button>`:''}</div><div class="list">${lista.map(c=>`<button class="item" data-rec="${esc(c.id)}"><span class="ico">${APIcons.svg('check','sm')}</span><span class="body"><span class="t">${esc(rot(c.desc))}</span><span class="s">${/^Mensalidade/i.test(c.desc)?'Mensalidade · ':''}${br(c.pagoEm)} · ${esc(c.forma||'')}</span></span><span class="trail num">${brl(c.valor)}</span></button>`).join('')||emptyIc('wallet','Nenhum pagamento ainda','Os recibos aparecem aqui depois da conferência da escolinha.')}</div></div>`;
}
function rAvisos(){const l=meusAvisos(),li=lidos();$('#alist').innerHTML=l.map(v=>`<article class="notice"><h4>${li.includes(v.id)?'':'<span class="new"></span>'}<span class="truncate">${esc(v.titulo)}</span></h4><p>${esc(v.msg)}</p><time>${br((v.em||'').slice(0,10))} · ${(v.em||'').slice(11,16)}</time></article>`).join('')||emptyIc('bell','Nenhum aviso por enquanto','Os avisos da escolinha chegam por aqui.')}
function bell(){const li=lidos();$('#bell').classList.toggle('on',meusAvisos().some(v=>!li.includes(v.id)))}

const PREFS_KEY='arenapro_aluno_prefs';
function getPrefs(){return Object.assign({lembreteTreino:true,alertaMensalidade:true,qrBrilho:true,haptics:true},store.get(PREFS_KEY,{}))}
function setPref(k,v){const p=getPrefs();p[k]=v;store.set(PREFS_KEY,p)}
function rConfig(){
  const a=A(),t=T(),p=getPrefs(),club=APTheme.getClub(),mode=APTheme.getMode(),isFb=sync.mode()==='firebase';
  const el=$('#cfg');if(!el||!a)return;
  const sw=(k,title,sub)=>`<div class="cfg-row"><div class="cfg-row-txt"><b>${title}</b><small>${sub}</small></div><label class="cfg-toggle"><input aria-label="${title}" type="checkbox" data-pref="${k}" ${p[k]?'checked':''}><span class="cfg-slider"></span></label></div>`;
  el.innerHTML=`
  <div class="cfg-card">
    <div class="cfg-head"><span class="cfg-ic">${APIcons.svg('palette','sm')}</span>Aparência e Tema do Clube</div>
    <p class="cfg-sub">Personalize as cores da sua escolinha e o contraste da tela.</p>
    <div class="mode-seg" role="group" aria-label="Modo de cor">
      <button type="button" data-mode="light" aria-pressed="${mode==='light'}">${APIcons.svg('sun','sm')}Campo Claro</button>
      <button type="button" data-mode="dark" aria-pressed="${mode==='dark'}">${APIcons.svg('moon','sm')}Tático Escuro</button>
    </div>
    <div class="club-grid" role="group" aria-label="Tema do clube">
      ${APTheme.CLUBS.map(c=>`<button type="button" class="club-card" data-club="${c.id}" aria-pressed="${club===c.id}">
        <span class="club-swatch" style="background:${c.color}">${club===c.id?APIcons.svg('check','sm'):''}</span>
        <span><b>${c.name}</b><small>${c.desc}</small></span>
      </button>`).join('')}
    </div>
  </div>
  <div class="cfg-card">
    <div class="cfg-head"><span class="cfg-ic">${APIcons.svg('sliders','sm')}</span>Preferências do Atleta</div>
    ${sw('lembreteTreino','Lembrete de treino','Destaca o próximo treino com 1h de antecedência')}
    ${sw('alertaMensalidade','Alerta de mensalidade','Exibe aviso de vencimento na tela inicial')}
    ${sw('qrBrilho','Alto contraste no QR Code','Otimiza a leitura do QR da carteirinha pelo professor')}
    ${PHONE?sw('haptics','Feedback tátil','Vibração suave em ações e confirmações'):''}
  </div>
  <div class="cfg-card">
    <div class="cfg-head"><span class="cfg-ic">${APIcons.svg('database','sm')}</span>Dados e Armazenamento Local</div>
    <p class="cfg-sub">Apaga a cópia guardada neste aparelho e baixa de novo os dados da escolinha. Não apaga nada do servidor.</p>
    <div class="cfg-actions">
      <button type="button" class="btn" data-act="clearCache">${APIcons.svg('trash','sm')}Limpar dados do aparelho</button>
    </div>
  </div>
  ${PHONE?`<div class="cfg-card">
    <div class="cfg-head"><span class="cfg-ic">${APIcons.svg('smartphone','sm')}</span>Aplicativo no Celular</div>
    <p class="cfg-sub">${window.APPwa?.isStandalone?.() ? 'Aplicativo instalado em modo tela cheia.' : 'Instale na tela inicial ou atualize para a versão mais recente.'}</p>
    <div class="cfg-actions">
      <button type="button" class="btn pri" data-act="pwaInstall">${APIcons.svg('download','sm')}${window.APPwa?.isStandalone?.() ? 'Instalado' : 'Instalar'}</button>
      <button type="button" class="btn" data-act="pwaUpdate">${APIcons.svg('refresh','sm')}Atualizar o aplicativo</button>
    </div>
  </div>`:''}
  <div class="cfg-card">
    <div class="cfg-head"><span class="cfg-ic">${APIcons.svg('user','sm')}</span>Conta do Atleta</div>
    <div class="cfg-meta">
      <div><span>Matrícula</span><b>${esc(a.id)}</b></div>
      <div><span>Turma</span><b>${esc(t?.nome||'—')}</b></div>
      <div><span>Responsável</span><b>${esc(a.resp||'—')}</b></div>
      <div><span>Versão</span><b>v3.6.0</b></div>
    </div>
    ${PHONE?`<p class="cfg-sub" style="margin-top:4px">Biometria: <b>${window.APSecurity2FA?.isBiometricEnabled()?'Ativa':'Desativada'}</b></p>`:''}
    <label class="field" style="margin-top:4px"><span class="lbl">Bloquear sozinho após inatividade</span><select class="inp" id="autolockSel"><option value="0" ${(window.APAuthGate?.getAutoLockMinutes?.()||0)===0?'selected':''}>Desativado</option><option value="2" ${(window.APAuthGate?.getAutoLockMinutes?.()||0)===2?'selected':''}>2 minutos</option><option value="5" ${(window.APAuthGate?.getAutoLockMinutes?.()||0)===5?'selected':''}>5 minutos</option><option value="15" ${(window.APAuthGate?.getAutoLockMinutes?.()||0)===15?'selected':''}>15 minutos</option></select></label>
    <div class="cfg-actions">
      ${PHONE?`<button type="button" class="btn" data-act="toggleBio">${APIcons.svg('shield','sm')}${window.APSecurity2FA?.isBiometricEnabled()?'Desativar biometria':'Ativar biometria'}</button>`:''}
      <button type="button" class="btn" data-act="lockPin">${APIcons.svg('shield','sm')}${PHONE?'Bloquear com PIN':'Bloquear sessão'}</button>
      <button type="button" class="btn dan" data-act="logout">${APIcons.svg('logout','sm')}Sair</button>
    </div>
  </div>`;
}

function render(){
  const a=A(),loadedAll=got.size>=COLS.length||sync.mode()==='local';
  const showLogin=!a;
  $('#login').hidden=!showLogin;$('#app').hidden=showLogin;$('#nav').hidden=showLogin;
  if(showLogin){if(me&&loadedAll&&st.alunos.length){me=null;store.set('arenapro_aluno_id',null)}return}
  $('#who').textContent=`${a.nome} · ${T()?.nome||'sem turma'}`;const w2=$('#who2');if(w2)w2.textContent=`${a.nome.split(' ')[0]} · ${T()?.nome||'sem turma'}`;
  rInicio();rCard();rFreq();rFin();rAvisos();rConfig();bell();
}
let rt;const later=()=>{clearTimeout(rt);rt=setTimeout(render,120)};
function route(){const v=(location.hash||'#inicio').slice(1),ok=['inicio','carteirinha','frequencia','financeiro','avisos','configuracoes'].includes(v)?v:'inicio';
  $$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+ok));$$('.nav a').forEach(x=>{x.classList.toggle('on',x.dataset.v===ok);x.toggleAttribute('aria-current',x.dataset.v===ok)});
  if(ok==='configuracoes')rConfig();
  if(ok==='avisos'&&me){rAvisos();setTimeout(()=>{store.set('arenapro_lidos_'+me,meusAvisos().map(v=>v.id));bell()},1200)}scrollTo(0,0)}

/* ---------- marcar presença: leitor do QR da turma (SÓ no celular) ---------- */
const VER='3.6.0';
const sc={stream:null,loop:null,last:'',lastAt:0,open:false,busy:false,sending:null,sendT:null,from:null};
const semConexao=()=>!(sync.mode()==='firebase'&&sync.ready())||navigator.onLine===false||['error','fbfail','local'].includes(conn);
const TXT_SEM_CONEXAO='Sem conexão com a escolinha. Sua chegada não foi enviada. Conecte-se à internet e tente de novo.';
// Botão (ou aviso de estado) "Marcar presença". Só existe no celular.
function marcarPresencaHtml(a,t,cart){
  if(!PHONE||!a||a.status!=='ativo'||!t)return '';
  const ch=APCheckin.arrivalState(st,a.id,t.id,today());
  if(ch.estado==='presente')return `<p class="sm" role="status" style="margin:0"><span class="pill sP">Presente hoje</span></p>`;
  if(ch.estado==='chegou')return `<p class="sm" role="status" style="margin:0"><span class="pill sC">Chegou às ${esc(ch.h)}</span> Aguardando o professor confirmar.</p>`;
  return `<button type="button" class="btn pri btn-block" data-act="scan">${APIcons.svg('scan','sm')}Marcar presença</button>`+(cart?'<p class="hint" style="margin:var(--s-2) 0 0;text-align:center">Aponte a câmera para o QR da turma, na tela do professor.</p>':'');
}
function carregarJsQR(){
  if(window.jsQR)return Promise.resolve();
  if(!carregarJsQR.p)carregarJsQR.p=new Promise((ok,no)=>{const s=document.createElement('script');s.src='src/infrastructure/JsQrVendor.js?v='+VER;s.onload=()=>window.jsQR?ok():no(new Error('jsqr'));s.onerror=()=>no(new Error('jsqr'));document.head.appendChild(s)}).catch(e=>{carregarJsQR.p=null;throw e});
  return carregarJsQR.p;
}
function scanMsg(txt,kind){const m=$('#smsg');m.textContent=txt;m.className='scanov-msg'+(kind?' '+kind:'')}
function pararCamera(){clearInterval(sc.loop);sc.loop=null;if(sc.stream){sc.stream.getTracks().forEach(t=>t.stop());sc.stream=null}const v=$('#svid');if(v)v.srcObject=null}
function fecharLeitor(){
  const estava=sc.open;pararCamera();sc.open=false;sc.busy=false;
  const ov=$('#scanov');if(ov)ov.hidden=true;
  if(estava){const f=sc.from;sc.from=null;if(f&&document.contains(f)&&f.focus)f.focus({preventScroll:true});render()}
}
function scanFalha(txt,tentar){pararCamera();scanMsg(txt,'bad');$('#sretry').hidden=!tentar;$('#scancel').textContent='Fechar'}
function erroCamera(e){const n=e&&e.name;
  if(n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError')return 'A câmera está bloqueada. Permita o uso da câmera nas configurações do navegador e toque em Tentar de novo.';
  if(n==='NotFoundError'||n==='OverconstrainedError'||n==='DevicesNotFoundError')return 'Não encontrei uma câmera neste aparelho.';
  if(n==='NotReadableError'||n==='AbortError')return 'A câmera está em uso por outro aplicativo. Feche o outro aplicativo e tente de novo.';
  return 'Não foi possível abrir a câmera.'}
function abrirLeitor(){
  if(!PHONE)return; // o leitor é só do celular: a função não confia que o botão esteja escondido
  const a=A();if(!a)return;
  if(a.status!=='ativo')return toast('Matrícula cancelada. Fale com a secretaria.');
  if(semConexao())return toast(TXT_SEM_CONEXAO);
  sc.from=document.activeElement;sc.open=true;sc.busy=false;sc.last='';
  $('#scanov').hidden=false;$('#sretry').hidden=true;$('#scancel').textContent='Cancelar';$('#scanx').focus();
  iniciarCamera();
}
async function iniciarCamera(){
  pararCamera();$('#sretry').hidden=true;scanMsg('Carregando o leitor…');
  try{await carregarJsQR()}catch(e){return scanFalha('Não foi possível carregar o leitor. Verifique a conexão e tente de novo.',true)}
  if(!sc.open)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return scanFalha('Este navegador não consegue usar a câmera. Abra o app pelo endereço seguro (https) ou use outro navegador.',false);
  scanMsg('Abrindo a câmera…');
  let stm;try{stm=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})}catch(e){return sc.open&&scanFalha(erroCamera(e),true)}
  if(!sc.open||document.hidden){stm.getTracks().forEach(t=>t.stop());return} // fechou ou ocultou enquanto a câmera abria
  sc.stream=stm;const v=$('#svid');v.srcObject=stm;await v.play().catch(()=>{});
  scanMsg('Aponte a câmera para o QR que está na tela do professor.');
  const cv=$('#scv'),cx=cv.getContext('2d',{willReadFrequently:true});
  sc.loop=setInterval(()=>{
    if(!v.videoWidth||sc.busy)return;const w=Math.min(640,v.videoWidth),h=Math.round(v.videoHeight*w/v.videoWidth);cv.width=w;cv.height=h;cx.drawImage(v,0,0,w,h);
    const q=window.jsQR&&jsQR(cx.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'dontInvert'});
    if(!q||!q.data)return;if(q.data===sc.last&&Date.now()-sc.lastAt<3500)return;sc.last=q.data;sc.lastAt=Date.now();lerQr(q.data);
  },250);
}
const TERMINAIS=['ja-chegou','ja-presente','ja-registrado','cancelado','treino-cancelado','sem-aluno'];
function lerQr(txt){
  if(semConexao())return scanMsg(TXT_SEM_CONEXAO,'bad'); // sem rede: nunca grava nem diz que enviou
  const r=APCheckin.validateArrival({text:txt,nowMs:Date.now(),today:today(),aluno:A(),cancel:st.cancel,reg:st.reg,cheg:st.cheg});
  if(!r.ok){
    const m=APCheckin.mensagem(r.code);let t=m.texto;if(r.code==='ja-chegou'&&r.info&&r.info.h)t=`Você marcou a chegada às ${r.info.h}. Aguarde o professor confirmar.`;
    try{navigator.vibrate&&getPrefs().haptics&&navigator.vibrate([60,60,60])}catch(e){}
    if(TERMINAIS.includes(r.code)){pararCamera();$('#scancel').textContent='Fechar'}
    return scanMsg(`${m.titulo}. ${t}`,TERMINAIS.includes(r.code)&&r.code.startsWith('ja-')?'':'bad');
  }
  enviarChegada(r);
}
function enviarChegada(r){
  sc.busy=true;pararCamera();
  st.cheg[r.key]=r.record;sc.sending={key:r.key,h:r.record.h};
  const n=salvar();
  if(!n){delete st.cheg[r.key];store.set('arenapro_aluno_cache',st);sc.sending=null;sc.busy=false;return scanFalha(TXT_SEM_CONEXAO,true)}
  scanMsg('Enviando a chegada ao professor…');$('#scancel').textContent='Fechar';
  clearTimeout(sc.sendT);sc.sendT=setTimeout(()=>{if(sc.sending&&sc.open)scanMsg('Ainda enviando. Confira sua conexão e não feche o aplicativo até aparecer a confirmação.','warn')},8000);
}
function envioConcluido(){ // o servidor confirmou a gravação (fila de envio esvaziou)
  if(!sc.sending)return;const h=sc.sending.h;sc.sending=null;clearTimeout(sc.sendT);sc.busy=false;
  try{navigator.vibrate&&getPrefs().haptics&&navigator.vibrate(80)}catch(e){}
  if(sc.open){scanMsg(`Chegada enviada às ${h}. Aguardando o professor confirmar.`,'ok');$('#scancel').textContent='Fechar';render()}else{toast(`Chegada enviada às ${h}. Aguardando o professor confirmar.`);render()}
}
function envioFalhou(){ // a gravação foi recusada: desfaz e não diz que enviou
  if(!sc.sending)return;const k=sc.sending.key;sc.sending=null;clearTimeout(sc.sendT);delete st.cheg[k];salvar();sc.busy=false;
  if(sc.open)scanFalha('Não foi possível enviar a chegada. Nada foi registrado. Tente de novo ou fale com o professor.',true);else toast('Não foi possível enviar a chegada. Nada foi registrado.');
}
$('#scanx').addEventListener('click',fecharLeitor);$('#scancel').addEventListener('click',fecharLeitor);
$('#sretry').addEventListener('click',()=>{if(semConexao()){scanMsg(TXT_SEM_CONEXAO,'bad');return}sc.busy=false;sc.last='';$('#scancel').textContent='Cancelar';iniciarCamera()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&sc.open)fecharLeitor()});
addEventListener('pagehide',()=>{pararCamera()});
addEventListener('hashchange',()=>{if(sc.open)fecharLeitor()});
document.addEventListener('keydown',e=>{if(!sc.open)return;
  if(e.key==='Escape'){fecharLeitor();return}
  if(e.key!=='Tab')return;const f=[...$('#scanov').querySelectorAll('button:not([hidden])')];if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}});

/* ---------- ações ---------- */
// Sem chave Pix configurada não existe código: nunca usar chave de exemplo, porque o banco a aceitaria como válida.
function codigoPix(c){let cfg={};try{cfg=JSON.parse(localStorage.getItem('arenapro_pix_cfg')||'{}')||{}}catch(e){}
  const key=String(cfg.key||'').trim();if(!key||!window.APPix)return'';
  return APPix.generate({key,name:cfg.name||'ARENAPRO ESCOLINHA',city:cfg.city||'SAO PAULO',amount:c.valor,txid:String(c.aluno).replace(/\W/g,'')})}
function pagar(id){const c=st.cob.find(x=>x.id===id);if(!c)return;const code=codigoPix(c);
  openSheet(`<h3>${esc(c.desc)}</h3><p class="sub">Vence ${br(c.venc)}</p><div class="amount" style="margin-top:var(--s-4);font-size:var(--fs-display)">${brl(c.valor)}</div>
  ${code?`<label class="field" style="margin-top:var(--s-5)"><span class="lbl">Pix copia e cola</span><div class="split"><input class="inp grow" readonly value="${esc(code)}" style="font:13px var(--mono)"><button class="btn pri" id="bcopy">Copiar</button></div></label>
  <ol class="stack stack-sm sm mu" style="margin-top:var(--s-4);list-style:decimal;padding-left:var(--s-5)"><li>Pague no app do seu banco</li><li>Envie o comprovante aqui</li><li>O recibo aparece após a conferência</li></ol>
  <p class="hint xs">Antes de pagar, confira no app do banco se o nome do recebedor é o da escolinha.</p>`:`<p class="sm mu" id="pix-indisponivel" role="status" style="margin-top:var(--s-5)">Pix indisponível neste app. Peça os dados de pagamento à secretaria da escolinha e, depois de pagar, envie o comprovante aqui.</p>`}
  <div class="btns"><button class="btn" data-close>Fechar</button><button class="btn pri" data-comp="${esc(c.id)}">Enviar comprovante</button></div>`);
  if(code)$('#bcopy').onclick=()=>copiar(code,'Código Pix copiado')}
function recibo(id){const c=st.cob.find(x=>x.id===id),a=A();const n='R'+String(AP.fnv(c.id)%90000+10000);
  const txt=`RECIBO ${n}\nArenaPro Escolinha de Futebol\nAluno: ${a.nome} (${a.id})\nResponsável: ${a.resp}\nReferente a: ${c.desc}\nValor: ${brl(c.valor)}\nPago em: ${br(c.pagoEm)} via ${c.forma}`;
  openSheet(`<h3>Recibo ${n}</h3><p class="sub">Pagamento confirmado pela escolinha</p><dl class="kv"><dt>Aluno</dt><dd>${esc(a.nome)}</dd><dt>Matrícula</dt><dd>${esc(a.id)}</dd><dt>Responsável</dt><dd>${esc(a.resp)}</dd><dt>Referente a</dt><dd>${esc(c.desc)}</dd><dt>Pago em</dt><dd>${br(c.pagoEm)}</dd><dt>Forma</dt><dd>${esc(c.forma)}</dd><dt>Valor</dt><dd><b>${brl(c.valor)}</b></dd></dl>
  <div class="btns"><button class="btn" data-close>Fechar</button><button class="btn pri" id="brec">Copiar recibo</button></div>`);$('#brec').onclick=()=>copiar(txt,'Recibo copiado')}
function copiar(t,ok){try{navigator.clipboard.writeText(t).then(()=>toast(ok),()=>toast('Não foi possível copiar'))}catch(e){toast('Não foi possível copiar')}}
let compRef=null;
document.addEventListener('click',e=>{
  // O tema grava data-mode e data-club no <html>; sem o :not(html), qualquer clique seria tratado como troca de tema.
  const mBtn=e.target.closest('[data-mode]:not(html)');if(mBtn){APTheme.setMode(mBtn.dataset.mode);rConfig();return}
  const cBtn=e.target.closest('[data-club]:not(html)');if(cBtn){APTheme.setClub(cBtn.dataset.club);rConfig();toast('Tema do clube atualizado');return}
  const t=e.target.closest('[data-act],[data-pagar],[data-comp],[data-rec],[data-close]');if(!t)return;const d=t.dataset;
  if(d.act==='vertodos'){verTodos=!verTodos;rFin()}
  if(d.act==='toggleBio'){
    if(!PHONE)return;
    if(!window.APSecurity2FA)return toast('Biometria indisponível');
    if(window.APSecurity2FA.isBiometricEnabled()){window.APSecurity2FA.disableBiometric();toast('Biometria desativada');rConfig();return}
    window.APSecurity2FA.registerBiometric(window.APAuthGate?.currentUser()||me).then(()=>{toast('Biometria ativada');rConfig()}).catch(err=>toast(err.message||'Biometria indisponível neste aparelho'));
    return;
  }
  if(d.act==='scan'){abrirLeitor();return}
  if(d.act==='lockPin'){fecharLeitor();window.APAuthGate?.lockNow();return}
  if(d.act==='logout'){fecharLeitor();me=null;store.set('arenapro_aluno_id',null);window.APVault?.clearVault();closeSheet();render();window.APAuthGate?.logout();toast('Sessão encerrada')}
  if(d.act==='clearCache'){try{localStorage.removeItem('arenapro_aluno_cache');toast('Cache limpo. Recarregando…');setTimeout(()=>location.reload(),600)}catch(err){}}
  if(d.act==='pwaInstall'&&PHONE){window.APPwa?.install().then(r=>toast(r.msg))}
  if(d.act==='pwaUpdate'&&PHONE){toast('Atualizando aplicativo…');setTimeout(()=>window.APPwa?.forceUpdate(),300)}
  if(d.act==='just'){const n=proximo(),tt=T();openSheet(`<h3>Avisar falta</h3><p class="sub">${esc(tt.nome)} · ${br(n)} às ${tt.ini}</p>
    <form id="fjust" style="margin-top:var(--s-5)"><label class="field"><span class="lbl">Motivo</span><select class="inp" name="motivo"><option>Doença</option><option>Viagem</option><option>Compromisso escolar</option><option>Consulta médica</option><option>Outro</option></select></label>
    <label class="field"><span class="lbl">Observação (opcional)</span><textarea class="inp" name="obs" rows="3" maxlength="200"></textarea></label>
    <div class="btns"><button type="button" class="btn" data-close>Cancelar</button><button class="btn pri">Enviar</button></div></form>`)}
  if(d.act==='undo'){delete st.just[me+'|'+ymd(proximo())];salvar();render();toast('Presença confirmada. O professor vê na chamada.')}
  if(d.pagar)pagar(d.pagar);
  if(d.comp){compRef=d.comp;$('#fcomp').click()}
  if(d.rec)recibo(d.rec);
  if('close' in d)closeSheet();
});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;
  if(f.id==='fjust'){const n=proximo();st.just[me+'|'+ymd(n)]={motivo:f.motivo.value,obs:f.obs.value.trim(),em:new Date().toISOString()};salvar();closeSheet();render();toast('Justificativa enviada ao professor')}
  if(f.id==='flogin'){const cod=f.cod.value.trim().toUpperCase().replace(/^AP(\d)/,'AP-$1'),a=st.alunos.find(x=>x.id===cod);
    if(!st.alunos.length)return $('#lerr').textContent=sync.mode()==='local'?'Sem conexão com a escolinha.':'Aguarde a conexão com a escolinha.';
    if(!a)return $('#lerr').textContent='Código não encontrado. Confira na secretaria.';
    if(a.nasc&&a.nasc!==f.nasc.value)return $('#lerr').textContent='A data de nascimento não confere.';
    me=a.id;store.set('arenapro_aluno_id',me);$('#lerr').textContent='';location.hash='inicio';render();route()}
});
$('#fcomp').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(!f||!compRef)return;st.comp[compRef]={aluno:me,at:new Date().toISOString(),arq:f.name.slice(0,80),status:'analise'};salvar();closeSheet();render();toast('Comprovante enviado. A escolinha vai conferir.')});
document.addEventListener('change',e=>{if(e.target.id==='autolockSel'){window.APAuthGate?.setAutoLockMinutes?.(e.target.value);toast('Bloqueio automático atualizado');return}const inp=e.target.closest('[data-pref]');if(!inp)return;setPref(inp.dataset.pref,inp.checked);toast('Preferência salva')});
window.addEventListener('arenapro:themechange',()=>{if(location.hash==='#configuracoes')rConfig()});
$('#sh').addEventListener('click',e=>{if(e.target.id==='sh')closeSheet()});
$('#bell').addEventListener('click',()=>location.hash='avisos');
$('#bmenu').addEventListener('click',()=>{const a=A(),t=T();openSheet(`<h3>${esc(a.nome)}</h3><p class="sub">${esc(a.id)}</p>
  <dl class="kv"><dt>Responsável</dt><dd>${esc(a.resp)}</dd><dt>Turma</dt><dd>${esc(t?.nome||'—')}</dd><dt>Mensalidade</dt><dd>${t?brl(t.valor):'—'}</dd><dt>Aluno desde</dt><dd>${br(a.desde)}</dd></dl>
  <p class="conn" style="margin-top:var(--s-4)"><b style="background:${(CONN[conn]?.[0]==='on')?'var(--brand)':'var(--amber-400)'}"></b><span>${esc(CONN[conn]?.[1]||'')}</span></p>
  <div class="btns"><button class="btn" data-close>Fechar</button><button class="btn dan" id="bsair">Sair</button></div>`);
  $('#bsair').onclick=()=>{me=null;store.set('arenapro_aluno_id',null);closeSheet();render()}});
$('#bflip').addEventListener('click',()=>$('#flip').classList.toggle('b'));$('#flip').addEventListener('click',()=>$('#flip').classList.toggle('b'));$('#flip').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#flip').classList.toggle('b')}});
$('#bfull').addEventListener('click',()=>{$('#full').classList.add('on');try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch(e){}});
$('#fclose').addEventListener('click',()=>{$('#full').classList.remove('on');try{document.fullscreenElement&&document.exitFullscreen()}catch(e){}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSheet();$('#full').classList.remove('on')}});
addEventListener('hashchange',route);
setInterval(drawQR,1000);
try{if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)&&window.top===window){let swReloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(swReloaded)return;swReloaded=true;location.reload()});navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{})}}catch(e){}
render();route();
let dbStarted=false;
window.APAuthGate.requireAuth({
  title:'ArenaPro Aluno',
  demoHint:{phone:'Teste: <b>AP-1042</b> · Senha: <b>Arena@2026</b> · Defina um PIN de 6 dígitos.',desktop:'Teste: use a matrícula <b>AP-1042</b> e crie uma senha de pelo menos 8 caracteres para este computador.'},
  onUnlock(creds){
    if(!me&&creds&&/^AP-?\d+$/i.test(creds.user)){
      me=creds.user.toUpperCase().replace(/^AP(\d)/,'AP-$1');
      store.set('arenapro_aluno_id',me);
    }
    if(dbStarted){render();return}
    dbStarted=true;
    sync.start({cols:COLS,writable:['just','comp','cheg'],onStatus:setConn,onData(col,val,fresh){st[col]=val;if(fresh)got.add(col);store.set('arenapro_aluno_cache',st);later()}});
  }
});
}
