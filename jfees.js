/* SM Chambers — date fees collected and kept by juniors (their share for attending; arrangement A, 03.12.2026).
   When a date is recorded in a matter that has a date fee, the next-date sheet asks who collected that date's fee:
   the junior who attended (default when the matter or that day's board is allotted to a junior) or "Not collected".
   A date whose fee the junior kept counts as settled: it is not shown as due from the client, not put in a bill, and not
   counted in your fee receipts. The matter page lists these dates; Juniors & tasks shows what each junior has kept. */
'use strict';

const JFS = {};   // the choice made in the open next-date sheet, per matter
function jfeeDefault(m, day) {
  const w = (m.boardWho && m.boardWho.date === day && m.boardWho.who) || m.allot || 'self';
  return w && w !== 'self' ? w : '';
}
function jfeeHeardOn(m, R) { const t = todayIso(); return R.heardOn || (m.nextDate && m.nextDate <= t ? m.nextDate : t); }
function jfeeRow(m, R) {
  if (typeof dateFeeRate !== 'function' || !dateFeeRate(m) || R.happened === 'Filed' || typeof juniors !== 'function') return '';
  const J = juniors(); if (!J.length) return '';
  const day = jfeeHeardOn(m, R), had = (m.jfees || []).find(x => !x.deleted && x.date === day);
  const cur = m.id in JFS ? JFS[m.id] : had ? had.j : jfeeDefault(m, day);
  return `<div class="field"><label for="jf_${m.id}">DATE FEE ${rupees(dateFeeRate(m))} FOR ${esc(dmy(day))}</label>
    <select class="in" id="jf_${m.id}" data-jf="${m.id}"><option value="" ${!cur ? 'selected' : ''}>Not collected by a junior (client to pay)</option>${J.map(j => `<option value="${j.id}" ${cur === j.id ? 'selected' : ''}>Collected and kept by ${esc(jShort(j))} (his share)</option>`).join('')}</select></div>`;
}
function jfeeSave(m, R, day) {   // called inside change()
  if (typeof dateFeeRate !== 'function' || !dateFeeRate(m)) return;
  const had = (m.jfees || []).find(x => !x.deleted && x.date === day);
  const j = m.id in JFS ? JFS[m.id] : had ? had.j : (typeof juniors === 'function' && juniors().length ? jfeeDefault(m, day) : '');
  delete JFS[m.id];
  if (had && had.j === j) return;
  if (had) { had.deleted = true; logChange(m, 'Date fee ' + dmy(day) + ': no longer marked as kept by ' + jShort(juniors().find(x => x.id === had.j))); }
  if (j) { m.jfees = (m.jfees || []).concat([{ id: uid(), date: day, amt: dateFeeRate(m), j, at: todayIso() }]); logChange(m, 'Date fee ' + rupees(dateFeeRate(m)) + ' for ' + dmy(day) + ' collected and kept by ' + jShort(juniors().find(x => x.id === j))); }
}
document.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.jf; if (id) JFS[id] = e.target.value; }, true);

/* on the matter page */
function jfeeSection(m) {
  const xs = (m.jfees || []).filter(x => !x.deleted).sort((a, b) => b.date.localeCompare(a.date));
  if (!xs.length && !(typeof dateFeeRate === 'function' && dateFeeRate(m))) return '';
  if (!xs.length) return '';
  const tot = xs.reduce((s, x) => s + num(x.amt), 0);
  return `<section class="card"><div class="h2" style="margin-bottom:6px"><h2>Date fees kept by juniors</h2><span class="sub">${xs.length} date${xs.length > 1 ? 's' : ''} · ${rupees(tot)}</span></div>
    <div class="hist">${xs.map(x => `<div><b>${dmy(x.date)}</b><span>${rupees(x.amt)} · ${esc(jShort(juniors().find(j => j.id === x.j)))} <button class="linkbtn" data-act="jfdel" data-id="${m.id}" data-x="${x.id}" style="margin-left:6px">Remove</button></span></div>`).join('')}</div></section>`;
}
/* in Juniors & tasks: what each junior has kept, this month and last month */
function jfeeSummary(jid) {
  const ym = todayIso().slice(0, 7), d = parseIso(ym + '-01'); d.setMonth(d.getMonth() - 1);
  const pm = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const all = live().flatMap(m => (m.jfees || []).filter(x => !x.deleted && x.j === jid));
  const sum = p => { const ys = all.filter(x => x.date.startsWith(p)); return ys.length ? rupees(ys.reduce((s, x) => s + num(x.amt), 0)) + ' (' + ys.length + ' date' + (ys.length > 1 ? 's' : '') + ')' : '₹0'; };
  return all.length ? `<br><small>Date fees kept: this month ${sum(ym)} · last month ${sum(pm)}</small>` : '';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="jfdel"]'); if (!b) return;
  const m = find(b.dataset.id); if (!m) return; const x = (m.jfees || []).find(y => y.id === b.dataset.x); if (!x) return;
  change(() => { x.deleted = true; logChange(m, 'Date fee ' + dmy(x.date) + ': no longer marked as kept by a junior (now due from the client)'); touch(m); });
  toast('Removed · that date fee is now due from the client');
}, true);
