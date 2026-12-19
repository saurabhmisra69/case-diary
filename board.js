/* SM Chambers — Tomorrow's board.
   All day the Today page shows the next court day's board (Saturday → Monday; Sundays are skipped):
   tomorrow's matters court by court (High Court first, then trial courts, tribunals and commissions), in serial no.
   order, with who appears — taken from "Allotted to", changeable for that day only with one tap; his own matters in bold.
   Stayed and unlisted matters are left out.
   • Send to each junior on WhatsApp — only that junior's own matters (he presses send).
   • Send each junior all his pending matters (any date) on WhatsApp — court-wise, with next dates.
   • Print — one legal-size page with the letterhead and a blank "Outcome / next date" column for use in court. */
'use strict';

const BD_FROM_HOUR = 17;
function bdDay() {
  const d = parseIso(todayIso()); d.setDate(d.getDate() + 1);
  for (let i = 0; i < 12 && (d.getDay() === 0 || (typeof isHolidayForAll === 'function' && isHolidayForAll(holIso(d)))); i++) d.setDate(d.getDate() + 1);   // Sundays and days when all courts are closed are skipped
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const bdWho = (m, day) => (m.boardWho && m.boardWho.date === day && m.boardWho.who) || m.allot || 'self';
const bdWhoName = w => w === 'self' || !w ? 'Self' : (typeof jShort === 'function' ? jShort(juniors().find(j => j.id === w)) : 'Junior');
function bdMatters(day) {
  return live().filter(m => isOpen(m) && m.nextDate === day && !(typeof isStayed === 'function' && isStayed(m)) && !(typeof isUnlisted === 'function' && isUnlisted(m)));
}
function bdGroups(ms) {
  const map = new Map();
  [...ms].sort((a, b) => ((a.forum === 'HC' ? 0 : 1) - (b.forum === 'HC' ? 0 : 1)) || String(typeof courtFull === 'function' ? courtFull(a) : a.court).localeCompare(String(typeof courtFull === 'function' ? courtFull(b) : b.court), 'en', { numeric: true }) || (num(a.item) || 9999) - (num(b.item) || 9999))
    .forEach(m => { const k = (typeof courtFull === 'function' ? courtFull(m) : m.court) || forumOf(m).label; if (!map.has(k)) map.set(k, []); map.get(k).push(m); });
  return [...map.entries()];
}
const bdParties = m => { const p = typeof partiesOf === 'function' ? partiesOf(m) : { a: m.title, b: '' }; const s = x => typeof partyShort === 'function' ? partyShort(x) : String(x || '').split('\n')[0]; return p.b ? s(p.a) + ' v. ' + s(p.b) : s(p.a) || m.title || m.clients || ''; };
const bdDayLabel = day => DOWL[parseIso(day).getDay()] + ', ' + dmy(day);

/* the banner on Today — shown all day (from 06.12.2026; earlier only from 5 pm) */
function boardBanner() {
  const day = bdDay(), ms = bdMatters(day), mine = ms.filter(m => bdWho(m, day) === 'self').length;
  return `<button class="card bd-banner" data-act="board"><span class="bd-k">${parseIso(day).getDay() === 1 && new Date().getDay() === 6 ? "Monday's board" : "Tomorrow's board"}</span>
    <b>${esc(bdDayLabel(day))}</b><span class="bd-n">${ms.length ? ms.length + ' matter' + (ms.length > 1 ? 's' : '') + ' · ' + bdGroups(ms).length + ' court' + (bdGroups(ms).length > 1 ? 's' : '') + (mine ? ' · ' + mine + ' yours' : '') : 'No matters listed'}</span>
    <span class="bd-go">Court-wise list · send to juniors · all their matters · print ›</span></button>`;
}

/* any day's board: today's (his request 19.12.2026 — send today's list to juniors) or the next court day's */
function sheetBoard(day0) {
  const day = day0 || bdDay(), ms = bdMatters(day), groups = bdGroups(ms), J = typeof juniors === 'function' ? juniors() : [];
  const opts = w => `<option value="self" ${w === 'self' ? 'selected' : ''}>Self</option>${J.map(j => `<option value="${j.id}" ${w === j.id ? 'selected' : ''}>${esc(jShort(j))}</option>`).join('')}`;
  const byJ = J.map(j => ({ j, n: ms.filter(m => bdWho(m, day) === j.id).length })).filter(x => x.n);
  const t = todayIso(), nx = bdDay(), nT = bdMatters(t).length, nN = bdMatters(nx).length;
  openSheet(`<div class="s-head"><div><small>${day === t ? "Today's board" : 'Board'} · court-wise · ${ms.length} matter${ms.length === 1 ? '' : 's'}</small><h1>${esc(bdDayLabel(day))}</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="chips" style="margin:-4px 0 12px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="chip${day === t ? ' on' : ''}" data-bdday="${t}">Today · ${esc(dmy(t))} (${nT})</button>
      <button class="chip${day === nx ? ' on' : ''}" data-bdday="${nx}">${esc(DOWL[parseIso(nx).getDay()])} · ${esc(dmy(nx))} (${nN})</button></div>
    ${ms.length ? `<div class="grp" style="gap:8px">${byJ.map(x => `<button class="act wa" data-bd="send" data-j="${x.j.id}" style="min-height:46px" ${typeof jWa === 'function' && phoneDigits(jWa(x.j)) ? '' : 'disabled title="Add the junior\'s mobile under Juniors & tasks"'}>${I.wa}Send ${esc(jShort(x.j))} the list (${x.n})</button>`).join('')}
      <button class="act blue" data-bd="print" style="min-height:46px">🖨 Print the board (legal)</button></div>` : ''}
    ${groups.map(([court, list]) => `<div class="bd-court"><span class="court-tag" style="background:${forumOf(list[0]).soft};color:${forumOf(list[0]).ink}">${esc(court)} · ${list.length}</span>
      ${list.map(m => { const w = bdWho(m, day); return `<div class="bd-row${w === 'self' ? ' mine' : ''}"><span class="bd-sn">${esc(m.item || '–')}</span>
        <div class="bd-main" data-act="open" data-id="${m.id}"><b>${esc(caseLine(m))}</b><span>${esc(bdParties(m))}</span><small>${esc(m.purpose || '')}</small></div>
        <select class="in bd-who" data-bdw="${m.id}" aria-label="Appearing">${opts(w)}</select></div>`; }).join('')}</div>`).join('') || '<p class="hint">No matters are listed for this day. Stayed and unlisted matters are not shown.</p>'}
    <p class="hint" style="margin-top:10px">“Appearing” comes from Allotted to; changing it here is for ${esc(dmy(day))} only. Your own matters are in bold.</p>
    ${bdAllSection(J)}`);
  const root = $('#sheet-root');
  root.onchange = e => { const id = e.target.dataset.bdw; if (!id) return; const m = find(id); if (!m) return; const v = e.target.value;
    change(() => { m.boardWho = v === (m.allot || 'self') ? null : { date: day, who: v }; touch(m); }); sheetBoard(day); };
  root.onclick = e => {
    const dd = e.target.closest('[data-bdday]'); if (dd) return sheetBoard(dd.dataset.bdday);
    const b = e.target.closest('[data-bd]'); if (!b) return;
    if (b.dataset.bd === 'print') return bdPrint(day);
    if (b.dataset.bd === 'all') { const j = J.find(x => x.id === b.dataset.j); if (!j) return; const list = bdAllOf(j);
      window.open('https://wa.me/' + phoneDigits(jWa(j)) + '?text=' + encodeURIComponent(bdAllText(j, list)), '_blank');
      change(() => { list.forEach(m => logChange(m, 'List of all pending matters sent to ' + jShort(j))); }); return; }
    if (b.dataset.bd === 'send') { const j = J.find(x => x.id === b.dataset.j); if (!j) return; const mine = ms.filter(m => bdWho(m, day) === j.id);
      const txt = `*Matters for ${bdDayLabel(day)}*\n${jShort(j)} – ${mine.length} matter${mine.length > 1 ? 's' : ''}\n` + bdGroups(mine).map(([court, list]) => `\n*${court}*\n` + list.map(m => `${m.item ? m.item + '. ' : '• '}${caseLine(m)} – ${bdParties(m)}${m.purpose ? ' – ' + m.purpose : ''}`).join('\n')).join('\n') + '\n\nPlease send the next date and what happened in each matter after court.\n– Saurabh Misra';
      window.open('https://wa.me/' + phoneDigits(jWa(j)) + '?text=' + encodeURIComponent(txt), '_blank');
      change(() => { (mine[0] && logChange(mine[0], 'Board for ' + dmy(day) + ' sent to ' + jShort(j))); }); }
  };
}

/* ---------- all pending matters allotted to one junior, whatever their date ---------- */
function bdAllOf(j) {
  return live().filter(m => isOpen(m) && m.forum !== 'Advisory' && m.allot === j.id)
    .sort((a, b) => ((a.forum === 'HC' ? 0 : 1) - (b.forum === 'HC' ? 0 : 1)) || String(typeof courtFull === 'function' ? courtFull(a) : a.court || '').localeCompare(String(typeof courtFull === 'function' ? courtFull(b) : b.court || ''), 'en', { numeric: true }) || String(a.nextDate || '9999').localeCompare(String(b.nextDate || '9999')));
}
function bdAllDate(m) {
  if (typeof isStayed === 'function' && isStayed(m)) return 'STAYED';
  if (m.status === 'Reserved') return 'Judgment reserved';
  if (m.status === 'Not filed' || m.status === 'Filed – under objection') return m.status;
  if (!m.nextDate) return (typeof isUnlisted === 'function' && isUnlisted(m)) ? 'Unlisted – please find the date' : 'Next date not known – please find out';
  if (m.nextDate < todayIso()) return 'Date ' + dmy(m.nextDate) + ' passed – please send the next date';
  return 'Next date ' + DOWL[parseIso(m.nextDate).getDay()].slice(0, 3) + ' ' + dmy(m.nextDate) + (m.purpose ? ' – ' + m.purpose : '');
}
function bdAllText(j, list) {
  const map = new Map();
  list.forEach(m => { const k = (typeof courtFull === 'function' ? courtFull(m) : m.court) || forumOf(m).label; if (!map.has(k)) map.set(k, []); map.get(k).push(m); });
  return `*Matters allotted to you – ${jShort(j)}*\nAs on ${dmy(todayIso())} · ${list.length} pending matter${list.length === 1 ? '' : 's'}\n` +
    [...map.entries()].map(([court, ms]) => `\n*${court}*\n` + ms.map(m => `• ${caseLine(m)} – ${bdParties(m)}\n   ${bdAllDate(m)}`).join('\n')).join('\n') +
    '\n\nPlease check each matter and send me any date that is missing or has changed.\n– Saurabh Misra';
}
function bdAllSection(J) {
  const rows = J.map(j => ({ j, n: bdAllOf(j).length })).filter(x => x.n);
  if (!rows.length) return '';
  return `<div class="grp" style="gap:8px;margin-top:14px;padding-top:12px;border-top:1px dashed var(--line)"><span class="lbl">All pending matters of a junior</span>
    ${rows.map(x => `<button class="act wa" data-bd="all" data-j="${x.j.id}" style="min-height:46px" ${phoneDigits(jWa(x.j)) ? '' : 'disabled title="Add the junior\'s mobile under Juniors & tasks"'}>${I.wa}Send ${esc(jShort(x.j))} all his matters (${x.n})</button>`).join('')}
    <p class="hint" style="margin:0">Every pending matter allotted to him, court-wise, with its next date (or stayed / unlisted / date passed). Only his own matters go to him.</p></div>`;
}

function bdPrint(day) {
  const ms = bdMatters(day), groups = bdGroups(ms);
  const css = `@page{size:8.5in 14in;margin:0.55in 0.6in}body{font-family:'Times New Roman',serif;font-size:11.5pt;color:#000;margin:0}
    .lh{text-align:center;border-bottom:1.5pt solid #000;padding-bottom:4pt;margin-bottom:6pt}.lh b{font-size:16pt}.lh div{font-size:9pt}
    h1{font-size:14pt;text-align:center;margin:4pt 0 8pt}table{width:100%;border-collapse:collapse}th,td{border:.75pt solid #000;padding:4pt 4pt;vertical-align:top;text-align:left}
    th{background:#eee;font-size:10.5pt}.ct td{background:#f3f3f3;font-weight:bold}.mine td{font-weight:bold}tr{page-break-inside:avoid}.o{width:2.1in}.ft{font-size:9pt;margin-top:6pt}`;
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups for SM Chambers to print');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Board ${esc(dmy(day))}</title><style>${css}</style></head><body>
    <div class="lh"><b>SAURABH MISRA &amp; ASSOCIATES</b><div>CHAMBERS OF SAURABH MISRA, ADVOCATE</div></div>
    <h1>BOARD FOR ${esc(bdDayLabel(day).toUpperCase())} &nbsp;·&nbsp; ${ms.length} MATTER${ms.length === 1 ? '' : 'S'}</h1>
    <table><thead><tr><th style="width:.45in">S. No.</th><th>Case</th><th>Parties</th><th style="width:1.05in">Fixed for</th><th style="width:.75in">Appearing</th><th class="o">Outcome / next date</th></tr></thead><tbody>
    ${groups.map(([court, list]) => `<tr class="ct"><td colspan="6">${esc(court)} (${list.length})</td></tr>` + list.map(m => `<tr class="${bdWho(m, day) === 'self' ? 'mine' : ''}"><td>${esc(m.item || '')}</td><td>${esc(caseLine(m))}</td><td>${esc(bdParties(m))}</td><td>${esc(m.purpose || '')}</td><td>${esc(bdWhoName(bdWho(m, day)))}</td><td class="o"></td></tr>`).join('')).join('')}
    </tbody></table><div class="ft">Printed ${esc(dmy(todayIso()))}. Bold: matters you appear in. Stayed and unlisted matters are not listed.</div>
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
  w.document.close();
}

document.addEventListener('click', e => { const b = e.target.closest('[data-act="board"]'); if (b) { e.stopPropagation(); sheetBoard(b.dataset.day || ''); } }, true);
