// Service worker: app funciona offline depois da primeira visita
const CACHE='arenapro-aluno-v24';
const ASSETS=["./","index.html","config.js","manifest.webmanifest","icon-192.png","icon-512.png","src/ui/styles/design-system.css","src/ui/styles/app.css","src/ui/theme-boot.js","src/Program.js","src/infrastructure/PwaManager.js","src/application/ports/StoragePort.js","src/application/ports/SecurityPort.js","src/application/use-cases/UnlockSessionUseCase.js","src/application/use-cases/GeneratePixChargeUseCase.js","src/application/use-cases/EvaluateAthleteUseCase.js","src/domain/PixBrCode.js","src/domain/EvaluationPolicy.js","src/ui/Icons.js","src/ui/ThemeSwitcher.js","src/infrastructure/CryptoVault.js","src/ui/AuthGate.js","src/infrastructure/QrVendorAdapter.js","src/infrastructure/DataLayerAdapter.js","src/ui/AppShell.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // Firebase e fontes passam direto
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))));
});
