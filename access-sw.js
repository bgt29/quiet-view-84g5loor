'use strict';
importScripts('./package.js?build=limits1');
const base = new URL('./',self.location);
const bucket = 'quiet-meter-open-v4:' + base.pathname;
self.addEventListener('install', e=>e.waitUntil((async()=>{
  const cache = await caches.open(bucket);
  await cache.addAll(['./','./unlock.js','./package.js'].map(path => new Request(new URL(path,base), {cache:'reload'})));
  for (const version of ['v3','v2','v1']) {
    const previous = 'quiet-meter-open-'+version+':' + base.pathname;
    if (!await caches.has(previous) || await cache.match(new URL('app/index.html',base))) continue;
    const old = await caches.open(previous);
    const manifest = await old.match(new URL('app/manifest.webmanifest',base));
    if (manifest) {
      const start = new URL((await manifest.json()).start_url,new URL('app/',base));
      if (/^[\w-]{43}$/.test(start.hash.slice(1))) await openPackage(base,cache,start.hash.slice(1));
    }
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message', e=>{
  if(e.data==='claim') e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', e=>{
  const url = new URL(e.request.url);
  if(e.request.method==='GET' && url.origin===base.origin && [base.pathname,base.pathname+'index.html',base.pathname+'unlock.js',base.pathname+'package.js'].includes(url.pathname)) {
    const path = url.pathname.endsWith('.js') ? url.pathname : base.pathname;
    e.respondWith((async()=>{const cache=await caches.open(bucket);return await cache.match(path) || fetch(e.request);})());
    return;
  }
  if(e.request.method!=='GET'||!url.href.startsWith(new URL('app/',base).href)) return;
  e.respondWith((async()=>{
    const store = await caches.open(bucket);
    const file = url.pathname.endsWith('/') ? new URL('index.html',url) : url;
    const hit = await store.match(file.href,{ignoreSearch:true});
    if(!hit) {
      if(e.request.mode!=='navigate') return new Response(null,{status:404});
      const entry = new URL(base);
      for (const name of ['object','cities']) {
        const value = url.searchParams.get(name);
        if (value) entry.searchParams.set(name,value);
      }
      return Response.redirect(entry.href);
    }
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
