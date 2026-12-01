'use strict';
const base = new URL('./',self.location);
const bucket = 'quiet-meter-open-v1:' + base.pathname;
self.addEventListener('install', e=>e.waitUntil((async()=>{const cache=await caches.open(bucket);await cache.addAll(['./','./unlock.js']);await self.skipWaiting();})()));
self.addEventListener('activate', e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e=>{
  const url = new URL(e.request.url);
  if(e.request.method==='GET' && [base.href,new URL('index.html',base).href,new URL('unlock.js',base).href].includes(url.href)) {
    e.respondWith((async()=>{const cache=await caches.open(bucket);return await cache.match(url.pathname.endsWith('index.html') ? base.href : url.href) || fetch(e.request);})());
    return;
  }
  if(e.request.method!=='GET'||!url.href.startsWith(new URL('app/',base).href)) return;
  e.respondWith((async()=>{
    const store = await caches.open(bucket);
    const file = url.pathname.endsWith('/') ? new URL('index.html',url) : url;
    const hit = await store.match(file.href,{ignoreSearch:true});
    if(!hit) return e.request.mode==='navigate' ? Response.redirect(base.href) : new Response(null,{status:404});
    const range = e.request.headers.get('range');
    if(!range) return hit;
    const bytes = await hit.arrayBuffer();
    const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
    if(!parts) return new Response(null,{status:416});
    const start = parts[1] ? Number(parts[1]) : Math.max(0,bytes.byteLength-Number(parts[2]));
    const end = parts[1] && parts[2] ? Math.min(Number(parts[2]),bytes.byteLength-1) : bytes.byteLength-1;
    if(start>end||start>=bytes.byteLength) return new Response(null,{status:416});
    return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':hit.headers.get('content-type'),'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+bytes.byteLength,'Accept-Ranges':'bytes'}});
  })());
});