'use strict';
async function openPackage(base, cache, keyText) {
  const raw = Uint8Array.from(atob(keyText.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const res = await fetch(new URL('preview.bin?build=limits1',base),{cache:'no-store',referrerPolicy:'no-referrer'});
  if (!res.ok) throw Error();
  const bytes = new Uint8Array(await res.arrayBuffer());
  const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
  const assets = JSON.parse(new TextDecoder().decode(clear));
  for (const [file,type,data] of assets.filter(a=>a[0]!=='index.html').concat(assets.filter(a=>a[0]==='index.html'))) {
    const url = new URL('app/' + file,base);
    if(!url.href.startsWith(new URL('app/',base).href)) throw Error();
    let contents = Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    if(file==='manifest.webmanifest') {
      const manifest = JSON.parse(new TextDecoder().decode(contents));
      manifest.scope = '../';
      manifest.id = '../';
      manifest.start_url = '../#' + keyText;
      contents = new TextEncoder().encode(JSON.stringify(manifest));
    }
    await cache.put(url.href,new Response(contents,{headers:{'Content-Type':type,'Referrer-Policy':'no-referrer'}}));
  }
}
