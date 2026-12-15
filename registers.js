/* SM Chambers — Court registers, in the format he approved (Sample_Court_Registers, 06.12.2026):
   A.   PRACTICE REGISTER — by the years of his Certificate of Practice (No. R1-066056, 01.11.2025 to 01.11.2030),
        each year divided into High Court / district courts / tribunals & commissions. A matter is listed under every
        year in which it has a date (order sheet showing appearance); the vakalatnama date shows when it came on record.
        Columns: S. No. | Forum / court | Matter / Case no. / Title | Party names | Appearing for | Vakalatnama filed on |
        Proof of practice (certified copy / order sheet) | Status. Each year ends with a total and certified copies obtained.
   B-1. CLIENT FILE — one client's own matters. B-2. COMMON MATTERS of that client with other clients.
        Columns: S. No. | Forum / court | Matter / Case no. / Title | Party names | Appearing for | Stage | Last date |
        Next date and purpose | Fees (agreed / received / balance) — the fees column only in the office copy.
   Each matter page has a "Practice register" box: vakalatnama filed on, and certified copies / order sheets obtained.
   Word (A4 landscape, Calibri, as the sample) or Print. */
'use strict';

const RG_COP = () => Object.assign({ no: 'R1-066056', from: '2025-11-01', to: '2030-11-01' }, (S.data?.meta || {}).cop || {});
const RG_TE = '[to enter]';
function rgYears() {
  const c = RG_COP(), out = []; let a = parseIso(c.from);
  for (let i = 1; i <= 10; i++) {
    const s = a.getFullYear() + '-' + String(a.getMonth() + 1).padStart(2, '0') + '-' + String(a.getDate()).padStart(2, '0');
    if (s >= c.to) break;
    const b = new Date(a); b.setFullYear(b.getFullYear() + 1); b.setDate(b.getDate() - 1);
    let e = b.getFullYear() + '-' + String(b.getMonth() + 1).padStart(2, '0') + '-' + String(b.getDate()).padStart(2, '0');
    const nx = new Date(a); nx.setFullYear(nx.getFullYear() + 1);
    const ns = nx.getFullYear() + '-' + String(nx.getMonth() + 1).padStart(2, '0') + '-' + String(nx.getDate()).padStart(2, '0');
    if (ns >= c.to) e = c.to;   // the last year runs to the expiry date
    out.push({ n: i, from: s, to: e }); a = nx;
  }
  return out;
}
const rgGroupOf = m => m.forum === 'HC' ? 0 : ['Tribunal', 'Consumer'].includes(m.forum) ? 2 : 1;
const RG_GROUPS = ['High Court, Lucknow Bench', 'District courts, Lucknow', 'Tribunals & commissions'];
const rgCourt = m => { const f = m.forum === 'HC' ? 'High Court, Lucknow Bench' : (forumOf(m).label === 'District courts' ? 'District Court' : forumOf(m).label) + (m.district ? ', ' + m.district : ''); const c = typeof courtFull === 'function' ? courtFull(m) : m.court; return c && c !== f ? f + '\n' + c : f; };
const rgCase = m => [mref(m), [m.type, m.caseNo].filter(Boolean).join(' No. ') || RG_TE, m.title || ''].filter(Boolean).join('\n');
function rgParties(m) {
  const P = typeof partiesOf === 'function' ? partiesOf(m) : { a: m.title, b: '' };
  const num = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean).map((x, i, a) => a.length > 1 || true ? (i + 1) + '. ' + x : x);
  const a = num(P.a), b = num(P.b);
  return b.length ? a.concat(['Versus'], b).join('\n') : a.join('\n');
}
/* the clients of a matter, one by one */
const rgNames = m => String(m.clients || '').split(/\s*(?:,|&|\band\b|\/|\n)\s*/i).map(x => x.replace(/\b(anr|ors|others|another)\.?$/i, '').trim()).filter(x => x && !/^(anr|ors|others|another)\.?$/i.test(x));
/* the same person written two ways ("Anuj Gupta" / "Anuj Kumar Gupta"): same key, or same first and last name */
const rgTok = n => String(n || '').toLowerCase().replace(/\b(dr|smt|shri|sri|sh|mr|mrs|ms|km|late)\.?\s+/g, '').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
function rgSame(a, b) {
  if (!a || !b) return false; if (clientKey(a) === clientKey(b)) return true;
  const x = rgTok(a), y = rgTok(b); if (x.length < 2 || y.length < 2) return false;
  return x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
}
function rgCodeOf(name) {   // a client's code: from his own matters
  const cnt = {};
  live().forEach(m => { if (m.clientCode && rgNames(m).length <= 1 && rgSame(m.clients, name)) cnt[m.clientCode] = (cnt[m.clientCode] || 0) + 1; });
  return Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}
function rgAppearing(m, perClient) {
  const ns = rgNames(m), role = m.side ? '(' + m.side + ')' : '';
  if (ns.length <= 1 && !perClient) return [m.clients || RG_TE, role, 'Client code: ' + (m.clientCode || RG_TE)].filter(Boolean).join('\n');
  return ns.map((n, i) => (ns.length > 1 ? (i + 1) + '. ' : '') + n + (perClient || ns.length > 1 ? ' (Client code: ' + ((ns.length === 1 && m.clientCode) || rgCodeOf(n) || RG_TE) + ')' : '')).concat(role ? [role] : []).join('\n');
}
const rgHearDates = m => [...new Set((m.hearings || []).filter(h => h && h.date && !/^(Filed|Converted to case)$/.test(h.happened || '')).map(h => h.date))].sort();
const rgProofs = m => (m.proofs || []).filter(p => !p.deleted);
const rgStatus = m => !isOpen(m) ? (m.status === 'Decided' ? 'Decided' + (m.outcome ? ' – ' + m.outcome : '') : m.status || 'Closed') + ((m.decidedOn || m.closedOn) ? ' (' + dmy(m.decidedOn || m.closedOn) + ')' : '') : (m.status || 'Pending');

/* ---------- A. Practice register ---------- */
function rgPractice(onlyYear) {
  const ms = live().filter(m => m.forum !== 'Advisory' && (m.status || '') !== 'Not filed');
  return rgYears().filter(y => !onlyYear || y.n === onlyYear).map(y => {
    const inY = d => d && d >= y.from && d <= y.to;
    const rows = ms.filter(m => rgHearDates(m).some(inY) || inY(m.vakDate) || rgProofs(m).some(p => inY(p.date))).map(m => {
      const ds = rgHearDates(m).filter(inY), pf = rgProofs(m).filter(p => inY(p.date) || (!p.date && inY(m.vakDate)));
      const proof = pf.map(p => (p.kind || 'Certified copy') + (p.date ? ' dt. ' + dmy(p.date) : '') + (p.note ? ' (' + p.note + ')' : ''));
      if (ds.length) proof.push('Order sheet: ' + (ds.length > 4 ? ds.slice(0, 2).map(dmy).join(', ') + ' … ' + dmy(ds[ds.length - 1]) + ' (' + ds.length + ' dates)' : ds.map(dmy).join(', ')));
      return { m, g: rgGroupOf(m), cc: pf.filter(p => /certified/i.test(p.kind || 'Certified copy')).length, cells: [rgCourt(m), rgCase(m), rgParties(m), rgAppearing(m), m.vakDate ? dmy(m.vakDate) : RG_TE, proof.join('\n') || 'Order sheet ' + RG_TE, rgStatus(m)] };
    }).sort((a, b) => a.g - b.g || String(a.m.court).localeCompare(String(b.m.court)) || (a.m.year || 0) - (b.m.year || 0) || (a.m.n || 0) - (b.m.n || 0));
    const byG = [0, 1, 2].map(g => rows.filter(r => r.g === g));
    const ccMatters = rows.filter(r => r.cc).length, ccTotal = rows.reduce((s, r) => s + r.cc, 0);
    const running = todayIso() >= y.from && todayIso() <= y.to;
    const total = `Year ${y.n} total${running ? ' so far' : ''}: ${rows.length} matter${rows.length === 1 ? '' : 's'} (${byG.map((r, i) => r.length ? ['High Court', 'district courts', 'tribunals & commissions'][i] + ' ' + r.length : '').filter(Boolean).join(', ') || 'none'}). Certified copies obtained: ${ccTotal}${ccTotal ? ' (in ' + ccMatters + ' matter' + (ccMatters > 1 ? 's' : '') + ')' : ''}.`;
    return { y, head: `YEAR ${y.n}: ${dmy(y.from)} to ${dmy(y.to)}`, groups: byG.map((r, i) => ({ name: RG_GROUPS[i], rows: r })).filter(x => x.rows.length), total, n: rows.length, cc: ccMatters, future: todayIso() < y.from };
  });
}

/* ---------- B. Client file ---------- */
function rgClient(k) {
  const gr = clientGroups().find(g => g.key === k); if (!gr) return null;
  const mine = n => clientKey(n) === k || rgSame(n, gr.name);
  const own = live().filter(m => m.forum !== 'Advisory' && rgNames(m).length <= 1 && (clientKey(m.clients) === k || mine(m.clients)));
  const common = live().filter(m => m.forum !== 'Advisory' && rgNames(m).length > 1 && (clientKey(m.clients) === k || rgNames(m).some(mine)));
  const related = [...new Set(common.flatMap(m => rgNames(m).filter(n => !mine(n))))];
  const ord = (a, b) => (isOpen(b) - isOpen(a)) || (rgGroupOf(a) - rgGroupOf(b)) || (a.nextDate || '9999').localeCompare(b.nextDate || '9999');
  const fee = m => { const ag = num(m.feeAgreed) + (typeof dateFeeTotal === 'function' ? dateFeeTotal(m) : 0), rc = num(m.feeReceived); return ag || rc ? rupees(ag) + ' / ' + rupees(rc) + ' / ' + rupees(typeof feeDue === 'function' ? feeDue(m) : Math.max(0, ag - rc)) : RG_TE; };
  const stage = m => !isOpen(m) ? rgStatus(m) : [m.purpose, (typeof isStayed === 'function' && isStayed(m)) ? 'stayed by High Court' : '', (m.hearings || []).slice(-1)[0]?.happened].filter(Boolean)[0] || (STAGES.find(s => s[0] === stageOf(m)) || [, m.status])[1] || RG_TE;
  const row = (m, per) => [rgCourt(m), rgCase(m), rgParties(m), rgAppearing(m, per), stage(m), 'Last: ' + (m.lastDate || rgHearDates(m).slice(-1)[0] ? dmy(m.lastDate || rgHearDates(m).slice(-1)[0]) : RG_TE), isOpen(m) ? 'Next: ' + (m.nextDate ? dmy(m.nextDate) + (m.purpose ? ' – ' + m.purpose : '') : (typeof isStayed === 'function' && isStayed(m)) ? 'Stayed' : (typeof isUnlisted === 'function' && isUnlisted(m)) ? 'Unlisted' : RG_TE) : '—', fee(m)];
  return { gr, code: rgCodeOf(gr.name) || [...new Set(gr.ms.map(m => m.clientCode).filter(Boolean))][0] || '', own: own.sort(ord).map(m => row(m)), common: common.sort(ord).map(m => row(m, true)), related };
}

/* ---------- output: HTML for print / preview ---------- */
const RG_HEAD_A = ['S. No.', 'Forum / court', 'Matter / Case no./ Title', 'Party names', 'Appearing for', 'Vakalatnama filed on', 'Proof of practice (certified copy / order sheet)', 'Status'];
const RG_HEAD_B = ['S. No.', 'Forum / court', 'Matter / Case no./ Title', 'Party names', 'Appearing for', 'Stage', 'Last date', 'Next date and purpose', 'Fees (agreed / received / balance)'];
const rgH = s => esc(s).replace(/\n/g, '<br>').replace(/\[to enter\]/g, '<span class="te">[to enter]</span>');
const rgLetterhead = () => `<div class="rg-lh"><b>SAURABH MISRA, ADVOCATE</b><div>Enrolment No. ${esc(ADV.enrol)}  |  COP No. ${esc(RG_COP().no)}  |  AOR No. ${esc(ADV.aor)}/2012, High Court, Lucknow Bench</div></div>`;
function rgHtmlA(years) {
  const c = RG_COP();
  return `<h2 class="rg-t">A. PRACTICE REGISTER (Certificate of Practice No. ${esc(c.no)}, valid ${dmy(c.from)} to ${dmy(c.to)})</h2>
    <table class="rg"><thead><tr>${RG_HEAD_A.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
    ${years.map(Y => `<tr class="rg-y"><td colspan="8">${esc(Y.head)}</td></tr>` + (Y.n ? '' : `<tr><td colspan="8" class="rg-none">${Y.future ? 'Year not yet begun.' : 'No matters recorded for this year.'}</td></tr>`) + (() => { let i = 0; return Y.groups.map(G => `<tr class="rg-g"><td colspan="8">${esc(G.name)}</td></tr>` + G.rows.map(r => `<tr><td>${++i}</td>${r.cells.map(x => `<td>${rgH(x)}</td>`).join('')}</tr>`).join('')).join(''); })() + (Y.n ? `<tr class="rg-tot"><td colspan="8">${esc(Y.total)}</td></tr>` : '')).join('')}
    </tbody></table><p class="rg-note">A matter is listed under each year in which it has an order sheet showing your appearance; the vakalatnama date shows when it first came on record.</p>`;
}
function rgHtmlB(C, office) {
  const head = office ? RG_HEAD_B : RG_HEAD_B.slice(0, -1), cut = r => office ? r : r.slice(0, -1);
  const tbl = rows => `<table class="rg"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r, i) => `<tr><td>${i + 1}</td>${cut(r).map(x => `<td>${rgH(x)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${head.length}" class="rg-none">None.</td></tr>`}</tbody></table>`;
  const who = `<p class="rg-sub">Client: ${esc(C.gr.name)}${C.related.length ? '   Related clients: ' + esc(C.related.join('; ')) : ''}</p>`;
  const copy = office ? '(office copy)' : '(client copy)';
  return `<h2 class="rg-t">B-1. CLIENT FILE: ${esc(C.gr.name.toUpperCase())} (Client Code: ${esc(C.code || '—')}) ${copy}</h2>${who}${tbl(C.own)}
    ${office ? '<p class="rg-note">The client copy omits the fees column and internal notes.</p>' : ''}
    ${C.common.length ? `<h2 class="rg-t">B-2. COMMON MATTERS OF ${esc(C.gr.name.toUpperCase())} WITH OTHER CLIENTS ${copy}</h2>${who}${tbl(C.common)}` : ''}`;
}
const RG_CSS = `.rg-lh{text-align:center;margin-bottom:6pt}.rg-lh b{font-size:15pt;letter-spacing:.5pt}.rg-lh div{font-size:9.5pt}
  .rg-t{font-size:11.5pt;margin:12pt 0 4pt}.rg-sub{font-size:9.5pt;margin:0 0 4pt}.rg-note{font-size:8.5pt;font-style:italic;margin:4pt 0 8pt}
  table.rg{width:100%;border-collapse:collapse;font-size:8.5pt}table.rg th,table.rg td{border:.6pt solid #000;padding:2.5pt 3pt;vertical-align:top;text-align:left}
  table.rg th{background:#D9E2F3;font-weight:bold}.rg-y td{background:#1F3864;color:#fff;font-weight:bold}.rg-g td{background:#E7E6E6;font-weight:bold}
  .rg-tot td{font-weight:bold;background:#F2F2F2}.rg-none{font-style:italic;color:#555}.te{color:#C00000}tr{page-break-inside:avoid}`;
function rgPrint(title, html) {
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups for SM Chambers to print');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:0.42in}body{font-family:Calibri,Carlito,Arial,sans-serif;color:#000;margin:0}${RG_CSS}</style></head><body>${rgLetterhead()}${html}<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
  w.document.close();
}

/* ---------- output: Word (A4 landscape, Calibri — as the approved sample) ---------- */
async function rgDocx(name, html) {
  const D = window.docx; if (!D) throw new Error('Word library still loading, try again');
  const F = 'Calibri', R = (t, o = {}) => new D.TextRun({ text: String(t), font: F, size: 18, ...o });
  const P = (kids, o = {}) => new D.Paragraph({ children: Array.isArray(kids) ? kids : [kids], ...o });
  const brd = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, borders = { top: brd, bottom: brd, left: brd, right: brd, insideHorizontal: brd, insideVertical: brd };
  const runs = (td, o) => { const out = []; td.innerHTML.split(/<br\s*\/?>/i).forEach((ln, i) => { const box = document.createElement('div'); box.innerHTML = ln; const red = /class="te"/.test(ln); const t = box.textContent; out.push(new D.TextRun({ text: t, font: F, size: 17, break: i ? 1 : 0, color: red && t.trim() === '[to enter]' ? 'C00000' : o.color, bold: o.bold })); }); return out; };
  const W = { A: [450, 1700, 2350, 2300, 2000, 1100, 2300, 1100], B: [450, 1600, 2100, 2100, 1900, 1700, 1000, 1500, 1400] };
  const box = document.createElement('div'); box.innerHTML = html;
  const kids = [P(R('SAURABH MISRA, ADVOCATE', { bold: true, size: 30 }), { alignment: D.AlignmentType.CENTER }),
    P(R('Enrolment No. ' + ADV.enrol + '  |  COP No. ' + RG_COP().no + '  |  AOR No. ' + ADV.aor + '/2012, High Court, Lucknow Bench', { size: 19 }), { alignment: D.AlignmentType.CENTER, spacing: { after: 120 } })];
  for (const el of box.children) {
    if (el.tagName === 'H2') kids.push(P(R(el.textContent, { bold: true, size: 23 }), { spacing: { before: 200, after: 80 } }));
    else if (el.tagName === 'P') kids.push(P(R(el.textContent, { size: 17, italics: el.classList.contains('rg-note') }), { spacing: { after: 80 } }));
    else if (el.tagName === 'TABLE') {
      const ths = [...el.querySelectorAll('thead th')], nc = ths.length, cw = (nc === 8 ? W.A : nc === 9 ? W.B : W.B.slice(0, nc)).slice();
      const tot = 15600, sum = cw.reduce((a, b) => a + b, 0); for (let i = 0; i < cw.length; i++) cw[i] = Math.round(cw[i] * tot / sum);
      const rows = [new D.TableRow({ tableHeader: true, children: ths.map((th, i) => new D.TableCell({ width: { size: cw[i], type: D.WidthType.DXA }, shading: { fill: 'D9E2F3' }, margins: { top: 30, bottom: 30, left: 60, right: 60 }, children: [P(runs(th, { bold: true }))] })) })];
      for (const tr of el.querySelectorAll('tbody tr')) {
        const tds = [...tr.children], span = tds.length === 1, cls = tr.className;
        const fill = cls === 'rg-y' ? '1F3864' : cls === 'rg-g' ? 'E7E6E6' : cls === 'rg-tot' ? 'F2F2F2' : undefined;
        rows.push(new D.TableRow({ cantSplit: true, children: tds.map((td, i) => new D.TableCell({ columnSpan: span ? nc : undefined, width: { size: span ? tot : cw[i], type: D.WidthType.DXA }, shading: fill ? { fill } : undefined, margins: { top: 30, bottom: 30, left: 60, right: 60 },
          children: [P(runs(td, { bold: !!fill, color: cls === 'rg-y' ? 'FFFFFF' : undefined }))] })) }));
      }
      kids.push(new D.Table({ width: { size: tot, type: D.WidthType.DXA }, columnWidths: cw, layout: D.TableLayoutType.FIXED, borders, rows }));
    }
  }
  const doc = new D.Document({ creator: 'Saurabh Misra', styles: { default: { document: { run: { font: F, size: 18 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: D.PageOrientation.LANDSCAPE }, margin: { top: 600, bottom: 600, left: 600, right: 600 } } }, children: kids }] });
  const blob = await D.Packer.toBlob(doc);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (typeof cleanName === 'function' ? cleanName(name) : name) + '.docx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Downloaded', 2500);
}

/* ---------- the screens ---------- */
function sheetRegisters() {
  const c = RG_COP(), ys = rgPractice();
  openSheet(`<div class="s-head"><div><small>Bar Council · Certificate of Practice ${esc(c.no)}</small><h1>Court registers</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="grp" style="gap:8px"><span class="lbl">A. Practice register</span>
      <div class="rg-years">${ys.map(Y => `<div class="${Y.future ? 'fut' : Y.cc < 5 && !Y.future ? 'low' : ''}"><b>Year ${Y.y.n}</b><span>${dmy(Y.y.from)} – ${dmy(Y.y.to)}</span><span>${Y.future ? 'not begun' : Y.n + ' matters · ' + Y.cc + ' with certified copy'}</span></div>`).join('')}</div>
      <p class="hint" style="margin:0">Years shown in orange have fewer than 5 matters with a certified copy recorded. Add vakalatnama dates and certified copies in each matter's "Practice register" box.</p>
      <div class="field"><label for="rg_y">Which year</label><select class="in" id="rg_y"><option value="0">All years (${dmy(c.from)} – ${dmy(c.to)})</option>${ys.map(Y => `<option value="${Y.y.n}">Year ${Y.y.n}: ${dmy(Y.y.from)} – ${dmy(Y.y.to)}</option>`).join('')}</select></div>
      <div class="two"><button class="act primary" data-rg="adl" style="min-height:46px">⤓ Word</button><button class="act blue" data-rg="apr" style="min-height:46px">🖨 Print / PDF</button></div>
      <button type="button" class="linkbtn" data-rg="cop">Certificate of Practice details</button></div>
    <div class="grp" style="gap:8px;margin-top:14px"><span class="lbl">B. Client file (B-1 own matters, B-2 common matters)</span>
      <label class="search">${I.search}<input type="search" id="rg_q" placeholder="Search client"></label><div id="rg_l" class="pd-list"></div></div>`);
  const gs = clientGroups().filter(g => g.ms.some(m => m.forum !== 'Advisory'));
  const draw = q => { const s = (q || '').toLowerCase(); $('#rg_l').innerHTML = gs.filter(g => !s || g.name.toLowerCase().includes(s)).slice(0, 30).map(g => `<button class="pd-mrow" data-rg="cl" data-k="${esc(g.key)}"><span>${esc(g.name)}<small>${g.ms.length} matter${g.ms.length > 1 ? 's' : ''}${rgCodeOf(g.name) ? ' · ' + esc(rgCodeOf(g.name)) : ''}</small></span></button>`).join(''); };
  draw(''); $('#rg_q').oninput = e => draw(e.target.value);
  $('#sheet-root').onclick = async e => {
    const b = e.target.closest('[data-rg]'); if (!b) return; const w = b.dataset.rg;
    if (w === 'cl') return sheetClientFile(b.dataset.k);
    if (w === 'cop') return sheetCop();
    const yn = +$('#rg_y').value, html = rgHtmlA(rgPractice(yn || 0));
    const nm = 'Practice register ' + (yn ? 'Year ' + yn : dmy(c.from) + ' to ' + dmy(c.to));
    if (w === 'apr') rgPrint(nm, html); else { b.disabled = true; try { await rgDocx(nm, html); } catch (er) { toast(er.message, 4000); } b.disabled = false; }
  };
}
function sheetClientFile(k) {
  const C = rgClient(k); if (!C) return;
  openSheet(`<div class="s-head"><div><small>Client file · ${esc(C.code || 'no client code')}</small><h1>${esc(C.gr.name)}</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <p class="hint" style="margin:0 0 8px">B-1: ${C.own.length} own matter${C.own.length === 1 ? '' : 's'} · B-2: ${C.common.length} common with other clients${C.related.length ? ' (' + esc(C.related.join(', ')) + ')' : ''}</p>
    <div class="seg br-tabs" style="margin-bottom:8px"><button class="on" data-cf="office">Office copy (with fees)</button><button data-cf="client">Client copy</button></div>
    <div class="two"><button class="act primary" data-cf="dl" style="min-height:46px">⤓ Word</button><button class="act blue" data-cf="pr" style="min-height:46px">🖨 Print / PDF</button></div>
    <button type="button" class="linkbtn" data-cf="back" style="margin-top:6px">‹ All registers</button>`);
  let office = true;
  $('#sheet-root').onclick = async e => {
    const b = e.target.closest('[data-cf]'); if (!b) return; const w = b.dataset.cf;
    if (w === 'office' || w === 'client') { office = w === 'office'; document.querySelectorAll('[data-cf="office"],[data-cf="client"]').forEach(x => x.classList.toggle('on', x.dataset.cf === w)); return; }
    if (w === 'back') return sheetRegisters();
    const html = rgHtmlB(C, office), nm = 'Client file ' + C.gr.name + (C.code ? ' ' + C.code : '') + (office ? ' (office copy)' : ' (client copy)');
    if (w === 'pr') rgPrint(nm, html); else { b.disabled = true; try { await rgDocx(nm, html); } catch (er) { toast(er.message, 4000); } b.disabled = false; }
  };
}
function sheetCop() {
  const c = RG_COP();
  openSheet(`<div class="s-head"><div><small>Bar Council of Uttar Pradesh</small><h1>Certificate of Practice</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="grp" style="gap:10px"><div class="field"><label for="cop_no">Certificate no.</label><input class="in" id="cop_no" value="${esc(c.no)}"></div>
    <div class="two"><div class="field"><label for="cop_f">Valid from</label><input class="in" type="date" id="cop_f" value="${c.from}"></div><div class="field"><label for="cop_t">Valid to</label><input class="in" type="date" id="cop_t" value="${c.to}"></div></div>
    <button class="save" id="cop_s">Save</button></div>`);
  $('#cop_s').onclick = () => { const v = { no: $('#cop_no').value.trim(), from: $('#cop_f').value, to: $('#cop_t').value }; if (!v.no || !v.from || !v.to || v.to <= v.from) return toast('Enter the number and both dates'); change(d => { d.meta = d.meta || {}; d.meta.cop = v; }); toast('Saved'); sheetRegisters(); };
}

/* ---------- on the matter page: vakalatnama date and proof of practice ---------- */
function regSection(m) {
  if (m.forum === 'Advisory') return '';
  const ps = rgProofs(m).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  return `<section class="card"><div class="h2" style="margin-bottom:6px"><h2>Practice register</h2><span class="sub"><button class="linkbtn" data-act="regedit" data-id="${m.id}">${m.vakDate || ps.length ? 'Edit' : '+ Add'}</button></span></div>
    <div class="kv"><span>Vakalatnama filed on</span><b>${m.vakDate ? dmy(m.vakDate) : '<i style="color:var(--red-ink);font-weight:600">not entered</i>'}</b><span>Certified copies / order sheets</span><b>${ps.length ? ps.map(p => esc((p.kind || 'Certified copy') + (p.date ? ' ' + dmy(p.date) : '') + (p.note ? ' – ' + p.note : ''))).join('<br>') : '<i style="color:var(--muted);font-weight:600">none recorded</i>'}</b></div></section>`;
}
function sheetRegEdit(m) {
  const ps = rgProofs(m).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  openSheet(`<div class="s-head"><div><small>${esc(mref(m))} · ${esc(caseLine(m))}</small><h1>Practice register</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="grp" style="gap:10px"><div class="field"><label for="rv_d">Vakalatnama filed on</label><input class="in" type="date" id="rv_d" value="${esc(m.vakDate || '')}" max="${todayIso()}"></div>
    ${ps.length ? `<div class="hist">${ps.map(p => `<div><b>${p.date ? dmy(p.date) : '—'}</b><span>${esc(p.kind || 'Certified copy')}${p.note ? ' – ' + esc(p.note) : ''} <button class="linkbtn" data-rv="${p.id}" style="color:var(--red)">Remove</button></span></div>`).join('')}</div>` : ''}
    <span class="lbl">Add proof of practice</span>
    <div class="two"><div class="field"><label for="rv_k">What</label><select class="in" id="rv_k"><option>Certified copy</option><option>Order sheet</option><option>Copy of order (internet)</option></select></div><div class="field"><label for="rv_pd">Order / copy dated</label><input class="in" type="date" id="rv_pd"></div></div>
    <div class="field"><label for="rv_n">Note <small>(optional)</small></label><input class="in" id="rv_n" placeholder="e.g. order dt. 12.11.2026, copy received 20.11.2026"></div>
    <button class="save" id="rv_s">Save</button></div>`);
  $('#sheet-root').onclick = e => { const b = e.target.closest('[data-rv]'); if (!b) return; change(() => { const p = (m.proofs || []).find(x => x.id === b.dataset.rv); if (p) { p.deleted = true; logChange(m, 'Proof of practice removed: ' + (p.kind || '') + ' ' + dmy(p.date)); } touch(m); }); sheetRegEdit(m); };
  $('#rv_s').onclick = () => {
    const vd = $('#rv_d').value, pd = $('#rv_pd').value, note = $('#rv_n').value.trim(), kind = $('#rv_k').value;
    change(() => {
      if ((vd || '') !== (m.vakDate || '')) { logChange(m, 'Vakalatnama filed on: ' + (vd ? dmy(vd) : '—')); m.vakDate = vd; }
      if (pd || note) { m.proofs = (m.proofs || []).concat([{ id: uid(), kind, date: pd, note }]); logChange(m, 'Proof of practice: ' + kind + (pd ? ' dt. ' + dmy(pd) : '')); }
      touch(m);
    });
    toast('Saved'); closeSheet(); if (typeof render === 'function') render();
  };
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="registers"],[data-act="regedit"],[data-act="clientfile"]'); if (!el) return; e.stopPropagation();
  const a = el.dataset.act;
  if (a === 'registers') sheetRegisters(); else if (a === 'clientfile') sheetClientFile(el.dataset.k); else { const m = find(el.dataset.id); if (m) sheetRegEdit(m); }
}, true);
