// 오프라인 실행용 서비스 워커: 한 번 열어 두면 인터넷이 없어도 게임이 열린다
// 아이콘이나 manifest 를 바꾸면 CACHE 이름의 숫자를 올린다
const CACHE = 'blue-wings-v5';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).searchParams.has('ver')) return;   // 새 판이 있는지 묻는 요청은 저장해 둔 파일로 답하지 않고 늘 서버에 보낸다

  // 게임 페이지: 인터넷이 되면 항상 서버에 새 판이 있는지 확인해서 받고, 안 되면 저장해 둔 판을 쓴다
  if (req.mode === 'navigate') {
    const net = fetch(req.url, { cache: 'no-cache' }).then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
      return res;
    });
    event.waitUntil(net.catch(() => {}));
    // 인터넷이 6초 넘게 답하지 않으면 빈 화면으로 기다리지 않고 저장해 둔 판을 연다
    event.respondWith(caches.match('./index.html').then((old) => (old
      ? Promise.race([net.catch(() => old), new Promise((ok) => setTimeout(() => ok(old), 6000))])
      : net)));
    return;
  }

  // 아이콘·manifest: 저장해 둔 게 있으면 바로 쓰고, 없으면 받아서 저장
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((cache) => cache.put(req, copy)); }
      return res;
    })),
  );
});
