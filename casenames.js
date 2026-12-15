/* SM Chambers — Read case folders for party names (his instruction 16.12.2026: "for all clients read case folder").
   For each matter, the app opens the petition / application / complaint / vakalatnama in its OneDrive case folder
   (typed PDFs and Word files), reads the cause title (… Applicants  Versus  … Opposite Parties) and proposes the
   party names. Nothing is saved until he ticks and saves. Then every co-client on your side gets a client code,
   and the court registers put the matter in B-2 of each client's file. Scanned copies (photos) cannot be read here. */
'use strict';

const CN_GOOD = /petition|application|appl|482|528|revision|complaint|plaint|appeal|writ|bail|memo|cause|vakal|draft|final|filed|counter|reply|objection|discharge|quash/i;
const CN_BAD = /bill|receipt|invoice|fee|letter|notice to client|whatsapp|photo|img|scan|aadhar|aadhaar|pan card/i;
async function cnFiles(id, depth) {
  let its = []; try { its = await listChildren(id); } catch (e) { return []; }
  const out = its.filter(i => i.file && /\.(pdf|docx|doc)$/i.test(i.name) && !/^~\$/.test(i.name) && !CN_BAD.test(i.name) && (i.size || 0) < 25e6);
  if (depth < 2) for (const f of its.filter(i => i.folder).slice(0, 10)) out.push(...(await cnFiles(f.id, depth + 1)));
  const sc = i => (CN_GOOD.test(i.name) ? 10 : 0) + (/\.docx?$/i.test(i.name) ? 6 : 0) + (/vakal/i.test(i.name) ? -2 : 0);
  return out.sort((a, b) => sc(b) - sc(a) || (b.lastModifiedDateTime || '').localeCompare(a.lastModifiedDateTime || ''));
}
/* the text of the first pages, line by line */
async function cnText(it) {
  const r = await g('/me/drive/items/' + it.id + '/content' + (/\.doc$/i.test(it.name) ? '?format=pdf' : '')); if (!r.ok) return '';
  const buf = await (await r.blob()).arrayBuffer();
  if (/\.docx$/i.test(it.name)) {
    const z = await (await loadJSZip()).loadAsync(buf), x = (await z.file('word/document.xml')?.async('string')) || '';
    const sty = {}, sx = (await z.file('word/styles.xml')?.async('string')) || '';   // numbering that comes from a style (List Number)
    sx.split(/<\/w:style>/).forEach(b => { const id = (b.match(/w:styleId="([^"]+)"/) || [])[1], n = (b.match(/<w:numId w:val="(\d+)"/) || [])[1]; if (id && n) sty[id] = { n, l: +((b.match(/<w:ilvl w:val="(\d+)"/) || [])[1] || 0) }; });
    const cnt = {}, ent = t => t.replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#160;|\u00a0/g, ' ');
    return x.slice(0, 600000).split(/<\/w:p>/).map(pp => {
      const t = ent(pp.replace(/<w:tab\/>/g, ' ').replace(/<w:br[^>]*\/>/g, '\n').replace(/<[^>]+>/g, '')).trim();
      const st = sty[(pp.match(/<w:pStyle w:val="([^"]+)"/) || [])[1]];
      const nm = pp.match(/<w:numId w:val="(\d+)"/) || (st ? [, st.n] : null), lv = +((pp.match(/<w:ilvl w:val="(\d+)"/) || [])[1] || (st ? st.l : 0));
      if (nm && nm[1] !== '0' && t && !lv) { cnt[nm[1]] = (cnt[nm[1]] || 0) + 1; return cnt[nm[1]] + '. ' + t; }   // Word's own 1., 2., 3.
      return t;
    }).join('\n').slice(0, 60000);
  }
  const lib = await loadPdfLib(), pdf = await lib.getDocument({ data: buf }).promise; let t = '';
  for (let n = 1; n <= Math.min(pdf.numPages, 3); n++) {
    const items = (await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str !== undefined);
    const rows = []; for (const i of items) { const y = Math.round(i.transform[5]); let row = rows.find(r => Math.abs(r.y - y) <= 3); if (!row) rows.push(row = { y, xs: [] }); row.xs.push([i.transform[4], i.str]); }
    rows.sort((a, b) => b.y - a.y).forEach(r => { t += r.xs.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' ') + '\n'; });
  }
  pdf.destroy(); return t;
}
/* the cause title: … Versus … */
const CN_ROLE = /(?:^|\s|\.)(petitioners?|applicants?|appellants?|revisionists?|complainants?|plaintiffs?|claimants?|opposite\s+part(?:y|ies)|respondents?|accused(?:\s+persons?)?|defendants?|non[- ]applicants?|o\.\s?p\.?s?|op'?s)\s*[.:]*\s*$/i;
const CN_TOP = /^(in the|before the|hon'?ble|court of|application|petition|criminal|civil|writ|complaint|case no|memo of parties|cause title|between|in re|first information|under section|u\/s)\b|\bno\.?\s*[\d.…_ ]*\s*(?:of|\/)\s*(?:19|20)\d\d\b|\bof\s+(?:19|20)\d\d\s*$/i;
const CN_END = /^(application|petition|index|synopsis|list of dates|to,?$|the humble|most respectfully|affidavit|memo of|in the matter|prayer|1\.\s*that)/i;
function cnParse(t) {
  const L = String(t || '').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (let vi = 1; vi < Math.min(L.length, 400); vi++) {
    if (!/^[-–—.(\s]*(versus|verses|vs\.?|v\/s\.?|v\.|बनाम)[-–—.)\s]*$/i.test(L[vi])) continue;
    const a = [], b = []; let ra = '', rb = '';
    for (let i = vi - 1; i >= 0 && a.length < 40; i--) { const s = L[i];
      if (CN_ROLE.test(s) && !a.length) { ra = s.match(CN_ROLE)[1]; const pre = s.replace(CN_ROLE, '').replace(/\.{2,}/g, '').trim(); if (pre.length > 3) a.unshift(pre); continue; }
      if (CN_TOP.test(s) || (CN_ROLE.test(s) && a.length)) break; a.unshift(s); }
    for (let i = vi + 1; i < L.length && b.length < 40; i++) { const s = L[i];
      if (CN_ROLE.test(s)) { rb = s.match(CN_ROLE)[1]; const pre = s.replace(CN_ROLE, '').replace(/\.{2,}/g, '').trim(); if (pre.length > 3) b.push(pre); break; }
      if (CN_END.test(s) || CN_TOP.test(s)) break; b.push(s); }
    const joinB = arr => {
      if (arr.some(x => /^\(?\d{1,2}[.)]\s/.test(x))) return arr.join(' ');                       // numbered parties
      if (arr.length > 1 && arr.every(x => rgIsName(x.split(RG_DESC)[0], 2))) return arr.join('\n');  // one name per line
      return arr.filter(x => /[A-Za-zऀ-ॿ]{3}/.test(x) && !/^(r\/o|s\/o|d\/o|w\/o|aged|resident|district|p\.?s\.?|police|tehsil|pargana|village|mohalla|house|h\.?\s?no|near|post|pin)\b/i.test(x)).slice(0, 1).join(' ');   // one party with his address
    };
    const clean = arr => rgEntries(joinB(arr)).filter(e => rgKind(e.name) !== 'person' || rgIsName(e.name)).map(e => e.name + (e.via && rgKind(e.name) === 'firm' ? ' through its proprietor ' + e.via : e.via && rgKind(e.name) === 'co' ? ' through ' + e.via : '') + (e.more ? ' ' + e.more.trim() : ''));
    const pet = clean(a), opp = clean(b);
    if (pet.length && opp.length) return { pet, opp, ra, rb };
  }
  for (const s of L.slice(0, 120)) {   // a one-line title: "Anuj Gupta & Ors. Versus State of U.P."
    const x = s.match(/^(?:in re:?\s*)?(.{4,120}?)\s+(?:versus|vs\.?|v\/s\.?|बनाम)\s+(.{4,120})$/i); if (!x || CN_TOP.test(x[1])) continue;
    const pet = rgEntries(x[1]).map(e => e.name + (e.more ? ' ' + e.more.trim() : '')), opp = rgEntries(x[2]).map(e => e.name + (e.more ? ' ' + e.more.trim() : ''));
    if (pet.length && opp.length) return { pet, opp, ra: '', rb: '', short: true };
  }
  return null;
}
const cnHasClient = (m, R) => { const cl = rgNames(m).concat(typeof aliasesOf === 'function' ? aliasesOf(m.clients) : []); return [...R.pet, ...R.opp].some(x => cl.some(c => rgSame(rgTidy(x.split(RG_DESC)[0]), c) || x.toLowerCase().includes(String(c).toLowerCase()))); };
const cnCount = s => rgEntries(s).length;

function sheetReadFolders() {
  const all = live().filter(m => m.forum !== 'Advisory' && m.folderId && rgCurrent(m));   // pending, or decided from 2025 (his instruction 16.12.2026)
  const lacking = all.filter(m => !(m.pet || m.opp) || /&\s*(?:\d+\s*)?(ors|anr|others|another)/i.test((m.pet || '') + (m.opp || '')));
  const noFolder = live().filter(m => m.forum !== 'Advisory' && !m.folderId && rgCurrent(m)).length;
  openSheet(`<div class="s-head"><div><small>Court registers</small><h1>Read case folders</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <p class="hint" style="margin-top:0">The app opens the petition / application / complaint in each case folder, reads the names above and below <b>Versus</b>, and shows them to you. Nothing is saved until you tick and save. Typed PDFs and Word files can be read; scanned copies cannot.</p>
    <div class="field"><label for="cn_sc">Which matters</label><select class="in" id="cn_sc"><option value="all">All pending matters and matters decided from 2025 (${all.length})</option><option value="lack">Only those without full party names (${lacking.length})</option></select></div>
    ${noFolder ? `<p class="hint">${noFolder} pending / recent matter${noFolder > 1 ? 's have' : ' has'} no case folder linked — enter their party names by hand.</p>` : ''}
    <button class="save" id="cn_go">Start reading</button><div id="cn_out" style="margin-top:10px"></div>`);
  $('#cn_go').onclick = async () => {
    const list = $('#cn_sc').value === 'all' ? all : lacking; if (!list.length) return toast('Nothing to read');
    $('#cn_go').disabled = true; $('#cn_sc').disabled = true;
    const res = [], miss = { noFile: [], scanned: [], none: [] }; let done = 0;
    const say = () => { $('#cn_out').innerHTML = `<p class="hint">Reading ${done} of ${list.length}… found party names in ${res.length}.</p>`; };
    say();
    const one = async m => {
      try {
        const fs = (await cnFiles(m.folderId, 0)).slice(0, 8); if (!fs.length) { miss.none.push({ m, files: [] }); return; }
        let R = null, read = false; const tried = [];
        for (const f of fs) { let t = ''; try { t = await cnText(f); } catch (e) {} const ok = t.replace(/\s/g, '').length > 200; if (ok) read = true; tried.push(f.name + (ok ? '' : ' (no text)'));
          const r = cnParse(t); if (r && (!R || (R.short && !r.short) || (!cnHasClient(m, R) && cnHasClient(m, r)))) R = Object.assign(r, { file: f.name }); if (R && !R.short && cnHasClient(m, R)) break; }
        const now = [m.pet, m.opp].map(x => rgEntries(x).map(e => baseKey(e.name)).join('|')).join('/');
        if (R) { const got = [R.pet.join('\n'), R.opp.join('\n')].map(x => rgEntries(x).map(e => baseKey(e.name)).join('|')).join('/'); if (got !== now) res.push({ m, R, sure: cnHasClient(m, R) && !R.short }); }
        else (read ? miss.noFile : miss.scanned).push({ m, files: tried });
      } finally { done++; say(); }
    };
    const q = list.slice(); await Promise.all([0, 1].map(async () => { while (q.length) await one(q.shift()); }));
    cnReview(res, miss);
  };
}
function cnReview(res, miss) {
  const rows = res;
  const L = a => a.map((x, i) => esc((a.length > 1 ? (i + 1) + '. ' : '') + x)).join('<br>');
  $('#cn_out').innerHTML = `<p class="hint"><b>${rows.length}</b> matter${rows.length === 1 ? '' : 's'} where the case file shows different or fuller party names than the diary.${miss.scanned.length ? ` ${miss.scanned.length} had only scanned copies.` : ''}${miss.noFile.length ? ` ${miss.noFile.length} had no cause title in the files read.` : ''}${miss.none.length ? ` ${miss.none.length} had no Word or PDF file.` : ''} Untick any that are wrong. A matter marked “check” did not show your client's name in the file read.</p>
    <div class="grp" style="gap:10px">${rows.map((x, i) => `<label class="card" style="padding:10px 12px;box-shadow:none;border:1px solid ${x.sure ? 'var(--line)' : 'var(--red)'};display:block">
      <div style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-cn="${i}" ${x.sure ? 'checked' : ''} style="margin-top:3px"><div style="flex:1;min-width:0">
      <b style="font-size:13px">${esc(mref(x.m))} · ${esc(caseLine(x.m))}</b>${x.sure ? '' : ' <b style="color:var(--red);font-size:12px">check</b>'}
      <div style="font-size:12px;color:var(--muted)">Client: ${esc(x.m.clients || '—')} · read from: ${esc(x.R.file)}</div>
      <div style="font-size:13px;margin-top:4px">${L(x.R.pet)}${x.R.ra ? ` <i style="color:var(--muted)">…${esc(x.R.ra)}</i>` : ''}<br><span class="fx-vs">– Versus –</span><br>${L(x.R.opp)}${x.R.rb ? ` <i style="color:var(--muted)">…${esc(x.R.rb)}</i>` : ''}</div>
      ${x.m.pet || x.m.opp ? `<div style="font-size:12px;color:var(--muted);margin-top:4px">Now in the diary: ${esc([x.m.pet, x.m.opp].filter(Boolean).join(' / ').replace(/\n/g, '; '))}</div>` : ''}</div></div></label>`).join('')}</div>
    ${rows.length ? `<button class="save" id="cn_save" style="margin-top:10px">Save ticked</button>` : ''}
    ${[['scanned', 'Only scanned copies — enter by hand'], ['noFile', 'Files read, but no “Versus” cause title found'], ['none', 'No Word or PDF file in the case folder']].map(([k, t]) => miss[k].length ? `<details style="margin-top:10px"><summary class="hint">${t} (${miss[k].length})</summary><div class="hint">${miss[k].map(x => '<b>' + esc(mref(x.m) + ' · ' + caseLine(x.m)) + '</b>' + (x.files.length ? '<br><small>' + esc(x.files.join(', ')) + '</small>' : '')).join('<br>')}</div></details>` : '').join('')}`;
  const sv = $('#cn_save'); if (!sv) return;
  sv.onclick = () => {
    const pick = [...document.querySelectorAll('[data-cn]')].filter(c => c.checked).map(c => rows[+c.dataset.cn]); if (!pick.length) return toast('Nothing ticked');
    change(() => { for (const { m, R } of pick) {
      const pet = R.pet.join('\n'), opp = R.opp.join('\n');
      logChange(m, 'Party names read from the case file “' + R.file + '”: ' + R.pet.join('; ') + ' Versus ' + R.opp.join('; '));
      m.pet = pet; m.opp = opp; if (!m.side && R.ra && R.rb) { const ours = rgOurSide(m).s; if (ours) m.side = rgTidy(ours === 'a' ? R.ra : R.rb).replace(/^./, c => c.toUpperCase()); }
      touch(m); } });
    const n = typeof rgEnsureCodes === 'function' ? rgEnsureCodes() : 0;
    toast('Party names saved in ' + pick.length + ' matter' + (pick.length > 1 ? 's' : '') + (n ? '; client codes given to ' + n + ' more client' + (n > 1 ? 's' : '') : ''), 5000);
    if (typeof sheetRegisters === 'function') sheetRegisters();
  };
}
