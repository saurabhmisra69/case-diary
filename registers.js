/* SM Chambers — Court registers, in the format he approved (Sample_Court_Registers, 06.12.2026):
   A.   PRACTICE REGISTER — by the years of his Certificate of Practice (No. R1-066056, 01.11.2025 to 01.11.2030),
        each year divided into High Court / district courts / tribunals & commissions. A matter is listed under every
        year in which it has a date (order sheet showing appearance); the vakalatnama date shows when it came on record.
        Columns: S. No. | Forum / court | Matter / Case no. / Title | Party names | Appearing for | Vakalatnama filed on |
        Proof of practice (certified copy / order sheet) | Status. Each year ends with a total and certified copies obtained.
   B-1. CLIENT FILE — matters where he is your only client. B-2. COMMON MATTERS — matters where he is one of several of
        your clients (001 + 002 + 003), each shown with his client code; the same matter appears in every co-client's B-2.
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
const RG_GROUPS = ['High Court', 'District courts', 'Tribunals & commissions'];
const rgCourt = m => { if (m.forum === 'HC' && /allahabad/i.test(m.court || '') && !/lucknow/i.test(m.court || '')) return 'High Court, Allahabad';
  const f = m.forum === 'HC' ? 'High Court, Lucknow Bench' : (forumOf(m).label === 'District courts' ? 'District Court' : forumOf(m).label) + (m.district ? ', ' + m.district : ''); const c = typeof courtFull === 'function' ? courtFull(m) : m.court; return c && c !== f ? f + '\n' + c : f; };
const rgCase = (m, noCode) => [noCode && typeof mrefBase === 'function' ? mrefBase(m) : mref(m), [m.type, m.caseNo].filter(Boolean).join(' No. ') || RG_TE, m.title || ''].filter(Boolean).join('\n');
function rgParties(m) {
  const P = typeof partiesOf === 'function' ? partiesOf(m) : { a: m.title, b: '' };
  const num = t => { const E = rgEntries(t); return E.length ? E.map((e, i) => (E.length > 1 ? (i + 1) + '. ' : '') + e.name + (e.via && rgKind(e.name) !== 'official' ? ' (through ' + e.via + ')' : '') + (e.more ? ' ' + e.more.trim() : '')) : String(t || '').split('\n').filter(Boolean); };
  const a = num(P.a), b = num(P.b);
  return b.length ? a.concat(['Versus'], b).join('\n') : a.join('\n');
}
/* the clients named in a matter's Client field, one by one */
const rgNames = m => String((m && m.clients !== undefined ? m.clients : m) || '').split(/\s*(?:,|&|\band\b|\/(?![so]\b)|\n)\s*/i).map(x => x.replace(/\b(anr|ors|others|another)\.?$/i, '').trim()).filter(x => x && !/^(\d+\s*)?(anr|ors|others|another)\.?$/i.test(x));
/* the same person written two ways ("Anuj Gupta" / "Anuj Kumar Gupta"): same key, or same first and last name */
const rgTok = n => String(n || '').toLowerCase().replace(/\b(dr|smt|shri|sri|sh|mr|mrs|ms|km|late)\.?\s+/g, '').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
/* "Fatima @ Pammi", "Deepak Mishra(SARFAESI)", "Vikas Refrigeration (Irfan Ahmad)" → the name before the alias / bracket */
const rgCore = n => String(n || '').split(/\(|@|\s+(?:alias|aka|urf|a\.k\.a\.?)\s+/i)[0].replace(/\s+/g, ' ').trim();
/* "Vikas Refrigeration (Irfan Ahmad)": the proprietor written in brackets after the firm in the Client field */
const rgInBracket = c => { const x = String(c || '').match(/^(.*?)\(([^()]+)\)\s*$/); return x && rgIsName(x[2], 2) && !RG_ROLEW.test(x[2]) ? rgTidy(x[2]) : ''; };
/* the code a name already carries as the sole client of a matter (exact name) — two such names with different codes are two
   different clients: Dr. Rakesh Singh (C006-DRRS) is not Rakesh Kumar Singh (C008-RKS) */
let _rgOwn = null, _rgOwnAt = 0, _rgOwnD = null;
function rgOwnCode(name) {
  const t = Date.now(); if (_rgOwnD !== S.data || t - _rgOwnAt > 800) { _rgOwn = {}; _rgOwnAt = t; _rgOwnD = S.data; live().forEach(m => { if (m.clientCode && rgNames(m).length === 1) _rgOwn[clientKey(m.clients)] = m.clientCode; }); }
  return _rgOwn[clientKey(name)] || '';
}
const rgDr = n => /^\s*dr\b/i.test(String(n || ''));
function rgSame(a, b) {
  if (!a || !b) return false; if (clientKey(a) === clientKey(b)) return true;
  const ca = rgCore(a), cb = rgCore(b); if (ca && cb && clientKey(ca) === clientKey(cb)) return true;
  const x = rgTok(ca), y = rgTok(cb); if (x.length < 2 || y.length < 2) return false;
  const oa = rgOwnCode(a), ob = rgOwnCode(b); if (oa && ob && oa !== ob) return false;
  if (rgDr(a) !== rgDr(b) && x.join(' ') !== y.join(' ')) return false;   // "Dr. Rakesh Singh" / "Rakesh Kumar Singh"
  const [s, l] = x.length <= y.length ? [x, y] : [y, x]; if (s.length < l.length && s.every((w, i) => w === l[i])) return true;   // "Vipin Kumar" = "Vipin Kumar Baliyan"
  return x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
}

/* ---------- who your clients are in a matter (his rule, 16.12.2026) ----------
   Everyone on your side of the case whom you appear for is your client. A proprietorship or partnership firm counts as
   its proprietor / partner (M/s Maa Gayatri Enterprises = Anuj Gupta); a company (Pvt. Ltd., LLP) is its own client.
   Party names are read from the matter's Petitioner side / Opposite side; your side is the one where your client's name
   appears. If neither side names him, only the Client field is used (nothing is guessed).
   B-1 = matters where he is your only client; B-2 = matters with more of your clients (each with his client code). */
const RG_DESC = /\s*(?:,|\(|\bs\/o\b|\bd\/o\b|\bw\/o\b|\bson of\b|\bwife of\b|\bdaughter of\b|\bhusband of\b|\baged?\b|\bage about\b|\br\/o\b|\bresident\b|\bresiding\b|\bpresently\b|\bthrough\b|\bthru\b|\bproprietor\b|\bpartner\b|\bdirector\b|\bhaving\s+(?:its|their|his)\b|\bflat\s*no\b|\bregistered office\b|\bmanaging\b|\bpermanent\b|\bvillage\b|\bmohalla\b|\bhouse no\b|\balias\b|\bat present\b|\btitled as\b|@)/i;
const RG_FIRM = /\bm\/s\b|\bmessrs\b|\benterprises?\b|\btraders?\b|\bindustries\b|&\s*co\b|\bagenc(?:y|ies)\b|\bbuilders?\b|\bconstructions?\b|\bfirm\b|\bsons\b|\bstores?\b|\bassociates\b/i;
const RG_CO = /\b(pvt|private\s+limited|limited|ltd|llp|society|trust|rwa|association|foundation|school|hospital)\b\.?/i;
const RG_OFFICIAL = /\b(state|union of india|govt|government|police|s\.?\s?h\.?\s?o|station house|ministry|secretary|commissioner|collector|magistrate|superintendent|authority|nagar nigam|municipal|registrar|tribunal|court|department|inspector|officer|bank|insurance|c\.?b\.?i|enforcement|investigating)\b/i;
const RG_NOTNAME = /\b(application|petition|revision|complaint|appeal|section|versus|hon'?ble|bench|judicature|crime|case|no|u|cr\.?p\.?c|bnss|ipc|bns|district|lucknow|allahabad|police|station)\b/i;
const RG_ROLEW = /\b(petitioners?|applicants?|appellants?|revisionists?|complainants?|plaintiffs?|claimants?|opposite|party|parties|respondents?|accused|defendants?|informant|victim|side|for|op|ops|state|caveator|objector|decree|holder|debtor|guardian)\b/i;
const rgTidy = s => { s = String(s || '').replace(/\s+/g, ' ').replace(/^[\s.,:;–—-]+|[\s,:;–—-]+$|\.{2,}$/g, '').trim(); if (s && s === s.toUpperCase() && /[A-Z]{3}/.test(s) && !/^[A-Z.]{2,5}$/.test(s)) s = s.toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/\bM\/S\b/i, 'M/s'); return s; };
const rgWords = s => String(s || '').split(/\s+/).filter(Boolean);
/* a person's name: letters only, 1 to 6 words, not a heading or an office */
const rgIsName = (s, minWords = 1) => { s = rgTidy(s); const w = rgWords(s); return w.length >= minWords && w.length <= 6 && /^[A-Za-z. '’-]+$/.test(s) && /[A-Za-z]{3}/.test(s) && !RG_OFFICIAL.test(s) && !RG_NOTNAME.test(s) && !/^(anr|ors|others|another|the)\.?$/i.test(s); };
/* "1. Anuj Gupta, Manish Singh, Rakesh Kumar Singh" / "2. M/s Maa Gayatri Enterprises through its proprietor Anuj Gupta, R/o …" → one entry per party */
function rgEntries(text) {
  const out = [];
  String(text || '').replace(/\((?:[^()]*\b(?:arrayed|accused|respondent|petitioner|applicant|opposite party|o\.\s?p)\b[^()]*)\)/gi, ' ')   // "(Arrayed as accused no. 2)"
    .split(/\n|(?:^|(?<!\bno\.?)\s)(?=\(?\d{1,2}[.)]\s)/i).forEach(raw => {
    let s = raw.replace(/^\s*\(?\d{1,2}[.)]\s*/, '').replace(/^\s*titled as\s+/i, '').replace(/\s+/g, ' ').trim(); if (!s) return;
    // "State of U.P. (on the complaint of Vivek Kumar Gupta)": the complainant is a party too
    const oc = s.match(/on the (?:complaint|report|information) of\s+(?:shri|sri|smt\.?|mr\.?)?\s*([A-Za-z][A-Za-z. ]{2,60}?)\s*(?:\)|,|$)/i);
    if (oc && rgIsName(oc[1])) { out.push({ name: rgTidy(s.split(/\(|\bon the\b/i)[0]) }); out.push({ name: rgTidy(oc[1]), note: 'complainant' }); return; }
    const more = (s.match(/&\s*(?:\d+|two|three|four|five|six)?\s*(?:ors|others|anr|another)\.?/i) || [''])[0];
    s = s.replace(/&\s*(?:\d+|two|three|four|five|six)?\s*(?:ors|others|anr|another)\.?/ig, ' ').trim();
    let via = (s.match(/\b(?:through|thru\.?)\s+(?:its\s+|their\s+|the\s+)?(?:sole\s+|managing\s+)?(?:proprietor|proprietress|partner|director|owner|authori[sz]ed\s+(?:signatory|representative))?\s*(?:shri|sri|smt\.?|mr\.?|mrs\.?|dr\.?)?\s*([A-Za-z][A-Za-z.]*(?:\s+[A-Za-z][A-Za-z.]*){0,4})/i) || [])[1] || '';
    via = rgWords(via.split(RG_DESC)[0]).filter((w, i, a) => !(i === a.length - 1 && w.length === 1)).join(' ');
    if (!rgIsName(via)) via = '';
    const parts = s.split(/\s*(?:,|&|\band\b)\s*/i).map(x => x.trim()).filter(Boolean);
    if (parts.length > 1 && parts.every(p => rgIsName(p, 2) || (rgKind(p) === 'official' && /^state\b|union of india/i.test(p))) && parts.some(p => rgIsName(p, 2))) { parts.forEach(p => out.push({ name: rgTidy(p) })); if (more) out[out.length - 1].more = more; return; }
    const name = rgTidy(s.split(RG_DESC)[0]);
    if (name) out.push({ name, via: rgTidy(via), more: more || '' });
  });
  return out;
}
const rgKind = n => RG_CO.test(n) ? 'co' : RG_FIRM.test(n) ? 'firm' : RG_OFFICIAL.test(n) ? 'official' : 'person';
/* which side is yours: the side where your client's name appears */
function rgOurSide(m) {
  const P = typeof partiesOf === 'function' ? partiesOf(m) : { a: m.title || '', b: '' };
  const A = rgEntries(P.a), B = rgEntries(P.b);
  const cl = rgNames(m).concat(typeof aliasesOf === 'function' ? aliasesOf(m.clients) : []);
  const has = L => L.some(e => cl.some(c => rgSame(e.name, c) || (e.via && rgSame(e.via, c))));
  const a = has(A), b = has(B);
  return a && !b ? { s: 'a', L: A, A, B } : b && !a ? { s: 'b', L: B, A, B } : { s: '', L: [], A, B };
}
function rgFirmOwner(firm) {   // the proprietor / partner of a firm, from any matter that names him
  const k = baseKey(String(firm).replace(/\bm\/s\b|\bmessrs\b/i, ''));
  const fo = (S.data?.meta || {}).firmOwner || {}; if (fo[k]) return fo[k];
  for (const m of live()) for (const v of m.vak || []) if (v.via && baseKey(v.name.replace(/\bm\/s\b|\bmessrs\b/i, '')) === k) return v.via;
  for (const m of live()) { const o = rgInBracket(m.clients); if (o && baseKey(rgCore(m.clients).replace(/\bm\/s\b|\bmessrs\b/i, '')) === k) return o; }
  for (const m of live()) { const P = typeof partiesOf === 'function' ? partiesOf(m) : { a: '', b: '' };
    for (const e of rgEntries(P.a + '\n' + P.b + '\n' + (m.clients || ''))) if (e.via && rgKind(e.name) === 'firm' && baseKey(e.name.replace(/\bm\/s\b|\bmessrs\b/i, '')) === k) return e.via; }
  return '';
}
const _rgPpl = new WeakMap();
function rgPeople(m) {
  const sig = [m.clients, m.pet, m.opp, m.title, m.side, JSON.stringify(m.vak || [])].join('|'), memo = _rgPpl.get(m);
  if (memo && memo.sig === sig && memo.at === S.data) return memo.v;
  const out = [], add = n => { n = rgTidy(n); if (!n) return; const k = rgKind(n); if (k === 'official' || (k === 'person' && !rgIsName(n))) return; if (!out.some(x => rgSame(x, n))) out.push(n); };
  if (Array.isArray(m.vak) && m.vak.length) {   // his ticks: exactly the parties the vakalatnama is filed for
    m.vak.forEach(v => { const k = rgKind(v.name); add(k === 'firm' ? (v.via || rgFirmOwner(v.name) || v.name) : k === 'co' ? rgTidy(v.name) : v.name); });
    const lead = rgNames(m)[0] || ''; out.sort((a, b) => rgSame(b, lead) - rgSame(a, lead));   // the client you deal with first
    _rgPpl.set(m, { sig, at: S.data, v: out }); return out;
  }
  const cl = rgNames(m), firstPerson = cl.find(c => rgKind(c) === 'person') || '';
  const viaOf = c => (rgEntries(c)[0] || {}).via || '';
  cl.forEach(c => { const k = rgKind(c); if (k === 'firm') add(viaOf(c) || rgFirmOwner(c) || rgTidy(c.split(RG_DESC)[0])); else add(k === 'co' ? rgTidy(c.split(/\b(?:through|thru)\b/i)[0]) : c.split(RG_DESC)[0]); });
  const side = rgOurSide(m);
  const named = rgNames(String(m.side || '').replace(/[()]/g, ',')).map(rgTidy).filter(n => rgIsName(n, 2) && !RG_ROLEW.test(n));
  for (const e of side.L) {
    const k = rgKind(e.name);
    if (k === 'official') continue;
    if (named.length && !named.concat(cl).some(x => rgSame(x, e.via || e.name) || rgSame(x, e.name))) continue;   // "Accused (Piyush Sarin)": only him, not his co-accused
    if (k === 'firm') { add(e.via || rgFirmOwner(e.name) || firstPerson || e.name); continue; }
    add(e.name);
  }
  // a name written in "Appearing for" (e.g. "(Anuj Gupta)") is your client too
  named.forEach(add);
  _rgPpl.set(m, { sig, at: S.data, v: out });
  return out;
}
/* his instruction 16.12.2026: client files and client codes cover only present pending matters and matters decided /
   closed from 01.01.2025 — old matters are left out */
const RG_FROM = '2025-01-01';
const rgCurrent = m => isOpen(m) || [m.decidedOn, m.closedOn, m.lastDate, ...rgHearDates(m)].some(d => d && d >= RG_FROM);
/* every client of the chambers, person by person, with his matters */
function rgPersons() {
  const P = [];
  for (const m of live()) {
    if (m.forum === 'Advisory' || !rgCurrent(m)) continue;
    rgPeople(m).forEach((n, i) => {
      let p = P.find(x => rgSame(x.name, n)); if (!p) P.push(p = { name: n, ms: [] });
      if (i === 0 && rgNames(m).length === 1 && rgSame(m.clients, n) && !p.fromField) { p.name = clientName(m.clients) || n; p.fromField = true; }
      if (!p.ms.includes(m)) p.ms.push(m);
    });
  }
  // one person found under two names (an "also known as" name, or "John Raza Naqvi" / "John Naqvi") → one entry
  for (let i = 0; i < P.length; i++) for (let j = P.length - 1; j > i; j--) if (rgSame(P[i].name, P[j].name)) { if (P[j].fromField && !P[i].fromField) { P[i].name = P[j].name; P[i].fromField = true; } P[j].ms.forEach(m => { if (!P[i].ms.includes(m)) P[i].ms.push(m); }); P.splice(j, 1); }
  P.forEach(p => p.key = clientKey(p.name));
  return P.sort((a, b) => a.name.localeCompare(b.name));
}
function rgCodeOf(name) {   // a client's code: his own matters first, then the codes given to co-clients
  const cnt = {};
  live().forEach(m => { if (m.clientCode && rgNames(m).length <= 1 && (rgSame(m.clients, name) || rgSame(rgInBracket(m.clients), name) || rgSame(rgTidy(rgCore(rgNames(m)[0] || '').split(RG_DESC)[0]), name))) cnt[m.clientCode] = (cnt[m.clientCode] || 0) + 1; });
  const own = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0]; if (own) return own;
  const pc = (S.data?.meta || {}).pcodes || {}, k = clientKey(name);
  if (pc[k]) return pc[k].code;
  const hit = Object.values(pc).find(x => rgSame(x.name, name)); if (hit) return hit.code;
  const lead = live().find(m => m.clientCode && rgNames(m).length > 1 && rgSame(rgNames(m)[0], name));   // first-named client of a joint matter
  return lead ? lead.clientCode : '';
}
/* one-time clean-up (16.12.2026): the first automatic codes (v1.118, before the 2025 limit and the alias / bracket fix)
   gave duplicates (Fatima @ Pammi, Deepak Mishra(SARFAESI) …), a co-accused you do not appear for (Pradeep), and codes in
   old decided matters. Remove every such code given that day; real co-clients keep theirs. */
function rgTidyCodes() {
  const pc = (S.data.meta || {}).pcodes || {}; if (!Object.keys(pc).length) return 0;
  const P = rgPersons(), bad = [];
  for (const [k, v] of Object.entries(pc)) {
    if (v.on !== '2026-12-16') continue;
    const p = P.find(x => rgSame(x.name, v.name));
    const other = (() => { const keep = S.data.meta.pcodes; S.data.meta.pcodes = {}; const c = p ? rgCodeOf(p.name) : ''; S.data.meta.pcodes = keep; return c; })();   // his own code, from his matters
    if (!p || (other && other !== v.code)) bad.push([k, v, other]);
  }
  const oldUse = live().filter(m => !rgCurrent(m) && Object.values(pc).some(v => v.on === '2026-12-16' && v.code === m.clientCode) && (m.changes || []).some(c => /^Client code /.test(c.text || c.t || '') && String(c.text || c.t || '').includes(m.clientCode)));
  if (!bad.length && !oldUse.length) return 0;
  change(d => {
    const q = Object.assign({}, d.meta.pcodes);
    bad.forEach(([k, v, other]) => { delete q[k]; live().filter(m => m.clientCode === v.code).forEach(m => { logChange(m, 'Client code ' + v.code + ' removed (given by mistake)' + (other ? '; ' + v.name + ' keeps ' + other : '')); m.clientCode = other || ''; touch(m); }); });
    oldUse.forEach(m => { const c = m.clientCode; if (!c) return; Object.keys(q).forEach(k => { if (q[k].code === c) delete q[k]; }); logChange(m, 'Client code ' + c + ' removed (old matter — codes only for pending matters and those decided from 2025)'); m.clientCode = ''; touch(m); });
    d.meta.pcodes = q;
  });
  return bad.length + oldUse.length;
}
/* his instruction 16.12.2026: every client gets a code automatically — co-clients too (e.g. Gaurav Gupta) */
function rgEnsureCodes() {
  if (!S.data || typeof ccNext !== 'function') return 0;
  const skip = S.data.meta?.codeSkip || {};
  const need = rgPersons().filter(p => !rgCodeOf(p.name) && !skip[p.key] && rgKind(p.name) !== 'official' && rgKind(p.name) !== 'firm');   // a firm waits for its proprietor's name
  // a matter without a code takes its lead client's code
  const bare = live().filter(m => !m.clientCode && !(m.letters || []).length && m.forum !== 'Advisory' && rgCurrent(m) && rgPeople(m)[0] && rgCodeOf(rgPeople(m)[0]));
  if (bare.length) change(() => bare.forEach(m => { const c = rgCodeOf(rgPeople(m)[0]); m.clientCode = c; logChange(m, 'Client code ' + c + ' (' + rgPeople(m)[0] + ')'); touch(m); }));
  if (!need.length) return 0;
  change(d => {
    d.meta = d.meta || {}; const pc = Object.assign({}, d.meta.pcodes); let n = ccNext();
    for (const p of need) {
      const code = ccFmt(n++, initialsOf(p.name)); pc[p.key] = { code, name: p.name, on: todayIso() }; d.meta.pcodes = pc;
      for (const m of p.ms) {
        if (!m.clientCode && rgSame(rgPeople(m)[0], p.name) && !(m.letters || []).length) m.clientCode = code;
        logChange(m, 'Client code ' + code + ' given to ' + p.name + (rgPeople(m).length > 1 ? ' (one of the clients in this matter)' : '')); touch(m);
      }
    }
    d.meta['seq:C'] = Math.max(+d.meta['seq:C'] || 0, n - 1);
  });
  return need.length;
}
const rgRole = m => {
  let r = String(m.side || '').trim().replace(/^\(\s*([^()]*)\s*\)$/, '$1').trim(); if (!r) return '';
  if (rgNames(r).every(n => rgIsName(n) && !RG_ROLEW.test(n))) { const sd = rgOurSide(m).s; r = sd === 'b' ? 'Opposite party side' : sd === 'a' ? 'Petitioner / applicant side' : ''; if (!r) return ''; }
  // "Accused (Piyush Sarin)", "First Informant Vivek Gupta" → the role alone; the name is already shown
  rgPeople(m).concat(rgNames(m)).forEach(n => { const e = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); r = r.replace(new RegExp('\\(\\s*' + e + '\\s*\\)|\\b' + e + '\\s*$', 'i'), '').trim(); });
  r = r.replace(/\(\s*\)/g, '').replace(/[\s,–-]+$/, '').replace(/^applicant's$/i, 'Applicant').trim();
  return r ? 'as ' + r : '';
};
/* self: the client whose file this is — his code is in the heading, so it is not repeated (his instruction 16.12.2026) */
function rgAppearing(m, self) {
  const ns = rgPeople(m), role = rgRole(m);
  if (!ns.length) return [m.clients || RG_TE, role].filter(Boolean).join('\n');
  if (self && ns.length === 1 && rgSame(ns[0], self)) return role || ns[0];
  return ns.map((n, i) => (ns.length > 1 ? (i + 1) + '. ' : '') + n + (self && rgSame(n, self) ? '' : ' (' + (rgCodeOf(n) || (ns.length === 1 && m.clientCode) || RG_TE) + ')')).concat(role ? [role] : []).join('\n');
}
const rgHearDates = m => [...new Set((m.hearings || []).filter(h => h && h.date && !/^(Filed|Converted to case)$/.test(h.happened || '')).map(h => h.date))].sort();
const rgProofs = m => (m.proofs || []).filter(p => !p.deleted);
const rgStatus = m => !isOpen(m) ? (m.status === 'Decided' ? 'Decided' + (m.outcome ? ' – ' + m.outcome : '') : m.status || 'Closed') + ((m.decidedOn || m.closedOn) ? ' (' + dmy(m.decidedOn || m.closedOn) + ')' : '') : (m.status || 'Pending');

/* vakalatnama dates: one date, or each date with the parties it was filed for */
function rgVakCell(m) {
  const V = m.vak || [], v = V.filter(x => x.date), nk = V.filter(x => !x.date && x.nk);
  const ds = [...new Set(v.map(x => x.date))].sort();
  const first = [...rgHearDates(m), m.lastDate].filter(Boolean).sort()[0];
  const nkTxt = 'Date not known' + (first ? ' – on record by ' + dmy(first) : '');
  const out = ds.length > 1 || (ds.length && nk.length) ? ds.map(d => dmy(d) + ' – ' + v.filter(x => x.date === d).map(x => x.name).join(', ')) : ds.map(dmy);
  if (nk.length) out.push(nkTxt + (out.length ? ' – ' + nk.map(x => x.name).join(', ') : ''));
  return out.length ? out.join('\n') : m.vakDate ? dmy(m.vakDate) : RG_TE;
}
/* ---------- A. Practice register ---------- */
function rgPractice(onlyYear) {
  const ms = live().filter(m => m.forum !== 'Advisory' && (m.status || '') !== 'Not filed');
  return rgYears().filter(y => !onlyYear || y.n === onlyYear).map(y => {
    const inY = d => d && d >= y.from && d <= y.to;
    const rows = ms.filter(m => rgHearDates(m).some(inY) || inY(m.vakDate) || rgProofs(m).some(p => inY(p.date))).map(m => {
      const ds = rgHearDates(m).filter(inY), pf = rgProofs(m).filter(p => inY(p.date) || (!p.date && inY(m.vakDate)));
      const proof = pf.map(p => (p.kind || 'Certified copy') + (p.date ? ' dt. ' + dmy(p.date) : '') + (p.note ? ' (' + p.note + ')' : ''));
      if (ds.length) proof.push('Order sheet: ' + (ds.length > 4 ? ds.slice(0, 2).map(dmy).join(', ') + ' … ' + dmy(ds[ds.length - 1]) + ' (' + ds.length + ' dates)' : ds.map(dmy).join(', ')));
      return { m, g: rgGroupOf(m), cc: pf.filter(p => /certified/i.test(p.kind || 'Certified copy')).length, cells: [rgCourt(m), rgCase(m), rgParties(m), rgAppearing(m), rgVakCell(m), proof.join('\n') || 'Order sheet ' + RG_TE, rgStatus(m)] };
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
  const P = rgPersons(); let p = P.find(x => x.key === k);
  if (!p) { const gr = clientGroups().find(g => g.key === k); const first = gr ? rgNames(gr.name)[0] || gr.name : ''; p = P.find(x => rgSame(x.name, first)) || P.find(x => gr && rgSame(x.name, gr.name)); }
  if (!p) return null;
  const ord = (a, b) => (isOpen(b) - isOpen(a)) || (rgGroupOf(a) - rgGroupOf(b)) || (a.nextDate || '9999').localeCompare(b.nextDate || '9999');
  const own = p.ms.filter(m => rgPeople(m).length <= 1).sort(ord), common = p.ms.filter(m => rgPeople(m).length > 1).sort(ord);
  const related = common.flatMap(m => rgPeople(m)).filter(n => !rgSame(n, p.name)).reduce((acc, n) => { if (!acc.some(x => rgSame(x, n) || (rgCodeOf(x) && rgCodeOf(x) === rgCodeOf(n)))) acc.push(n); return acc; }, []).map(n => n + ' (' + (rgCodeOf(n) || 'no code') + ')');
  const fee = m => { const ag = num(m.feeAgreed) + (typeof dateFeeTotal === 'function' ? dateFeeTotal(m) : 0), rc = num(m.feeReceived); return ag || rc ? rupees(ag) + ' / ' + rupees(rc) + ' / ' + rupees(typeof feeDue === 'function' ? feeDue(m) : Math.max(0, ag - rc)) : RG_TE; };
  const stage = m => !isOpen(m) ? rgStatus(m) : [m.purpose, (typeof isStayed === 'function' && isStayed(m)) ? 'stayed by High Court' : '', (m.hearings || []).slice(-1)[0]?.happened].filter(Boolean)[0] || (STAGES.find(s => s[0] === stageOf(m)) || [, m.status])[1] || RG_TE;
  const row = m => [rgCourt(m), rgCase(m, true), rgParties(m), rgAppearing(m, p.name), stage(m), 'Last: ' + (m.lastDate || rgHearDates(m).slice(-1)[0] ? dmy(m.lastDate || rgHearDates(m).slice(-1)[0]) : RG_TE), isOpen(m) ? 'Next: ' + (m.nextDate ? dmy(m.nextDate) + (m.purpose ? ' – ' + m.purpose : '') : (typeof isStayed === 'function' && isStayed(m)) ? 'Stayed' : (typeof isUnlisted === 'function' && isUnlisted(m)) ? 'Unlisted' : RG_TE) : '—', fee(m)];
  return { gr: { name: p.name, key: p.key }, code: rgCodeOf(p.name), own: own.map(row), common: common.map(row), related, nOwn: own.length, nCommon: common.length };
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
  const who = C.related.length ? `<p class="rg-sub">Other clients in common matters: ${esc(C.related.join('; '))}</p>` : '';
  const copy = office ? '(office copy)' : '(client copy)';
  return `<h2 class="rg-t">B-1. CLIENT FILE: ${esc(C.gr.name.toUpperCase())} (Client Code: ${esc(C.code || '—')}) ${copy}</h2>${who}${tbl(C.own)}
    ${office ? '<p class="rg-note">The client copy omits the fees column and internal notes.</p>' : ''}
    <h2 class="rg-t">B-2. COMMON MATTERS OF ${esc(C.gr.name.toUpperCase())} WITH OTHER CLIENTS (Client Code: ${esc(C.code || '—')}) ${copy}</h2>${who}${tbl(C.common)}
    <p class="rg-note">B-1: matters where ${esc(C.gr.name)} is the only client. B-2: matters where ${esc(C.gr.name)} is one of several clients; the other clients are shown with their client codes. A firm is shown under its proprietor / partner.</p>`;
}
const RG_CSS = `.rg-lh{text-align:center;margin-bottom:6pt}.rg-lh b{font-size:15pt;letter-spacing:.5pt}.rg-lh div{font-size:9.5pt}
  .rg-t{font-size:11.5pt;margin:12pt 0 4pt}.rg-sub{font-size:9.5pt;margin:0 0 4pt}.rg-note{font-size:8.5pt;font-style:italic;margin:4pt 0 8pt}
  table.rg{width:100%;border-collapse:collapse;font-size:8.5pt}table.rg th,table.rg td{border:.6pt solid #000;padding:2.5pt 3pt;vertical-align:top;text-align:left}
  table.rg th{background:#D9E2F3;font-weight:bold}.rg-y td{background:#1F3864;color:#fff;font-weight:bold}.rg-g td{background:#E7E6E6;font-weight:bold}
  .rg-tot td{font-weight:bold;background:#F2F2F2}.rg-none{font-style:italic;color:#555}.te{color:#C00000}tr{page-break-inside:avoid}`;
function rgPrint(title, html) {
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups for SM Chambers to print');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:0.42in}@media print{.noprint{display:none}}body{font-family:Calibri,Carlito,Arial,sans-serif;color:#000;margin:0}${RG_CSS}</style></head><body><div class="noprint" style="background:#FFF4D6;border:1px solid #E0B040;padding:8px 10px;margin-bottom:10px;font-size:13px">In the print box choose <b>Paper: A4</b> and <b>Layout / Orientation: Landscape</b>. For the exact format, use <b>Word</b> instead.</div>${rgLetterhead()}${html}<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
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
    if (el.tagName === 'H2') kids.push(P(R(el.textContent, { bold: true, size: 23 }), { keepNext: true, pageBreakBefore: el.classList.contains('rg-pb'), spacing: { before: 200, after: 80 } }));
    else if (el.tagName === 'P') kids.push(P(R(el.textContent, { size: 17, italics: el.classList.contains('rg-note') }), { spacing: { after: 80 } }));
    else if (el.tagName === 'TABLE') {
      const ths = [...el.querySelectorAll('thead th')], nc = ths.length, cw = (nc === 8 && ths.some(t => /vakalatnama/i.test(t.textContent)) ? W.A : nc === 9 ? W.B : W.B.slice(0, nc)).slice();
      const tot = 15600, sum = cw.reduce((a, b) => a + b, 0); for (let i = 0; i < cw.length; i++) cw[i] = Math.round(cw[i] * tot / sum);
      const rows = [new D.TableRow({ tableHeader: true, children: ths.map((th, i) => new D.TableCell({ width: { size: cw[i], type: D.WidthType.DXA }, shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: 'D9E2F3' }, margins: { top: 30, bottom: 30, left: 60, right: 60 }, children: [P(runs(th, { bold: true }))] })) })];
      for (const tr of el.querySelectorAll('tbody tr')) {
        const tds = [...tr.children], span = tds.length === 1, cls = tr.className;
        const fill = cls === 'rg-y' ? '1F3864' : cls === 'rg-g' ? 'E7E6E6' : cls === 'rg-tot' ? 'F2F2F2' : undefined;
        rows.push(new D.TableRow({ cantSplit: true, children: tds.map((td, i) => new D.TableCell({ columnSpan: span ? nc : undefined, width: { size: span ? tot : cw[i], type: D.WidthType.DXA }, shading: fill ? { type: D.ShadingType.CLEAR, color: 'auto', fill } : undefined, margins: { top: 30, bottom: 30, left: 60, right: 60 },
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
    <div class="grp" style="gap:8px;margin-top:14px"><span class="lbl">B. Client file (B-1 sole client, B-2 with other clients) — pending matters and those decided from 2025</span>
      ${(() => { const n = live().filter(m => m.forum !== 'Advisory' && rgCurrent(m) && !(m.pet || m.opp)).length; return `<p class="hint" style="margin:0">Co-clients are found from the party names in each matter.${n ? ` <b>${n} matter${n > 1 ? 's have' : ' has'} no party names</b> — read them from the case files:` : ''}</p>`; })()}
      ${typeof sheetReadFolders === 'function' ? `<button class="act" data-rg="read" style="min-height:44px">📂 Read case folders for party names</button>` : ''}
      <label class="search">${I.search}<input type="search" id="rg_q" placeholder="Search client"></label><div id="rg_l" class="pd-list"></div></div>`);
  const gs = rgPersons();
  const draw = q => { const s = (q || '').toLowerCase(); $('#rg_l').innerHTML = gs.filter(g => !s || g.name.toLowerCase().includes(s) || (rgCodeOf(g.name) || '').toLowerCase().includes(s)).slice(0, 40).map(g => { const one = g.ms.filter(m => rgPeople(m).length <= 1).length, two = g.ms.length - one; return `<button class="pd-mrow" data-rg="cl" data-k="${esc(g.key)}"><span>${esc(g.name)}<small>${esc(rgCodeOf(g.name) || 'no code')} · B-1: ${one} · B-2: ${two}</small></span></button>`; }).join('') || '<p class="empty">No client found.</p>'; };
  draw(''); $('#rg_q').oninput = e => draw(e.target.value);
  $('#sheet-root').onclick = async e => {
    const b = e.target.closest('[data-rg]'); if (!b) return; const w = b.dataset.rg;
    if (w === 'cl') return sheetClientFile(b.dataset.k);
    if (w === 'cop') return sheetCop();
    if (w === 'read') return sheetReadFolders();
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
  return `<section class="card"><div class="h2" style="margin-bottom:6px"><h2>Practice register</h2><span class="sub"><button class="linkbtn" data-act="regedit" data-id="${m.id}">${m.vakDate || ps.length || (m.vak || []).length ? 'Edit' : '+ Add'}</button></span></div>
    <div class="kv">${(m.vak || []).length ? `<span>Vakalatnama for</span><b>${esc(vkLine(m.vak, true)).replace(/\n/g, '<br>')}</b>` : `<span>Vakalatnama filed on</span><b>${m.vakDate ? dmy(m.vakDate) : '<i style="color:var(--red-ink);font-weight:600">not entered</i>'}</b>${m.pet || m.opp ? '<span>Filed for</span><b><i style="color:var(--red-ink);font-weight:600">not ticked</i></b>' : ''}`}<span>Certified copies / order sheets</span><b>${ps.length ? ps.map(p => esc((p.kind || 'Certified copy') + (p.date ? ' ' + dmy(p.date) : '') + (p.note ? ' – ' + p.note : ''))).join('<br>') : '<i style="color:var(--muted);font-weight:600">none recorded</i>'}</b></div></section>`;
}
function sheetRegEdit(m) {
  const ps = rgProofs(m).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  openSheet(`<div class="s-head"><div><small>${esc(mref(m))} · ${esc(caseLine(m))}</small><h1>Practice register</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>
    <div class="grp" style="gap:10px">${(m.pet || m.opp) && typeof vkMount === 'function' ? '<div id="rv_vk" class="vk-box"></div>' : `<div class="field"><label for="rv_d">Vakalatnama filed on</label><input class="in" type="date" id="rv_d" value="${esc(m.vakDate || '')}" max="${todayIso()}"></div><p class="hint" style="margin:0">Fill the petitioner and opposite side in Edit to tick the parties the vakalatnama is filed for.</p>`}
    ${ps.length ? `<div class="hist">${ps.map(p => `<div><b>${p.date ? dmy(p.date) : '—'}</b><span>${esc(p.kind || 'Certified copy')}${p.note ? ' – ' + esc(p.note) : ''} <button class="linkbtn" data-rv="${p.id}" style="color:var(--red)">Remove</button></span></div>`).join('')}</div>` : ''}
    <span class="lbl">Add proof of practice</span>
    <div class="two"><div class="field"><label for="rv_k">What</label><select class="in" id="rv_k"><option>Certified copy</option><option>Order sheet</option><option>Copy of order (internet)</option></select></div><div class="field"><label for="rv_pd">Order / copy dated</label><input class="in" type="date" id="rv_pd"></div></div>
    <div class="field"><label for="rv_n">Note <small>(optional)</small></label><input class="in" id="rv_n" placeholder="e.g. order dt. 12.11.2026, copy received 20.11.2026"></div>
    <button class="save" id="rv_s">Save</button></div>`);
  $('#sheet-root').onclick = e => { const b = e.target.closest('[data-rv]'); if (!b) return; change(() => { const p = (m.proofs || []).find(x => x.id === b.dataset.rv); if (p) { p.deleted = true; logChange(m, 'Proof of practice removed: ' + (p.kind || '') + ' ' + dmy(p.date)); } touch(m); }); sheetRegEdit(m); };
  if ($('#rv_vk')) vkMount($('#rv_vk'), m, () => ({ pet: m.pet || '', opp: m.opp || '', clients: m.clients || '' }));
  $('#rv_s').onclick = () => {
    const vkR = $('#rv_vk') ? vkCollect($('#rv_vk')) : null;
    const vd = $('#rv_d') ? $('#rv_d').value : (m.vakDate || ''), pd = $('#rv_pd').value, note = $('#rv_n').value.trim(), kind = $('#rv_k').value;
    change(() => {
      if ($('#rv_d') && (vd || '') !== (m.vakDate || '')) { logChange(m, 'Vakalatnama filed on: ' + (vd ? dmy(vd) : '—')); m.vakDate = vd; }
      if (vkR) { vkApply(m, vkR); if (vkR.bill) { const bn = rgNames(vkR.bill), cn = rgNames(m.clients); if (!(bn.length === cn.length && bn.every(b => cn.some(c => rgSame(b, c))))) { logChange(m, 'Client: ' + (m.clients || '—') + ' → ' + vkR.bill + ' (deal with / bill)'); m.clients = vkR.bill; if (!(m.letters || []).length) m.clientCode = codeOfClient(m.clients, m.id) || ''; } } }
      if (pd || note) { m.proofs = (m.proofs || []).concat([{ id: uid(), kind, date: pd, note }]); logChange(m, 'Proof of practice: ' + kind + (pd ? ' dt. ' + dmy(pd) : '')); }
      touch(m);
    });
    if (vkR) rgEnsureCodes();
    toast('Saved'); closeSheet(); if (typeof render === 'function') render();
  };
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="registers"],[data-act="regedit"],[data-act="clientfile"]'); if (!el) return; e.stopPropagation();
  const a = el.dataset.act;
  if (a === 'registers') sheetRegisters(); else if (a === 'clientfile') sheetClientFile(el.dataset.k); else { const m = find(el.dataset.id); if (m) sheetRegEdit(m); }
}, true);
