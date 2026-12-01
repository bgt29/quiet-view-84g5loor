'use strict';
window.addEventListener('hashchange', () => location.reload());
(async () => {
  const status = document.getElementById('status');
  const base = new URL('./', location.href);
  const target = new URL('app/index.html', base);
  for (const name of ['object','cities']) {
    const value = new URL(location.href).searchParams.get(name);
    if (value) target.searchParams.set(name, value);
  }
  const keyText = location.hash.slice(1);
  const bucket = 'quiet-meter-open-v3:' + base.pathname;
  if (!isSecureContext || !('serviceWorker' in navigator)) {
    status.textContent = 'Для просмотра откройте ссылку в Safari или Chrome через HTTPS.';
    return;
  }
  try {
    const cache = await caches.open(bucket);
    const cached = await cache.match(target.href, {ignoreSearch:true});
    if (!cached && !/^[\w-]{43}$/.test(keyText)) return;
    const worker = new URL('access-sw.js', base);
    const registration = await navigator.serviceWorker.register(worker.href);
    const hasController = () => navigator.serviceWorker.controller?.scriptURL === worker.href;
    if (!hasController()) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          navigator.serviceWorker.removeEventListener('controllerchange', check);
          reject(new Error('Controller timeout'));
        }, 20000);
        function check() {
          if (!hasController()) return;
          clearTimeout(timer);
          navigator.serviceWorker.removeEventListener('controllerchange', check);
          resolve();
        }
        navigator.serviceWorker.addEventListener('controllerchange', check);
        registration.active?.postMessage('claim');
        check();
      });
    }
    if (cached) { location.replace(target.href); return; }
    status.textContent = 'Открываем подборку и сохраняем её для просмотра без сети…';
    await openPackage(base, cache, keyText);
    history.replaceState(null,'',base.pathname);
    location.replace(target.href);
  } catch {
    status.textContent = 'Подборка не открылась. Проверьте полную ссылку, доступ к сети и разрешение браузеру сохранять данные.';
  }
})();
