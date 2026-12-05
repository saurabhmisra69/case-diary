/* SM Chambers — Pending matters: the total in all courts together, and court by court.
   "Pending in court" = every open court matter (any open status: pending, admitted, part-heard, reserved, stayed,
   adjourned sine die, filed – under objection); advisory work and matters not yet filed are counted separately.
   The Today tile shows this total; tapping it opens the summary: total, High Court and the other forums, each court
   with its count (tap a court for its matters), and how many of them are stayed, unlisted, reserved or need a date. */
'use strict';

const pendingInCourt = m => isOpen(m) && m.forum !== 'Advisory' && (m.status || 'Pending') !== 'Not filed';
const pdCourt = m => (typeof courtFull === 'function' ? courtFull(m) : m.court) || forumOf(m).label;

function sheetPending(only) {
  const all = live().filter(pendingInCourt), notFiled = live().filter(m => isOpen(m) && m.forum !== 'Advisory' && m.status === 'Not filed');
  const adv = live().filter(m => isOpen(m) && m.forum === 'Advisory');
  const stayed = all.filter(m => typeof isStayed === 'function' && isStayed(m)).length;
  const unl = all.filter(m => typeof isUnlisted === 'function' && isUnlisted(m)).length;
  const res = all.filter(m => m.status === 'Reserved').length;
  const need = all.filter(m => typeof needsDate === 'function' && needsDate(m)).length;
  const order = ['HC', 'District', 'Family', 'Tribunal', 'Consumer', 'Revenue'];
  const forums = order.map(f => ({ f, ms: all.filter(m => (FORUMS[m.forum] ? m.forum : 'District') === f) })).filter(x => x.ms.length);
  const courts = ms => { const map = new Map(); ms.forEach(m => { const k = pdCourt(m); map.set(k, (map.get(k) || []).concat([m])); }); return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'en', { numeric: true })); };
  if (only) {   // the matters of one court
    const ms = all.filter(m => pdCourt(m) === only).sort((a, b) => (a.nextDate || '9999').localeCompare(b.nextDate || '9999'));
    return openSheet(`<div class="s-head"><div><small>Pending · ${ms.length} matter${ms.length === 1 ? '' : 's'}</small><h1>${esc(only)}</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
      <button class="linkbtn" data-pd="back" style="margin-bottom:8px">‹ All courts</button>
      <div class="list">${ms.map(m => `<button class="frow" data-act="open" data-id="${m.id}"><span class="fname">${esc(caseLine(m))} – ${esc(m.title || m.clients || '')}<small>${m.nextDate ? 'Next date ' + dmy(m.nextDate) + (m.purpose ? ' · ' + esc(m.purpose) : '') : typeof isStayed === 'function' && isStayed(m) ? 'Stayed by High Court' : typeof isUnlisted === 'function' && isUnlisted(m) ? 'Unlisted' : 'No next date'} · ${esc(m.status || 'Pending')}</small></span></button>`).join('')}</div>`);
  }
  openSheet(`<div class="s-head"><div><small>All courts together</small><h1>Pending matters</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="pd-total"><b>${all.length}</b><span>matters pending in all courts</span></div>
    <div class="pd-split">${forums.map(x => `<div style="border-color:${forumOf(x.ms[0]).c}"><b>${x.ms.length}</b><span>${esc(FORUMS[x.f].label)}</span></div>`).join('')}</div>
    <div class="pd-of">Of these: <b>${res}</b> reserved · <b>${stayed}</b> stayed by High Court · <b>${unl}</b> unlisted · <b>${need}</b> need a date</div>
    ${forums.map(x => `<div class="grp"><span class="lbl" style="color:${forumOf(x.ms[0]).ink}">${esc(FORUMS[x.f].label)} · ${x.ms.length}</span>
      ${courts(x.ms).map(([c, ms]) => `<button class="pd-row" data-pd="court" data-c="${esc(c)}"><span>${esc(c)}</span><b>${ms.length}</b></button>`).join('')}</div>`).join('')}
    <p class="hint" style="margin-top:12px">Counted: every open court matter — pending, admitted, part-heard, reserved, stayed, adjourned sine die and filed under objection.${notFiled.length ? ` Not counted: <b>${notFiled.length}</b> not yet filed.` : ''}${adv.length ? ` Advisory / pre-litigation work open: <b>${adv.length}</b>.` : ''}</p>
    <button class="act blue" data-act="filter" data-f="pending" style="width:100%;min-height:44px;margin-top:6px">Show all in Matters</button>`);
  $('#sheet-root').onclick = e => { const b = e.target.closest('[data-pd]'); if (!b) return; if (b.dataset.pd === 'back') sheetPending(); else sheetPending(b.dataset.c); };
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="pendsum"]'); if (!el) return; e.stopPropagation(); sheetPending();
}, true);
/* "Show all in Matters" closes the summary first */
document.addEventListener('click', e => { const el = e.target.closest('#sheet-root [data-act="filter"][data-f="pending"]'); if (el && typeof closeSheet === 'function') closeSheet(); }, true);
