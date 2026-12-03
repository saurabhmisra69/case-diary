/* SM Chambers — Case brief with Claude (free, with his own Claude app; no paid service).
   The button on the matter page collects the papers in the case folder (and its sub-folders) with a complete,
   ready-written request and hands them to Claude: on the phone through the share list, on the computer by copying the
   request and downloading the papers. Claude writes the brief — a one-page BRIEF, then the DETAILED brief, in English —
   as a Word file on legal size. Shared back into SM Chambers ("Save as the Case brief") it is filed in the case folder.
   Keeping it current: the app remembers which papers the last brief was made from. When papers are added or changed the
   button says "Update brief – n new papers"; one tap sends Claude the last brief and only the new papers to update it.
   Claude takes about 20 files at a time, so a large folder goes in parts. */
'use strict';

const BR = { st: {} };   // per matter: { files, fresh, last, checked }
const BR_SKIP = /^(_SM brief data\.json|Case brief\.docx|0 Matter details\.txt)$|^Case details /i;   // our own files are not papers (Case brief.docx was the earlier automatic brief)
const BR_OK = /\.(pdf|docx|txt|jpe?g|png|webp)$/i, BR_BATCH = 20;
const brIsBrief = n => /^case brief\b/i.test(n) && !/^Case brief\.docx$/i.test(n) && /\.(docx|pdf)$/i.test(n);

async function brListAll(folderId, path = '', depth = 0, out = []) {
  for (const k of await listChildren(folderId)) {
    if (k.folder) { if (depth < 3) await brListAll(k.id, path + k.name + ' › ', depth + 1, out); continue; }
    out.push(Object.assign({}, k, { path: path + k.name }));
  }
  return out;
}
/* what is in the folder now, what is new since the last brief, and the last brief itself */
async function brScan(m) {
  const all = await brListAll(m.folderId);
  const briefs = all.filter(f => brIsBrief(f.name)).sort((a, b) => (b.lastModifiedDateTime || '').localeCompare(a.lastModifiedDateTime || ''));
  const papers = all.filter(f => !brIsBrief(f.name) && !BR_SKIP.test(f.name));
  const ok = papers.filter(f => BR_OK.test(f.name)), skipped = papers.filter(f => !BR_OK.test(f.name));
  const B = m.brief || {};
  // a brief that came back after the last request completes that request
  if (B.pending && briefs[0] && briefs[0].lastModifiedDateTime > B.pending.at) brDone(m, briefs[0]);
  const sent = (m.brief || {}).sent || {};
  const fresh = ok.filter(f => sent[f.id] !== f.lastModifiedDateTime);
  const st = BR.st[m.id] = { files: ok, skipped, fresh: (m.brief || {}).on ? fresh : ok, last: briefs[0] || null, checked: Date.now() };
  brPaintBtn(m);
  return st;
}
function brDone(m, it) {
  const B = m.brief || {}, p = B.pending || {};
  change(() => {
    m.brief = { on: (it && it.lastModifiedDateTime ? it.lastModifiedDateTime.slice(0, 10) : todayIso()), sent: Object.assign({}, B.sent || {}, p.files || {}), file: it ? it.name : B.file || '' };
    logChange(m, 'Case brief ' + (B.on ? 'updated' : 'made') + ' with Claude' + (it ? ' (' + it.name + ')' : '')); touch(m);
  });
}

/* the request to Claude */
function brPrompt(m, o) {
  const facts = typeof brief === 'function' ? brief(m, { hist: true, read: true, auth: false }) : (m.title || '');
  const part = o.parts > 1 ? `\n\nTHIS IS PART ${o.part} OF ${o.parts}. ${o.part < o.parts ? 'Read these papers and wait — do not write the brief yet; I will send the rest.' : 'This is the last part: now write the brief from all the papers I have sent.'}` : '';
  if (o.parts > 1 && o.part < o.parts) return `Claude, I am sending the papers of a case in ${o.parts} parts for a case brief. ${part}\n\nPAPERS IN THIS PART: ${o.names.join('; ')}`;
  const what = o.update
    ? `please UPDATE my case brief. My last brief is attached (${o.lastName}). Also attached ${o.nNew === 1 ? 'is 1 paper' : 'are ' + o.nNew + ' papers'} added or changed since then. Read them, revise both parts of the brief, keep what still holds, correct what has changed, and put a short section "CHANGES SINCE THE LAST BRIEF (${o.lastOn ? dmy(o.lastOn) : 'previous'})" at the very top.`
    : 'please prepare a CASE BRIEF of this matter from all the papers attached.';
  return `Claude, ${what}${part}

FORMAT
1. BRIEF (one page): what the case is about; parties and who I appear for; court, case no., sections; present stage, next date and purpose; the 5–8 most important facts and events with dates; latest order; the main points in our favour and against us; what must be done next.
2. DETAILED BRIEF: (a) particulars of the case; (b) facts in strict date order with exact dates, figures and the paper they come from; (c) case of the prosecution / other side; (d) our case and defence; (e) evidence and documents — paper by paper, what each shows; (f) witnesses and persons named, with their role; (g) sections and Acts involved, with old / new equivalents (IPC–BNS, CrPC–BNSS, Evidence Act–BSA) where relevant; (h) orders passed so far, date-wise; (i) legal issues; (j) strengths, weaknesses and gaps in the papers; (k) points for arguments; (l) what remains to be done, documents still needed and deadlines (limitation, if any).
- English. Write "Hon'ble Court". State facts only from the papers and my records; where a paper is unclear, illegible or handwritten, say so — do not guess. Do not cite any judgment unless you can verify it; mark anything doubtful "[to be verified]".
- Give it as a Word (.docx) file, Times New Roman, legal size paper (8.5 × 14 in), headed with the matter title and "Case brief", the BRIEF on page 1 and the DETAILED BRIEF from page 2.
- Name the file: "Case brief ${mref(m).replace(/\//g, '-')} ${dmy(todayIso())}.docx".

${facts}

PAPERS ATTACHED${o.parts > 1 ? ' (ALL PARTS)' : ''}: ${o.allNames.join('; ')}${o.skipped.length ? '\nIN THE FOLDER BUT NOT SENT (type Claude cannot read — e.g. old .doc): ' + o.skipped.join('; ') : ''}`;
}

/* ---------- the screen ---------- */
async function sheetBrief(m) {
  const head = `<div class="s-head"><div><small>${esc(mref(m))} · free, with your Claude app</small><h1>Case brief with Claude</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>`;
  if (!m.folderId) return openSheet(head + '<p class="hint">This matter has no case folder in OneDrive yet. Link or create its folder first; the brief is made from the papers in it.</p>');
  openSheet(head + '<div class="br-busy"><span class="spin"></span><span>Looking at the case folder…</span></div>');
  let st; try { st = await brScan(m); } catch (e) { return openSheet(head + `<p class="hint" style="color:var(--red-ink)">Could not read the folder: ${esc(e.message)}</p>`); }
  const B = m.brief || {}, upd = !!(B.on && st.last), pick = new Set((upd ? st.fresh : st.files).map(f => f.id));
  const draw = () => {
    const sel = st.files.filter(f => pick.has(f.id)), parts = Math.max(1, Math.ceil((sel.length + (upd ? 1 : 0)) / BR_BATCH));
    openSheet(head + `
      ${B.on ? `<p class="hint" style="margin:0 0 6px">Last brief: <b>${dmy(B.on)}</b>${st.last ? ' – ' + esc(st.last.name) : ''}. ${st.fresh.length ? `<b style="color:var(--saffron-ink)">${st.fresh.length} new / changed paper${st.fresh.length > 1 ? 's' : ''}</b> since then.` : 'No new papers since then.'}</p>` : `<p class="hint" style="margin:0 0 6px">No brief yet. All ${st.files.length} paper${st.files.length === 1 ? '' : 's'} in the folder are chosen.</p>`}
      ${st.last ? `<button class="act blue" data-bq="open" style="width:100%;min-height:42px;margin-bottom:8px">Open the last brief</button>` : ''}
      ${B.pending ? `<div class="br-busy" style="background:#FBF6E8">Sent to Claude on ${dmy(B.pending.at.slice(0, 10))}. When Claude gives the Word file, share it to <b>SM Chambers</b> → this matter → <b>Save as the Case brief</b>. <button class="linkbtn" data-bq="done">I have saved it</button></div>` : ''}
      <div class="chips" style="margin:8px 0 4px"><button class="chip ${upd ? '' : 'on'}" data-bq="all">All papers (${st.files.length})</button>${B.on ? `<button class="chip ${upd ? 'on' : ''}" data-bq="new">Only new (${st.fresh.length})</button>` : ''}</div>
      <div class="terms" style="max-height:34vh;overflow:auto">${st.files.map(f => `<label class="term"><input type="checkbox" data-bf="${f.id}" ${pick.has(f.id) ? 'checked' : ''}><span>${st.fresh.includes(f) && B.on ? '<b class="br-new">NEW</b> ' : ''}${esc(f.path)} <small style="color:var(--muted)">${f.size ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : ''}</small></span></label>`).join('') || '<p class="hint">No papers in the folder.</p>'}</div>
      ${st.skipped.length ? `<p class="hint" style="margin:6px 0 0">Not sent (Claude cannot read these types): ${esc(st.skipped.map(f => f.name).join('; '))}</p>` : ''}
      ${sel.length ? `<div class="grp" style="gap:8px;margin-top:10px">${Array.from({ length: parts }, (_, i) => `<button class="save" data-bq="go" data-part="${i + 1}" style="margin:0">${upd ? 'Update the brief' : 'Make the brief'} in Claude${parts > 1 ? ` – part ${i + 1} of ${parts}` : ''}</button>`).join('')}</div>` : ''}
      <p class="hint">${upd ? 'Claude gets your last brief and the chosen papers, and updates the brief.' : 'Claude reads the papers and writes the Brief (one page) and the Detailed brief, in English, as a Word file on legal size.'} On the phone choose <b>Claude</b> in the share list; on the computer the request is copied and the papers download — paste it in Claude and attach them. ${parts > 1 ? 'Send the parts one after another in the same Claude chat.' : ''} Then share Claude's Word file to <b>SM Chambers</b> → <b>Save as the Case brief</b>.</p>`);
  };
  draw();
  const root = $('#sheet-root');
  root.onchange = e => { const id = e.target.dataset.bf; if (id) { e.target.checked ? pick.add(id) : pick.delete(id); draw(); } };
  root.onclick = async e => {
    const b = e.target.closest('[data-bq]'); if (!b) return; const q = b.dataset.bq;
    if (q === 'open') { if (st.last.webUrl) window.open(st.last.webUrl, '_blank'); return; }
    if (q === 'done') { brDone(m, st.last); toast('Brief recorded'); return sheetBrief(m); }
    if (q === 'all' || q === 'new') { pick.clear(); (q === 'all' ? st.files : st.fresh).forEach(f => pick.add(f.id)); return draw(); }
    if (q !== 'go') return;
    const sel = st.files.filter(f => pick.has(f.id)), part = +b.dataset.part, parts = Math.max(1, Math.ceil((sel.length + (upd ? 1 : 0)) / BR_BATCH));
    const list = (upd ? [st.last] : []).concat(sel), chunk = list.slice((part - 1) * BR_BATCH, part * BR_BATCH);
    b.disabled = true; const lbl = b.textContent; b.textContent = 'Getting the papers…';
    const files = [];
    for (const it of chunk) { try { const r = await g('/me/drive/items/' + it.id + '/content'); if (r.ok) { const bl = await r.blob(); files.push(new File([bl], it.name, { type: bl.type || '' })); } } catch (er) {} }
    const text = brPrompt(m, { nNew: sel.length, update: upd, lastName: st.last ? st.last.name : '', lastOn: B.on, names: chunk.map(x => x.name), allNames: list.map(x => x.path || x.name), skipped: st.skipped.map(x => x.name), part, parts });
    if (part === parts) change(() => { m.brief = Object.assign({}, m.brief || {}, { pending: { at: new Date().toISOString(), files: Object.fromEntries(sel.map(f => [f.id, f.lastModifiedDateTime])) } }); logChange(m, 'Sent to Claude for the case brief (' + sel.length + ' paper' + (sel.length === 1 ? '' : 's') + (upd ? ', update' : '') + ')'); touch(m); });
    b.disabled = false; b.textContent = lbl;
    if (isPhone() && navigator.share) {
      const data = { title: 'Case brief – ' + (m.title || ''), text, ...(files.length && navigator.canShare && navigator.canShare({ files }) ? { files } : {}) };
      try { await navigator.share(data); return; } catch (er) { if (er.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); } catch (er) {}
    files.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); });
    if (part === 1) window.open('https://claude.ai/new', '_blank');
    toast('Request copied and ' + files.length + ' paper' + (files.length === 1 ? '' : 's') + ' downloaded. Paste it in Claude (Ctrl+V) and attach the papers.', 8000);
  };
}

/* Claude's brief shared back into SM Chambers: filed in the case folder and recorded as the brief */
async function brSaveReturned(m, files) {
  const f = files[0]; let name = f.name;
  if (!brIsBrief(name)) name = 'Case brief ' + mref(m).replace(/\//g, '-') + ' ' + dmy(todayIso()) + (name.match(/\.[a-z]+$/i) || ['.docx'])[0];
  try { const it = await uploadFile(m.folderId, f, name); brDone(m, Object.assign({ name }, it, { lastModifiedDateTime: new Date().toISOString() })); toast('Case brief saved in the case folder', 4000); if (BR.st[m.id]) BR.st[m.id].checked = 0; }
  catch (e) { toast('Could not save: ' + e.message, 5000); }
}

/* ---------- the button, kept current ---------- */
function brLabel(m) {
  const B = m.brief || {}, st = BR.st[m.id];
  if (!B.on) return ['📑 Case brief with Claude', 'Claude reads the papers · brief & detailed'];
  if (st && st.fresh.length) return ['📑 Update brief – ' + st.fresh.length + ' new paper' + (st.fresh.length > 1 ? 's' : ''), 'last brief ' + dmy(B.on) + ' · tap to update with Claude'];
  return ['📑 Case brief', 'last made ' + dmy(B.on) + (B.pending ? ' · update sent to Claude' : '')];
}
const brBtn = m => { const [a, b] = brLabel(m), st = BR.st[m.id]; return `<button class="act br-big${st && st.fresh.length && (m.brief || {}).on ? ' br-due' : ''}" data-act="brief" data-id="${m.id}" id="brbtn_${m.id}">${a} <small>${b}</small></button>`; };
function brPaintBtn(m) { const el = document.getElementById('brbtn_' + m.id); if (el) el.outerHTML = brBtn(m); }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="brief"]'); if (!el) return;
  e.stopPropagation(); const m = find(el.dataset.id); if (m) sheetBrief(m);
}, true);
/* on the matter page: look for new papers (and a brief that has come back) — quietly, at most every 3 minutes */
function brAutoCheck() {
  if (S.tab !== 'matter' || !S.mid || !navigator.onLine) return;
  const m = find(S.mid); if (!m || !m.folderId || (!(m.brief || {}).on && !(m.brief || {}).pending)) return;
  const st = BR.st[m.id]; if (st && Date.now() - st.checked < 3 * 60e3) return brPaintBtn(m);
  setTimeout(() => brScan(m).catch(() => {}), 1500);
}
document.addEventListener('click', e => { if (e.target.closest('[data-act="open"],[data-act="back"],[data-act="tabback"]')) setTimeout(brAutoCheck, 400); }, false);
window.addEventListener('popstate', () => setTimeout(brAutoCheck, 400));
if (typeof openMatter === 'function') { const _om = openMatter; window.openMatter = openMatter = function () { const r = _om.apply(this, arguments); setTimeout(brAutoCheck, 400); return r; }; }
