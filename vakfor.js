/* SM Chambers — "Vakalatnama filed on behalf of" (his design, 16.12.2026).
   Under the Petitioner side / Opposite side boxes every party is listed with two ticks:
     ✓ Vakalatnama (with its own date — a later vakalatnama for another party gets its own date)
     ✓ Deal / bill — the person you deal with and bill; these fill the Client field.
   The ticked parties are your clients in that matter: one tick → that client's B-1, two or more → B-2 of each.
   A firm counts as its proprietor / partner (asked once if not written). Ticks take priority over any guessing.
   Stored as m.vak = [{ name, via, date, bill }] (ticked parties only); m.vakDate = the earliest date. */
'use strict';

const vkKey = n => typeof baseKey === 'function' ? baseKey(n) : String(n || '').toLowerCase().trim();
function vkParties(pet, opp) {
  const out = [];
  [['a', pet], ['b', opp]].forEach(([side, t]) => (typeof rgEntries === 'function' ? rgEntries(t) : []).forEach(e => {
    if (!e.name || out.some(x => vkKey(x.name) === vkKey(e.name))) return;
    out.push({ side, name: e.name, via: e.via || '', kind: rgKind(e.name) });
  }));
  return out;
}
/* the state shown in the box: saved ticks, or the app's best guess for a matter not yet ticked */
function vkInitial(m, pet, opp, clients) {
  const P = vkParties(pet, opp), saved = Array.isArray(m.vak) && m.vak.length ? m.vak : null, st = {};
  const cl = rgNames(clients || '');
  let guessSide = '';
  if (!saved) { const g = rgOurSide({ clients, pet, opp, title: m.title, side: m.side }); guessSide = g.s; }
  for (const p of P) {
    const k = vkKey(p.name), sv = saved && saved.find(x => vkKey(x.name) === k);
    const isClient = cl.some(c => rgSame(c, p.name) || (p.via && rgSame(c, p.via)));
    st[k] = saved ? { on: !!sv, nk: !!(sv && sv.nk), date: sv ? sv.date || '' : '', via: (sv && sv.via) || p.via || '', bill: sv ? !!sv.bill : isClient }
      : { on: p.side === guessSide && p.kind !== 'official', date: m.vakDate || '', via: p.via || rgFirmOwner(p.name) || '', bill: isClient };
  }
  return st;
}
/* the box; host = element to draw into; get = () => ({ pet, opp, clients }) */
function vkMount(host, m, get) {
  const S0 = get(); host._vk = vkInitial(m, S0.pet, S0.opp, S0.clients); host._vkM = m;
  const draw = () => {
    const { pet, opp } = get(), P = vkParties(pet, opp), st = host._vk;
    for (const p of P) { const k = vkKey(p.name); if (!st[k]) st[k] = { on: false, date: m.vakDate || '', via: p.via || rgFirmOwner(p.name) || '', bill: false }; else if (p.via && !st[k].via) st[k].via = p.via; }
    host._vkP = P;
    if (!P.length) { host.innerHTML = `<p class="hint" style="margin:0">Type the parties above; each one will appear here to tick for the vakalatnama.</p>`; return; }
    const row = (p, i) => { const k = vkKey(p.name), s = st[k];
      return `<div class="vk-row${s.on ? ' on' : ''}" data-k="${esc(k)}">
        <label class="vk-t"><input type="checkbox" data-vk="on" ${s.on ? 'checked' : ''} ${p.kind === 'official' ? 'disabled' : ''}><span><b>${esc(p.name)}</b><small>${p.side === 'a' ? 'Petitioner side' : 'Opposite side'}${p.kind === 'official' ? ' · State / office' : ''}</small></span></label>
        ${s.on ? `<div class="vk-x">${s.nk ? '' : `<label>Vakalatnama filed on <input type="date" class="in" data-vk="date" value="${esc(s.date || '')}" max="${todayIso()}"></label>`}
          <label class="vk-b"><input type="checkbox" data-vk="nk" ${s.nk ? 'checked' : ''}> Date not known</label>
          ${p.kind === 'firm' ? `<label>Proprietor / partner <input class="in" data-vk="via" value="${esc(s.via || '')}" placeholder="name of the proprietor / partner"></label>` : ''}
          <label class="vk-b"><input type="checkbox" data-vk="bill" ${s.bill ? 'checked' : ''}> Deal with / bill</label></div>` : ''}</div>`; };
    host.innerHTML = `<span class="lbl" style="display:block;margin-bottom:4px">Vakalatnama filed on behalf of</span>
      <div class="vk-list">${P.map(row).join('')}</div>
      <p class="hint" style="margin:4px 0 0">Tick each party you have filed a vakalatnama for. One ticked → the client's B-1; more → B-2 of each. “Deal with / bill” fills the Client field.</p>`;
  };
  host.oninput = host.onchange = e => {
    const el = e.target.closest('[data-vk]'), r = e.target.closest('.vk-row'); if (!el || !r) return;
    const s = host._vk[r.dataset.k], w = el.dataset.vk;
    if (w === 'on') { s.on = el.checked; if (s.on && !s.date) s.date = (Object.values(host._vk).find(x => x.on && x.date) || {}).date || m.vakDate || ''; draw(); }
    else if (w === 'bill') s.bill = el.checked;
    else if (w === 'nk') { s.nk = el.checked; if (s.nk) s.date = ''; draw(); }
    else s[w] = el.value.trim();
  };
  host._vkDraw = draw; draw(); return host;
}
/* what was ticked: { vak:[…], bill:'A & B' } — null if the box was not shown */
function vkCollect(host) {
  if (!host || !host._vk || !host._vkP) return null;
  const vak = host._vkP.filter(p => (host._vk[vkKey(p.name)] || {}).on).map(p => { const s = host._vk[vkKey(p.name)]; return Object.assign({ name: p.name, via: p.kind === 'firm' ? (s.via || '') : '', date: s.nk ? '' : (s.date || ''), bill: !!s.bill }, s.nk ? { nk: true } : {}); });
  const billNames = host._vkP.filter(p => (host._vk[vkKey(p.name)] || {}).bill && (host._vk[vkKey(p.name)] || {}).on).map(p => { const s = host._vk[vkKey(p.name)]; return p.kind === 'firm' && s.via ? s.via : p.name; });
  return { vak, bill: billNames.length ? billNames.join(' & ') : '' };
}
const vkSig = v => JSON.stringify((v || []).map(x => [vkKey(x.name), x.via || '', x.date || '', !!x.bill, !!x.nk]));
/* "1. Anil Nigam (C010-AN) – 02.03.2026"; codes shown when asked (matter page) */
const vkWho = x => rgKind(x.name) === 'firm' ? (x.via || rgFirmOwner(x.name) || x.name) : x.name;
const vkLine = (v, codes) => (v || []).map((x, i, a) => (a.length > 1 ? (i + 1) + '. ' : '') + x.name + (x.via ? ' (through ' + x.via + ')' : '') + (codes ? ' (' + (rgCodeOf(vkWho(x)) || 'code to come') + ')' : '') + (x.date ? ' – ' + dmy(x.date) : x.nk ? ' – date not known' : ' – date not entered')).join('\n');
/* apply to a matter, inside change() */
function vkApply(m, R) {
  if (!R) return;
  if (vkSig(R.vak) !== vkSig(m.vak)) {
    logChange(m, 'Vakalatnama filed on behalf of: ' + (R.vak.length ? vkLine(R.vak).replace(/\n/g, '; ') : '—'));
    m.vak = R.vak;
    const ds = R.vak.map(x => x.date).filter(Boolean).sort(); if (ds.length && ds[0] !== m.vakDate) m.vakDate = ds[0];
    // a firm's proprietor is remembered for the firm
    const fo = Object.assign({}, S.data.meta?.firmOwner); R.vak.filter(x => x.via).forEach(x => { fo[vkKey(x.name.replace(/\bm\/s\b|\bmessrs\b/i, ''))] = x.via; });
    S.data.meta = S.data.meta || {}; S.data.meta.firmOwner = fo;
  }
}
