// Self-contained, repository-scoped offline fallback after one successful visit.
const prefix='artillery-trajectories-v',cacheName=prefix+'2';
const files=['./','index.html','style.css','mark.svg','main.js','interface.js','view.js','battle.js','finish.js','tactics.js','support.js','textures/meadow.webp','textures/meadow_normal.webp','textures/scree.webp','textures/fir.webp','textures/tussock.webp','landscape.js','props.js','vehicles.js','lib/three.js','textures/grass_path_3.jpg','textures/rock_face_03.jpg','textures/rocky_terrain_02.jpg','textures/sky.jpg','fonts/body.ttf','fonts/ui.ttf','fonts/title.ttf'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(let k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
 await self.clients.claim()
})()));
const valid=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);u.search='';u.hash='';
 if(!valid.has(u.href))return;
 e.respondWith((async()=>{
  try{
   let response=await fetch(e.request);
   if(response.ok){try{let cache=await caches.open(cacheName);await cache.put(u.href,response.clone())}catch{}return response}
   return await caches.match(u.href)||response
  }catch{return await caches.match(u.href)||Response.error()}
 })())
});
