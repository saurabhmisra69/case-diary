/* Offline support: keeps the app itself available without internet. Case data is never cached here. */
const CACHE = 'case-diary-v1.135.1';
const SHELL = ['./', 'index.html', 'welcome.js', 'icons/emblem.webp', 'app.css', 'app.js', 'paper.js', 'guard.js', 'files.js', 'step3.js', 'datefee.js', 'sort.js', 'drafts.js', 'ai.js', 'ease.js', 'viewer.js', 'voice.js', 'dictate.js', 'prevdates.js', 'stay.js', 'calls.js', 'further.js', 'casefile.js', 'board.js', 'holidays.js', 'jfees.js', 'connected.js', 'pending.js', 'vakfor.js', 'registers.js', 'casenames.js', 'bills.js', 'refs.js', 'engage.js', 'money.js', 'practice.js', 'insight.js', 'feesdesk.js', 'feeletter.js', 'comms.js', 'assist.js', 'research.js', 'acts.js', 'codes.js', 'facts.js', 'stages.js', 'hclist.js', 'shotread.js', 'details.js', 'hindi.js', 'lib/jszip.min.js', 'lib/docx.umd.js', 'manifest.webmanifest', 'posters/Litigation_Poster_English_2027.pdf', 'posters/Litigation_Poster_Hindi_2027.pdf', 'posters/Bail_Poster_English_2027.pdf', 'posters/Bail_Poster_Hindi_2027.pdf', 'posters/Consultation_Poster_English_Colour.pdf', 'posters/Consultation_Poster_Hindi_Colour.pdf', 'forms/Vakalatnama_General.docx', 'lib/msal-browser.min.js', 'lib/xlsx.full.min.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'cd-share').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // papers shared into Case Diary from WhatsApp, Gallery or Files: keep them for the app, then open it
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share-in')) {
    e.respondWith((async () => {
      const fd = await e.request.formData(), files = fd.getAll('files').filter(f => f && f.size);
      const c = await caches.open('cd-share');
      await Promise.all((await c.keys()).map(k => c.delete(k)));
      let i = 0;
      for (const f of files) await c.put(new URL('shared/' + (i++), self.registration.scope).href, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'file') } }));
      return Response.redirect(new URL('./?share=' + files.length, self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  if (u.pathname.includes('/posters/8k/')) return; // large print pictures: straight from the network, never cached
  const sameOrigin = u.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!sameOrigin && !fonts) return; // Microsoft sign-in and OneDrive go straight to the network
  e.respondWith(
    fetch(sameOrigin ? new Request(e.request, { cache: 'no-cache' }) : e.request).then(r => {   // always ask the server, so an update shows on the next opening
      if (r.ok && !u.search.includes('code=')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
