/* SM Chambers — Full case details.
   One prominent button on every matter (matter page, and on each card) opens the complete record of the case:
   every particular, parties, court, numbers, stay / trial court, status and result, next date, ALL dates with what
   happened, phone calls, fees and payments, letters, notes and the record of changes.
   From there: Download (Word file, legal size, Times New Roman) or Print (the phone's / computer's print — also "Save as PDF"). */
'use strict';

function cfRows(m) {
  const P = typeof partiesOf === 'function' ? partiesOf(m) : { a: m.title, b: '' };
  const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean).join('\n');
  const crim = (m.nature || (typeof guessNature === 'function' ? guessNature(m) : '')) === 'Criminal';
  const ck = typeof crimKindOf === 'function' ? crimKindOf(m) : '';
  const allot = m.allot && m.allot !== 'self' && typeof jName === 'function' ? jName(m.allot) : (m.allot === 'self' ? 'Self' : '');
  const f = typeof furtherOf === 'function' ? furtherOf(m) : null;
  const st = m.stay && m.stay.on ? (typeof stayText === 'function' ? stayText(m) : 'Stayed by High Court') + (m.stay.note ? ' (' + m.stay.note + ')' : '') : '';
  const low = (typeof isSuperMatter === 'function' ? isSuperMatter(m) : m.forum === 'HC') && typeof lowerOf === 'function' ? lowerOf(m) : null;
  const ci = typeof clientInfo === 'function' && m.clients ? clientInfo(m.clients) : {};
  const nd = m.nextDate ? DOWL[parseIso(m.nextDate).getDay()] + ', ' + dmy(m.nextDate) : '';
  const S1 = [
    ['Matter ref.', mref(m)], ['Title', m.title], ['Petitioner / applicant side', lines(m.pet) || P.a], ['Opposite side', lines(m.opp) || P.b],
    ['Client(s)', m.clients], ['Appearing for', m.side], ['Client code', m.clientCode],
    ["Hon'ble Court", typeof courtFull === 'function' ? courtFull(m) : m.court], ['Category', (FORUMS[m.forum] || {}).label || m.forum], ['District', m.district],
    ['Type', m.type], ['Case no.', m.caseNo], ['CNR no.', m.cnr], ['Filing no.', m.filingNo], ['Year', m.year],
    ['Nature', (m.nature || '') + (crim && ck ? ' – ' + (ck === 'FIR' ? 'FIR (police case)' : 'Complaint case') : '')],
    ...(crim ? [['Crime / FIR no.', m.crimeNo], ['Complaint case no.', typeof complaintNoOf === 'function' ? complaintNoOf(m) : ''], ['Police station', m.ps]] : []),
    ['Under section(s)', m.sections], ['Allotted to', allot],
  ];
  const S2 = [
    ['Status', m.status], ...(m.status === 'Decided' ? [['Result', m.outcome]] : []),
    ...(!isOpen(m) ? [[m.status === 'Decided' ? 'Date of decision' : 'Date closed', (m.decidedOn || m.closedOn) ? dmy(m.decidedOn || m.closedOn) : '']] : []),
    ...(!isOpen(m) && f ? [['Further action', f.need === 'no' ? 'No' : 'Yes – ' + (f.what || '') + (f.by ? ', by ' + dmy(f.by) : '') + (f.done ? ' (done ' + dmy(f.done) + ')' : '') + (f.note ? ' – ' + f.note : '')]] : []),
    ...(isOpen(m) ? [['Next date', nd || (st ? 'Stayed – no date' : (typeof isUnlisted === 'function' && isUnlisted(m)) ? 'UNLISTED – date to be found' : 'Not fixed')], ['Fixed for', m.purpose], ['Item no.', m.item]] : []),
    ['Stay of proceedings', st],
    ...(low && (low.caseNo || low.court) ? [['Trial court case', [low.court, low.caseNo].filter(Boolean).join(', ')], ['Trial court stayed?', m.lower && m.lower.stayed === 'yes' ? 'Yes' + (m.lower.date ? ' – since ' + dmy(m.lower.date) : '') : m.lower && m.lower.stayed === 'no' ? 'No' : '']] : []),
    ...(m.forum === 'HC' && typeof connOf === 'function' && connOf(m).length ? [['Connected cases', (m.connLead ? 'This matter is the lead case\n' : '') + connOf(m).map(x => (x.lead ? '[Lead] ' : '') + connLabel(x) + (x.note ? ' (' + x.note + ')' : '')).join('\n')]] : []),
    ['Deadline', m.deadline ? dmy(m.deadline) + (m.deadlineDone ? ' (done)' : '') : ''],
  ];
  const S3 = [['Client mobile', m.phone || ci.phone], ['Alternate contact', [m.altName || ci.altName, m.altPhone || ci.altPhone].filter(Boolean).join(' – ')], ['WhatsApp', m.whatsapp || ci.whatsapp], ['Email', m.email || ci.email]];
  const hs = [...(m.hearings || [])].filter(h => h && h.date).sort((a, b) => a.date.localeCompare(b.date));
  const dates = hs.map((h, i) => [String(i + 1), dmy(h.date), h.happened || '', h.next ? dmy(h.next) : '', h.purpose || '', [h.item ? 'Item ' + h.item : '', h.note || ''].filter(Boolean).join(' · ')]);
  const calls = (S.data?.meta?.calls || []).filter(c => !c.deleted && (c.mid === m.id || (!c.mid && c.k && typeof clientKey === 'function' && c.k === clientKey(m.clients)))).sort((a, b) => a.at.localeCompare(b.at))
    .map(c => { const [d, t] = c.at.split(' '); return [dmy(d) + (t ? ' ' + t : ''), c.who || '', c.note || '']; });
  const pays = (m.payments || []).filter(p => !p.deleted).sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map(p => [p.date ? dmy(p.date) : '', rupees(p.amount) + (p.tds ? ' + TDS ' + rupees(p.tds) : ''), p.mode || '', p.note || '']);
  const fees = [['Professional fee agreed', m.feeAgreed ? rupees(m.feeAgreed) : ''], ['Date fee', m.dateFee ? rupees(m.dateFee) + ' per date' : ''], ['Total received', pays.length ? rupees((m.payments || []).filter(p => !p.deleted).reduce((a, p) => a + (+p.amount || 0), 0)) : '']];
  const jf = (m.jfees || []).filter(x => !x.deleted).sort((a, b) => a.date.localeCompare(b.date)).map(x => [dmy(x.date), rupees(x.amt), typeof jShort === 'function' ? jShort(juniors().find(j => j.id === x.j)) : '']);
  const letters = (m.letters || []).map(l => [l.date ? dmy(l.date) : '', l.no || '', [l.kind, l.to ? 'to ' + l.to : '', l.subject].filter(Boolean).join(' – ')]);
  const changes = (m.changes || []).map(c => { const [d, t] = String(c.at || '').split(' '); return [dmy(d) + (t ? ' ' + t : ''), c.t || '']; });
  const kv = rows => rows.filter(r => r[1] != null && String(r[1]).trim() !== '').map(r => [r[0], String(r[1])]);
  return [
    { title: 'Particulars of the case', kv: kv(S1) },
    { title: 'Status and dates', kv: kv(S2) },
    { title: 'Client contact', kv: kv(S3) },
    { title: 'All dates (' + dates.length + ')', head: ['#', 'Date', 'What happened', 'Next date', 'Fixed for', 'Item / note'], rows: dates, empty: 'No dates recorded yet.' },
    ...(calls.length ? [{ title: 'Phone calls (' + calls.length + ')', head: ['Date & time', 'Spoke with', 'What was discussed'], rows: calls }] : []),
    ...(kv(fees).length || pays.length ? [{ title: 'Fees', kv: kv(fees) }, ...(pays.length ? [{ title: 'Payments received (' + pays.length + ')', head: ['Date', 'Amount', 'Mode', 'Note'], rows: pays }] : [])] : []),
    ...(jf.length ? [{ title: 'Date fees kept by juniors (' + jf.length + ')', head: ['Date', 'Amount', 'Junior'], rows: jf }] : []),
    ...(letters.length ? [{ title: 'Letters & notices (' + letters.length + ')', head: ['Date', 'Ref. no.', 'Particulars'], rows: letters }] : []),
    ...(m.notes ? [{ title: 'Notes', text: m.notes }] : []),
    ...(changes.length ? [{ title: 'Record of changes (' + changes.length + ')', head: ['When', 'Change'], rows: changes }] : []),
  ];
}
const cfStamp = () => { const d = new Date(); return dmy(todayIso()) + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };

function cfHtml(m) {
  return cfRows(m).filter(s => !s.kv || s.kv.length).map(s => `<section class="cf-sec"><h3>${esc(s.title)}</h3>${
    s.kv ? `<dl class="cf-kv">${s.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v).replace(/\n/g, '<br>')}</dd>`).join('')}</dl>`
    : s.text ? `<p class="cf-text">${esc(s.text).replace(/\n/g, '<br>')}</p>`
    : s.rows.length ? `<div class="cf-tw"><table class="cf-t"><thead><tr>${s.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : `<p class="hint" style="margin:0">${esc(s.empty || 'None.')}</p>`}</section>`).join('');
}

function sheetCaseFile(m) {
  openSheet(`<div class="s-head"><div><small>${esc(mref(m))} · Full case details</small><h1>${esc(m.title || m.clients)}</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="two cf-btns"><button class="act primary" id="cf_dl" style="min-height:50px">⤓ Download (Word)</button><button class="act blue" id="cf_pr" style="min-height:50px">🖨 Print / PDF</button></div>
    <div class="cf-body">${cfHtml(m)}<p class="hint" style="margin:8px 0 0">As on ${esc(cfStamp())}</p></div>`);
  $('#cf_pr').onclick = () => cfPrint(m);
  $('#cf_dl').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Making…'; try { await cfDocx(m); } catch (err) { toast('Could not make the Word file: ' + err.message, 5000); } b.disabled = false; b.textContent = '⤓ Download (Word)'; };
}

/* Print: a clean page of its own (legal size), the browser's print dialog — "Save as PDF" is there too */
function cfPrint(m) {
  const css = `@page{size:8.5in 14in;margin:0.7in 0.75in}body{font-family:'Times New Roman',serif;font-size:12pt;color:#000;margin:0}
    .lh{text-align:center;border-bottom:1.5pt solid #000;padding-bottom:6pt;margin-bottom:10pt}.lh b{font-size:17pt;letter-spacing:.5pt}.lh div{font-size:9.5pt}
    h1{font-size:14pt;text-align:center;margin:6pt 0 2pt;text-transform:uppercase;letter-spacing:.5pt}h2{font-size:12pt;text-align:center;margin:0 0 10pt;font-weight:normal}
    h3{font-size:12pt;margin:12pt 0 4pt;border-bottom:.75pt solid #000;text-transform:uppercase}
    dl{display:grid;grid-template-columns:2.1in 1fr;gap:2pt 10pt;margin:0}dt{font-weight:bold}dd{margin:0}
    table{width:100%;border-collapse:collapse;font-size:10.5pt}th,td{border:.75pt solid #000;padding:3pt 4pt;vertical-align:top;text-align:left}th{background:#eee}tr{page-break-inside:avoid}
    .ft{margin-top:14pt;font-size:9pt;text-align:right}.cf-tw{overflow:visible}`;
  const w = window.open('', '_blank');
  if (!w) return toast('Allow pop-ups for SM Chambers to print');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(mref(m))} – ${esc(m.title || m.clients)}</title><style>${css}</style></head><body>
    <div class="lh"><b>SAURABH MISRA &amp; ASSOCIATES</b><div>CHAMBERS OF SAURABH MISRA, ADVOCATE · ${esc(typeof ADV !== 'undefined' ? ADV.addr : '')}</div></div>
    <h1>Case details</h1><h2>${esc(m.title || m.clients)} · ${esc(mref(m))}</h2>${cfHtml(m)}<div class="ft">As on ${esc(cfStamp())}</div>
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
  w.document.close();
}

/* Download: Word file (legal size, Times New Roman, letterhead) — saved to the device and to the case folder in OneDrive */
async function cfDocx(m) {
  const D = window.docx; if (!D) throw new Error('Word library still loading, try again');
  const F = 'Times New Roman', R = (t, o = {}) => new D.TextRun({ text: String(t), font: F, size: 22, ...o });
  const P = (kids, o = {}) => new D.Paragraph({ children: Array.isArray(kids) ? kids : [kids], ...o });
  const brd = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, borders = { top: brd, bottom: brd, left: brd, right: brd, insideHorizontal: brd, insideVertical: brd };
  const cell = (t, b, w) => new D.TableCell({ width: w ? { size: w, type: D.WidthType.PERCENTAGE } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 }, children: String(t || '').split('\n').map(x => P(R(x, { bold: !!b, size: 20 }))) });
  const kids = [...(typeof letterhead === 'function' ? letterhead(D) : []),
    P(R('CASE DETAILS', { bold: true, size: 26 }), { alignment: D.AlignmentType.CENTER, spacing: { before: 120, after: 40 } }),
    P(R((m.title || m.clients) + '  ·  ' + mref(m), { size: 22 }), { alignment: D.AlignmentType.CENTER, spacing: { after: 160 } })];
  for (const s of cfRows(m)) {
    kids.push(P(R(s.title.toUpperCase(), { bold: true, size: 22 }), { spacing: { before: 220, after: 80 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: '000000', space: 2 } } }));
    if (s.kv) kids.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, borders: { top: { style: D.BorderStyle.NONE }, bottom: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE }, insideHorizontal: { style: D.BorderStyle.NONE }, insideVertical: { style: D.BorderStyle.NONE } },
      rows: s.kv.map(([k, v]) => new D.TableRow({ children: [cell(k, true, 32), cell(v, false, 68)] })) }));
    else if (s.text) s.text.split('\n').forEach(x => kids.push(P(R(x))));
    else if (s.rows.length) kids.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, borders,
      rows: [new D.TableRow({ tableHeader: true, children: s.head.map(h => cell(h, true)) }), ...s.rows.map(r => new D.TableRow({ cantSplit: true, children: r.map(c => cell(c)) }))] }));
    else kids.push(P(R(s.empty || 'None.', { italics: true })));
  }
  kids.push(P(R('As on ' + cfStamp(), { size: 18, italics: true }), { alignment: D.AlignmentType.RIGHT, spacing: { before: 240 } }));
  const doc = new D.Document({ creator: 'Saurabh Misra', styles: { default: { document: { run: { font: F, size: 22 } } } },
    sections: [{ properties: { page: typeof pageFor === 'function' ? pageFor('Legal', 'Legal', { top: 1080, bottom: 1080, left: 1440, right: 1080 }) : {} }, children: kids }] });
  const blob = await D.Packer.toBlob(doc);
  const name = (typeof cleanName === 'function' ? cleanName : x => x)('Case details ' + mref(m).replace(/\//g, '-') + ' ' + (m.title || m.clients || '').slice(0, 60) + ' ' + dmy(todayIso())) + '.docx';
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  let saved = false;
  if (m.folderId && typeof uploadFile === 'function') { try { await uploadFile(m.folderId, new File([blob], name), name); saved = true; } catch (e) {} }
  toast('Downloaded' + (saved ? ' · also saved in the case folder' : ''), 3500);
}

const cfBtn = (m, big) => big
  ? `<button class="act cf-big" data-act="casefile" data-id="${m.id}">📋 Full case details <small>all dates, every detail · download / print</small></button>`
  : `<button class="cf-link" data-act="casefile" data-id="${m.id}">📋 Full case details</button>`;
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="casefile"]'); if (!el) return;
  e.stopPropagation(); const m = find(el.dataset.id); if (m) sheetCaseFile(m);
}, true);
