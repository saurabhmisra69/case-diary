/* SM Chambers — connected cases in High Court matters.
   Each High Court matter has a "Connected cases" box (bold facts on the card and matter page, Full case details) with a
   button to add or edit: a matter already in the diary (linked both ways, opens on a tap) or any other case typed in
   (type, no./year, parties, note), and which one is the lead case.
   When the next date of a matter is recorded, the next-date sheet offers to give the same date and purpose to the
   connected matters in the diary (they are listed together), ticked by default. */
'use strict';

const connOf = m => (m && m.conn || []).filter(c => !c.deleted);
const connLabel = c => { const t = c.mid ? find(c.mid) : null; return t ? caseLine(t) + (t.title ? ' – ' + t.title : '') : [c.type, c.caseNo].filter(Boolean).join(' ') + (c.title ? ' – ' + c.title : ''); };
function connRows(m, full) {
  if (m.forum !== 'HC') return '';
  const cs = connOf(m);
  if (!cs.length && !full) return '';
  const items = cs.map(c => { const t = c.mid ? find(c.mid) : null;
    return `<span class="fx-conn">${c.lead ? '<b class="cn-lead">LEAD</b> ' : ''}${t ? `<button class="linkbtn fx-lower" data-act="open" data-id="${t.id}">${esc(connLabel(c))}</button>` : esc(connLabel(c))}${c.note ? ` <small>(${esc(c.note)})</small>` : ''}</span>`; }).join('');
  return `<dt>Connected cases</dt><dd>${m.connLead && cs.length ? '<span class="fx-conn"><b class="cn-lead">LEAD</b> this matter</span>' : ''}${cs.length ? `<div class="fx-conns">${items}</div>` : '<i class="fx-none">none entered</i>'}${full ? ` <button class="fx-edit" data-act="connset" data-id="${m.id}">${cs.length ? 'Edit' : '+ Add'}</button>` : ''}</dd>`;
}

function sheetConn(m, addOpen) {
  const cs = connOf(m), linked = new Set(cs.map(c => c.mid).filter(Boolean));
  const cands = live().filter(x => x.forum === 'HC' && x.id !== m.id && !linked.has(x.id))
    .sort((a, b) => ((typeof clientKey === 'function' && clientKey(b.clients) === clientKey(m.clients)) - (typeof clientKey === 'function' && clientKey(a.clients) === clientKey(m.clients))) || (b.nextDate === m.nextDate) - (a.nextDate === m.nextDate) || String(a.title).localeCompare(String(b.title)));
  const likely = x => (typeof clientKey === 'function' && clientKey(x.clients) === clientKey(m.clients)) || (m.nextDate && x.nextDate === m.nextDate && x.courtNo && x.courtNo === m.courtNo);
  openSheet(`<div class="s-head"><div><small>${esc(mref(m))} · ${esc(caseLine(m))}</small><h1>Connected cases</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    ${cs.length ? `<div class="hist">${cs.map(c => `<div><b>${c.lead ? 'Lead' : c.mid ? 'In diary' : 'Other'}</b><span>${esc(connLabel(c))}${c.note ? '<br><small>' + esc(c.note) + '</small>' : ''}<br><button class="linkbtn" data-cn="lead" data-c="${c.id}">${c.lead ? 'Not the lead case' : 'Mark as lead case'}</button> · <button class="linkbtn" data-cn="del" data-c="${c.id}" style="color:var(--red)">Remove</button></span></div>`).join('')}</div>` : '<p class="hint" style="margin:0 0 8px">No connected cases yet.</p>'}
    <div class="toggles" style="margin-top:8px"><label><span>This matter is the lead case</span><input type="checkbox" id="cn_self" ${m.connLead ? 'checked' : ''}></label></div>
    <div class="grp" style="gap:10px;margin-top:12px"><span class="lbl">Add a connected case</span>
      <div class="field"><label for="cn_pick">From your diary (High Court matters)</label><select class="in" id="cn_pick"><option value="">Choose…</option>${cands.map(x => `<option value="${x.id}">${likely(x) ? '★ ' : ''}${esc(caseLine(x))} – ${esc(x.title || x.clients || '')}${x.nextDate ? ' · ' + dmy(x.nextDate) : ''}</option>`).join('')}</select></div>
      <p class="hint" style="margin:-4px 0 0">★ same client, or same court and date. Linked both ways.</p>
      <details ${addOpen ? 'open' : ''}><summary class="linkbtn" style="cursor:pointer">Or type a case not in your diary</summary>
        <div class="grp" style="gap:10px;margin-top:8px"><div class="two"><div class="field"><label for="cn_type">Case type</label><input class="in" id="cn_type" placeholder="e.g. WRIT-C, APPLN U/S 528"></div><div class="field"><label for="cn_no">No. / year</label><input class="in" id="cn_no" placeholder="e.g. 4914/2026"></div></div>
        <div class="field"><label for="cn_title">Parties</label><input class="in" id="cn_title" placeholder="e.g. Mohita Swami v. State of U.P."></div></div></details>
      <div class="field"><label for="cn_note">Note <small>(optional)</small></label><input class="in" id="cn_note" placeholder="e.g. connected by order dated 12.11.2026; other side's petition"></div>
      <label class="term"><input type="checkbox" id="cn_lead"><span>The case being added is the lead case</span></label>
      <button class="save" id="cn_add">Add connected case</button></div>`);
  $('#cn_self').onchange = e => { const on = e.target.checked; change(() => {
    m.connLead = on; if (on) (m.conn || []).forEach(c => { c.lead = false; });
    logChange(m, on ? 'Marked as the lead case' : 'No longer the lead case'); touch(m);
    for (const c of (m.conn || [])) {   // the connected matters in the diary show it too
      const t = c.mid ? find(c.mid) : null; if (!t) continue;
      for (const x of (t.conn || [])) { if (x.mid === m.id) x.lead = on; else if (on) x.lead = false; }
      if (on) t.connLead = false; touch(t);
    }
  }); };
  $('#cn_add').onclick = () => {
    const mid = $('#cn_pick').value, v = { type: $('#cn_type').value.trim(), caseNo: $('#cn_no').value.trim(), title: $('#cn_title').value.trim(), note: $('#cn_note').value.trim(), lead: $('#cn_lead').checked };
    if (!mid && !v.caseNo && !v.title) return toast('Choose a matter from the diary, or type the case no. / parties');
    change(() => {
      if (v.lead) { (m.conn || []).forEach(c => { c.lead = false; }); m.connLead = false; }
      const t = mid ? find(mid) : null;
      m.conn = (m.conn || []).concat([Object.assign({ id: uid(), mid: mid || '' }, t ? { note: v.note, lead: v.lead } : v)]);
      logChange(m, 'Connected case added: ' + (t ? caseLine(t) : [v.type, v.caseNo].filter(Boolean).join(' ') || v.title));
      if (t && !connOf(t).some(c => c.mid === m.id)) { t.conn = (t.conn || []).concat([{ id: uid(), mid: m.id, note: v.note, lead: !!m.connLead }]); if (v.lead) t.connLead = true; logChange(t, 'Connected case added: ' + caseLine(m)); touch(t); }
      touch(m);
    });
    toast('Connected case added'); sheetConn(m);
  };
  $('#sheet-root').onclick = e => {
    const b = e.target.closest('[data-cn]'); if (!b) return; const c = (m.conn || []).find(x => x.id === b.dataset.c); if (!c) return;
    if (b.dataset.cn === 'del') change(() => { c.deleted = true; logChange(m, 'Connected case removed: ' + connLabel(c)); const t = c.mid ? find(c.mid) : null; if (t) { (t.conn || []).forEach(x => { if (x.mid === m.id) x.deleted = true; }); touch(t); } touch(m); });
    else change(() => { const on = !c.lead; (m.conn || []).forEach(x => { x.lead = false; }); c.lead = on; if (on) m.connLead = false; const t = c.mid ? find(c.mid) : null; if (t) { t.connLead = on; touch(t); } touch(m); });
    sheetConn(m);
  };
}

/* next-date sheet: give the same date to the connected matters in the diary */
const CONNS = {};
const connDiary = m => connOf(m).map(c => c.mid && find(c.mid)).filter(t => t && isOpen(t));
function connRecordRow(m, R) {
  const ts = connDiary(m); if (!ts.length || R.happened === 'Disposed') return '';
  const on = m.id in CONNS ? CONNS[m.id] : true;
  return `<div class="toggles"><label><span>Same next date for ${ts.length} connected case${ts.length > 1 ? 's' : ''}<br><small style="color:var(--muted)">${esc(ts.map(t => caseLine(t)).join(' · '))}</small></span><input type="checkbox" data-cnr="${m.id}" ${on ? 'checked' : ''}></label></div>`;
}
function connRecordSave(m, R, heardOn) {   // inside change()
  const on = m.id in CONNS ? CONNS[m.id] : true; delete CONNS[m.id];
  if (!on || R.happened === 'Disposed') return;
  for (const t of connDiary(m)) {
    t.hearings = t.hearings || [];
    const entry = { date: heardOn, happened: R.happened, next: R.next, purpose: R.purpose, note: 'Along with connected ' + caseLine(m) + (R.note ? '. ' + R.note : ''), item: t.item || '', court: t.court || '' };
    const ph = t.hearings.find(h => h.date === heardOn); if (ph) Object.assign(ph, entry); else t.hearings.push(entry);
    t.hearings.sort((x, y) => (x.date || '').localeCompare(y.date || ''));
    t.lastDate = heardOn;
    if (R.next || R.unl) { t.nextDate = R.next; t.purpose = R.purpose; t.status = R.happened === 'Reserved' ? 'Reserved' : 'Pending'; t.unlisted = !R.next && !!R.unl; if (t.unlisted) t.unlistedSince = todayIso(); t.calPending = true; }
    logChange(t, 'Next date ' + (R.next ? dmy(R.next) : 'unlisted') + ' – along with connected ' + caseLine(m)); touch(t);
  }
}
document.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.cnr; if (id) CONNS[id] = e.target.checked; }, true);
document.addEventListener('click', e => { const el = e.target.closest('[data-act="connset"]'); if (!el) return; e.stopPropagation(); const m = find(el.dataset.id); if (m) sheetConn(m); }, true);
