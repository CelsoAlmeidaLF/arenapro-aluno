/**
 * ArenaPro Aluno — Composition Root (Padrão Systekna Hexagonal ES Modules)
 */
import { StoragePort } from './application/ports/StoragePort.js';
import { SecurityPort } from './application/ports/SecurityPort.js';
import { UnlockSessionUseCase } from './application/use-cases/UnlockSessionUseCase.js';
import { GeneratePixChargeUseCase } from './application/use-cases/GeneratePixChargeUseCase.js';
import { EvaluateAthleteUseCase } from './application/use-cases/EvaluateAthleteUseCase.js';

const VERSION = '3.6.0';
const PIPELINE = [
  'src/infrastructure/DeviceProfile.js',
  'src/infrastructure/PwaManager.js',
  'src/domain/PixBrCode.js',
  'src/domain/EvaluationPolicy.js',
  'src/domain/CheckinPolicy.js',
  'src/ui/Icons.js',
  'src/ui/ThemeSwitcher.js',
  'src/infrastructure/CryptoVault.js',
  'src/infrastructure/Security2FA.js',
  'src/ui/AuthGate.js',
  'src/infrastructure/QrVendorAdapter.js',
  'config.js',
  'src/infrastructure/DataLayerAdapter.js',
  'src/ui/AppShell.js'
];

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${src}?v=${VERSION}`;
    s.async = false;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Falha ao carregar módulo: ${src}`));
    document.body.appendChild(s);
  });
}

export async function start() {
  for (const mod of PIPELINE) {
    await loadScript(mod);
  }
  window.APContainer = {
    version: VERSION,
    ports: { StoragePort, SecurityPort },
    useCases: {
      unlockSession: new UnlockSessionUseCase(window.APVault),
      generatePix: new GeneratePixChargeUseCase(window.APPix),
      evaluateAthlete: new EvaluateAthleteUseCase(window.APEval)
    }
  };
}

start();


/* StkSystemBars: sincroniza topo (status bar) e rodape (nav bar) do celular com --bg do app */
(function(){
  function toHex(c){
    if(!c)return null;
    if(c[0]==="#")return c;
    var m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if(!m)return null;
    return "#"+[m[1],m[2],m[3]].map(function(x){return ("0"+(+x).toString(16)).slice(-2)}).join("");
  }
  function syncBars(){
    try{
      var cs=getComputedStyle(document.documentElement);
      var raw=(cs.getPropertyValue("--bg")||"").trim()||getComputedStyle(document.body).backgroundColor;
      var hex=toHex(raw);
      if(!hex)return;
      var metas=document.querySelectorAll("meta[name=theme-color]");
      if(!metas.length){
        var m=document.createElement("meta");m.name="theme-color";document.head.appendChild(m);metas=[m];
      }
      metas.forEach(function(m,i){if(i>0)m.remove();else{m.removeAttribute("media");m.setAttribute("content",hex);}});
      document.documentElement.style.backgroundColor=hex;
      var r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
      var scheme=(0.299*r+0.587*g+0.114*b)<128?"dark":"light";
      document.documentElement.style.colorScheme=scheme;
      var cm=document.querySelector("meta[name=color-scheme]");
      if(!cm){cm=document.createElement("meta");cm.name="color-scheme";document.head.appendChild(cm);}
      cm.setAttribute("content",scheme);
      if(window.AndroidSystemBars&&window.AndroidSystemBars.setColors)window.AndroidSystemBars.setColors(hex,scheme==="dark");
    }catch(e){}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",syncBars);else syncBars();
  window.addEventListener("arenapro:themechange",syncBars);
  window.addEventListener("storage",syncBars);
  try{
    new MutationObserver(syncBars).observe(document.documentElement,{attributes:true,attributeFilter:["data-mode","data-theme","data-club","class","style"]});
  }catch(e){}
})();
