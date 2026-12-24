const CACHE_NAME = 'siva-gita-chapters-1-3-v4';
const APP_SHELL = ['./','./index.html','./styles.css','./app.js','./manifest.json','./icons/icon.svg','./data/chapters.json',...Array.from({length:3},(_,i)=>`./data/ch-${String(i+1).padStart(2,'0')}.json`)];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('siva-gita-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  const isAudio=new URL(request.url).pathname.toLowerCase().endsWith('.mp3');
  event.respondWith(caches.match(request).then(cached=>{
    if(cached)return cached;
    return fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy))}
      return response;
    }).catch(()=>{
      if(request.mode==='navigate')return caches.match('./index.html');
      throw new Error('Offline and resource not cached');
    });
  }));
});
