// Delo brez interneta in obvestila na telefon.
// Stran se vedno najprej poskusi naložiti z interneta (da je najnovejša), brez signala pa iz telefona.
// Podatke (pesmi, špili …) hrani Firestore sam, slike not pa stran v predalu brin-note; tega se tu ne dotikamo.
// Predal ostane isti tudi po posodobitvi: prenese se samo, kar še manjka, odstrani samo stara različica Firebase.
const APP = 'brin-app';
const SHELL = ['./', 'firebase-config.js', 'manifest.webmanifest', 'ikone/ikona-192.png', 'ikone/apple-touch-icon.png'];
const FB = 'https://www.gstatic.com/firebasejs/', FBV = FB + '10.14.1/'; // ista različica kot v index.html
const SDK = ['app', 'auth', 'firestore', 'messaging'].map(n => FBV + 'firebase-' + n + '-compat.js');
const FONTS = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap';

const missing = async (c, u) => { if (!await c.match(u)) await c.add(new Request(u, { mode: 'cors' })); };
async function fonts(c) {
  if (await c.match(FONTS)) return;
  const r = await fetch(FONTS, { mode: 'cors' });
  if (!r.ok) return;
  const css = await r.clone().text();
  // samo latinica (latin-ext ima č, š, ž)
  const urls = new Set([...css.matchAll(/\/\* latin(?:-ext)? \*\/[^}]*?url\((https:[^)]+)\)/g)].map(m => m[1]));
  await Promise.all([...urls].map(u => missing(c, u)));
  await c.put(FONTS, r);
}
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(APP);
    await Promise.all([
      ...SHELL.map(u => c.add(new Request(u, { cache: 'no-cache' }))),
      ...SDK.map(u => missing(c, u)),
      fonts(c).catch(() => {}) // brez pisav stran vseeno dela
    ]);
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(APP);
  for (const r of await c.keys()) if (r.url.startsWith(FB) && !r.url.startsWith(FBV)) await c.delete(r);
  await self.clients.claim();
})()));

async function save(req, res) {
  if (res.ok) await (await caches.open(APP)).put(req, res).catch(() => {});
}
// Stran: internet ima 3 sekunde časa, potem jo odpremo iz telefona.
function page(e) {
  const net = fetch(e.request);
  e.waitUntil(net.then(r => r.ok && !r.redirected ? save('./', r.clone()) : null).catch(() => {}));
  return (async () => {
    const hit = await (await caches.open(APP)).match('./');
    if (!hit) return net;
    return Promise.race([
      net.then(r => r.status >= 500 ? hit : r, () => hit),
      new Promise(ok => setTimeout(() => ok(hit), 3000))
    ]);
  })();
}
// Ostalo: takoj iz telefona; kar se lahko spremeni, se v ozadju osveži za naslednjič.
async function asset(e, fresh) {
  const hit = await (await caches.open(APP)).match(e.request.url);
  if (hit && !fresh) return hit;
  const net = fetch(e.request);
  e.waitUntil(net.then(r => save(e.request.url, r.clone())).catch(() => {}));
  return hit || net;
}
// Pri zelo slabem signalu bi prijava ob zagonu čakala do minute. Po 6 sekundah jo prekinemo;
// Firebase to razume kot »ni omrežja« in uporabi prijavo, shranjeno v telefonu.
function quick(req) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  return fetch(req, { signal: stop.signal }).catch(() => Response.error()).finally(() => clearTimeout(t));
}
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url), root = new URL(self.registration.scope);
  if ((u.host === 'securetoken.googleapis.com' && u.pathname === '/v1/token')
    || (u.host === 'identitytoolkit.googleapis.com' && u.pathname === '/v1/accounts:lookup')) return e.respondWith(quick(req));
  if (req.method !== 'GET') return;
  if (req.url.startsWith(FB) || u.host === 'fonts.gstatic.com') return e.respondWith(asset(e, false));
  if (u.host === 'fonts.googleapis.com') return e.respondWith(asset(e, true));
  if (u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return;
  const p = u.pathname.slice(root.pathname.length);
  if (p === '' || p === 'index.html') return e.respondWith(page(e));
  // ozvocenje/ je ločena stran in ostane, kot je
  if (/^(firebase-config\.js|manifest\.webmanifest|ikone\/.+|pdfjs\/.+)$/.test(p)) e.respondWith(asset(e, true));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json().data || {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Brin Kvintet', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, data: { hash: d.hash || 'spili' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = /^[a-z]+$/.test(e.notification.data.hash) ? e.notification.data.hash : 'spili';
  const url = new URL('./#' + hash, self.registration.scope).href;
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .find(c => new URL(c.url).pathname === new URL(url).pathname);
    if (open) { await open.focus(); return open.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  })());
});
