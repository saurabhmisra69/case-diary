/* SM Chambers — court holidays on the calendar.
   Two sets: the High Court (Lucknow Bench) and the district courts (Lucknow).
   OFFICIAL entries come from the courts' own calendars and notices; PROVISIONAL entries (until the court publishes its
   calendar for that year) come from the U.P. Government's list of public holidays.
   Where they show: the Calendar (shaded day with the name), the next-date sheet (warning if the date chosen is a holiday
   of that matter's court), and Tomorrow's board (skips a day that is a holiday for both).
   UPDATING: when the High Court publishes the official 2027 calendars (High Court; subordinate courts) and the District
   Judge, Lucknow issues the local holidays, replace the 2027 entries below and set status to 'official'.
   Sources are noted with each year. */
'use strict';

const HOLIDAYS = {
  2026: {
    status: { hc: 'official', dc: 'partial' },
    src: { hc: 'Allahabad High Court Calendar 2026; Registrar General notice 22.08.2026', dc: 'District Judge, Lucknow – Administrative Order No. 391/2025; U.P. Govt public holidays' },
    secondSaturday: { hc: true },
    hc: [
      ['2026-01-01', '2026-01-02', 'New Year'], ['2026-01-14', '', 'Makar Sankranti'], ['2026-01-23', '', 'Basant Panchami'], ['2026-01-26', '', 'Republic Day'],
      ['2026-02-15', '', 'Mahashivratri'], ['2026-03-02', '2026-03-07', 'Holi holidays'], ['2026-03-21', '', 'Id-ul-Fitr'], ['2026-03-26', '', 'Ram Navami'],
      ['2026-04-14', '', 'Ambedkar Jayanti'], ['2026-05-05', '', 'Mahavir-ji-ka-Mela (Lucknow Bench)'], ['2026-05-28', '', 'Id-ul-Zuha'], ['2026-06-01', '2026-06-30', 'Summer vacation'],
      ['2026-08-15', '', 'Independence Day'], ['2026-08-26', '', 'Barawafat'], ['2026-08-27', '', 'Holiday (notice 22.08.2026)'], ['2026-08-28', '', 'Raksha Bandhan'],
      ['2026-09-04', '', 'Janmashtami'], ['2026-10-02', '', 'Gandhi Jayanti'], ['2026-10-17', '2026-10-21', 'Dashehra holidays'], ['2026-11-07', '2026-11-11', 'Deepawali holidays'],
      ['2026-11-24', '', 'Guru Nanak Jayanti & Kartik Purnima'], ['2026-12-25', '2026-12-31', 'Winter holidays'],
    ],
    hcWorking: ['2026-03-28', '2026-10-24'],
    dc: [
      ['2026-01-14', '', 'Local holiday'], ['2026-01-26', '', 'Republic Day'], ['2026-02-15', '', 'Maha Shivratri'], ['2026-05-05', '', 'Local holiday (Bada Mangal)'],
      ['2026-08-15', '', 'Independence Day'], ['2026-08-26', '', 'Local holiday'], ['2026-08-28', '', 'Local holiday (Raksha Bandhan)'], ['2026-10-02', '', 'Gandhi Jayanti'],
      ['2026-10-19', '', 'Local holiday'], ['2026-11-08', '', 'Deepawali'], ['2026-11-10', '', 'Deepawali (additional)'], ['2026-11-11', '', 'Bhai Dooj'], ['2026-12-25', '', 'Christmas'],
    ],
    dcWorking: ['2026-03-28', '2026-04-25'],
  },
  2027: {
    status: { hc: 'provisional', dc: 'provisional' },
    src: { hc: 'Provisional – U.P. Govt public holidays 2027 (G.A.D. notification dated 17.11.2026); second Saturdays as per the High Court rule. Vacations will be added from the official calendar.', dc: 'Provisional – U.P. Govt public holidays 2027 (G.A.D. notification dated 17.11.2026)' },
    secondSaturday: { hc: true },
    both: [
      ['2027-01-14', '', 'Makar Sankranti'], ['2027-01-26', '', 'Republic Day'], ['2027-02-20', '', 'Sant Ravidas Jayanti'], ['2027-03-06', '', 'Maha Shivratri'],
      ['2027-03-10', '', 'Id-ul-Fitr'], ['2027-03-22', '', 'Holika Dahan'], ['2027-03-23', '', 'Holi'], ['2027-03-26', '', 'Good Friday'],
      ['2027-04-14', '', 'Ambedkar Jayanti'], ['2027-04-15', '', 'Ram Navami'], ['2027-04-19', '', 'Mahavir Jayanti'], ['2027-05-17', '', 'Id-ul-Zuha (Bakrid)'],
      ['2027-05-20', '', 'Buddha Purnima'], ['2027-06-16', '', 'Muharram'], ['2027-08-15', '', 'Independence Day, Barawafat'], ['2027-08-17', '', 'Raksha Bandhan'],
      ['2027-08-24', '', 'Janmashtami'], ['2027-10-02', '', 'Gandhi Jayanti'], ['2027-10-08', '', 'Dussehra (Mahanavami)'], ['2027-10-09', '', 'Vijayadashami'],
      ['2027-10-15', '', 'Maharishi Valmiki Jayanti'], ['2027-10-29', '', 'Deepawali'], ['2027-10-30', '', 'Govardhan Puja'], ['2027-10-31', '', 'Bhai Dooj, Chitragupta Jayanti'],
      ['2027-11-14', '', 'Guru Nanak Jayanti & Kartik Purnima'], ['2027-12-12', '', 'Hazrat Ali\'s birthday'], ['2027-12-25', '', 'Christmas'],
    ],
  },
};

const holIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
let _holIdx = null;
function holIndex() {
  if (_holIdx) return _holIdx;
  const idx = {};   // iso → { hc: {name, prov}, dc: {name, prov} }
  const put = (court, from, to, name, prov) => { const d = parseIso(from), e = parseIso(to || from); while (d <= e) { const k = holIso(d); (idx[k] = idx[k] || {})[court] = { name, prov }; d.setDate(d.getDate() + 1); } };
  for (const [y, Y] of Object.entries(HOLIDAYS)) {
    const pv = c => Y.status[c] === 'provisional';
    (Y.hc || []).forEach(([a, b, n]) => put('hc', a, b, n, pv('hc')));
    (Y.dc || []).forEach(([a, b, n]) => put('dc', a, b, n, pv('dc')));
    (Y.both || []).forEach(([a, b, n]) => { put('hc', a, b, n, pv('hc')); put('dc', a, b, n, pv('dc')); });
    if (Y.secondSaturday && Y.secondSaturday.hc) for (let mo = 0; mo < 12; mo++) {
      const d = new Date(+y, mo, 1); while (d.getDay() !== 6) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7);
      const k = holIso(d); if (!(Y.hcWorking || []).includes(k) && !(idx[k] && idx[k].hc)) (idx[k] = idx[k] || {}).hc = { name: 'Second Saturday', prov: pv('hc') };
    }
    (Y.hcWorking || []).forEach(k => { if (idx[k]) delete idx[k].hc; });
    (Y.dcWorking || []).forEach(k => { if (idx[k]) delete idx[k].dc; });
  }
  return (_holIdx = idx);
}
const holidaysOn = iso => holIndex()[iso] || null;
/* the matter's own court: the High Court, or the district courts (all other forums) */
function courtHoliday(m, iso) { const h = holidaysOn(iso); if (!h) return null; return (m && m.forum === 'HC') ? (h.hc ? Object.assign({ court: 'High Court' }, h.hc) : null) : (h.dc ? Object.assign({ court: 'District courts' }, h.dc) : null); }
const holLabel = h => h.name + (h.prov ? ' (provisional)' : '');
function holidayNote(m, iso) {
  if (!iso) return ''; const h = courtHoliday(m, iso); if (!h) return '';
  return `<div class="hol-warn">⚠ ${esc(dmy(iso))} is a ${esc(h.court === 'High Court' ? 'High Court' : 'district court')} holiday: <b>${esc(holLabel(h))}</b>. Please check the date.</div>`;
}
/* for the calendar: the label of a day, and the selected day's banner */
function holCell(iso) { const h = holidaysOn(iso); if (!h) return ''; const n = (h.hc || h.dc).name; return `<em class="hol-tag" title="${esc([h.hc ? 'High Court: ' + holLabel(h.hc) : '', h.dc ? 'District courts: ' + holLabel(h.dc) : ''].filter(Boolean).join(' · '))}">${esc(n.length > 11 ? n.slice(0, 10) + '…' : n)}</em>`; }
function holBanner(iso) {
  const h = holidaysOn(iso); if (!h) return '';
  const row = (c, x) => x ? `<div><span>${c}</span><b>${esc(holLabel(x))}</b></div>` : `<div><span>${c}</span><b style="font-weight:600;color:var(--muted)">Working day</b></div>`;
  return `<div class="card hol-banner"><b class="hol-h">Court holiday</b>${row('High Court, Lucknow Bench', h.hc)}${row('District courts, Lucknow', h.dc)}${(h.hc && h.hc.prov) || (h.dc && h.dc.prov) ? '<small>Provisional: from the U.P. Government list until the court publishes its calendar.</small>' : ''}</div>`;
}
const isHolidayForAll = iso => { const h = holidaysOn(iso); return !!(h && h.hc && h.dc); };
