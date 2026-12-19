/* SM Chambers — welcome page. Shown each time the app is opened; stays until a click, tap or key press.
   Not shown when the app is returning from Microsoft sign-in or receiving shared papers. */
'use strict';
(function () {
  // Version shown on the cover and on More: read live from sw.js (its CACHE name, e.g. case-diary-v1.114.0) so it always matches what is running.
  const VERSION = '1.122.0', UPDATED = '16.12.2026';
  window.SM_VERSION = VERSION; window.SM_UPDATED = UPDATED;
  if (window.fetch) fetch('sw.js', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').then(t => {
    const m = /case-diary-v([\d.]+)/.exec(t || ''); if (!m) return;
    window.SM_VERSION = m[1];
    document.querySelectorAll('#wc-ver, [data-smver]').forEach(s => { s.textContent = m[1]; });
  }).catch(() => {});
  const q = location.search + location.hash;
  if (/[?&#](share|code|error|state)=/.test(q)) return;
  if (navigator.webdriver && !/[?&]welcome\b/.test(q)) return;   // automated checks only
  // Release count: one release per published update. RELEASES is the count at this update; when online the
  // app reads the live count from GitHub, so the cover page stays current without a manual edit.
  const RELEASES = 224;
  let rel = RELEASES;
  // Modules and lines are counted afresh from the app's own files every time it opens, so the cover keeps up with every update.
  // FEATURES is the list read out below; it is updated with each new feature (see CLAUDE.md in the repository).
  const fmt = n => Math.round(n).toLocaleString('en-IN');
  const ord = n => fmt(Math.round(n * 3.75 / 1000) * 1000) + '–' + fmt(Math.round(n * 4.3 / 1000) * 1000);
  let mod = 35, lines = 8800;
  try { const c = JSON.parse(localStorage.getItem('sm-codecount') || 'null'); if (c && c.mod) { mod = c.mod; lines = c.lines; } } catch (e) {}
  try { rel = Math.max(rel, +localStorage.getItem('sm-releases') || 0); } catch (e) {}
  const el = document.createElement('div');
  el.id = 'welcome';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Welcome to SM Chambers. Tap anywhere to enter.');
  el.tabIndex = 0;
  el.innerHTML = `
  <div class="wc-frame" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div>
  <div class="wc-in">
    <div class="wc-emblem"><img src="icons/emblem.webp" alt="Saurabh Misra Advocate emblem" width="760" height="760" decoding="async"><span class="wc-shine"></span></div>
    <div class="wc-text">
      <h1 class="wc-title">SM&nbsp;Chambers</h1>
      <p class="wc-firm">Saurabh Misra &amp; Associates – Chambers</p>
      <p class="wc-suite">A Comprehensive Litigation Management Suite</p>
      <div class="wc-rule"><span></span><b>◆</b><span></span></div>
      <p class="wc-special">Specially designed, developed and customised<br>for <b>Saurabh Misra, Advocate</b></p>
      <p class="wc-court"><span>High Court of Judicature at Allahabad</span><i class="wc-sep"> · </i><span>Lucknow Bench</span></p>
      <p class="wc-by">by <b>Harsh Mishra</b> <span>(Senior Software Engineer)</span></p>
      <p class="wc-ver">Version <b id="wc-ver">${window.SM_VERSION}</b> · updated <span id="wc-upd">${UPDATED}</span></p>
      <p class="wc-about">SM Chambers is <em><span id="wc-mod">${mod}</span> program modules</em>, about <em><span id="wc-lines">${fmt(lines)}</span> dense lines</em> (roughly <span id="wc-ord">${ord(lines)}</span> lines of ordinary code), refined over <em><span id="wc-rel">${rel}</span> releases</em>. It covers matters and stages with the matter reference shown in a box on every matter, voice entry in English and Hindi, phone calls with clients and planned call-backs, stays of trial court matters by the High Court or by the Sessions / District Court (in a revision or appeal), connected cases in the High Court, pending matters counted court by court, court registers (practice register by COP year; client files with B-1 sole-client matters and B-2 matters shared with other clients, co-clients read from the party names or from the Word and PDF pleadings in the case folders, for pending matters and matters decided from 2025, client codes given to every client automatically), vakalatnama filed on behalf of each party ticked with its own date and the party you deal with and bill,, decided matters with date of decision and further action, full case details of every matter to download or print, tomorrow's board (and today's list) to send each junior his matters court by court (on the Today page all day) with lists for juniors on WhatsApp, each junior's full list of his allotted pending matters sent to him on WhatsApp, official 2027 High Court and district court holidays on the calendar (civil-only summer vacation and fourth Saturdays shown for district courts), client engagement forms with Standard and Strategic plans, fees and date fees (with date fees kept by juniors), bills and receipts with TDS, fee-plan and consultation posters, Word documents in English and Hindi, OneDrive and Outlook integration, Supreme Today, Bare Acts, juniors, conflict checks, backups and an app lock.</p>
      <p class="wc-tap"><span class="wc-pc">Click anywhere to enter</span><span class="wc-ph">Tap anywhere to enter</span></p>
    </div>
  </div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add('welcoming');
  try { el.focus({ preventScroll: true }); } catch (e) {}
  let done = false;
  function enter(e) {
    if (done) return; done = true;
    if (e) { e.preventDefault(); e.stopPropagation(); }
    el.classList.add('wc-out');
    document.documentElement.classList.remove('welcoming');
    setTimeout(() => el.remove(), 600);
  }
  el.addEventListener('click', enter);
  el.addEventListener('keydown', e => { if (['Enter', ' ', 'Escape'].includes(e.key)) enter(e); });
  window.smEnterWelcome = enter;
  if (window.fetch) (async () => {
    try {
      const html = await (await fetch('index.html')).text();
      const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(x => x[1]).filter(u => !/^(lib\/|https?:)/.test(u));
      const files = srcs.concat(['app.css']);
      const texts = await Promise.all(files.map(u => fetch(u).then(r => r.ok ? r.text() : '').catch(() => '')));
      const n = texts.reduce((a, t) => a + t.split('\n').filter(l => l.trim()).length, 0);
      if (srcs.length < 10 || n < 1000) return;
      const L = Math.round(n / 100) * 100, put = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
      put('wc-mod', srcs.length); put('wc-lines', fmt(L)); put('wc-ord', ord(L));
      try { localStorage.setItem('sm-codecount', JSON.stringify({ mod: srcs.length, lines: L })); } catch (e) {}
    } catch (e) {}
  })();
  if (navigator.onLine !== false && window.fetch) {
    fetch('https://api.github.com/repos/saurabhmisra69/case-diary/commits/main', { headers: { Accept: 'application/vnd.github+json' } })
      .then(r => r.ok ? r.json() : null).then(j => {
        const d = j && j.commit && j.commit.committer && j.commit.committer.date; if (!d) return;
        const x = new Date(d), s = document.getElementById('wc-upd');
        if (isNaN(x)) return; window.SM_UPDATED = String(x.getDate()).padStart(2, '0') + '.' + String(x.getMonth() + 1).padStart(2, '0') + '.' + x.getFullYear(); if (s) s.textContent = window.SM_UPDATED;
      }).catch(() => {});
    fetch('https://api.github.com/repos/saurabhmisra69/case-diary/commits?sha=main&per_page=1', { headers: { Accept: 'application/vnd.github+json' } })
      .then(r => { const m = /[?&]page=(\d+)>;\s*rel="last"/.exec(r.headers.get('link') || ''); return r.ok && m ? +m[1] : 0; })
      .then(n => { if (n >= RELEASES) { const s = document.getElementById('wc-rel'); if (s) s.textContent = n; try { localStorage.setItem('sm-releases', n); } catch (e) {} } })
      .catch(() => {});
  }
})();
