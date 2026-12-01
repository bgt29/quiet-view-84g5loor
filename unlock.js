'use strict';
window.addEventListener('hashchange', () => location.reload());
(async () => {
  const status = document.getElementById('status');
  const base = new URL('./', location.href);
  const target = new URL('app/index.html', base);
  const keyText = location.hash.slice(1);
  const bucket = 'quiet-meter-open-v1:' + base.pathname;
  if (!isSecureContext || !('serviceWorker' in navigator)) {
    status.textContent = 'Для просмотра откройте ссылку в Safari или Chrome через HTTPS.';
    return;
  }
  try {
    await navigator.serviceWorker.register('./access-sw.js');
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => {
        if (navigator.serviceWorker.controller) return resolve();
        navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
      });
    }
    const cache = await caches.open(bucket);
    if (await cache.match(target.href)) { location.replace(target.href); return; }
    if (!/^[\w-]{43}$/.test(keyText)) return;
    status.textContent = 'Открываем подборку и сохраняем её для просмотра без сети…';
    const raw = Uint8Array.from(atob(keyText.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
    const res = await fetch(new URL('preview.bin',base),{cache:'no-store',referrerPolicy:'no-referrer'});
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
    history.replaceState(null,'',base.pathname);
    location.replace(target.href);
  } catch {
    status.textContent = 'Подборка не открылась. Проверьте полную ссылку, доступ к сети и разрешение браузеру сохранять данные.';
  }
})();