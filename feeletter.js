/* SM Chambers — letter of request for balance payment.
   Made from the matter's own fee record (fees, date fees due, amount received), on the letterhead, in English or Hindi, as a first
   request or a reminder. It takes the next letter number, goes into Letters & notices, is saved in the matter folder (Word + PDF)
   and can be sent by WhatsApp, Email or SMS. Nothing goes out until the advocate taps Send. */
'use strict';

const ASK_PH = '9554931312, 9415181917';   // the numbers he wants in this letter and its message (01.01.2027)
const amtL = n => '₹' + Math.round(n || 0).toLocaleString('en-IN') + '/-';
const askLetters = m => (m.letters || []).filter(l => l.ask && !l.state).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
/* the account as on the letter's date of making */
function askAccount(m, withExp) {
  const ret = isRetainer(m) && retainerFallenDue(m) != null, recd = num(m.feeReceived), exp = withExp ? expToRecover(m) : 0;
  const ds = ret ? [] : dateFeeDates(m), prof = ret ? retainerFallenDue(m) : num(m.feeAgreed), df = ret ? 0 : dateFeeTotal(m);
  return { ret, prof, ds, df, rate: dateFeeRate(m), exp, recd, tds: (m.payments || []).some(p => !p.deleted && num(p.tds)), total: prof + df + exp, bal: feeDue(m) + exp };
}
function askRows(a, lang, on) {
  const hi = lang === 'hi', dl = a.ds.map(dmy).join(', '), R = [];
  if (a.prof) R.push([a.ret ? (hi ? 'देय हो चुकी रिटेनर राशि' : 'Retainer fallen due') : (hi ? 'तय पेशेवर फीस' : 'Professional fee settled'), amtL(a.prof)]);
  if (a.df) R.push([(hi ? 'तारीख फीस, ' + a.ds.length + ' तारीख @ ' + amtL(a.rate) : 'Date fee, ' + a.ds.length + ' date' + (a.ds.length > 1 ? 's' : '') + ' @ ' + amtL(a.rate)) + '\n(' + dl + ')', amtL(a.df)]);
  if (a.exp) R.push([hi ? 'आपकी ओर से किया गया खर्च' : 'Expenses incurred on your behalf', amtL(a.exp)]);
  if (R.length > 1) R.push([hi ? 'कुल' : 'Total', amtL(a.total)]);
  R.push([(hi ? dmy(on) + ' तक प्राप्त' : 'Received up to ' + dmy(on)) + (a.tds ? (hi ? ' (TDS सहित)' : ' (including TDS)') : ''), amtL(a.recd)]);
  R.push([hi ? 'शेष देय राशि' : 'Balance payable', amtL(a.bal)]);
  return R;
}
function askBody(m, a, o) {
  const open = isOpen(m), ph = ASK_PH, n = a.ds.length, prev = o.again && askLetters(m).slice(-1)[0];
  if (o.lang === 'hi') {
    const made = [a.prof ? (a.ret ? `अब तक ${amtL(a.prof)} की रिटेनर राशि देय हो चुकी है` : `इसमें ${amtL(a.prof)} पेशेवर फीस तय हुई थी`) : '', a.df ? `${n > 1 ? n + ' तारीखों' : 'एक तारीख'} की फीस ${amtL(a.df)} देय हुई है` : '', a.exp ? `आपकी ओर से ${amtL(a.exp)} खर्च हुए हैं` : ''].filter(Boolean).reduce((t, x, i, L) => t + (i ? (i === L.length - 1 ? ' और ' : ', ') : '') + x, '');
    return [`आदरणीय महोदय / महोदया,`,
      `यह पत्र आपके उपरोक्त मामले के संबंध में है। ${made}। इसमें से ${a.recd ? `दिनांक ${dmy(o.date)} तक मुझे ${amtL(a.recd)} प्राप्त हुए हैं, जिसके लिए धन्यवाद` : 'अभी तक कोई राशि प्राप्त नहीं हुई है'}।`,
      (prev ? `मैंने पत्र संख्या ${prev.no} दिनांक ${dmy(prev.date)} द्वारा भी शेष राशि के लिए अनुरोध किया था। ` : '') + `${prev ? 'अब भी' : 'अब'} ${amtL(a.bal)} शेष हैं और पूरा हिसाब नीचे दिया गया है। आपसे अनुरोध है कि यह राशि पत्र मिलने के ${o.days} दिन के भीतर भेज दें${open ? ', ताकि आपके मामले का आगे का काम बिना रुकावट चलता रहे' : ''}।`,
      `यदि आप भुगतान कर चुके हैं, तो कृपया उसका विवरण भेज दें, ताकि उसे दर्ज करके रसीद दी जा सके। हिसाब में कोई अंतर लगे, तो कृपया मुझसे ${ph} पर बात करें।`].join('\n\n');
  }
  const made = [a.prof ? (a.ret ? `Retainer of ${amtL(a.prof)} has fallen due so far` : `The professional fee settled for it was ${amtL(a.prof)}`) : '', a.df ? `${a.prof ? 'a date' : 'Date'} fee of ${amtL(a.df)} has become due for ${n} date${n > 1 ? 's' : ''}` : '', a.exp ? `${a.prof || a.df ? 'expenses' : 'Expenses'} of ${amtL(a.exp)} were incurred on your behalf` : ''].filter(Boolean).reduce((t, x, i, L) => t + (i ? (i === L.length - 1 ? ', and ' : ', ') : '') + x, '');
  return ['Dear Sir / Madam,',
    `I write about your above matter. ${made}. ${a.recd ? `I have received ${amtL(a.recd)} up to ${dmy(o.date)}, for which I thank you.` : 'No payment has been received so far.'}`,
    (prev ? `I had also requested the balance by my letter Ref. ${prev.no} dated ${dmy(prev.date)}. ` : '') + `A sum of ${amtL(a.bal)} (Rupees ${inWords(a.bal)} only) ${prev ? 'is still' : 'is now'} payable, and the account is given below. I request you to kindly pay it within ${o.days} days of receiving this letter${open ? ', so that the further work in your matter goes on without interruption' : ''}.`,
    `If you have already paid, please send me the details so that the payment is entered and a receipt is issued. If you find any difference in the account, please speak to me on ${ph}.`].join('\n\n');
}

/* ---------- the form ---------- */
function sheetAsk(m) {
  if (!feeDue(m) && !expToRecover(m)) return toast('No balance is pending in this matter');
  if (!m.clientCode) return askCode(m, () => sheetAsk(find(m.id) || m));
  delete PAPER_NOW.letter;
  const old = askLetters(m), hiApp = typeof lang === 'function' && lang() === 'hi';
  const st = { lang: hiApp ? 'hi' : 'en', again: !!old.length, days: 7, exp: !feeDue(m), date: todayIso(), sig: true, edited: false, to: [withDesc(m.clients), ((S.data?.meta?.clientInfo || {})[clientKey(m.clients)] || {}).address].filter(Boolean).join('\n') };
  st.sub = ''; st.body = '';
  const fresh = () => { st.a = askAccount(m, st.exp); st.sub = st.lang === 'hi' ? (st.again ? 'शेष फीस के भुगतान हेतु स्मरण पत्र' : 'शेष फीस के भुगतान हेतु अनुरोध') : (st.again ? 'Reminder for payment of balance fees' : 'Request for payment of balance fees'); st.body = askBody(m, st.a, st); st.edited = false; };
  const keep = () => { const v = id => $('#' + id); if (!v('ak_body')) return; st.to = v('ak_to').value; st.sub = v('ak_sub').value; st.body = v('ak_body').value; st.sig = v('ak_sig').checked; };
  const chip = (k, v, t, on) => `<button type="button" class="chip ${on ? 'on' : ''}" data-ak="${k}" data-v="${v}">${t}</button>`;
  const draw = () => {
    const a = st.a, yr = st.date.slice(0, 4), no = matterRef(m) + '/' + yr + '/' + String(nextLetterNo(m.clientCode, yr)).padStart(2, '0');
    openSheet(`<div class="s-head"><div><small style="color:var(--saffron-ink)">${esc(no)} · request for balance payment</small><h1>${esc(m.title || m.clients)}</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
      <div class="kv">${askRows(a, 'en', st.date).map(([k, v], i, L) => `<span>${esc(k.split('\n')[0])}</span><b${i === L.length - 1 ? ' style="color:var(--red)"' : ''}>${v}</b>`).join('')}</div>
      <form id="ak_form" class="grp" style="gap:14px">
        <div class="field"><label>LANGUAGE</label><div class="chips">${chip('lang', 'en', 'English', st.lang === 'en')}${chip('lang', 'hi', 'हिन्दी', st.lang === 'hi')}</div></div>
        ${old.length ? `<div class="field"><label>KIND</label><div class="chips">${chip('again', '', 'Fresh request', !st.again)}${chip('again', '1', 'Reminder', st.again)}</div><p class="hint" style="margin:4px 0 0">Last letter: ${esc(old[old.length - 1].no)} of ${dmy(old[old.length - 1].date)}</p></div>` : ''}
        <div class="field"><label>TO BE PAID WITHIN</label><div class="chips">${[3, 7, 15].map(d => chip('days', d, d + ' days', st.days === d)).join('')}</div></div>
        ${expToRecover(m) && feeDue(m) ? `<div class="toggles"><label><span>Also ask for expenses to be recovered (${rupees(expToRecover(m))})</span><input type="checkbox" id="ak_exp" ${st.exp ? 'checked' : ''}></label></div>` : ''}
        <div class="field"><label for="ak_to">TO (NAME AND ADDRESS)</label><textarea class="in" id="ak_to" rows="3">${esc(st.to)}</textarea></div>
        <div class="field"><label for="ak_sub">SUBJECT</label><input class="in" id="ak_sub" required value="${esc(st.sub)}"></div>
        <div class="field"><label for="ak_body">LETTER (YOU CAN CHANGE IT)</label><textarea class="in notr" id="ak_body" rows="14" required>${esc(st.body)}</textarea><p class="hint" style="margin:4px 0 0">The account and your bank / UPI details are printed below this text.</p></div>
        ${paperSwitch('letter')}
        <div class="toggles"><label><span>Add my signature</span><input type="checkbox" id="ak_sig" ${st.sig ? 'checked' : ''}></label></div>
        <button class="save" type="submit">Make the letter</button>
      </form>`);
    $('#ak_body').oninput = $('#ak_sub').oninput = () => { st.edited = true; };
    const ex = $('#ak_exp'); if (ex) ex.onchange = () => opt('exp', ex.checked);
    $('#ak_form').onsubmit = make;
  };
  function opt(k, v) {
    keep();
    if (st.edited && !confirm('This will write the letter afresh and your changes in its text will go. Continue?')) return draw();
    st[k] = v; fresh(); draw();
  }
  async function make(e) {
    e.preventDefault(); keep();
    const yr = st.date.slice(0, 4), n = nextLetterNo(m.clientCode, yr);
    let sig = st.sig;
    if (sig && !(localStorage.getItem(SIG_KEY) || S.data?.meta?.sigItem)) { const ok = await chooseSignature(); if (!ok) sig = false; }
    const rec = { id: uid(), no: matterRef(m) + '/' + yr + '/' + String(n).padStart(2, '0'), date: st.date, kind: 'Letter', ask: true, lang: st.lang, bal: st.a.bal, rows: askRows(st.a, st.lang, st.date), to: st.to.trim(), subject: st.sub.trim(), body: st.body.trim(), paper: paperOf('letter') };
    openSheet(`<div class="s-head"><div><small>${esc(rec.no)}</small><h1>Making letter…</h1></div></div>`);
    try {
      const r = await makeAskDoc(m, rec, sig);   // the number is used up only when the letter is really made
      change(() => { freezeRef(m); rec.fileId = r.itemId || ''; rec.pdfId = r.pdfId || ''; m.letters = (m.letters || []).concat([rec]); logChange(m, 'Letter ' + rec.no + ': ' + rec.subject + ' (' + rupees(rec.bal) + ')'); touch(m); });
      bumpLetterNo(m.clientCode, yr, n); askReady(m, rec, r);
    } catch (er) { toast('Could not make the letter: ' + er.message, 5000); draw(); }
  }
  fresh(); draw();
  $('#sheet-root').onclick = e => { const b = e.target.closest('[data-ak]'); if (!b) return; const k = b.dataset.ak, v = b.dataset.v; opt(k, k === 'days' ? +v : k === 'again' ? !!v : v); };
}
function askReady(m, rec, r) {
  r.send = r.itemId ? () => sheetShare(m, 'doc', { id: rec.pdfId || rec.fileId, name: rec.pdfId ? r.name.replace(/\.docx$/, '.pdf') : r.name, label: 'Letter Ref. ' + rec.no, ask: true, msg: askMsg(m, rec) }) : null;
  docReady(m, r, 'Letter ' + rec.no, () => { closeSheet(); render(); }, 'Done');
}
const askMsg = (m, l) => link => (l.lang === 'hi' ? `नमस्ते।\nआपके मामले ${m.title}${m.caseNo ? ' (' + m.caseNo + ')' : ''} में शेष राशि ${rupees(l.bal)} के भुगतान हेतु मेरा पत्र (Ref. ${l.no}, दिनांक ${dmy(l.date)}) कृपया देखें:\n${link}\n\nUPI: ${BANK.upi}\nयदि भुगतान कर चुके हैं, तो कृपया विवरण भेज दें।`
  : `Namaste.\nPlease see my letter Ref. ${l.no} dated ${dmy(l.date)}, requesting payment of the balance of ${rupees(l.bal)} in your matter: ${m.title}${m.caseNo ? ' (' + m.caseNo + ')' : ''}.\n${link}\n\nUPI: ${BANK.upi}\nIf you have already paid, please send me the details.`) + '\n\nSaurabh Misra, Advocate\n' + ASK_PH;

/* ---------- the Word letter ---------- */
async function makeAskDoc(m, l, withSig, voided) {
  const D = window.docx; if (!D) throw new Error('the Word library is still loading, try again in a moment');
  const hi = l.lang === 'hi', F = hi ? 'Mangal' : 'Times New Roman', SZ = hi ? 21 : 22, W = 9360, TR = (t, o = {}) => new D.TextRun({ text: t, font: F, size: o.size || SZ, bold: o.bold });
  const P = (t, o = {}) => new D.Paragraph({ alignment: o.align || D.AlignmentType.LEFT, keepNext: o.keep, spacing: { before: o.before || 0, after: o.after ?? 130, line: 290 }, children: [TR(t, o)] });
  const thin = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, bd = { top: thin, bottom: thin, left: thin, right: thin };
  const table = (rows, w, o = {}) => new D.Table({ width: { size: W, type: D.WidthType.DXA }, columnWidths: w, rows: rows.map((r, i) => new D.TableRow({ cantSplit: true, children: r.map((c, j) => new D.TableCell({ width: { size: w[j], type: D.WidthType.DXA }, borders: bd, margins: { top: 50, bottom: 50, left: 100, right: 100 },
    children: String(c).split('\n').map(x => new D.Paragraph({ keepNext: i < rows.length - 1, alignment: o.right && j ? D.AlignmentType.RIGHT : D.AlignmentType.LEFT, children: [TR(x, { bold: o.last && i === rows.length - 1 })] })) })) })) });
  const B = hi ? [['खाताधारक', BANK.name], ['बैंक व शाखा', BANK.bank + ', ' + BANK.branch], ['खाता संख्या', BANK.acct], ['IFSC', BANK.ifsc], ['UPI', BANK.upi]] : [['Account name', BANK.name], ['Bank and branch', BANK.bank + ', ' + BANK.branch], ['Account no.', BANK.acct], ['IFSC', BANK.ifsc], ['UPI', BANK.upi]];
  const kids = [...letterhead(D),
    new D.Paragraph({ tabStops: [{ type: D.TabStopType.RIGHT, position: W }], spacing: { after: 200 }, children: [TR('Ref.: ' + l.no, { bold: true }), TR('\t' + (hi ? 'दिनांक: ' : 'Date: ') + dmy(l.date), { bold: true })] }),
    ...(voided ? [voidLine(D, l.state.toUpperCase(), l)] : []),
    P(hi ? 'सेवा में,' : 'To,', { after: 0 }), ...String(l.to || '').split('\n').map(x => P(x, { after: 0, bold: true })),
    P((hi ? 'विषय: ' : 'Subject: ') + l.subject, { bold: true, before: 180, after: 40 }),
    ...caseRefOf(m).split('\n').map((x, i, L) => P((i ? '' : hi ? 'मामला: ' : 'Matter: ') + x, { after: i === L.length - 1 ? 180 : 0 })),
    ...String(l.body || '').split(/\n\s*\n/).map(x => P(x.replace(/\s*\n\s*/g, ' ').trim(), { align: D.AlignmentType.JUSTIFIED })),
    table(l.rows || [], [6560, 2800], { right: true, last: true }),
    P(hi ? 'भुगतान केवल "Saurabh Misra" के नाम नीचे दिए खाते या UPI से करें।' : 'Payment is to be made only in favour of "Saurabh Misra", to the account or UPI given here.', { before: 180, after: 90, keep: true }),
    table(B, [2760, 6600]), ...(await sigBlock(D, withSig))];
  const doc = new D.Document({ creator: 'Saurabh Misra', styles: { default: { document: { run: { font: F, size: SZ } } } }, sections: [{ properties: { page: pageFor(l.paper || paperOf('letter'), 'Legal', { top: 900, bottom: 900, left: 1440, right: 1440 }) }, children: kids }] });
  const blob = await D.Packer.toBlob(doc), name = cleanName('Letter ' + l.no.replace(/\//g, '-') + ' Balance request ' + dmy(l.date) + (voided ? ' ' + l.state.toUpperCase() : '')) + '.docx';
  const r = { blob, name, itemId: '', where: '' };
  try {
    const dir = await letterFolder(m);
    if (dir) { r.itemId = (await uploadFile(dir.id, new File([blob], name), name)).id; r.where = dir.name; }
    else { const u = await g(drivePath(DIARY_DIR + '/Letters/' + name) + ':/content', { method: 'PUT', headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, body: blob }); if (u.ok) { r.itemId = (await u.json()).id; r.place = 'saved in OneDrive › SM Chambers data › Letters'; } }
    if (r.itemId && !voided) {   // a PDF beside it: this is what the client is sent
      const p = await g('/me/drive/items/' + r.itemId + '/content?format=pdf');
      if (p.ok) { const pb = await p.blob(), pn = name.replace(/\.docx$/, '.pdf'); r.pdf = pb; r.pdfName = pn;
        if (dir) r.pdfId = (await uploadFile(dir.id, new File([pb], pn, { type: 'application/pdf' }), pn)).id;
        else { const u = await g(drivePath(DIARY_DIR + '/Letters/' + pn) + ':/content', { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: pb }); if (u.ok) r.pdfId = (await u.json()).id; } }
    }
  } catch (e) {}
  return r;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act="askbal"]'); if (!b) return; const m = find(b.dataset.id); if (m) sheetAsk(m); });
