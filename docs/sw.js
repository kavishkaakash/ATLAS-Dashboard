const cacheName='atlas-personal-sync-v2';
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','index.html','sync.js','connect.js','app.js','model.js','style.css','peaks.svg','manifest.webmanifest','icon192.png','icon512.png']))));
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(fetch(e.request).catch(()=>caches.open(cacheName).then(c=>c.match(e.request,{ignoreSearch:true}))))
});
