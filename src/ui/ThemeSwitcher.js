(function(){
  var KEY='arenapro_club_theme';
  var CLUBS=[['gramado','#0F6B3B','Gramado'],['volt','#0B6E4F','Estádio Volt'],['royal','#1D4ED8','Royal Match'],['crimson','#B91C1C','Arena Crimson']];
  var saved='gramado';
  try{var v=localStorage.getItem(KEY);if(CLUBS.some(function(c){return c[0]===v;}))saved=v;}catch(e){}
  document.documentElement.dataset.club=saved;
  window.addEventListener('DOMContentLoaded',function(){
    if(document.getElementById('apClubFab'))return;
    var bar=document.createElement('div');
    bar.id='apClubFab';bar.className='ap-club-fab';bar.setAttribute('role','group');bar.setAttribute('aria-label','Tema do clube');
    CLUBS.forEach(function(c){
      var b=document.createElement('button');
      b.type='button';b.className='ap-club-dot';b.style.background=c[1];b.title='Tema '+c[2];
      b.setAttribute('aria-label','Tema '+c[2]);b.setAttribute('aria-pressed',String(c[0]===saved));
      b.onclick=function(){
        document.documentElement.dataset.club=c[0];
        try{localStorage.setItem(KEY,c[0]);}catch(e){}
        bar.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});
      };
      bar.appendChild(b);
    });
    document.body.appendChild(bar);
  });
})();
