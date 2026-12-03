/* SM Chambers — Case brief made from the files in the matter's OneDrive folder (no outside service; everything runs in the app).
   Reads every PDF, Word (.docx), text file and photo / scan in the case folder (and its sub-folders): typed text directly,
   scans and photos with the built-in text reader (English + Hindi). From the text it picks out, by rules:
   kind of each document, dates with what happened, sections and Acts, persons named (S/o, W/o …), police station and
   crime / case numbers, amounts, orders and directions. Then writes, in English:
     • BRIEF   – one page: the case at a glance, key events, latest order, documents on file, next date, points to note
     • DETAILED – particulars, persons, sections, complete chronology, orders & directions, amounts, document by document
   Kept up to date: the text read from each file is remembered in the folder (_SM brief data.json); whenever the matter
   page is opened and files have been added or changed, only those are read and the brief is rebuilt and saved again
   as "Case brief.docx" in the case folder (legal size). The diary's own data (dates, status, calls) is always included.
   It is a reading aid prepared by rules, not legal advice: doubtful readings (scans, handwriting) are marked. */
'use strict';

const BR = { busy: {}, data: {}, say: null };
const BR_CACHE = '_SM brief data.json', BR_DOC = 'Case brief.docx';
const BR_SKIP = /^(_SM brief data\.json|Case brief\.docx|0 Matter details\.txt)$|^Case details /i;
const BR_TEXT_MAX = 80000, BR_PDF_PAGES = 60, BR_OCR_PAGES = 12;
const BR_MON = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };

/* ---------- 1. the files of the case (folder and sub-folders) ---------- */
async function brListAll(folderId, path = '', depth = 0, out = []) {
  const kids = await listChildren(folderId);
  for (const k of kids) {
    if (k.folder) { if (depth < 3) await brListAll(k.id, path + k.name + ' › ', depth + 1, out); continue; }
    if (BR_SKIP.test(k.name)) continue;
    if (!/\.(pdf|docx|txt|jpe?g|png|webp)$/i.test(k.name)) { out.push(Object.assign({}, k, { path: path + k.name, unread: /\.doc$/i.test(k.name) ? 'old Word (.doc) — save as .docx to include' : 'type not readable' })); continue; }
    out.push(Object.assign({}, k, { path: path + k.name }));
  }
  return out;
}
async function brLoadCache(m) {
  try { const r = await g('/me/drive/items/' + m.folderId + ':/' + encodeURIComponent(BR_CACHE) + ':/content'); if (r.ok) return await r.json(); } catch (e) {}
  return { files: {} };
}
async function brPut(m, name, body, type) {
  const r = await g('/me/drive/items/' + m.folderId + ':/' + encodeURIComponent(name) + ':/content?@microsoft.graph.conflictBehavior=replace', { method: 'PUT', headers: { 'Content-Type': type }, body });
  if (!r.ok) throw new Error('OneDrive ' + r.status);
}

/* ---------- 2. reading a file ---------- */
let brOcrW = null;
async function brOcr(canvasOrBlob) {
  if (!brOcrW) {
    if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => no(new Error('text reader not available')); document.head.appendChild(s); });
    const base = new URL('lib/ocr/', location.href).href, opt = { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true };
    try { brOcrW = await Tesseract.createWorker(['eng', 'hin'], 1, opt); } catch (e) { brOcrW = await Tesseract.createWorker('eng', 1, opt); }
    await brOcrW.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1' });
  }
  const r = await brOcrW.recognize(canvasOrBlob);
  return { text: r.data.text || '', conf: r.data.confidence || 0 };
}
async function brImgCanvas(blob) {
  const bmp = await createImageBitmap(blob), sc = Math.min(1, 2600 / Math.max(bmp.width, bmp.height)) * (Math.max(bmp.width, bmp.height) < 1200 ? 1.6 : 1);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
  const x = c.getContext('2d'); x.filter = 'grayscale(1) contrast(1.35)'; x.drawImage(bmp, 0, 0, c.width, c.height); return c;
}
async function brReadFile(it) {
  const r = await g('/me/drive/items/' + it.id + '/content'); if (!r.ok) throw new Error('OneDrive ' + r.status);
  const blob = await r.blob(), out = { text: '', pages: 0, ocr: 0, conf: 0 };
  if (/\.pdf$/i.test(it.name)) {
    const lib = await loadPdfLib(), pdf = await lib.getDocument({ data: await blob.arrayBuffer() }).promise; out.pages = pdf.numPages;
    let ocrDone = 0, confs = [];
    for (let n = 1; n <= Math.min(pdf.numPages, BR_PDF_PAGES); n++) {
      const pg = await pdf.getPage(n);
      let t = (await pg.getTextContent()).items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join('');
      if (t.replace(/\s/g, '').length < 40 && ocrDone < BR_OCR_PAGES) {   // a scanned page: read the picture
        const vp = pg.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        const o = await brOcr(c); t = o.text; confs.push(o.conf); ocrDone++; out.ocr++;
      }
      out.text += '\n[Page ' + n + ']\n' + t;
      if (BR.say) BR.say(it.name + ' · page ' + n + ' of ' + pdf.numPages);
    }
    pdf.destroy(); out.conf = confs.length ? Math.round(confs.reduce((a, b) => a + b, 0) / confs.length) : 0;
  } else if (/\.docx$/i.test(it.name)) {
    const z = await (await loadJSZip()).loadAsync(await blob.arrayBuffer()), x = await z.file('word/document.xml')?.async('string');
    out.text = (x || '').replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
  } else if (/\.txt$/i.test(it.name)) out.text = await blob.text();
  else { const o = await brOcr(await brImgCanvas(blob)); out.text = o.text; out.ocr = 1; out.conf = Math.round(o.conf); out.pages = 1; }
  out.text = out.text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, BR_TEXT_MAX);
  return out;
}

/* ---------- 3. picking out the facts (rules) ---------- */
const BR_KINDS = [
  ['FIR', /\bF\.?\s?I\.?\s?R\b|first information report|प्रथम सूचना/i], ['Charge sheet', /charge[\s-]?sheet|आरोप ?पत्र|final report|section 173|धारा 173/i],
  ['Judgment', /\bjudge?ment\b|निर्णय/i], ['Order sheet / order', /order[\s-]?sheet|\border\b|आदेश/i], ['Bail', /\bbail\b|जमानत/i],
  ['Writ / petition', /\bwrit\b|petition|याचिका/i], ['Complaint', /\bcomplaint\b|परिवाद/i], ['Plaint', /\bplaint\b|वादपत्र/i],
  ['Written statement', /written statement|लिखित कथन/i], ['Counter / reply', /counter[\s-]?affidavit|\breply\b|objection|आपत्ति/i], ['Rejoinder', /rejoinder/i],
  ['Affidavit', /affidavit|शपथ ?पत्र/i], ['Application', /\bapplication\b|प्रार्थना ?पत्र/i], ['Notice / summons', /\bnotice\b|summons?|समन|नोटिस/i],
  ['Statement of witness', /\b161\b|\b164\b|\b180\b|\b183\b|statement|बयान/i], ['Medical / post-mortem', /medical|injury report|post[\s-]?mortem|पोस्टमार्टम|मेडिकल/i],
  ['Deed / agreement', /\bdeed\b|agreement|विलेख|अनुबंध|बैनामा/i], ['Vakalatnama', /vakalat|वकालतनामा/i], ['Bill / receipt', /\bbill\b|receipt|invoice|रसीद/i],
];
function brKind(name, text) {
  const n = name.replace(/\.[a-z]+$/i, ''), head = (text || '').slice(0, 1500);
  for (const [k, re] of BR_KINDS) if (re.test(n)) return k;
  for (const [k, re] of BR_KINDS) if (re.test(head)) return k;
  return 'Other paper';
}
const brIso = (d, mo, y) => { d = +d; mo = +mo; y = +y; if (y < 100) y += y > 50 ? 1900 : 2000; if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 1950 && y <= 2100)) return ''; return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0'); };
const BR_ABBR = /\b(Rs|No|Nos|S\/o|W\/o|D\/o|Shri|Sri|Smt|Km|Mr|Mrs|Ms|Dr|Hon|Ltd|Pvt|Co|vs|Sec|Secs|Art|Cl|Misc|Crl|Cri|Cr|Spl|Addl|Sr|Jr|Div|Govt|Dist|P\.S|u\/s|i\.e|e\.g|viz|etc|A\.G\.A|A\.D\.G\.C|S\.I|S\.H\.O|I\.O)\./gi;
function brSentences(text) {
  // a paragraph / line ends a sentence; inside a line a full stop ends it, but not after Rs., No., Shri., S/o. and the like
  const lines = text.replace(/\[Page \d+\]/g, '\n').split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = [];
  for (const l of lines) l.replace(BR_ABBR, '$1․').split(/(?<=[.!?।])\s+(?=[A-Z0-9"“(ऀ-ॿ])/).forEach(x => { x = x.replace(/․/g, '.').trim(); if (x.length > 12) out.push(x); });
  return out;
}
const brClip = (s, n = 260) => { s = s.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s; };
function brDates(sentences) {
  const out = [];
  const re1 = /\b(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(\d{4}|\d{2})\b/g;
  const re2 = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:day\s+of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[,.]?\s+(\d{4})\b/gi;
  const re3 = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/gi;
  for (const s of sentences) {
    const seen = new Set(), add = iso => { if (iso && !seen.has(iso)) { seen.add(iso); out.push({ date: iso, text: brClip(s) }); } };
    for (const x of s.matchAll(re1)) add(brIso(x[1], x[2], x[3]));
    for (const x of s.matchAll(re2)) add(brIso(x[1], BR_MON[x[2].toLowerCase()], x[3]));
    for (const x of s.matchAll(re3)) add(brIso(x[2], BR_MON[x[1].toLowerCase()], x[3]));
  }
  return out;
}
const BR_ACTS = 'I\\.?\\s?P\\.?\\s?C|B\\.?\\s?N\\.?\\s?S\\.?\\s?S|B\\.?\\s?N\\.?\\s?S|B\\.?\\s?S\\.?\\s?A|Cr\\.?\\s?P\\.?\\s?C|C\\.?\\s?P\\.?\\s?C|N\\.?\\s?I\\.?\\s?Act|Negotiable Instruments Act|Dowry Prohibition Act|D\\.?\\s?P\\.?\\s?Act|Arms Act|N\\.?\\s?D\\.?\\s?P\\.?\\s?S\\.?(?:\\s?Act)?|SC\\/ST(?: \\(PoA\\))? Act|POCSO(?: Act)?|Domestic Violence Act|D\\.?\\s?V\\.?\\s?Act|Hindu Marriage Act|H\\.?\\s?M\\.?\\s?Act|Evidence Act|Specific Relief Act|Transfer of Property Act|Constitution(?: of India)?|IT Act|Information Technology Act|Gangsters? Act|Motor Vehicles Act|M\\.?\\s?V\\.?\\s?Act|Prevention of Corruption Act|भा\\.?\\s?द\\.?\\s?सं\\.?|भा\\.?\\s?न्या\\.?\\s?सं\\.?|दं\\.?\\s?प्र\\.?\\s?सं\\.?';
function brSections(text) {
  const t = text.replace(/\s+/g, ' '), out = new Map();
  const re = new RegExp('(?:u\\/s\\.?|under\\s+sections?|sections?|secs?\\.?|धारा(?:ओं)?)\\s*([0-9][0-9A-Za-z()\\/,&\\s\\-]{0,70}?)\\s*(?:of\\s+(?:the\\s+)?)?(' + BR_ACTS + ')', 'gi');
  for (const x of t.matchAll(re)) {
    const act = x[2].replace(/\s+/g, ' ').replace(/\.(?=\S)/g, '.').trim(), secs = x[1].replace(/\s+/g, ' ').replace(/\band\b/gi, ',').replace(/[,\s]+$/, '').trim();
    const key = act.replace(/[.\s]/g, '').toUpperCase(); if (!out.has(key)) out.set(key, { act, secs: new Set() });
    secs.split(/\s*,\s*|\s*\/\s*(?=\d)|\s*&\s*/).filter(z => /^\d/.test(z)).forEach(z => out.get(key).secs.add(z.trim()));
  }
  return [...out.values()].map(v => ({ act: v.act, secs: [...v.secs].sort((a, b) => parseInt(a) - parseInt(b)) })).filter(v => v.secs.length);
}
function brPersons(text) {
  const t = text.replace(/\s+/g, ' '), out = new Map();
  const re = /\b((?:Smt\.?|Shri|Sri|Km\.?|Kumari|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)?\s?[A-Z][a-z]+(?:\s[A-Z][a-z]+){0,3})\s*,?\s*((?:S|W|D)\s?\/\s?o|son of|wife of|daughter of)\s+(?:late\s+|Shri\s+|Sri\s+|Mr\.?\s+)?([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,3})/g;
  for (const x of t.matchAll(re)) {
    const n = x[1].trim().replace(/\s+/g, ' '), rel = /w|wife/i.test(x[2]) ? 'W/o' : /d|daughter/i.test(x[2]) ? 'D/o' : 'S/o';
    if (n.split(' ').length < 2 && !/^(Smt|Shri|Sri)/.test(n)) continue;
    const k = n.toLowerCase(); if (!out.has(k)) out.set(k, n + ' ' + rel + ' ' + x[3].trim());
  }
  return [...out.values()].slice(0, 60);
}
function brNumbers(text) {
  const t = text.replace(/\s+/g, ' '), got = (re, f) => [...new Set([...t.matchAll(re)].map(f))];
  return {
    crime: got(/(?:case\s+crime\s+no\.?|crime\s+no\.?|F\.?I\.?R\.?\s+no\.?|मु\.?\s?अ\.?\s?सं\.?|अपराध\s+संख्या)\s*[:\-]?\s*([0-9]{1,5}\s?\/\s?[0-9]{2,4})/gi, x => x[1].replace(/\s/g, '')).slice(0, 8),
    ps: got(/(?:P\.?\s?S\.?|police\s+station|थाना)\s*[:\-]?\s*([A-Zऀ-ॿ][A-Za-zऀ-ॿ]+(?:\s[A-Zऀ-ॿ][A-Za-zऀ-ॿ]+)?)/g, x => x[1].trim()).filter(x => !/^(and|the|of|district|no)$/i.test(x)).slice(0, 6),
    cases: got(/\b((?:Case|Complaint|Criminal|Civil|Misc\.?|Writ|Bail|Appeal|Revision|Suit|O\.?S\.?|Application)\s+(?:Case\s+)?No\.?\s*[:\-]?\s*[0-9]{1,6}\s?(?:\/|of)\s?[0-9]{2,4})/gi, x => x[1].replace(/\s+/g, ' ')).slice(0, 12),
    amounts: got(/(?:₹|Rs\.?|INR|रु\.?|रुपये)\s?([0-9][0-9,]*(?:\.\d{1,2})?)(?:\s?\/-)?/gi, x => x[1]).filter(a => +a.replace(/,/g, '') >= 100).slice(0, 20),
  };
}
const BR_ORDER = /\b(is|are|stands?)\s+(hereby\s+)?(directed|ordered|allowed|rejected|dismissed|granted|disposed|stayed|quashed|summoned|released|convicted|acquitted|admitted|issued)\b|\blist(ed)?\s+(this\s+case\s+)?on\b|\bput\s+up\s+on\b|\bissue\s+notice\b|\bcognizance\b|\bcharges?\s+(are\s+)?framed\b|\bno\s+coercive\b|\binterim\s+(order|protection|relief)\b|\bnext\s+date\b|\bfixed\s+for\b|\bआदेश\s+(दिया|किया)|\bनियत\b|\bपेश\s+हो/i;
function brAnalyse(it, rd) {
  const sents = brSentences(rd.text);
  return {
    kind: brKind(it.name, rd.text), dates: brDates(sents).slice(0, 80), sections: brSections(rd.text), persons: brPersons(rd.text),
    nums: brNumbers(rd.text), orders: sents.filter(s => BR_ORDER.test(s)).map(s => brClip(s, 320)).slice(0, 25),
    opening: brClip(sents.slice(0, 6).join(' '), 700),
  };
}

/* ---------- 4. keeping the brief current ---------- */
async function brUpdate(m, opts = {}) {
  if (!m.folderId) throw new Error('This matter has no case folder in OneDrive yet');
  if (BR.busy[m.id]) return BR.busy[m.id];
  const run = (async () => {
    const say = BR.say = opts.say || null;
    say && say('Looking at the case folder…');
    const [files, cache] = await Promise.all([brListAll(m.folderId), brLoadCache(m)]);
    const keep = {}, todo = [];
    for (const it of files) {
      const c = cache.files[it.id];
      if (it.unread) { keep[it.id] = { name: it.name, path: it.path, mod: it.lastModifiedDateTime, unread: it.unread }; continue; }
      if (c && c.mod === it.lastModifiedDateTime && !c.err) keep[it.id] = c; else todo.push(it);
    }
    const gone = Object.keys(cache.files).filter(id => !files.some(f => f.id === id)).length;
    let i = 0;
    for (const it of todo) {
      i++; say && say('Reading ' + i + ' of ' + todo.length + ': ' + it.name);
      try { const rd = await brReadFile(it); keep[it.id] = Object.assign({ name: it.name, path: it.path, mod: it.lastModifiedDateTime, size: it.size, pages: rd.pages, ocr: rd.ocr, conf: rd.conf, read: todayIso() }, brAnalyse(it, rd)); }
      catch (e) { keep[it.id] = { name: it.name, path: it.path, mod: it.lastModifiedDateTime, err: e.message || 'could not read' }; }
    }
    const data = { files: keep, built: new Date().toISOString(), count: Object.keys(keep).length };
    BR.data[m.id] = data;
    if (todo.length || gone || opts.force || !cache.built) {
      say && say('Saving the brief in the case folder…');
      try { await brPut(m, BR_CACHE, JSON.stringify(data), 'application/json'); } catch (e) {}
      try { const blob = await brDocx(m, data); await brPut(m, BR_DOC, blob, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); } catch (e) {}
      if (todo.length || gone || !m.briefOn) change(() => { m.briefOn = todayIso(); logChange(m, 'Case brief updated' + (todo.length ? ' – ' + todo.length + ' file' + (todo.length > 1 ? 's' : '') + ' read' : '') + (gone ? ', ' + gone + ' removed' : '')); touch(m); });
    }
    BR.say = null;
    return { data, fresh: todo.length, gone };
  })();
  BR.busy[m.id] = run;
  try { return await run; } finally { delete BR.busy[m.id]; }
}

/* ---------- 5. writing the brief ---------- */
function brCompose(m, data) {
  const docs = Object.values(data.files).filter(f => !f.unread && !f.err).sort((a, b) => (a.dates[0]?.date || '9999').localeCompare(b.dates[0]?.date || '9999') || a.name.localeCompare(b.name));
  const bad = Object.values(data.files).filter(f => f.unread || f.err);
  const secMap = new Map(); docs.forEach(d => d.sections.forEach(s => { const k = s.act.replace(/[.\s]/g, '').toUpperCase(); if (!secMap.has(k)) secMap.set(k, { act: s.act, secs: new Set() }); s.secs.forEach(x => secMap.get(k).secs.add(x)); }));
  if (m.sections && !secMap.size) secMap.set('DIARY', { act: '(as in the diary)', secs: new Set([m.sections]) });
  const sections = [...secMap.values()].map(v => [...v.secs].sort((a, b) => parseInt(a) - parseInt(b)).join(', ') + ' ' + v.act);
  const persons = [...new Set(docs.flatMap(d => d.persons))];
  const nums = { crime: [...new Set(docs.flatMap(d => d.nums.crime))], ps: [...new Set(docs.flatMap(d => d.nums.ps))], cases: [...new Set(docs.flatMap(d => d.nums.cases))], amounts: [...new Set(docs.flatMap(d => d.nums.amounts))] };
  const today = todayIso();
  const chron = [];
  docs.forEach(d => d.dates.forEach(x => chron.push({ date: x.date, text: x.text, src: d.name, kind: d.kind })));
  (m.hearings || []).forEach(h => h.date && chron.push({ date: h.date, text: [h.happened, h.next ? 'next date ' + dmy(h.next) : '', h.purpose ? 'for ' + h.purpose : '', h.note].filter(Boolean).join(' · '), src: 'Diary', kind: 'Hearing' }));
  chron.sort((a, b) => a.date.localeCompare(b.date) || (a.src === 'Diary' ? 1 : -1));
  const seen = new Set(), chronU = chron.filter(c => { const k = c.date + '|' + c.text.slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; });
  const keyKinds = /FIR|Charge|Judgment|Order|Bail|Complaint|Plaint|Writ|Written|Counter|Notice/;
  const key = chronU.filter(c => c.date <= today && (c.src === 'Diary' || keyKinds.test(c.kind))).slice(-14);
  const ordersDocs = docs.filter(d => d.orders.length && /Order|Judgment|Bail|Notice/.test(d.kind)).sort((a, b) => (b.dates.map(x => x.date).filter(x => x <= today).sort().pop() || '').localeCompare(a.dates.map(x => x.date).filter(x => x <= today).sort().pop() || ''));
  const latestOrder = ordersDocs[0] ? { src: ordersDocs[0].name, text: ordersDocs[0].orders.slice(-2).join(' ') } : null;
  const kinds = {}; docs.forEach(d => { kinds[d.kind] = (kinds[d.kind] || 0) + 1; });
  const has = k => docs.some(d => d.kind === k);
  const notes = [];
  const crim = (m.nature || '') === 'Criminal';
  if (crim && (typeof crimKindOf !== 'function' || crimKindOf(m) !== 'Complaint') && !has('FIR')) notes.push('No FIR copy found in the case folder.');
  if (crim && !has('Charge sheet') && /trial|sessions|criminal case|ACJM|CJM|magistrate/i.test((m.court || '') + ' ' + (m.type || ''))) notes.push('No charge sheet found in the case folder.');
  if (!has('Order sheet / order') && !has('Judgment')) notes.push('No order or order sheet found in the case folder.');
  if (isOpen(m) && !m.nextDate) notes.push(typeof isStayed === 'function' && isStayed(m) ? 'Proceedings stayed by the High Court — no next date.' : 'No next date recorded.');
  if (!isOpen(m) && typeof furtherOf === 'function' && !furtherOf(m)) notes.push('Matter decided: further action not yet entered.');
  const lowOcr = docs.filter(d => d.ocr && d.conf && d.conf < 60);
  if (lowOcr.length) notes.push(lowOcr.length + ' scanned / photographed paper' + (lowOcr.length > 1 ? 's were' : ' was') + ' hard to read (' + lowOcr.map(d => d.name).slice(0, 4).join('; ') + ') — check those against the originals.');
  if (bad.length) notes.push(bad.length + ' file' + (bad.length > 1 ? 's' : '') + ' could not be read (listed at the end).');
  const parties = typeof partiesOf === 'function' ? partiesOf(m) : { a: m.title, b: '' };
  const about = [
    (m.type || 'Matter') + (m.caseNo ? ' No. ' + m.caseNo : '') + (m.court ? ' before ' + (typeof courtFull === 'function' ? courtFull(m) : m.court) : '') + '.',
    (parties.b ? (parties.a.split('\n')[0] + ' v. ' + parties.b.split('\n')[0]) : (m.title || '')) + (m.side ? '; we appear for the ' + m.side.toLowerCase() : '') + (m.clients ? ' (client: ' + m.clients + ')' : '') + '.',
    sections.length ? 'Sections: ' + sections.join('; ') + '.' : '',
    nums.crime.length || m.crimeNo ? 'Crime / FIR no. ' + [...new Set([m.crimeNo, ...nums.crime].filter(Boolean))].join(', ') + (m.ps || nums.ps[0] ? ', P.S. ' + (m.ps || nums.ps[0]) : '') + '.' : '',
    'Status: ' + (m.status || 'Pending') + (m.status === 'Decided' && m.outcome ? ' – ' + m.outcome : '') + (m.decidedOn ? ' on ' + dmy(m.decidedOn) : '') + '.',
  ].filter(Boolean).join(' ');
  return { docs, bad, sections, persons, nums, chron: chronU, key, latestOrder, kinds, notes, about };
}

function brBriefHtml(m, data) {
  const c = brCompose(m, data), nd = m.nextDate ? DOWL[parseIso(m.nextDate).getDay()].slice(0, 3) + ', ' + dmy(m.nextDate) + (m.purpose ? ' – ' + m.purpose : '') : '';
  return `<section class="cf-sec"><h3>The case at a glance</h3><p class="cf-text">${esc(c.about)}</p></section>
    ${nd || isOpen(m) ? `<section class="cf-sec"><h3>Next date</h3><p class="cf-text"><b>${esc(nd || (typeof isStayed === 'function' && isStayed(m) ? 'Stayed by High Court' : 'Not fixed'))}</b></p></section>` : ''}
    <section class="cf-sec"><h3>Key events</h3>${c.key.length ? `<div class="cf-tw"><table class="cf-t"><tbody>${c.key.map(k => `<tr><td style="white-space:nowrap"><b>${dmy(k.date)}</b></td><td>${esc(k.text)}<br><small style="color:var(--muted)">${esc(k.src === 'Diary' ? 'Diary' : k.kind + ' – ' + k.src)}</small></td></tr>`).join('')}</tbody></table></div>` : '<p class="hint" style="margin:0">No dated events found yet.</p>'}</section>
    ${c.latestOrder ? `<section class="cf-sec"><h3>Latest order found</h3><p class="cf-text">${esc(c.latestOrder.text)}<br><small style="color:var(--muted)">${esc(c.latestOrder.src)}</small></p></section>` : ''}
    <section class="cf-sec"><h3>Papers on file (${c.docs.length})</h3><p class="cf-text">${Object.entries(c.kinds).map(([k, n]) => esc(k) + (n > 1 ? ' ×' + n : '')).join(' · ') || 'None read yet.'}</p></section>
    ${c.notes.length ? `<section class="cf-sec"><h3>Points to note</h3><ul class="br-ul">${c.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></section>` : ''}`;
}
function brDetailHtml(m, data) {
  const c = brCompose(m, data);
  const list = (arr, empty) => arr.length ? `<ul class="br-ul">${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="hint" style="margin:0">${empty}</p>`;
  return `${typeof cfHtml === 'function' ? cfHtml(m).replace(/<section class="cf-sec"><h3>All dates[\s\S]*$/, '') : ''}
    <section class="cf-sec"><h3>Sections and Acts found in the papers</h3>${list(c.sections, 'None found.')}</section>
    <section class="cf-sec"><h3>Persons named in the papers (${c.persons.length})</h3>${list(c.persons, 'None found with parentage (S/o, W/o, D/o).')}</section>
    <section class="cf-sec"><h3>Numbers found</h3>${list([c.nums.crime.length ? 'Crime / FIR no.: ' + c.nums.crime.join(', ') : '', c.nums.ps.length ? 'Police station: ' + c.nums.ps.join(', ') : '', c.nums.cases.length ? 'Case numbers: ' + c.nums.cases.join('; ') : '', c.nums.amounts.length ? 'Amounts (₹): ' + c.nums.amounts.join(', ') : ''].filter(Boolean), 'None found.')}</section>
    <section class="cf-sec"><h3>Complete chronology (${c.chron.length})</h3>${c.chron.length ? `<div class="cf-tw"><table class="cf-t"><thead><tr><th>Date</th><th>What</th><th>Source</th></tr></thead><tbody>${c.chron.map(k => `<tr><td style="white-space:nowrap">${dmy(k.date)}</td><td>${esc(k.text)}</td><td>${esc(k.src === 'Diary' ? 'Diary' : k.kind + ' – ' + k.src)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint" style="margin:0">None.</p>'}</section>
    <section class="cf-sec"><h3>Orders and directions found</h3>${c.docs.filter(d => d.orders.length).map(d => `<p class="cf-text" style="margin:6px 0 2px"><b>${esc(d.name)}</b> <small>(${esc(d.kind)})</small></p>${list(d.orders, '')}`).join('') || '<p class="hint" style="margin:0">None found.</p>'}</section>
    <section class="cf-sec"><h3>Document by document (${c.docs.length})</h3>${c.docs.map((d, i) => `<div class="br-doc"><b>${i + 1}. ${esc(d.name)}</b> <small>${esc(d.kind)}${d.pages ? ' · ' + d.pages + ' page' + (d.pages > 1 ? 's' : '') : ''}${d.ocr ? ' · read from scan' + (d.conf ? ' (' + d.conf + '% clear)' : '') : ''}${d.path !== d.name ? ' · ' + esc(d.path) : ''}</small>
      ${d.dates.length ? `<div class="br-meta">Dates: ${[...new Set(d.dates.map(x => dmy(x.date)))].slice(0, 12).join(', ')}</div>` : ''}${d.sections.length ? `<div class="br-meta">Sections: ${esc(d.sections.map(s => s.secs.join(', ') + ' ' + s.act).join('; '))}</div>` : ''}
      <p class="cf-text br-open">${esc(d.opening || '(no readable text)')}</p></div>`).join('') || '<p class="hint" style="margin:0">No papers read yet.</p>'}</section>
    ${c.bad.length ? `<section class="cf-sec"><h3>Files not read (${c.bad.length})</h3>${list(c.bad.map(b => b.path + ' – ' + (b.unread || b.err)), '')}</section>` : ''}`;
}

/* ---------- 6. the screen ---------- */
async function sheetBrief(m, tab) {
  const head = (busyMsg) => `<div class="s-head"><div><small>${esc(mref(m))} · Case brief from the papers</small><h1>${esc(m.title || m.clients)}</h1></div><button class="x" data-act="close" aria-label="Close">${I.x}</button></div>${busyMsg ? `<div class="br-busy"><span class="spin"></span><span id="br_say">${esc(busyMsg)}</span></div>` : ''}`;
  if (!m.folderId) return openSheet(head() + '<p class="hint">This matter has no case folder in OneDrive yet. Link or create its folder first; the brief is made from the papers in it.</p>');
  let data = BR.data[m.id];
  if (!data) {
    openSheet(head('Getting ready…') + '<p class="hint">The first time, every paper in the folder is read — scanned papers take a little longer. Later, only new or changed papers are read.</p>');
    try { const r = await brUpdate(m, { say: t => { const e = $('#br_say'); if (e) e.textContent = t; } }); data = r.data; }
    catch (e) { return openSheet(head() + `<p class="hint" style="color:var(--red-ink)">Could not read the folder: ${esc(e.message)}</p>`); }
    if (!$('#br_say')) return;   // closed meanwhile
  }
  const t = tab || 'brief';
  openSheet(head() + `<div class="seg br-tabs"><button class="${t === 'brief' ? 'on' : ''}" data-br="brief">Brief</button><button class="${t === 'detail' ? 'on' : ''}" data-br="detail">Detailed</button></div>
    <div class="two cf-btns"><button class="act primary" id="br_dl" style="min-height:48px">⤓ Download (Word)</button><button class="act blue" id="br_pr" style="min-height:48px">🖨 Print / PDF</button></div>
    <div class="cf-body">${t === 'brief' ? brBriefHtml(m, data) : brDetailHtml(m, data)}</div>
    <p class="hint" style="margin:10px 0 0">Prepared by the app from ${data.count} file${data.count === 1 ? '' : 's'} in the case folder${m.briefOn ? ', last updated ' + dmy(m.briefOn) : ''}. Updated by itself whenever papers are added. A reading aid made by rules — check important points against the papers.</p>
    <button type="button" class="linkbtn" id="br_re">Read all papers again</button>`);
  $$br('[data-br]').forEach(b => b.onclick = () => sheetBrief(m, b.dataset.br));
  $('#br_pr').onclick = () => brPrint(m, data);
  $('#br_dl').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Making…'; try { const blob = await brDocx(m, data); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = cleanName('Case brief ' + mref(m).replace(/\//g, '-') + ' ' + (m.title || '').slice(0, 50) + ' ' + dmy(todayIso())) + '.docx'; document.body.appendChild(a); a.click(); a.remove(); toast('Downloaded · the brief is also kept in the case folder', 3500); } catch (err) { toast('Could not make the Word file: ' + err.message, 5000); } b.disabled = false; b.textContent = '⤓ Download (Word)'; };
  $('#br_re').onclick = async () => { delete BR.data[m.id]; try { const c = await brLoadCache(m); c.files = {}; await brPut(m, BR_CACHE, JSON.stringify(c), 'application/json'); } catch (e) {} sheetBrief(m, t); };
}
const $$br = s => Array.from(document.querySelectorAll(s));

function brPrint(m, data) {
  const css = `@page{size:8.5in 14in;margin:0.7in 0.75in}body{font-family:'Times New Roman',serif;font-size:12pt;color:#000;margin:0}
    .lh{text-align:center;border-bottom:1.5pt solid #000;padding-bottom:6pt;margin-bottom:10pt}.lh b{font-size:17pt}.lh div{font-size:9.5pt}
    h1{font-size:14pt;text-align:center;margin:6pt 0 2pt;text-transform:uppercase}h2{font-size:12pt;text-align:center;margin:0 0 10pt;font-weight:normal}
    h3{font-size:12pt;margin:12pt 0 4pt;border-bottom:.75pt solid #000;text-transform:uppercase}.pb{page-break-before:always}
    dl{display:grid;grid-template-columns:2.1in 1fr;gap:2pt 10pt;margin:0}dt{font-weight:bold}dd{margin:0}small{color:#333}
    table{width:100%;border-collapse:collapse;font-size:10.5pt}th,td{border:.75pt solid #000;padding:3pt 4pt;vertical-align:top;text-align:left}th{background:#eee}tr{page-break-inside:avoid}
    .br-doc{margin:6pt 0;page-break-inside:avoid}.br-meta{font-size:10.5pt}.hint{font-style:italic}.ft{margin-top:14pt;font-size:9pt;text-align:right}`;
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups for SM Chambers to print');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Case brief – ${esc(m.title || m.clients)}</title><style>${css}</style></head><body>
    <div class="lh"><b>SAURABH MISRA &amp; ASSOCIATES</b><div>CHAMBERS OF SAURABH MISRA, ADVOCATE</div></div>
    <h1>Case brief</h1><h2>${esc(m.title || m.clients)} · ${esc(mref(m))}</h2>${brBriefHtml(m, data)}
    <h1 class="pb">Case brief – detailed</h1><h2>${esc(m.title || m.clients)}</h2>${brDetailHtml(m, data)}
    <div class="ft">Prepared from ${data.count} file(s) in the case folder · as on ${dmy(todayIso())}</div>
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`);
  w.document.close();
}

/* Word file: the same Brief + Detailed, from the HTML sections (legal size, Times New Roman, letterhead) */
async function brDocx(m, data) {
  const D = window.docx; if (!D) throw new Error('Word library still loading, try again');
  const F = 'Times New Roman', R = (t, o = {}) => new D.TextRun({ text: String(t), font: F, size: 22, ...o });
  const P = (kids, o = {}) => new D.Paragraph({ children: Array.isArray(kids) ? kids : [kids], ...o });
  const brd = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' }, borders = { top: brd, bottom: brd, left: brd, right: brd, insideHorizontal: brd, insideVertical: brd };
  const cellP = (t, b, w) => new D.TableCell({ width: w ? { size: w, type: D.WidthType.PERCENTAGE } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 }, children: String(t || '').split('\n').map(x => P(R(x, { bold: !!b, size: 20 }))) });
  const box = document.createElement('div'), dec = document.createElement('textarea');
  const txt = el => { dec.innerHTML = el.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p|li)>/gi, '\n').replace(/<[^>]+>/g, ''); return dec.value.replace(/\n{2,}/g, '\n').trim(); };
  const conv = (html, out) => {
    box.innerHTML = html;
    for (const sec of box.querySelectorAll('.cf-sec')) {
      if (sec.children.length < 2) continue;   // a heading with nothing under it
      const h = sec.querySelector('h3'); if (h) out.push(P(R(h.textContent.toUpperCase(), { bold: true }), { spacing: { before: 200, after: 80 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: '000000', space: 2 } } }));
      for (const el of sec.children) {
        if (el.tagName === 'H3') continue;
        if (el.tagName === 'DL') { const dts = el.querySelectorAll('dt'); if (dts.length) out.push(new D.Table({ width: { size: 9720, type: D.WidthType.DXA }, columnWidths: [3100, 6620], layout: D.TableLayoutType.FIXED, borders: { top: { style: D.BorderStyle.NONE }, bottom: { style: D.BorderStyle.NONE }, left: { style: D.BorderStyle.NONE }, right: { style: D.BorderStyle.NONE }, insideHorizontal: { style: D.BorderStyle.NONE }, insideVertical: { style: D.BorderStyle.NONE } }, rows: [...dts].map(dt => new D.TableRow({ children: [cellP(dt.textContent, true, 32), cellP(txt(dt.nextElementSibling), false, 68)] })) })); }
        else if (el.querySelector && el.querySelector('table')) { const tb = el.querySelector('table'); const rows = [...tb.querySelectorAll('tr')]; const nc = rows[0].children.length, cw = ({ 2: [1650, 8070], 3: [1450, 5350, 2920] }[nc]); if (rows.length) out.push(new D.Table({ width: { size: 9720, type: D.WidthType.DXA }, columnWidths: cw, layout: cw ? D.TableLayoutType.FIXED : undefined, borders, rows: rows.map(tr => new D.TableRow({ cantSplit: true, children: [...tr.children].map((td, i, a) => cellP(txt(td), td.tagName === 'TH', ({ 2: [17, 83], 3: [15, 55, 30] }[a.length] || [])[i] && null)) })) })); }
        else if (el.tagName === 'UL') el.querySelectorAll('li').forEach(li => out.push(P(R(li.textContent), { bullet: { level: 0 } })));
        else if (el.classList && el.classList.contains('br-doc')) { [...el.children].forEach((x, i) => out.push(P(R(txt(x), { bold: i === 0, size: i === 0 ? 22 : 20 }), { spacing: { after: 40 } }))); out.push(P(R(''))); }
        else txt(el).split('\n').forEach(t => out.push(P(R(t))));
      }
    }
  };
  const kids = [...(typeof letterhead === 'function' ? letterhead(D) : []), P(R('CASE BRIEF', { bold: true, size: 26 }), { alignment: D.AlignmentType.CENTER, spacing: { before: 120, after: 40 } }), P(R((m.title || m.clients) + '  ·  ' + mref(m)), { alignment: D.AlignmentType.CENTER, spacing: { after: 120 } })];
  conv(brBriefHtml(m, data), kids);
  kids.push(P(R('CASE BRIEF – DETAILED', { bold: true, size: 26 }), { alignment: D.AlignmentType.CENTER, pageBreakBefore: true, spacing: { after: 120 } }));
  conv(brDetailHtml(m, data), kids);
  kids.push(P(R('Prepared by SM Chambers from ' + data.count + ' file(s) in the case folder, as on ' + dmy(todayIso()) + '. A reading aid made by rules: verify important points against the papers.', { italics: true, size: 18 }), { spacing: { before: 240 } }));
  const doc = new D.Document({ creator: 'Saurabh Misra', styles: { default: { document: { run: { font: F, size: 22 } } } },
    sections: [{ properties: { page: typeof pageFor === 'function' ? pageFor('Legal', 'Legal', { top: 1080, bottom: 1080, left: 1440, right: 1080 }) : {} }, children: kids }] });
  return D.Packer.toBlob(doc);
}

/* ---------- 7. the button, and keeping it current by itself ---------- */
const brBtn = m => `<button class="act br-big" data-act="brief" data-id="${m.id}">📑 Case brief from the papers <small>${m.briefOn ? 'updated ' + dmy(m.briefOn) + ' · brief & detailed' : 'read the files · brief & detailed'}</small></button>`;
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="brief"]'); if (!el) return;
  e.stopPropagation(); const m = find(el.dataset.id); if (m) sheetBrief(m);
}, true);
/* opening a matter page: if papers were added or changed since the last brief, read just those and save the brief again */
let brLastAuto = {};
function brAutoCheck() {
  if (S.tab !== 'matter' || !S.mid || !navigator.onLine) return;
  const m = find(S.mid); if (!m || !m.folderId || !m.briefOn || BR.busy[m.id]) return;   // once a brief has been made, it keeps itself current
  if (Date.now() - (brLastAuto[m.id] || 0) < 5 * 60e3) return; brLastAuto[m.id] = Date.now();
  setTimeout(async () => { try { const r = await brUpdate(m, {}); if (r.fresh || r.gone) toast('Case brief updated – ' + (r.fresh ? r.fresh + ' new / changed paper' + (r.fresh > 1 ? 's' : '') + ' read' : 'papers removed'), 4000); } catch (e) {} }, 2500);
}
document.addEventListener('click', e => { if (e.target.closest('[data-act="open"],[data-act="back"],[data-act="tabback"]')) setTimeout(brAutoCheck, 400); }, false);
window.addEventListener('popstate', () => setTimeout(brAutoCheck, 400));
if (typeof openMatter === 'function') { const _om = openMatter; window.openMatter = openMatter = function () { const r = _om.apply(this, arguments); setTimeout(brAutoCheck, 400); return r; }; }
