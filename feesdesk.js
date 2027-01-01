/* SM Chambers — Fees desk (More › Fees): the one place to enter every fee and expense.
   Five buttons: fee agreed, payment received, date fee, expense, paid to junior. Each asks for the matter first and then opens
   the same form the matter itself uses, so there is one record and every total, statement and register follows from it. */
'use strict';

const FD_KINDS = {
  agreed: { t: 'Fee agreed', s: 'professional fee settled with the client' },
  pay: { t: 'Payment received', s: 'with TDS and receipt' },
  date: { t: 'Date fee', s: 'rate per date, waive, kept by a junior' },
  exp: { t: 'Expense', s: 'filing, stamps, clerk, typing' },
  junior: { t: 'Paid to junior', s: "a junior's share or fee" },
  ask: { t: 'Request balance', s: 'letter to the client for the balance' },
};
/* open the right form for a matter; sheets open at the form itself, not at the top */
function fdOpen(kind, m, editId) {
  if (!m) return;
  if (kind === 'ask') return sheetAsk(m);
  if (kind === 'exp') return sheetExpense(m, { edit: editId });
  if (kind === 'junior') return sheetExpense(m, { edit: editId, type: 'Paid to junior', bearer: 'fee' });
  sheetFees(m, kind === 'agreed' ? 'agreed' : 'pay', editId);
  setTimeout(() => { const el = $(kind === 'date' ? '#df_rate' : '#feeform'); if (el) (kind === 'date' ? el.closest('.grp') : el).scrollIntoView({ block: kind === 'date' ? 'start' : 'end' }); }, 60);
}
const fdWords = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
function fdFind(q) {
  const ws = fdWords(q).split(' ').filter(Boolean);
  return live().filter(m => { if (!ws.length) return true; const hay = fdWords([m.title, m.clients, aliasesOf(m.clients).join(' '), m.caseNo, m.type, m.court, mref(m), m.pet, m.opp].join(' ')); return ws.every(w => hay.includes(w)); })
    .sort((a, b) => (isOpen(b) - isOpen(a)) || (b.u || 0) - (a.u || 0));
}
function sheetFdPick(kind) {
  const K = FD_KINDS[kind];
  const rows = q => { const L = fdFind(q).filter(m => kind !== 'ask' || feeDue(m) || expToRecover(m)), top = L.slice(0, 40);
    return top.map(m => `<button type="button" class="fd-row" data-fd="go" data-id="${m.id}"><span class="m-title">${esc(m.title || m.clients)}</span><small>${esc([mref(m), [m.type, m.caseNo].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}</small><small>${num(m.feeAgreed) || num(m.feeReceived) ? rupees(m.feeReceived) + ' of ' + rupees(num(m.feeAgreed) + dateFeeTotal(m)) + ' received' : 'No fee entered yet'}${feeDue(m) ? ' · <b style="color:var(--red)">' + rupees(feeDue(m)) + ' due</b>' : ''}</small></button>`).join('')
      + (L.length > top.length ? `<p class="hint">${L.length - top.length} more. Type a few letters to narrow the list.</p>` : '') || `<p class="empty">${kind === 'ask' ? 'No matter with a balance found.' : 'No matter found. Try another word, or the case number.'}</p>`; };
  openSheet(`<div class="s-head"><div><small>${esc(K.t)} · choose the matter</small><h1>Which matter?</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="field"><label for="fd_q">CLIENT, TITLE OR CASE NUMBER</label><input class="in" id="fd_q" type="search" autocomplete="off" placeholder="Type a few letters"></div>
    <div id="fd_list">${rows('')}</div>`);
  $('#fd_q').oninput = e => { $('#fd_list').innerHTML = rows(e.target.value); };
  $('#sheet-root').onclick = e => { const b = e.target.closest('[data-fd="go"]'); if (!b) return; $('#sheet-root').onclick = null; fdOpen(kind, find(b.dataset.id)); };
  setTimeout(() => $('#fd_q')?.focus(), 60);
}

/* payments and expenses together, newest first */
function fdEntries() {
  const out = [];
  for (const m of live()) {
    (m.payments || []).filter(p => !p.deleted).forEach(p => out.push({ m, k: 'pay', x: p }));
    expList(m).forEach(x => out.push({ m, k: 'exp', x }));
  }
  return out.sort((a, b) => (b.x.date || '').localeCompare(a.x.date || '') || String(b.x.id).localeCompare(String(a.x.id)));
}
const FD_VIEW = { n: 25, k: '' };
function fdEntryRow({ m, k, x }) {
  const pay = k === 'pay', amt = pay ? gross(x) : num(x.amount);
  const what = pay ? 'Received' + (x.mode ? ' · ' + esc(x.mode) : '') + (num(x.tds) ? ' · incl. TDS ' + rupees(x.tds) : '') + (num(x.dateFee) ? ' · date fees ' + rupees(x.dateFee) : '') + (x.receiptNo ? ' · receipt ' + esc(x.receiptNo) : '')
    : esc(x.type) + (x.to ? ' · ' + esc(x.to) : '') + ' · ' + (x.bearer === 'client' ? (x.recovered ? 'recovered from client' : 'to recover from client') : 'from my fee');
  return `<div><b>${x.date ? dmy(x.date) : '—'}</b><span><b style="font-family:inherit;color:${pay ? 'var(--dc-ink)' : 'var(--red)'}">${pay ? '+' : '−'} ${rupees(amt)}</b> · ${esc(m.title || m.clients)}<br><small>${what}</small>${x.note ? '<br><small>' + esc(x.note) + '</small>' : ''}<br>
    <button class="linkbtn" data-fd="edit" data-k="${k}" data-id="${m.id}" data-x="${x.id}">Edit</button> <button class="linkbtn" data-fd="del" data-k="${k}" data-id="${m.id}" data-x="${x.id}" style="color:var(--red)">Remove</button></span></div>`;
}

VIEWS.fees = function () {
  const ms = live().filter(m => num(m.feeAgreed) || num(m.feeReceived) || feeDue(m));
  const agreed = ms.reduce((s, m) => s + num(m.feeAgreed) + dateFeeTotal(m), 0), recd = ms.reduce((s, m) => s + num(m.feeReceived), 0), due = ms.reduce((s, m) => s + feeDue(m), 0), nDue = ms.filter(m => feeDue(m)).length;
  const E = fdEntries(), month = todayIso().slice(0, 7), mName = MONL[new Date().getMonth()];
  const now = E.filter(e => (e.x.date || '').startsWith(month)), got = now.filter(e => e.k === 'pay').reduce((s, e) => s + gross(e.x), 0), spent = now.filter(e => e.k === 'exp').reduce((s, e) => s + num(e.x.amount), 0);
  const sorted = [...ms].sort((a, b) => feeDue(b) - feeDue(a)), shown = FD_VIEW.k ? E.filter(e => e.k === FD_VIEW.k) : E;
  const btn = (k, cls) => `<button class="act ${cls}" data-fd="new" data-k="${k}"><span>${FD_KINDS[k].t}</span><small>${FD_KINDS[k].s}</small></button>`;
  return pageHead('Fees') + `<main>
    <section class="card fd-desk"><div class="h2"><h2>New entry</h2></div>
      <div class="fd-btns">${btn('agreed', 'blue')}${btn('pay', 'primary')}${btn('date', 'blue')}${btn('exp', 'blue')}${btn('junior', 'blue')}${btn('ask', 'blue')}</div></section>
    <section class="tiles">
      <div class="tile" style="background:var(--saffron-soft)"><span style="color:var(--saffron-ink)">Pending</span><b style="color:var(--saffron-ink)">${rupees(due)}</b><span>${nDue} matter${nDue === 1 ? '' : 's'}</span></div>
      <div class="tile" style="background:var(--hc-soft)"><span style="color:var(--hc)">All matters with fees</span><b style="color:var(--hc)">${rupees(recd)}</b><span>received of ${rupees(agreed)}</span></div>
      <div class="tile" style="background:var(--dc-soft)"><span style="color:var(--dc-ink)">Received this month</span><b style="color:var(--dc-ink)">${rupees(got)}</b><span>${mName}</span></div>
      <div class="tile" style="background:var(--chip)"><span style="color:var(--red)">Expenses this month</span><b style="color:var(--red)">${rupees(spent)}</b><span>${mName}</span></div>
    </section>
    <section class="acts" style="grid-template-columns:1fr 1fr 1fr;margin:0 0 4px"><button class="act blue" data-act="dues">Dues by age</button><button class="act blue" data-act="careg">CA register</button><button class="act blue" data-act="juniors">Juniors</button></section>
    <section class="card"><div class="h2"><h2>Recent entries</h2></div>
      <div class="chips" style="margin:8px 0 4px">${[['', 'All'], ['pay', 'Payments'], ['exp', 'Expenses']].map(([k, t]) => `<button class="chip ${FD_VIEW.k === k ? 'on' : ''}" data-fd="show" data-k="${k}">${t}</button>`).join('')}</div>
      ${shown.length ? `<div class="hist">${shown.slice(0, FD_VIEW.n).map(fdEntryRow).join('')}</div>${shown.length > FD_VIEW.n ? '<button class="ghost" data-fd="more" style="width:100%;margin-top:10px">Show more</button>' : ''}` : '<p class="empty">Nothing entered yet.</p>'}</section>
    <section class="list"><div class="h2"><h2>By matter</h2></div>
      ${sorted.length ? sorted.map(m => `<div class="card feerow"><button class="m-col" data-act="open" data-id="${m.id}" style="border:0;background:none;text-align:left;padding:0"><span class="m-title">${esc(m.title)}</span><span class="m-meta">${esc(mref(m))} · ${rupees(m.feeReceived)} of ${rupees(num(m.feeAgreed) + dateFeeTotal(m))}</span></button><span class="feedue ${feeDue(m) ? '' : 'paid'}">${feeDue(m) ? rupees(feeDue(m)) : 'Paid'}</span><div class="fd-mini"><button class="act primary" data-fd="for" data-k="pay" data-id="${m.id}">+ Payment</button><button class="act blue" data-fd="for" data-k="exp" data-id="${m.id}">+ Expense</button><button class="act blue" data-act="fees" data-id="${m.id}">All fees</button></div>${feeDue(m) ? `<button class="act blue fd-ask" data-act="askbal" data-id="${m.id}">Request balance by letter${(l => l ? ' · last ' + dmy(l.date) : '')(askLetters(m).slice(-1)[0])}</button>` : ''}</div>`).join('') : '<div class="card empty">No fees entered yet. Tap <b>Fee agreed</b> to begin.</div>'}
    </section>
  </main>`;
};

function fdRemove(m, k, x) {
  const pay = k === 'pay', amt = pay ? gross(x) : num(x.amount);
  const rc = pay && (m.receipts || []).find(r => r.payId === x.id && r.state !== 'Cancelled');
  if (!confirm('Remove this ' + (pay ? 'payment' : 'expense') + ' of ' + rupees(amt) + (x.date ? ' dated ' + dmy(x.date) : '') + '?' + (rc ? '\n\nReceipt ' + rc.no + ' was made for it. Cancel that receipt also, in All fees.' : ''))) return;
  change(() => {
    if (pay) { m.payments.splice(m.payments.indexOf(x), 1); feesTotal(m); } else x.deleted = true;
    logChange(m, (pay ? 'Payment' : 'Expense') + ' removed: ' + rupees(amt)); touch(m);
  });
  toast('Removed');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fd]'); if (!b) return;
  const a = b.dataset.fd, k = b.dataset.k;
  if (a === 'new') return sheetFdPick(k);
  if (a === 'for') return fdOpen(k, find(b.dataset.id));
  if (a === 'show') { FD_VIEW.k = k; FD_VIEW.n = 25; return render(); }
  if (a === 'more') { FD_VIEW.n += 50; return render(); }
  if (a !== 'edit' && a !== 'del') return;
  const m = find(b.dataset.id), x = m && (k === 'pay' ? m.payments : m.expenses || []).find(y => y.id === b.dataset.x); if (!x) return;
  if (a === 'del') return fdRemove(m, k, x);
  fdOpen(k, m, x.id);
});
/* a date's fee marked as kept by a junior (or not), from the date-fee list in the fees sheet */
document.addEventListener('change', e => {
  const s = e.target.closest && e.target.closest('[data-dfj]'); if (!s) return;
  const m = find(s.dataset.id), d = s.dataset.dfj; if (!m) return;
  const who = id => jShort((S.data?.meta?.juniors || []).find(j => j.id === id));
  change(() => {
    (m.jfees || []).filter(x => !x.deleted && x.date === d).forEach(x => { x.deleted = true; });
    if (s.value) { m.jfees = (m.jfees || []).concat([{ id: uid(), date: d, amt: dateFeeRate(m), j: s.value, at: todayIso() }]); m.dateFeeWaive = (m.dateFeeWaive || []).filter(w => w !== d); }
    logChange(m, 'Date fee for ' + dmy(d) + (s.value ? ' collected and kept by ' + who(s.value) : ': not kept by a junior, due from the client')); touch(m);
  });
  toast(s.value ? 'Kept by ' + who(s.value) + ' · not due from the client' : 'Now due from the client');
  fdOpen('date', m);
});
