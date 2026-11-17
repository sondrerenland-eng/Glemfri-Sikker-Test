(function () {
"use strict";
// Nettversjonen (egen nettside med innlogging) setter window.GLEMFRI_WEB før appen starter: e-post, admin, adminName, logout() og openAdmin().
const WEB = window.GLEMFRI_WEB || null;
// Nettversjonen leser og slår på påminnelsen herfra (varsler på telefonen), og tegner innstillingene på nytt når varselstatus endres.
if (WEB) WEB.app = { rem: () => S.rem, setRem(on, t) { S.rem = cleanRem(Object.assign({}, S.rem, { on: !!on, t: t || (S.rem && S.rem.t) })); remLast = Date.now(); touch(); render(); }, render() { if (view === "profil" && !sheet && !typing()) render(); } };
let DATA = window.DECK || null;
if (!DATA) { try { const t = document.getElementById("deck-data").textContent; if (t && t.trim()[0] === "{") DATA = JSON.parse(t); } catch (e) {} }
if (!DATA) { document.getElementById("app").innerHTML = '<p style="padding:24px">Fant ikke spørsmålene (deck.js mangler).</p>'; const sp = document.getElementById("splash"); if (sp) sp.remove(); return; }

const TOPICS = DATA.topics, TOP = Object.fromEntries(TOPICS.map(t => [t.id, t]));
const EXAMS = DATA.exams, EXAM = Object.fromEntries(EXAMS.map(e => [e.code, e])), NEX = EXAMS.length;
const THEMES = DATA.themes, THEME = Object.fromEntries(THEMES.map(t => [t.id, t]));
const MC = DATA.mc, EX = DATA.ex, CASES = DATA.cases || [];
const MCID = Object.fromEntries(MC.map(q => [q.id, q])), EXID = Object.fromEntries(EX.map(c => [c.id, c])), CASEID = Object.fromEntries(CASES.map(c => [c.id, c]));
const LETTERS = ["A", "B", "C", "D", "E"], DAY = 864e5, MIN = 6e4;
const INTERVAL = [0, 1, 3, 7, 14, 30];             // dager til neste repetisjon for boks 0–5
const REDUCE = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
const DARKMQ = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
const SUBJECT = DATA.appName || DATA.title || "faget";
const BRAND = DATA.brand || "";

// ---------- avledede data ----------
function taskId(d) { return String(d || "").split(" (")[0].trim(); }
function weightOf(d) { const m = String(d || "").match(/\((\d+(?:[.,]\d+)?)\s*(?:p\b|%|poeng)/i); return m ? parseFloat(m[1].replace(",", ".")) : null; }
function orderOf(d) { const s = String(d || ""); const del = s.match(/Del\s*(\d+)/i), o = s.match(/oppg\.?\s*(\d+)/i), k = s.match(/kortsvar\s*(\d+)/i); return (del ? +del[1] * 100 : 0) + (o ? +o[1] : k ? 500 + +k[1] : 999); }
const TASKMC = {}, MCBYT = {}, EXBYT = {};
for (const q of MC) {
  let w = 0, km = null, kn = 0;
  if (q.s && q.s.length) w = q.s.length > 1 ? 1 : 0.75;
  if (q.sp && q.sp.length) w = Math.max(w, 0.55);
  for (const k of (q.k || [])) { const n = THEME[k] ? THEME[k].exams.length : 0; if (n > kn) { kn = n; km = k; } w = Math.max(w, n >= 3 ? 1 : n === 2 ? 0.8 : 0.5); }
  q.w = w; q.km = km;
  for (const s of (q.s || [])) (TASKMC[s.c + "|" + taskId(s.d)] = TASKMC[s.c + "|" + taskId(s.d)] || []).push(q.id);
  (MCBYT[q.t] = MCBYT[q.t] || []).push(q);
}
const EXSET = {};
for (const c of EX) {
  c.nDocs = new Set((c.s || []).map(s => s.c)).size; c.rnd = Math.random();
  let imp = c.nDocs; for (const k of (c.k || [])) if (THEME[k]) imp = Math.max(imp, THEME[k].exams.length); c.imp = imp;
  const warm = new Set();
  for (const s of (c.s || [])) {
    (TASKMC[s.c + "|" + taskId(s.d)] || []).forEach(id => warm.add(id));
    (EXSET[s.c] = EXSET[s.c] || []).push({ id: c.id, ord: orderOf(s.d), w: weightOf(s.d), d: s.d });
  }
  c.warm = [...warm].slice(0, 3);
  c.pts = (c.s || []).map(s => weightOf(s.d)).filter(Boolean)[0] || null;
  (EXBYT[c.t] = EXBYT[c.t] || []).push(c);
}
for (const code in EXSET) {
  const arr = EXSET[code].sort((a, b) => a.ord - b.ord);
  const known = arr.map(x => x.w).filter(x => x); const def = known.length ? Math.min(...known) : 1;
  arr.forEach(x => { if (!x.w) x.w = def; });
}
// Prøveeksamener: eksamenssettene samles i grupper (gruppen kommer fra byggingen) og vises som «Prøveeksamen 1, 2 …», uten årstall.
// Med flere sett i samme gruppe trekkes en eksamen av vanlig lengde.
function listNo(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " og " + a[a.length - 1]; }
function examYear(e) { if (!e) return ""; if (e.group) return String(e.group); const m = String(e.label + " " + (e.file || "")).match(/\b20\d\d\b/); return m ? m[0] : e.code; }
const MOCKG = (() => {
  // Blandede prøveeksamener fra byggingen: hvert sett har oppgaver fra flere eksamener, med vekt som andel av en eksamen.
  if (Array.isArray(DATA.mocks) && DATA.mocks.length) return DATA.mocks.map(m => Object.assign({}, m, { ids: (m.ids || []).filter(id => EXID[id]) })).filter(m => m.ids.length)
    .map((m, gi) => ({ id: m.id, codes: [], label: "Prøveeksamen " + (gi + 1), ids: m.ids, w: m.w || {}, whole: false, mixed: true, size: m.ids.length }));
  const g = {};
  for (const e of EXAMS) { if (!EXSET[e.code]) continue; const y = examYear(e); (g[y] = g[y] || { id: y, codes: [] }).codes.push(e.code); }
  return Object.values(g).sort((a, b) => a.id.localeCompare(b.id)).map((x, gi) => {
    // Største sett først: overlapper settene nesten helt (samme eksamen i flere versjoner), tas hele eksamenen i rekkefølge.
    const codes = x.codes.slice().sort((a, b) => EXSET[b].length - EXSET[a].length), ids = [...new Set(codes.flatMap(c => EXSET[c].map(t => t.id)))], w = {};
    for (const c of codes) for (const t of EXSET[c]) w[t.id] = Math.max(w[t.id] || 0, t.w || 1);
    const sizes = codes.map(c => EXSET[c].length).sort((a, b) => a - b), med = (sizes[(sizes.length - 1) >> 1] + sizes[sizes.length >> 1]) / 2;
    const whole = ids.length <= Math.ceil(sizes[sizes.length - 1] * 1.3);
    return Object.assign(x, { codes, label: "Prøveeksamen " + (gi + 1), ids, w, whole, size: whole ? ids.length : Math.min(ids.length, Math.max(10, Math.min(20, Math.round(med)))) });
  });
})();
const MOCKID = Object.fromEntries(MOCKG.map(g => [g.id, g]));
// Resultater fra før årsinndelingen (lagret per eksamenssett) vises under riktig år.
function mockHist(g) { return [g.id].concat(g.codes.filter(c => c !== g.id)).flatMap(k => S.mock[k] || []).sort((a, b) => (a.ts || 0) - (b.ts || 0)); }
function themeGiven(th) { const n = th.exams.length; return "Gitt " + n + (n === 1 ? " gang" : " ganger"); }
const THEMETOPIC = {};
for (const th of THEMES) {
  const cnt = {};
  for (const q of MC) if ((q.k || []).includes(th.id)) cnt[q.t] = (cnt[q.t] || 0) + 1;
  for (const c of EX) if ((c.k || []).includes(th.id)) cnt[c.t] = (cnt[c.t] || 0) + 0.5;
  const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; THEMETOPIC[th.id] = best ? best[0] : null;
}
const isShort = q => q.q.length <= 120 && [q.a].concat(q.d).every(o => o.length <= 50);
const LYN = { normal: MC.filter(q => q.t === "normal"), farma: MC.filter(q => q.t === "farma" && isShort(q)) };
const LYNNAME = { normal: "Normalverdier", farma: "Legemidler" };

// ---------- ikoner ----------
const IP = {
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
  cells: '<circle cx="9.5" cy="9.5" r="6"/><circle cx="9.5" cy="9.5" r="2"/><circle cx="17" cy="17" r="4"/><circle cx="17" cy="17" r="1.2"/>',
  gauge: '<path d="M3.5 16.5a8.5 8.5 0 1 1 17 0"/><path d="m12 16.5-4-4.5"/><circle cx="12" cy="16.5" r="1.4"/><path d="M6 20.5h12"/>',
  drop: '<path d="M12 3.2c3.2 4.1 6.2 7.6 6.2 11.2a6.2 6.2 0 0 1-12.4 0c0-3.6 3-7.1 6.2-11.2z"/><path d="M9.3 15.3c.8.9 2 1.2 3.1.8"/>',
  virus: '<circle cx="12" cy="12" r="5"/><path d="M12 7V4.2M12 19.8V17M7 12H4.2M19.8 12H17M8.5 8.5 6.6 6.6M17.4 17.4l-1.9-1.9M8.5 15.5l-1.9 1.9M17.4 6.6l-1.9 1.9"/><circle cx="10.4" cy="11" r=".7"/><circle cx="13.6" cy="13.2" r=".7"/>',
  shield: '<path d="M12 3.3 19 6v5.3c0 4.6-3 8.1-7 9.4-4-1.3-7-4.8-7-9.4V6z"/><path d="m9 12.2 2.2 2.2 4-4.2"/>',
  tube: '<path d="M8.5 3.5h7"/><path d="M9.5 3.5v13.2a2.5 2.5 0 0 0 5 0V3.5"/><path d="M9.5 11h5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/><path d="M7.3 12.3h2.4l1.2-2.2 2.1 4.2 1.2-2h2.5"/>',
  lungs: '<path d="M12 3.5v7.5"/><path d="M12 11c-.8 1-1.6 1.5-2.4 1.6M12 11c.8 1 1.6 1.5 2.4 1.6"/><path d="M9.6 7.2C7 7.6 4.4 11.6 4.4 16.3c0 2.3 1 3.7 2.9 3.7 2.2 0 3.2-1.7 3.2-3.8V9"/><path d="M14.4 7.2c2.6.4 5.2 4.4 5.2 9.1 0 2.3-1 3.7-2.9 3.7-2.2 0-3.2-1.7-3.2-3.8V9"/>',
  meter: '<rect x="6" y="3" width="12" height="18" rx="3"/><rect x="8.5" y="6" width="7" height="5.2" rx="1.2"/><circle cx="12" cy="16.2" r="1.7"/>',
  food: '<path d="M7 3.5v5.5a2.2 2.2 0 0 0 4.4 0V3.5M9.2 3.5v17"/><path d="M17 20.5V3.5c-2 1-3 3.5-3 6.5v3.5h3"/>',
  kidney: '<path d="M13.4 3.2c3.8 0 6.4 3.8 6.4 8.8s-2.6 8.8-6.4 8.8c-3.3 0-5.6-2.3-5.6-4.9 0-1.8 1.5-2.6 1.5-3.9s-1.5-2.1-1.5-3.9c0-2.6 2.3-4.9 5.6-4.9z"/><path d="M12.2 9.4c1.3 1.1 1.3 4.1 0 5.2"/><path d="M9.3 12H7a1.8 1.8 0 0 0-1.8 1.8v7"/>',
  brain: '<path d="M12 5.2A3 3 0 0 0 6.6 4.6 3 3 0 0 0 4.3 8.8a3.2 3.2 0 0 0 .4 5.5 3.4 3.4 0 0 0 3.6 4.9A2.9 2.9 0 0 0 12 19.8"/><path d="M12 5.2a3 3 0 0 1 5.4-.6 3 3 0 0 1 2.3 4.2 3.2 3.2 0 0 1-.4 5.5 3.4 3.4 0 0 1-3.6 4.9 2.9 2.9 0 0 1-3.7.6"/><path d="M12 5.2v14.6"/><path d="M8.3 9.5c1 0 1.7.6 1.7 1.6M15.7 9.5c-1 0-1.7.6-1.7 1.6M8.6 15c.6-.5 1.4-.6 2-.3M15.4 15c-.6-.5-1.4-.6-2-.3"/>',
  bone: '<path transform="rotate(-45 12 12)" d="M7.75 10.32H16.25A2.28 2.28 0 1 1 19.21 12A2.28 2.28 0 1 1 16.25 13.68H7.75A2.28 2.28 0 1 1 4.79 12A2.28 2.28 0 1 1 7.75 10.32Z"/>',
  bandage: '<g transform="rotate(-45 12 12)"><rect x="2.5" y="8.2" width="19" height="7.6" rx="3.8"/><path d="M9 8.2v7.6M15 8.2v7.6"/><path d="M11.2 10.8h.01M12.8 13.2h.01M12.8 10.8h.01M11.2 13.2h.01"/></g>',
  eye: '<path d="M2.8 12S6.3 5.8 12 5.8 21.2 12 21.2 12 17.7 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="3"/>',
  venus: '<circle cx="12" cy="9" r="5.3"/><path d="M12 14.3v6.4M9.2 17.8h5.6"/>',
  baby: '<circle cx="12" cy="13" r="7.5"/><path d="M12 5.5c-.2-1.3.6-2.3 1.9-2.3"/><path d="M9.3 12h.01M14.7 12h.01"/><path d="M9.8 15.4c1.3 1.1 3.1 1.1 4.4 0"/>',
  cane: '<circle cx="9" cy="4.6" r="1.8"/><path d="M9 7.5c-1.6 1.6-2.3 3.6-2.3 5.6M8.6 9.2l2.8 2.6 2.6-.4"/><path d="M7 13.4 6 20.5M7.2 13.4l3.2 2.6.6 4.5"/><path d="M16.5 20.5v-8.7a1.9 1.9 0 0 0-3.8 0"/>',
  pill: '<g transform="rotate(-45 12 12)"><rect x="3.3" y="8.3" width="17.4" height="7.4" rx="3.7"/><path d="M12 8.3v7.4"/></g>',
  monitor: '<rect x="3" y="4.5" width="18" height="13.5" rx="3"/><path d="M6.5 11.5h2.6l1.4-2.6 2.3 5 1.6-2.4h3.1"/><path d="M9 21h6"/>',
  book: '<path d="M4.5 5.5a2 2 0 0 1 2-2h12v15h-12a2 2 0 0 0-2 2z"/><path d="M4.5 20.5v-15"/><path d="M8.5 7.5h6"/>',
  sliders: '<path d="M4 7h8.8M17.2 7H20M4 17h2.8M11.2 17H20"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  pen: '<path d="M4 20h4.2L19.3 8.9a2.2 2.2 0 0 0 0-3.1l-1.1-1.1a2.2 2.2 0 0 0-3.1 0L4 15.8z"/><path d="m13.5 6.3 4.2 4.2"/>',
  timer: '<circle cx="12" cy="13.5" r="7.2"/><path d="M12 10v3.8l2.6 1.6M9.5 3.5h5M12 3.5v2.8"/>',
  amb: '<path d="M2.5 16.5V8a1 1 0 0 1 1-1h10v9.5"/><path d="M13.5 10h4l3 3.2v3.3h-7"/><circle cx="7" cy="17.3" r="1.9"/><circle cx="17" cy="17.3" r="1.9"/><path d="M8 9.5v4M6 11.5h4"/>',
  bolt: '<path d="M13 2.8 4.8 13.6h6.6l-1 7.6 8.2-10.8H12z"/>',
  chev: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
  chevl: '<path d="M15 5.5 8.5 12l6.5 6.5"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  check: '<path d="m5.5 12.5 4 4L18.5 7.5"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.8 2.8 5.4-5.6"/>',
  xc: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M8.5 5.8v12.4l10-6.2z" fill="currentColor"/>',
  spark: '<path d="M11 3.5c.6 4.1 2.6 6.1 6.7 6.7-4.1.6-6.1 2.6-6.7 6.7-.6-4.1-2.6-6.1-6.7-6.7 4.1-.6 6.1-2.6 6.7-6.7z"/><path d="M18 15.2c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5z"/>',
  chat: '<path d="M20 12a7.5 7.5 0 0 1-11.2 6.5L4 19.8l1.3-4.4A7.5 7.5 0 1 1 20 12z"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5v-2A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2"/>',
  send: '<path d="M12 19V5.5M5.8 11.5 12 5.3l6.2 6.2"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  retry: '<path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3"/><path d="M4.6 4.4v4h4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.6 20.2c1.2-3.7 4-5.6 7.4-5.6s6.2 1.9 7.4 5.6"/>',
  help: '<circle cx="12" cy="12" r="8.8"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.1-2.4 3.7"/><path d="M12 17.3h.01"/>',
  chart: '<path d="M5 20v-7M10 20V5M15 20v-9M20 20v-4"/>',
  list: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M7.5 9h9M7.5 12.5h5"/><path d="m12.5 16.5 1.8 1.6 3.2-3.6"/>',
  chevd: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  ecg: '<path d="M2.5 12.5h3.6l1.6-3.2 2.6 8.4 3.1-13.2 2.5 10.2 1.5-2.2h4.1"/>',
  warn: '<path d="M12 3.6 2.8 19.5h18.4z"/><path d="M12 9.6v4.4"/><circle cx="12" cy="16.8" r=".95" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.2"/><circle cx="12" cy="7.9" r=".95" fill="currentColor" stroke="none"/>',
  more: '<circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  flag: '<path d="M5.5 21V3.8"/><path d="M5.5 4.4h11.6l-2.4 4.3 2.4 4.4H5.5"/>',
  bell: '<path d="M6.3 16.5V11a5.7 5.7 0 0 1 11.4 0v5.5l1.6 2.1H4.7z"/><path d="M10 20.6a2.1 2.1 0 0 0 4 0"/>'
};
// Logoen: glemselskurven som løftes av repetisjoner, med en varselgul prikk der den flater ut.
function mark(cls) { return `<span class="mark${cls ? " " + cls : ""}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4.5 7c1.1 5.5 2.5 8.5 4.5 9V8c1.6 3.6 3 4.8 5 5V8.5c1.8 1.5 3.6 2 5.5 2" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19.5" cy="10.5" r="1.9" fill="#ffd21f"/></svg></span>`; }
function ic(name, cls) { return `<svg${cls ? ` class="${cls}"` : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IP[name] || IP.book}</svg>`; }
const ICONRULES = [[/patolog|celle/i, "cells"], [/sirkul|sjokk/i, "gauge"], [/syre|væske|elektrolytt/i, "drop"], [/infek|mikrob/i, "virus"], [/immun|revma|allergi/i, "shield"],
  [/blod|hemat/i, "tube"], [/hjerte|kardio/i, "heart"], [/lunge|respir|luftvei/i, "lungs"], [/endokrin|diabet|hormon/i, "meter"], [/fordøy|ernær|mage|tarm/i, "food"],
  [/nyre|urin/i, "kidney"], [/nevro|hjerne/i, "brain"], [/bevegelse|skjelett|ortoped|muskel/i, "bone"], [/hud|sår/i, "bandage"], [/øye|øre|nese|hals/i, "eye"],
  [/obstet|gyn|kvinne|fødsel|bryst/i, "venus"], [/barn|pediatr/i, "baby"], [/geriatr|eldre/i, "cane"], [/legemid|farma|medikament/i, "pill"], [/normal|vitale|måleverdi/i, "monitor"]];
const PALETTE = ["#7c5cff", "#f97316", "#0ea5e9", "#16a34a", "#4f46e5", "#dc2626", "#e11d48", "#0d9488", "#ca8a04", "#a16207", "#c026d3", "#9333ea", "#475569", "#f43f5e", "#0891b2", "#db2777", "#f59e0b", "#78716c", "#2563eb", "#059669"];
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgba(h, a) { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
function lighten(h, f) { return "#" + hexRgb(h).map(v => Math.round(v + (255 - v) * f).toString(16).padStart(2, "0")).join(""); }
function tint(hex) { return `--c:${hex};--cs:${rgba(hex, .13)};--cd:${lighten(hex, .38)};--csd:${rgba(hex, .22)}`; }
const TSTY = {}, TICON = {};
TOPICS.forEach((t, i) => {
  TSTY[t.id] = tint(/^#[0-9a-f]{6}$/i.test(t.color || "") ? t.color : PALETTE[i % PALETTE.length]);
  const rule = ICONRULES.find(([re]) => re.test(t.name + " " + t.id)); TICON[t.id] = IP[t.icon] ? t.icon : rule ? rule[1] : "book";
});
const MSTY = { pen: tint("#0a6b45"), timer: tint("#4f46e5"), amb: tint("#dc2626"), bolt: tint("#ca8a04"), pill: tint("#2563eb"), book: tint("#0891b2"), cal: tint("#e11d48"), plus: tint("#0a6b45"), retry: tint("#0a6b45"), target: tint("#0a6b45") };
function tIcon(tid, cls) { return `<span class="ticon${cls ? " " + cls : ""}" style="${TSTY[tid] || MSTY.book}">${ic(TICON[tid] || "book")}</span>`; }
function mIcon(name, cls) { return `<span class="ticon${cls ? " " + cls : ""}" style="${MSTY[name] || MSTY.book}">${ic(name)}</span>`; }
function tName(tid) { const t = TOP[tid]; return t ? (t.short || t.name) : tid; }

// ---------- tilstand ----------
const KEY = DATA.storageKey;
const KINDS = ["mc", "ex", "mock", "cases", "lyn", "ecg"];
const blank = () => ({ v: 7, u: 0, z: 0, zr: {}, mc: {}, ex: {}, days: {}, sel: null, size: 20, focus: true, deck: "alle", exams: [], examDate: null, goal: 20, theme: "auto", profile: null, welcomed: false, mock: {}, lyn: {}, cases: {}, ecg: {}, cbm: false, plan: true, planDays: 6, rem: { on: false, t: "19:30" }, pl: null, xs: null, ms: null, cs: null, opt: null });
// Valg som brukeren kan endre. Bare det som avviker fra standard lagres, så nye standarder slår igjennom for alle.
const OPTDEF = { vary: true, warm: true, ai: true, claude: true, intro: true };
const PLDEF = { days: [1, 2, 3, 4, 5, 6], newN: 0, exN: -1, rev: -1, mocks: 2, ord: "fokus", pri: [] };   // newN 0, exN -1 og rev -1 = regnes ut automatisk
const XSDEF = { n: 5, ord: "rec", fasit: "slutt", clock: "av", min: 8 };
const MSDEF = { n: 0, fasit: "slutt", clock: "opp", min: 8 };                                              // n 0 = hele eksamenen
const CSDEF = { lv: "eksamen", game: false, t: "" };
function opt(k) { const o = S.opt || {}; return k in o ? !!o[k] : OPTDEF[k]; }
function setOpt(k, v) { S.opt = Object.assign({}, S.opt || {}, { [k]: !!v }); }
function PL() { const p = Object.assign({}, PLDEF, S.pl || {}); p.days = (Array.isArray(p.days) ? p.days : PLDEF.days).filter(d => d >= 0 && d <= 6); if (!p.days.length) p.days = PLDEF.days.slice(); p.pri = (Array.isArray(p.pri) ? p.pri : []).filter(t => TOP[t]); return p; }
function xsCfg() { return Object.assign({}, XSDEF, S.xs || {}); }
function msCfg() { return Object.assign({}, MSDEF, S.ms || {}); }
function csCfg() { const c = Object.assign({}, CSDEF, S.cs || {}); if (c.t && !CASES.some(x => x.t === c.t)) c.t = ""; if (!["eksamen", "klinisk", "fritt"].includes(c.lv)) c.lv = "eksamen"; return c; }
let S = blank(), localOK = true;
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { localOK = false; }
migrate();
function migrate() {
  for (const id in S.mc) { const s = S.mc[id]; if (s && s.b != null && !s.due) S.mc[id] = Object.assign({}, s, { due: (s.l || 0) + INTERVAL[Math.max(0, s.b)] * DAY + (s.b === 0 ? 10 * MIN : 0) }); }
  for (const id in S.ex) { const s = S.ex[id]; if (s && s.k != null && !s.due) S.ex[id] = Object.assign({}, s, { due: (s.l || 0) + [1, 3, 10][s.k] * DAY }); }
  // Fra bokser til FSRS: stabilitet ≈ forrige intervall, vanskelighet ut fra andelen riktige.
  for (const id in S.mc) { const s = S.mc[id]; if (s && s.b != null && !(s.s > 0)) { const acc = ((s.r || 0) + 0.5) / ((s.r || 0) + (s.w || 0) + 1); S.mc[id] = Object.assign({}, s, { s: s.b ? INTERVAL[Math.min(5, s.b)] : 0.4, d: Math.round((3 + 5 * (1 - acc)) * 100) / 100 }); } }
  for (const id in S.ex) { const s = S.ex[id]; if (s && s.k != null && !(s.s > 0)) S.ex[id] = Object.assign({}, s, { s: [1, 3, 10][s.k] || 1, d: [7, 5.5, 4][s.k] || 5 }); }
  if (!S.ecg || typeof S.ecg !== "object") S.ecg = {};
  if (!S.zr || typeof S.zr !== "object") S.zr = {};
  if (!Array.isArray(S.exams)) S.exams = [];
  if (S.examDate && !S.exams.length) S.exams = [{ id: "e" + Date.now().toString(36), name: "", date: S.examDate }];
  S.examDate = null;
  S.rem = cleanRem(S.rem);
  // Studiedager per uke ble til faste ukedager: 7 = alle, ellers fra mandag og utover.
  if (!S.pl && S.planDays && S.planDays !== 6) S.pl = { days: S.planDays >= 7 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6].slice(0, S.planDays) };
  // Kasusresultater lagres nå i prosent per nivå.
  for (const id in S.cases) { const s = S.cases[id]; if (s && s.best != null && s.e == null) S.cases[id] = { l: s.l || 0, n: s.n || 1, e: s.of ? Math.round(100 * s.best / s.of) : 0, last: s.of ? Math.round(100 * (s.last || 0) / s.of) : 0 }; }
}
function cleanRem(r) { return { on: !!(r && r.on), t: r && /^\d{2}:\d{2}$/.test(r.t || "") ? r.t : "19:30" }; }
let DRAFT = {};
try { DRAFT = JSON.parse(localStorage.getItem(KEY + "-drafts") || "{}") || {}; } catch (e) { DRAFT = {}; }
let draftTimer = null;
function saveDrafts() { clearTimeout(draftTimer); draftTimer = setTimeout(() => { try { localStorage.setItem(KEY + "-drafts", JSON.stringify(DRAFT)); } catch (e) {} }, 300); }
function setDraft(id, text) { if (text && text.trim()) DRAFT[id] = text; else delete DRAFT[id]; saveDrafts(); }

let view = "hjem", R = null, OP = null, PV = null, CS = null, CH = null, LES = { t: "alle", q: "", lim: 40 }, EXV = "oppgaver", EXF = "alle", EXLIM = 12;
let fromTab = "hjem", allThemes = false, animIdx = -1, sheet = null, lynTimer = null, lynWait = null, pvTimer = null, toastTimer = null, csTimer = null;
let SET = { page: null, edit: null, confirm: null }, WEL = { step: 0, auto: false }, EXT = null, welcomeChecked = false;
// Økten: fritekstsvarene du har skrevet på rad, så de kan sendes samlet til en AI.
let SESS = null, MENU = null;   // MENU: ⋯-menyen øverst (posisjon), null når den er lukket
const cloud = { ref: null, db: null, sample: null, state: "connecting", inflight: false, dirty: false, timer: null, fails: 0 };

function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); localOK = true; } catch (e) { localOK = false; } }
function touch() { S.u = Date.now(); saveLocal(); scheduleCloud(); }
function saveRound() { try { if (R && R.mode !== "lyn" && R.idx < R.items.length && view === "quiz") localStorage.setItem(KEY + "-round", JSON.stringify(R)); } catch (e) {} }
function loadRound() { try { const r = JSON.parse(localStorage.getItem(KEY + "-round") || "null"); if (r && r.items && r.items.every(it => MCID[it.id]) && r.idx < r.items.length) return r; } catch (e) {} return null; }
function clearRound() { try { localStorage.removeItem(KEY + "-round"); } catch (e) {} }
function dayKey(d) { const x = d || new Date(); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pct(x) { return Math.round(x * 100) + " %"; }
function accClass(a) { return a === null || a === undefined ? "none" : a < 0.6 ? "low" : a < 0.85 ? "mid" : "high"; }
function accColor(a) { return a < 0.4 ? "var(--bad)" : a < 0.8 ? "var(--mid)" : "var(--ok)"; }
function scrollTop() { window.scrollTo(0, 0); }
function mmss(ms) { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function toast(msg) { const el = document.getElementById("toast"); if (!el) return; el.textContent = msg; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 2300); }
// iPad-modus: bredere oppsett med sidemeny og to kolonner. Lagres bare på denne enheten (ikke i kontoen), så telefonen beholder sitt oppsett.
function ipadOn() { try { return localStorage.getItem(KEY + "-ipad") === "1"; } catch (e) { return false; } }
function setIpad(on) { try { localStorage.setItem(KEY + "-ipad", on ? "1" : "0"); } catch (e) {} }
function applyTheme() { const dark = S.theme === "dark" || (S.theme !== "light" && !!(DARKMQ && DARKMQ.matches)); document.documentElement.setAttribute("data-theme", dark ? "dark" : "light"); }
if (DARKMQ) { const f = () => { if (S.theme !== "light" && S.theme !== "dark") applyTheme(); }; if (DARKMQ.addEventListener) DARKMQ.addEventListener("change", f); else if (DARKMQ.addListener) DARKMQ.addListener(f); }

function stat(id) { const s = S.mc[id]; if (!s || s.b == null) return "ny"; if (s.b === 0) return "rod"; return s.b >= 3 ? "gronn" : "gul"; }
function isDue(id, now) { const s = S.mc[id]; return !!s && s.b != null && (now || Date.now()) >= (s.due || 0); }
function selected() { return S.sel === null ? TOPICS.map(t => t.id) : S.sel.filter(id => TOP[id]); }
function tally(qs) {
  const t = { n: qs.length, g: 0, y: 0, r: 0, ny: 0, right: 0, wrong: 0, cw: 0 };
  for (const q of qs) { const st = stat(q.id); if (st === "gronn") t.g++; else if (st === "gul") t.y++; else if (st === "rod") t.r++; else t.ny++; const s = S.mc[q.id]; if (s) { t.right += s.r || 0; t.wrong += s.w || 0; t.cw += s.cw || 0; } }
  t.acc = (t.right + t.wrong) ? t.right / (t.right + t.wrong) : null; return t;
}
function pbar(t, style) { const n = Math.max(1, t.n); return `<span class="pbar" aria-hidden="true"${style ? ` style="${style}"` : ""}><i class="g" style="width:${100 * t.g / n}%"></i><i class="y" style="width:${100 * t.y / n}%"></i><i class="r" style="width:${100 * t.r / n}%"></i></span>`; }
function ring(frac, size, sw, col, track, inner) {
  const c = size / 2, r = (size - sw) / 2, len = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0));
  return `<span class="ringwrap" style="width:${size}px;height:${size}px"><svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/>${f > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(len * f).toFixed(2)} ${len.toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>` : ""}</svg>${inner ? `<span class="rc">${inner}</span>` : ""}</span>`;
}
function todayCount() { return (S.days[dayKey()] || [0, 0])[0]; }
function streak() { let n = 0; const d = new Date(); if (!(S.days[dayKey(d)] || [0])[0]) d.setDate(d.getDate() - 1); while ((S.days[dayKey(d)] || [0])[0] > 0) { n++; d.setDate(d.getDate() - 1); } return n; }
function midnight() { const n = new Date(); n.setHours(0, 0, 0, 0); return n; }
function daysTo(date) { const [y, m, d] = String(date).split("-").map(Number); return Math.round((new Date(y, m - 1, d) - midnight()) / DAY); }
function fmtDate(date, opt) { const d = new Date(date + "T12:00"); return isNaN(d) ? "" : d.toLocaleDateString("nb-NO", opt || { weekday: "long", day: "numeric", month: "long" }); }
function dlText(n) { return n > 1 ? "om " + n + " dager" : n === 1 ? "i morgen" : n === 0 ? "i dag" : "ferdig"; }
function examsSorted() { return (S.exams || []).filter(e => e && e.date).slice().sort((a, b) => a.date.localeCompare(b.date)); }
function nextExam() { return examsSorted().map(e => Object.assign({ dl: daysTo(e.date) }, e)).find(e => e.dl >= 0) || null; }

// ---------- repetisjon ----------
// conf: "s" sikker, "u" usikker, "g" gjetter (bare når «Hvor sikker er du?» er på).
function recordMc(id, ok, conf) {
  const now = Date.now();
  const s = Object.assign({ b: null, r: 0, w: 0, l: 0, due: 0 }, S.mc[id] || {});
  const g = !ok ? 1 : conf === "u" || conf === "g" ? 2 : 3, nx = fsrs(s.b == null ? null : s, g, now);
  if (s.b == null) s.f = now;
  if (ok) s.r++; else { s.w++; if (conf === "s") s.cw = (s.cw || 0) + 1; }
  s.s = Math.round(nx.s * 1000) / 1000; s.d = Math.round(nx.d * 1000) / 1000; s.b = boxOf(s.s, g); s.due = fDue(s.s, g, now); s.l = now; S.mc[id] = s;
  const d = dayKey(), dd = (S.days[d] || [0, 0]).slice(); dd[0]++; if (ok) dd[1]++; S.days[d] = dd;
}
function recordEx(id, frac, miss) {
  const now = Date.now(), prev = S.ex[id] || {};
  const k = frac >= 0.8 ? 2 : frac >= 0.4 ? 1 : 0, g = k + 1, nx = fsrs(prev.s > 0 ? prev : null, g, now);
  S.ex[id] = { k, l: now, n: (prev.n || 0) + 1, p: Math.round(frac * 100), miss, s: Math.round(nx.s * 1000) / 1000, d: Math.round(nx.d * 1000) / 1000, due: dueAfter(g === 1 ? 1 : fIvl(nx.s), now) };
}

// ---------- runder ----------
// Velger tilfeldig ordlyd (Q eller en V) og 3 distraktorer fra poolen. Svaralternativene stokkes alltid.
function makeItem(q, rep, avoid) {
  const ds = q.d.length > 3 ? shuffle(q.d.slice()).slice(0, 3) : q.d.slice();
  const nv = opt("vary") ? (q.v || []).length : 0; let qi = 0;
  if (nv) { const pick = []; for (let i = 0; i <= nv; i++) if (i !== avoid) pick.push(i); qi = pick[Math.floor(Math.random() * pick.length)]; }
  return { id: q.id, qi, o: shuffle([{ t: q.a, c: 1 }].concat(ds.map(t => ({ t, c: 0 })))), ch: null, rep: !!rep };
}
function qText(q, it) { return it && it.qi && q.v && q.v[it.qi - 1] ? q.v[it.qi - 1] : q.q; }
function poolFor(src) {
  if (src.type === "reds") return MC.filter(q => stat(q.id) === "rod");
  if (src.type === "due") return MC.filter(q => isDue(q.id));
  if (src.type === "topic") return MC.filter(q => q.t === src.id);
  if (src.type === "theme") return MC.filter(q => (q.k || []).includes(src.id));
  if (src.type === "ids") return (src.ids || []).map(id => MCID[id]).filter(Boolean);
  const s = new Set(selected()); return MC.filter(q => s.has(q.t));
}
function labelFor(src) {
  return src.type === "reds" ? "Feil sist" : src.type === "due" ? "Repetisjon" : src.type === "topic" ? tName(src.id)
    : src.type === "theme" ? (THEME[src.id] || {}).label || "" : src.type === "ids" ? (src.label || "Feil fra forrige runde") : src.type === "daily" ? "Dagens økt" : "Blandet runde";
}
function pickRound(pool, size) {
  const now = Date.now();
  return pool.map(q => {
    const s = S.mc[q.id]; let p;
    if (!s || s.b == null) p = 1.0;
    else if (now >= (s.due || 0)) p = s.b * 0.15;
    else p = 2.5 + s.b * 0.5 + (now - (s.l || 0) < 20 * MIN ? 1.2 : 0);
    if (S.focus) p -= 1.1 * q.w;
    return { q, k: p + Math.random() };
  }).sort((a, b) => a.k - b.k).slice(0, Math.min(size, pool.length)).map(x => x.q);
}
function newRound(qs, src, mode) { return { mode: mode || "normal", items: shuffle(qs.slice()).map(q => makeItem(q)), idx: 0, n1: 0, ok1: 0, wrong: [], topics: {}, src, label: labelFor(src) }; }
function startRound(src, size) {
  const pool = poolFor(src); if (!pool.length) return;
  stopTimers(); sheet = null; R = newRound(pickRound(pool, size || S.size), src); animIdx = -1; go("quiz"); saveRound();
}
function dailyPlan() {
  const now = Date.now(), pi = planInfo();
  const due = MC.filter(q => isDue(q.id, now)).sort((a, b) => (S.mc[a.id].b - S.mc[b.id].b) || (S.mc[a.id].due - S.mc[b.id].due));
  const fresh = freshOrder(MC.filter(q => !S.mc[q.id] || S.mc[q.id].b == null));
  if (pi && pi.off) {
    // Fridag i planen: bare repetisjonene, og de er frivillige.
    const items = due.slice(0, 20);
    return { due: due.length, nDue: items.length, nNew: 0, newLeft: 0, exLeft: 0, items: items.length ? items : fresh.slice(0, 15), extra: !items.length, pi, card: null, off: true };
  }
  if (pi) {
    // Økter på 20: forfalte og dagens nye deles forholdsmessig, med minst 5 nye når det finnes.
    const newLeft = Math.max(0, pi.newT - newToday()), size = 20;
    let nNew = Math.min(newLeft, fresh.length), nDue = Math.min(due.length, size);
    if (nNew + nDue > size) { nNew = Math.min(nNew, Math.max(Math.min(nNew, 5), Math.round(size * nNew / (nNew + due.length)))); nDue = Math.min(due.length, size - nNew); nNew = Math.min(newLeft, fresh.length, size - nDue); }
    let items = due.slice(0, nDue).concat(fresh.slice(0, nNew)); const extra = !items.length;
    if (extra) { items = fresh.slice(0, 15); nNew = items.length; nDue = 0; }
    const exLeft = Math.max(0, pi.exT - exDoneToday());
    return { due: due.length, nDue, nNew, newLeft, exLeft, items, extra, pi, card: exLeft || extra ? nextCard() : null };
  }
  const nDue = Math.min(due.length, 12);
  const items = due.slice(0, nDue).concat(fresh.slice(0, Math.max(0, 15 - nDue)));
  return { due: due.length, nDue, nNew: items.length - nDue, items, card: nextCard(), pi: null };
}
// Nye spørsmål: prioriterte tema først, deretter etter valget i studieplanen (eksamensfokus, tema for tema eller svakeste tema først).
function freshOrder(list) {
  const p = S.plan ? PL() : PLDEF, pri = new Set(p.pri), ord = Object.fromEntries(TOPICS.map((t, i) => [t.id, i]));
  const tri = p.ord === "svak" ? Object.fromEntries(TOPICS.map(t => { const x = topicTriage(t.id); return [t.id, x.k === "n" ? 0.7 : x.sc]; })) : null;
  return list.map(q => ({ q, k: (pri.has(q.t) ? -20 : 0) + (p.ord === "tema" ? (ord[q.t] || 0) * 0.5 - q.w * 0.3 : p.ord === "svak" ? tri[q.t] * 4 - q.w : -q.w) + Math.random() * 0.4 })).sort((a, b) => a.k - b.k).map(x => x.q);
}
// Anbefalt rekkefølge for fritekst: forfalte (svakest først), så nye (viktigst først), så resten etter forfall.
function exOrder(list) {
  const now = Date.now(), due = [], fresh = [], rest = [];
  for (const c of list) { const s = S.ex[c.id]; if (!s) fresh.push(c); else if (now >= (s.due || 0)) due.push(c); else rest.push(c); }
  due.sort((a, b) => S.ex[a.id].k - S.ex[b.id].k || b.imp - a.imp);
  fresh.sort((a, b) => b.imp - a.imp || a.rnd - b.rnd);
  rest.sort((a, b) => (S.ex[a.id].due || 0) - (S.ex[b.id].due || 0));
  return due.concat(fresh, rest);
}
function nextCard(excl) {
  const now = Date.now();
  const c = exOrder(EX.filter(x => x.id !== excl))[0];
  return c && (!S.ex[c.id] || now >= (S.ex[c.id].due || 0)) ? c : null;
}
function startDaily() { const p = dailyPlan(); if (!p.items.length) return; stopTimers(); R = newRound(p.items, { type: "daily" }); animIdx = -1; go("quiz"); saveRound(); }
function cbmOn() { return !!S.cbm && R && R.mode !== "lyn"; }
function pickOpt(i) { const it = R && R.items[R.idx]; if (!it || it.ch !== null || !it.o[i]) return; it.pick = it.pick === i ? null : i; render(); }
function answer(i, conf) {
  const it = R && R.items[R.idx]; if (!it || it.ch !== null || !it.o[i]) return;
  it.st0 = stat(it.id); it.ch = i; it.cf = conf || null; it.pick = null;
  const ok = !!it.o[i].c, q = MCID[it.id];
  recordMc(it.id, ok, conf);
  if (!it.rep) {
    R.n1++; if (ok) R.ok1++; else R.wrong.push(it.id); const tp = R.topics[q.t] || [0, 0]; tp[0]++; if (ok) tp[1]++; R.topics[q.t] = tp;
    if (conf) { R.conf = R.conf || {}; const v = (R.conf[conf] || [0, 0]).slice(); v[0]++; if (ok) v[1]++; R.conf[conf] = v; }
  }
  if (R.mode === "lyn") { touch(); render(); clearTimeout(lynWait); lynWait = setTimeout(nextQ, ok ? 700 : 1800); return; }
  // Feil kommer igjen om fire spørsmål, «sikker, men feil» allerede om to. Riktig gjetning sjekkes én gang til senere i runden.
  if (!ok && !it.rep) R.items.splice(Math.min(R.items.length, R.idx + (conf === "s" ? 2 : 4)), 0, makeItem(q, true, it.qi));
  else if (ok && conf === "g" && !it.rep) R.items.splice(Math.min(R.items.length, R.idx + 6), 0, makeItem(q, true, it.qi));
  touch(); saveRound(); render();
  const fb = document.getElementById("fb");
  if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: "nearest", behavior: REDUCE.matches ? "auto" : "smooth" });
  const nb = document.getElementById("nextbtn"); if (nb) { try { nb.focus({ preventScroll: true }); } catch (e) {} }
}
function nextQ() {
  if (!R) return; clearTimeout(lynWait);
  if (R.mode === "lyn") {
    if (Date.now() >= R.endAt) return finishLyn();
    R.idx++; if (R.idx >= R.items.length) { R.items = R.items.concat(shuffle(LYN[R.kind].slice()).map(q => makeItem(q))); }
    render(); return;
  }
  if (R.idx < R.items.length - 1) { R.idx++; saveRound(); render(); scrollTop(); }
  else { clearRound(); go("result"); }
}
function startLyn(kind) {
  if (!LYN[kind] || !LYN[kind].length) return;
  stopTimers(); R = newRound(LYN[kind], { type: "lyn", id: kind }, "lyn"); R.kind = kind; R.label = "Lynrunde · " + LYNNAME[kind].toLowerCase(); R.endAt = Date.now() + 60e3;
  animIdx = -1; go("quiz");
  lynTimer = setInterval(() => { const el = document.getElementById("timer"); const left = R ? R.endAt - Date.now() : 0; if (el) { el.textContent = mmss(left); el.classList.toggle("low", left < 10e3); } if (left <= 0) finishLyn(); }, 250);
}
function finishLyn() { if (!R || R.mode !== "lyn") return; stopTimers(); const prev = S.lyn[R.kind] || 0; R.record = R.ok1 > prev; if (R.ok1 > prev) { S.lyn = Object.assign({}, S.lyn, { [R.kind]: R.ok1 }); touch(); } go("result"); }
function stopTimers() { clearInterval(lynTimer); lynTimer = null; clearTimeout(lynWait); clearInterval(pvTimer); pvTimer = null; clearInterval(csTimer); csTimer = null; }

// ---------- fritekst (eksamensoppgaver) ----------
function exFilters() {
  return { alle: EX, gjengangere: EX.filter(c => c.imp >= 2), ny: EX.filter(c => !S.ex[c.id]), svake: EX.filter(c => S.ex[c.id] && S.ex[c.id].k === 0) };
}
function queueFor(kind, id) {
  if (kind === "list") return exList().map(c => c.id);
  if (kind === "topic" && EXID[id]) return exOrder(EXBYT[EXID[id].t] || []).map(c => c.id);
  if (kind === "one") return [id];
  return exOrder(EX).map(c => c.id);
}
// Én oppgave fra listene, eller en oppgave i en økt (PV). I en økt hentes svar og vurdering fra økten.
function startTask(id, o) {
  o = o || {};
  const c = EXID[id]; if (!c) return;
  const inS = !!(o.inS && PV);
  let queue = inS ? PV.ids : o.queue || (OP && !OP.inS && OP.queue) || [id]; if (!queue.includes(id)) queue = [id];
  const rv = inS && PV.done;
  OP = { id, queue, step: rv || o.step === "sjekk" ? "sjekk" : "svar", warm: [], wi: 0, text: inS ? PV.ans[id] || "" : DRAFT[id] || "", checked: inS && PV.chk[id] ? PV.chk[id].slice() : [], fb: inS ? PV.fb[id] || null : null, busy: false, inS, rv, err: "", saved: inS && PV.res[id] != null, frac: inS ? PV.res[id] || 0 : 0 };
  if (!inS) sessFor(queue);
  sheet = null; go(inS ? "prove" : "oppgave");
}
// Enkeltoppgaver på rad: samme oppgaveliste fortsetter økten. En ny liste, eller mer enn seks timer siden sist, starter en ny.
function sessFor(queue) {
  const key = queue.join(",");
  if (!SESS || SESS.key !== key || Date.now() - SESS.at > 6 * 3600e3) SESS = { key, ids: queue.slice(), ans: {}, at: Date.now(), hide: false };
  return SESS;
}
// Bare svar du faktisk har jobbet med telles (et gammelt utkast som bare vises, teller ikke).
function sessNote() {
  if (!OP || OP.inS || !SESS || !SESS.ids.includes(OP.id)) return;
  const t = OP.text.trim(); if (t) SESS.ans[OP.id] = t; else delete SESS.ans[OP.id];
  SESS.at = Date.now(); SESS.hide = false;
}
function startWarm() {
  const c = EXID[OP.id]; OP.warm = c.warm.map(x => MCID[x]).filter(Boolean).map(q => makeItem(q)); OP.wi = 0;
  if (OP.warm.length) { OP.step = "warm"; render(); scrollTop(); }
}
function syncText() {
  const ta = document.getElementById("svartekst"); if (!ta || !OP) return;
  OP.text = ta.value;
  if (OP.inS && PV) { if (ta.value.trim()) PV.ans[OP.id] = ta.value; else delete PV.ans[OP.id]; } else setDraft(OP.id, OP.text);
}
// Sensorveiledningen: kjernepunktene teller dobbelt.
function ptW(c, i) { return c.kp && c.kp.includes(i) ? 2 : 1; }
function fracOf(c, checked) { let t = 0, h = 0; c.p.forEach((_, i) => { const w = ptW(c, i); t += w; if (checked.includes(i)) h += w; }); return t ? h / t : 0; }
function saveTask() {
  const c = EXID[OP.id], frac = fracOf(c, OP.checked);
  const miss = c.p.map((_, i) => i).filter(i => !OP.checked.includes(i));
  recordEx(OP.id, frac, miss); OP.saved = true; OP.frac = frac;
  if (OP.inS && PV) { PV.res[OP.id] = frac; PV.chk[OP.id] = OP.checked.slice(); if (OP.fb) PV.fb[OP.id] = OP.fb; else delete PV.fb[OP.id]; savePV(); mockRecord(); }
  touch();
  return frac;
}
function taskMove(delta) {
  syncText();
  if (OP.step === "sjekk" && !OP.saved && (OP.checked.length || OP.fb)) { const f = saveTask(); toast("Lagret: " + pct(f)); }
  const i = OP.queue.indexOf(OP.id) + delta;
  if (i < 0) return;
  if (i >= OP.queue.length) { OP = null; EXV = "oppgaver"; go("eksamen"); return; }
  startTask(OP.queue[i], { queue: OP.queue });
}

// ---------- økter: flere fritekstoppgaver eller en prøveeksamen ----------
// Du velger antall, om fasit kommer etter hver oppgave eller til slutt, og om det skal være klokke. Økten lagres underveis, så den kan fortsettes.
function drawMock(g, size) {
  size = Math.min(size || g.size, g.ids.length);
  if (size >= g.ids.length) return g.ids.slice();
  // Høyst noen få per tema, litt oftere oppgaver du ikke har tatt eller bommet på.
  const sc = g.ids.map(id => { const s = S.ex[id]; return { id, k: Math.random() + (s ? (s.k === 0 ? -0.35 : 0.2 + 0.2 * s.k) : -0.15) }; }).sort((a, b) => a.k - b.k);
  const out = [], per = {}, cap = Math.max(2, Math.ceil(size / 8));
  for (const x of sc) { const t = EXID[x.id].t; if ((per[t] || 0) >= cap) continue; out.push(x.id); per[t] = (per[t] || 0) + 1; if (out.length >= size) break; }
  for (const x of sc) { if (out.length >= size) break; if (!out.includes(x.id)) out.push(x.id); }
  if (g.whole) { const pos = Object.fromEntries(g.ids.map((id, i) => [id, i])); return out.sort((a, b) => pos[a] - pos[b]); }
  const ord = Object.fromEntries(TOPICS.map((t, i) => [t.id, i]));
  return out.sort((a, b) => (ord[EXID[a].t] == null ? 99 : ord[EXID[a].t]) - (ord[EXID[b].t] == null ? 99 : ord[EXID[b].t]));
}
function sessPool(t) { return t && EXBYT[t] ? EXBYT[t] : EX; }
function startSession(cfg) {
  let ids = [], label = "";
  const w = {};
  if (cfg.kind === "mock") {
    const g = MOCKID[cfg.g]; if (!g || !g.ids.length) return;
    ids = drawMock(g, cfg.n || g.size); label = g.label;
    for (const id of ids) w[id] = g.w[id] || 1;
  } else {
    const pool = sessPool(cfg.t), list = cfg.ord === "rnd" ? shuffle(pool.slice()) : exOrder(pool);
    ids = list.slice(0, cfg.n ? Math.min(cfg.n, list.length) : list.length).map(c => c.id); label = cfg.t ? tName(cfg.t) : "Fritekst";
    for (const id of ids) w[id] = 1;
  }
  if (!ids.length) return;
  stopTimers(); sheet = null; OP = null;
  const now = Date.now();
  PV = { cfg: Object.assign({}, cfg), kind: cfg.kind === "mock" ? "mock" : "fri", code: cfg.kind === "mock" ? cfg.g : null, label, ids, w, fasit: cfg.fasit === "hver" ? "hver" : "slutt", clock: ["opp", "per", "alle"].includes(cfg.clock) ? cfg.clock : "av", min: +cfg.min || 8, idx: 0, start: now, last: now, tot: 0, tk: {}, ans: {}, res: {}, chk: {}, fb: {}, done: false, bz: null };
  savePV(); startTask(ids[0], { inS: true }); pvStart();
}
function pvStart() { clearInterval(pvTimer); pvTimer = PV && !PV.done ? setInterval(pvTick, 1000) : null; }
function savePV(p) { p = p || PV; try { if (p) localStorage.setItem(KEY + "-sess", JSON.stringify(Object.assign({}, p, { bz: null }))); } catch (e) {} }
// Den lagrede økten er den samme som p (for eksempel når Claude blir ferdig etter at du har gått ut av resultatet).
function storedIs(p) { const q = loadPV(); return !!q && q.start === p.start; }
function clearPV() { try { localStorage.removeItem(KEY + "-sess"); } catch (e) {} }
function loadPV() { try { const p = JSON.parse(localStorage.getItem(KEY + "-sess") || "null"); if (p && Array.isArray(p.ids) && p.ids.length && p.ids.every(id => EXID[id]) && p.ans && p.res) { if (p.kind === "mock" && MOCKID[p.code]) p.label = MOCKID[p.code].label; return p; } } catch (e) {} return null; }
// Klokka går bare mens du skriver (ikke mens du ser fasit), og står stille når appen ikke er synlig.
function pvRunning() { return !!(PV && !PV.done && OP && OP.inS && OP.step === "svar" && view === "prove" && document.visibilityState !== "hidden"); }
function pvTick() {
  if (!PV) return;
  const now = Date.now(), d = Math.min(5000, Math.max(0, now - (PV.last || now))); PV.last = now;
  if (!pvRunning()) { paintClock(); return; }
  PV.tot += d; PV.tk[OP.id] = (PV.tk[OP.id] || 0) + d;
  paintClock();
  if (now - (PV.sv || 0) > 15000) { PV.sv = now; syncText(); savePV(); }
  if (PV.clock === "per" && PV.tk[OP.id] >= PV.min * 60e3) timeUp();
  else if (PV.clock === "alle" && PV.tot >= PV.min * 60e3 * PV.ids.length) sessEnd("Tiden er ute");
}
function clockLeft() { if (!PV) return 0; return PV.clock === "per" ? PV.min * 60e3 - (PV.tk[OP && OP.id] || 0) : PV.clock === "alle" ? PV.min * 60e3 * PV.ids.length - PV.tot : 0; }
function clockLow() { return !!PV && (PV.clock === "per" || PV.clock === "alle") && clockLeft() < 60e3; }
function clockText() { return !PV ? "" : PV.clock === "opp" ? mmss(PV.tot) : PV.clock === "per" || PV.clock === "alle" ? mmss(clockLeft()) : ""; }
function paintClock() { const el = document.getElementById("pvtime"); if (!el || !PV) return; el.textContent = clockText(); el.classList.toggle("low", clockLow()); el.classList.toggle("ok", !clockLow()); }
function timeUp() {
  syncText(); sessKeep();
  if (PV.fasit === "hver") { OP.step = "sjekk"; OP.err = ""; render(); scrollTop(); toast("Tiden er ute – her er fasit"); return; }
  if (PV.idx + 1 >= PV.ids.length) sessEnd("Tiden er ute"); else { sessGo(PV.idx + 1); toast("Tiden er ute – neste oppgave"); }
}
// Svaret og eventuell vurdering lagres i økten før du går videre.
function sessKeep() {
  if (!OP || !OP.inS || !PV) return;
  if (OP.text.trim()) PV.ans[OP.id] = OP.text; else delete PV.ans[OP.id];
  if (OP.step === "sjekk" && !OP.saved && (OP.checked.length || OP.fb) && (!PV.done || (PV.ans[OP.id] || "").trim())) saveTask();
  savePV();
}
function sessGo(i) {
  if (!PV) return; syncText(); sessKeep();
  if (i < 0) return;
  if (PV.done) { if (i >= PV.ids.length) { OP = null; go("prove"); scrollTop(); return; } startTask(PV.ids[i], { inS: true }); return; }
  if (i >= PV.ids.length) { sessEnd(); return; }
  PV.idx = i; PV.last = Date.now(); savePV(); startTask(PV.ids[i], { inS: true });
}
function sessEnd(why) {
  if (!PV) return;
  syncText(); sessKeep();
  PV.done = true; PV.end = Date.now(); stopTimers(); OP = null; savePV(); mockRecord();
  go("prove"); scrollTop(); if (why) toast(why);
}
// Score: vektet snitt av vurderte oppgaver. Eksamensscoren (prøveeksamen) teller ubesvarte oppgaver som 0 og vises når alt er vurdert.
function sessStats(p) {
  p = p || PV; const s = { n: p.ids.length, ans: 0, done: 0, todo: 0, sw: 0, sp: 0, aw: 0 };
  for (const id of p.ids) {
    const w = p.w[id] || 1, a = !!(p.ans[id] || "").trim(), r = p.res[id];
    s.aw += w; if (a) s.ans++;
    if (r != null) { s.done++; s.sw += w; s.sp += w * r; } else if (a) s.todo++;
  }
  s.pct = s.sw ? s.sp / s.sw : null;
  s.exam = s.todo ? null : s.aw ? s.sp / s.aw : 0;
  return s;
}
function mockRecord(p) {
  p = p || PV; if (!p || p.kind !== "mock" || !p.done || !p.code) return;
  const st = sessStats(p); if (st.exam == null || (!st.ans && !st.done)) return;
  const e = { d: dayKey(new Date(p.start)), ts: p.start, pct: Math.round(st.exam * 100), t: Math.round(p.tot / 1000), n: p.ids.length, u: Date.now() };
  const list = (S.mock[p.code] || []).filter(x => x.ts !== p.start).concat([e]).sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-10);
  S.mock = Object.assign({}, S.mock, { [p.code]: list }); touch();
}
function sessLeave() { const st = PV && PV.done ? sessStats() : null; if (!st || !st.todo) clearPV(); else savePV(); PV = null; OP = null; stopTimers(); }

// ---------- vurdering med Claude ----------
const SENSOR = "Vurder etter sensorveiledningen: kjernepunktene (★) må med for god uttelling og teller dobbelt. Regn et punkt som dekket når hovedpoenget er med, også med andre ord. Trekk for faglige feil, også de vanlige feilene som er listet.";
function keyText(c) { return c.p.map((p, i) => (i + 1) + ". " + (c.kp && c.kp.includes(i) ? "★ " : "") + p).join("\n"); }
function errText(c) { return (c.vf || []).length ? "\n\nVanlige feil å se etter:\n" + c.vf.map(f => "- " + f).join("\n") : ""; }
function sensorText(c) { return "Sensorveiledning (★ = kjernepunkt):\n" + keyText(c) + errText(c); }
// Feilmeldinger fra Claude-kallene. Ukjente feil viser koden, så de kan spores.
const CLAUDE_OFF = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled"];
function claudeErr(e, chat) {
  const c = e && e.code, self = chat ? "" : " Se fasit og kryss av selv.";
  if (c === "not_granted") return "Appen har ikke fått lov til å bruke Claude." + self;
  if (c === "sampling_disabled" || c === "capability_disabled" || c === "not_declared") return "Claude er ikke tilgjengelig i denne visningen." + self;
  if (c === "rate_limited") return "Claude har mye å gjøre, eller du har nådd grensen din for nå. Prøv igjen om litt.";
  if (c === "session_expired") return "Du må logge inn i Claude på nytt.";
  if (c === "refused") return "Claude ville ikke svare på dette. Prøv med et ordentlig svar.";
  if (c === "upstream_error" || c === "empty_completion" || c === "invalid_json") return "Claude svarer ikke akkurat nå (" + c + ")." + (chat ? " Prøv igjen om litt." : " Få poeng fra ChatGPT, Gemini eller Claude under, eller se fasit og kryss av selv.");
  return "Fikk ikke svar fra Claude" + (c ? " (" + c + ")" : "") + ". Prøv igjen" + (chat ? "." : ", eller få poeng fra ChatGPT, Gemini eller Claude under.");
}
function parseLoose(t) { const s = String(t || ""); try { return JSON.parse(s); } catch (e) {} const m = s.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch (e) {} } return null; }
// sample.json først. Gir den ugyldig JSON, leses svaret tolerant i stedet for å spørre på nytt; bare en eldre app uten json får et vanlig kall.
async function claudeJson(prompt, tier) {
  let plain = typeof cloud.sample.json !== "function", val = null;
  if (!plain) {
    try { val = await cloud.sample.json(prompt, { modelTier: tier }); }
    catch (e) { if (e && e.code === "invalid_json") val = parseLoose(e.text); else if (e && e.code === "capability_removed") plain = true; else throw e; }
  }
  if (plain) { const r = await cloud.sample(prompt, { modelTier: tier }); val = parseLoose(r && r.text); }
  if (!val || typeof val !== "object" || Array.isArray(val)) throw { code: "invalid_json" };
  return val;
}
// Ett nytt forsøk, med den raske modellen, når Claude svarer med en forbigående feil. Aldri flere.
const CLAUDE_RETRY = ["upstream_error", "empty_completion", "invalid_json"];
async function claudeRetry(prompt) {
  try { return await claudeJson(prompt, "default"); }
  catch (e) {
    if (!(e && CLAUDE_RETRY.includes(e.code)) || !cloud.sample) throw e;
    try { console.warn("Claude: nytt forsøk etter", e.code); } catch (x) {}
    await new Promise(r => setTimeout(r, 1200));
    if (!cloud.sample) throw e;
    return await claudeJson(prompt, "quick");
  }
}
function fbFrom(r) { const arr = x => Array.isArray(x) ? x.map(String) : []; return { dekket: Array.isArray(r.dekket) ? r.dekket : [], mangler: arr(r.mangler), feil: arr(r.feil), tilbakemelding: String(r.tilbakemelding || ""), prosent: isFinite(+r.prosent) && r.prosent !== null && r.prosent !== "" ? +r.prosent : null }; }
async function askClaude() {
  const op = OP, c = EXID[op.id]; if (!cloud.sample || op.busy) return;
  op.busy = true; op.err = ""; render();
  const prompt = "Du er sensor på en eksamen i " + SUBJECT + " for paramedisinstudenter. " + SENSOR + " Vær vennlig, enkel og konkret, og skriv på norsk bokmål.\n\nOppgave:\n" + c.q +
    "\n\n" + sensorText(c) + "\n\nStudentens svar:\n" + op.text +
    '\n\nSvar bare med JSON på denne formen: {"dekket":[numrene på punktene studenten har fått med],"mangler":["kort om det viktigste som mangler, kjernepunktene først"],"feil":["faglige feil i svaret, tom liste hvis ingen"],"tilbakemelding":"2–3 enkle og konkrete setninger","prosent":tall fra 0 til 100}';
  try {
    const val = await claudeRetry(prompt);
    if (OP !== op) return;
    op.fb = fbFrom(val); op.saved = false;
    op.checked = [...new Set(op.fb.dekket.map(n => +n - 1).filter(i => i >= 0 && i < c.p.length))]; op.step = "sjekk";
    if (op.inS) saveTask();
  } catch (e) {
    if (e && CLAUDE_OFF.includes(e.code)) cloud.sample = null;
    op.err = claudeErr(e);
    try { console.warn("Claude-vurdering feilet:", e && e.code, e && e.message); } catch (x) {}
  } finally { op.busy = false; }
  if (OP === op && (view === "oppgave" || view === "prove")) { render(); scrollTop(); }
}
// Samlet vurdering i appen: tre og tre oppgaver per kall, så svarene blir grundige og en feil ikke stopper alt.
function batchJsonPrompt(p, ids) {
  return "Du er sensor på eksamen i " + SUBJECT + " for paramedisinstudenter. Vurder hvert svar for seg. " + SENSOR + " Vær vennlig, enkel og konkret, på norsk bokmål.\n\n" +
    ids.map((id, i) => { const c = EXID[id]; return "— Oppgave " + (i + 1) + " —\n" + c.q + "\n\n" + sensorText(c) + "\n\nStudentens svar:\n" + String(p.ans[id] || "").trim(); }).join("\n\n") +
    '\n\nSvar bare med JSON på denne formen: {"oppgaver":[{"nr":1,"dekket":[numrene på punktene studenten har fått med],"mangler":["kort om det viktigste som mangler"],"feil":["faglige feil, tom liste hvis ingen"],"tilbakemelding":"1–2 enkle og konkrete setninger","prosent":tall fra 0 til 100}]}, med ett element per oppgave i samme rekkefølge.';
}
function applyClaude(p, id, r) {
  const c = EXID[id], fb = fbFrom(r), chk = [...new Set(fb.dekket.map(n => +n - 1).filter(i => i >= 0 && i < c.p.length))], frac = fracOf(c, chk);
  recordEx(id, frac, c.p.map((_, i) => i).filter(i => !chk.includes(i)));
  p.fb[id] = fb; p.chk[id] = chk; p.res[id] = frac;
}
async function claudeBatch() {
  if (!cloud.sample || !PV || !PV.done || (PV.bz && PV.bz.run)) return;
  const p = PV, todo = p.ids.filter(id => (p.ans[id] || "").trim() && p.res[id] == null);
  if (!todo.length) return;
  p.bz = { run: true, n: todo.length, i: 0, err: "" }; render();
  for (let k = 0; k < todo.length; k += 3) {
    const chunk = todo.slice(k, k + 3);
    try {
      const val = await claudeRetry(batchJsonPrompt(p, chunk)), arr = Array.isArray(val.oppgaver) ? val.oppgaver : [];
      chunk.forEach((id, j) => { const r = arr.find(x => x && +x.nr === j + 1) || arr[j]; if (r && typeof r === "object") applyClaude(p, id, r); });
    } catch (e) {
      if (e && CLAUDE_OFF.includes(e.code)) cloud.sample = null;
      p.bz.err = claudeErr(e, true); try { console.warn("Samlet vurdering feilet:", e && e.code); } catch (x) {} break;
    }
    p.bz.i = Math.min(todo.length, k + chunk.length); touch();
    if (PV === p) { savePV(); if (view === "prove" && !OP) render(); } else if (storedIs(p)) savePV(p);
  }
  p.bz.run = false; mockRecord(p);
  if (PV === p) { savePV(); if (view === "prove" && !OP) render(); } else if (storedIs(p)) { if (sessStats(p).todo) savePV(p); else clearPV(); if (!FULL.includes(view) && !typing()) render(); }
}

// ---------- vurdering fra ChatGPT, Gemini eller Claude (utenfor appen) ----------
function ptsText(c) { return c.pts ? String(c.pts).replace(".", ",") + " p" : ""; }
function aiPromptFor(c, text) {
  const t = String(text || "").trim();
  const task = "Oppgave" + (c.pts ? " (" + ptsText(c) + " på eksamen)" : "") + ":\n" + c.q + "\n\n" + sensorText(c);
  if (!t) return "Jeg øver til eksamen i " + SUBJECT + " (paramedisin). Forklar enkelt hva oppgaven under spør om, og skriv et godt eksempelsvar som dekker kjernepunktene (★) i sensorveiledningen. Skriv kort og konkret på norsk bokmål.\n\n" + task;
  return "Du er sensor på eksamen i " + SUBJECT + " for paramedisinstudenter. Vurder svaret mitt ærlig. " + SENSOR + "\n\nSvar i denne rekkefølgen:\n1. Poeng: X av 10 (og omtrent hvor mange prosent det er)\n2. Dette fikk jeg med (kort, punkt for punkt mot sensorveiledningen)\n3. Dette mangler eller er feil, med kjernepunktene først\n4. Et kort eksempel på et svar som gir full uttelling\n\nSkriv kort og konkret på norsk bokmål.\n\n" + task + "\n\nMitt svar:\n" + t;
}
function aiPrompt() { return aiPromptFor(EXID[OP.id], OP.text); }
// Samlet vurdering: alle besvarte oppgaver i økten (pv) eller enkeltoppgavene du har tatt på rad (sess), i én melding.
function batchItems(kind) {
  if (kind === "pv") {
    if (!PV) return [];
    return PV.ids.map(id => ({ c: EXID[id], text: String(OP && OP.inS && !PV.done && OP.id === id ? OP.text : PV.ans[id] || "").trim() })).filter(x => x.c && x.text);
  }
  if (!SESS) return [];
  return SESS.ids.filter(id => SESS.ans[id]).map(id => ({ c: EXID[id], text: SESS.ans[id] })).filter(x => x.c);
}
function batchPrompt(items, label) {
  const parts = items.map((x, i) => "— Oppgave " + (i + 1) + " · " + tName(x.c.t) + (x.c.pts ? " · " + ptsText(x.c) : "") + " —\n" + x.c.q + "\n\n" + sensorText(x.c) + "\n\nMitt svar:\n" + x.text);
  return "Du er sensor på eksamen i " + SUBJECT + " for paramedisinstudenter. Under er " + items.length + " oppgaver" + (label ? " fra " + label : "") + " med sensorveiledning og svarene mine. Vurder hver oppgave for seg, og vær ærlig. " + SENSOR + "\n\nFor hver oppgave:\n• Poeng: X av 10\n• Én setning om hva jeg fikk med\n• Det viktigste som mangler eller er feil\n\nTil slutt:\n• En tabell med oppgavenummer og poeng\n• Samlet score i prosent" + (items.some(x => x.c.pts) ? " (vekt etter poeng der det står)" : "") + "\n• De tre viktigste tingene jeg bør øve mer på før eksamen\n\nSkriv kort og konkret på norsk bokmål.\n\n" + parts.join("\n\n");
}
function aiText(kind) {
  if (kind === "one") return OP && EXID[OP.id] ? aiPromptFor(EXID[OP.id], OP.text) : "";
  const items = batchItems(kind); if (!items.length) return "";
  return batchPrompt(items, kind === "pv" && PV ? PV.label : "");
}
// Lenker som åpner ChatGPT, Gemini eller Claude utenfor appen. ChatGPT og Claude tar imot teksten i lenken; teksten kopieres i tillegg, så den kan limes inn (Gemini tar den bare slik, og lange tekster går ikke i en lenke).
function aiLinks(text) {
  const e = encodeURIComponent(text), ok = u => u.length <= 7000;
  return { gpt: ok("https://chatgpt.com/?q=" + e) ? "https://chatgpt.com/?q=" + e : "https://chatgpt.com/", gem: "https://gemini.google.com/app", cla: ok("https://claude.ai/new?q=" + e) ? "https://claude.ai/new?q=" + e : "https://claude.ai/new" };
}
const AIS = [["gpt", "ChatGPT", "#10a37f"], ["gem", "Gemini", "#4285f4"], ["cla", "Claude", "#d97757"]];
function aiChips(kind) {
  const L = aiLinks(aiText(kind) || " ");
  return `<div class="aichips">${AIS.map(([k, l, col]) => `<a class="aichip" href="${esc(L[k])}" target="_blank" rel="noopener" data-act="aiq" data-ai="${k}" data-k="${kind}" style="--c:${col}"><i></i>${l}</a>`).join("")}</div>`;
}
// Lenkene oppdateres mens du skriver, så de alltid har med det siste svaret.
let aiTimer = null;
function refreshAiLinks() {
  clearTimeout(aiTimer);
  aiTimer = setTimeout(() => { const cache = {}; document.querySelectorAll(".aichip[data-k]").forEach(a => { const k = a.dataset.k; if (!(k in cache)) cache[k] = aiLinks(aiText(k) || " "); a.href = cache[k][a.dataset.ai]; }); }, 200);
}
async function copyText(t) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return true; } } catch (e) {}
  try {
    const ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
    document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); const ok = document.execCommand && document.execCommand("copy"); ta.remove(); if (ok) return true;
  } catch (e) {}
  return false;
}

// ---------- spør Claude (chat) ----------
const TUTOR = "Du er en tålmodig faglærer i " + SUBJECT + " for paramedisinstudenter. Svar på norsk bokmål, kort (helst under 150 ord), enkelt og konkret, uten overskrifter. Bruk gjerne et kort eksempel fra ambulansetjenesten når det hjelper. Hvis noe i konteksten ser faglig feil ut, si det.";
function chatContext(kind, id) {
  if (kind === "task" && OP) {
    const c = EXID[OP.id];
    return { title: c.q, ctx: "Eksamensoppgave:\n" + c.q + "\n\nFasit (punkter):\n" + keyText(c) + "\n\n" + (OP.text.trim() ? "Studentens svar:\n" + OP.text.trim() : "Studenten har ikke skrevet noe svar.") + (OP.fb && OP.fb.tilbakemelding ? "\n\nVurdering studenten har fått: " + OP.fb.tilbakemelding : ""),
      sugg: OP.text.trim() ? ["Hva manglet i svaret mitt?", "Skriv et modellsvar", "Forklar fasit enklere", "Hvordan kan jeg huske dette?"] : ["Skriv et modellsvar", "Forklar fasit enklere", "Hvordan kan jeg huske dette?"] };
  }
  if (kind === "case" && CS && CS.items[CS.idx]) {
    const c = CASEID[CS.id], it = CS.items[CS.idx], st = it.st, y = it.y;
    const right = y === "tekst" ? st.p.join("; ") : y === "rekke" ? st.a.map((a, i) => (i + 1) + ". " + a).join(" ") : Array.isArray(st.a) ? st.a.join("; ") : st.a;
    const mine = y === "valg" ? (it.ch != null ? (it.o[it.ch].c ? "Studenten svarte riktig." : "Studenten valgte: " + it.o[it.ch].t) : "")
      : y === "flere" ? (it.done ? "Studenten valgte: " + it.sel.map(i => it.o[i].t).join("; ") : "")
      : y === "rekke" ? (it.done ? "Studentens rekkefølge: " + it.ord.map((i, k) => (k + 1) + ". " + it.o[i].t).join(" ") : "")
      : (it.txt.trim() ? "Studentens svar: " + it.txt.trim() : "");
    return { title: st.q, ctx: "Pasientkasus: " + c.title + "\n" + c.intro + (st.s ? "\nSituasjon nå: " + st.s : "") + "\n\nSpørsmål: " + st.q + (it.o && y !== "rekke" ? "\nAlternativer:\n" + it.o.map((o, i) => LETTERS[i] + ") " + o.t).join("\n") : "") + "\nRiktig svar: " + right + (mine ? "\n" + mine : "") + "\nForklaring i appen: " + st.e,
      sugg: ["Forklar enklere", y === "valg" || y === "flere" ? "Hvorfor er de andre feil?" : "Hvorfor er dette riktig?", "Hva gjør jeg videre med pasienten?"] };
  }
  const q = MCID[id]; if (!q) return null;
  let it = null;
  if (R && R.items[R.idx] && R.items[R.idx].id === id) it = R.items[R.idx];
  else if (OP && OP.step === "warm" && OP.warm[OP.wi] && OP.warm[OP.wi].id === id) it = OP.warm[OP.wi];
  const ch = it && it.ch !== null ? it.o[it.ch] : null, qt = qText(q, it);
  return { title: qt, ctx: "Flervalgsspørsmål: " + qt + (it ? "\nAlternativer:\n" + it.o.map((o, i) => LETTERS[i] + ") " + o.t).join("\n") : "") + "\nRiktig svar: " + q.a + (ch ? (ch.c ? "\nStudenten svarte riktig." : "\nStudenten valgte: " + ch.t) : "") + "\nForklaring i appen: " + q.e + (q.h ? "\nHuskeregel: " + q.h : ""),
    sugg: ["Forklar enklere", "Hvorfor er de andre feil?", "Gi et eksempel fra ambulansen", "Lag et lignende spørsmål"] };
}
function openChat(kind, id) {
  if (!cloud.sample) return;
  const c = chatContext(kind, id); if (!c) return;
  CH = { kind, id, title: c.title, pre: TUTOR + "\n\nKontekst fra øve-appen:\n" + c.ctx, sugg: c.sugg, msgs: [], show: [], busy: false, err: "", back: view, scroll: window.scrollY || 0, draft: "" };
  go("chat");
}
function closeChat() {
  if (!CH) return go(fromTab);
  try { if (CH.abort) CH.abort.abort(); } catch (e) {}
  const back = CH.back, y = CH.scroll; CH = null;
  view = back; render(); window.scrollTo(0, y);
}
function md(t) {
  const lines = esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split("\n");
  let out = "", list = false, para = [];
  const flush = () => { if (para.length) { out += "<p>" + para.join("<br>") + "</p>"; para = []; } };
  for (const ln of lines) {
    const m = ln.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (m) { flush(); if (!list) { out += "<ul>"; list = true; } out += "<li>" + m[1] + "</li>"; continue; }
    if (list) { out += "</ul>"; list = false; }
    if (!ln.trim()) { flush(); continue; }
    para.push(ln.replace(/^#+\s*/, ""));
  }
  flush(); if (list) out += "</ul>";
  return out;
}
async function sendChat(text) {
  text = String(text || "").trim(); if (!text || !CH || CH.busy || !cloud.sample) return;
  const ch = CH, first = !ch.msgs.length;
  ch.msgs.push({ role: "user", content: first ? ch.pre + "\n\nStudentens spørsmål: " + text : text });
  ch.show.push({ me: 1, t: text }); const bub = { me: 0, t: "", wait: 1 }; ch.show.push(bub);
  ch.busy = true; ch.err = ""; ch.draft = "";
  const ta = document.getElementById("chatin"); if (ta) { ta.value = ""; ta.style.height = ""; }
  paintChat(true);
  const ctrl = typeof AbortController === "function" ? new AbortController() : null; ch.abort = ctrl;
  try {
    const r = await cloud.sample(ch.msgs.slice(), { modelTier: "default", cache: false, signal: ctrl ? ctrl.signal : undefined, onText: o => { if (o && typeof o.text === "string" && o.text) { bub.t = o.text; bub.wait = 0; if (CH === ch) paintBubble(bub); } } });
    bub.t = (r && r.text) || bub.t; bub.wait = 0;
    if (!bub.t) throw { code: "empty" };
    ch.msgs.push({ role: "assistant", content: bub.t });
  } catch (e) {
    ch.show.pop(); ch.msgs.pop();
    if (e && e.name === "AbortError") { /* lukket */ }
    else { if (e && CLAUDE_OFF.includes(e.code)) cloud.sample = null; ch.err = claudeErr(e, true); }
  }
  ch.busy = false; ch.abort = null;
  if (CH === ch && view === "chat") paintChat(true);
}

// ---------- kasuser ----------
// Tre måter: eksamen (spørsmål om sykdomslære rundt pasienten, som på eksamen), steg for steg (A, B, C, D og E én om gangen, med
// tilbakemelding etter hver bokstav) og fritt (faner for A–E, Spør og Tiltak, med gjennomgang til slutt). Menyene er like i alle kasus.
// Undersøkelser koster aldri tid eller poeng. Det som teller, er tiltakene: kritisk, nyttig, unødvendig eller skadelig.
// Pasienten endrer seg bare i skrevne hendelser (trinn med S), og W forklarer hvorfor. Feil svar gjør ikke pasienten dårligere.
const CLV = ["eksamen", "klinisk", "fritt"], CLVNAME = { eksamen: "Eksamen", klinisk: "Steg for steg", fritt: "Fritt" }, CLVKEY = { eksamen: "e", klinisk: "k", fritt: "f" };
const KG = ["A", "B", "C", "D", "E"], KGALL = ["A", "B", "C", "D", "E", "S", "V"];
const KGN = { A: "Luftvei", B: "Pust", C: "Sirkulasjon", D: "Bevissthet", E: "Eksponering", S: "Spør", V: "Videre" };
const KGHINT = { A: "Er luftveien fri? Se, lytt og kjenn.", B: "Puster pasienten godt nok?", C: "Hvordan er sirkulasjonen?", D: "Bevissthet, pupiller og blodsukker.", E: "Undersøk hele kroppen og temperaturen.", S: "Spør pasienten eller pårørende.", V: "Varsling og transport." };
const KLBL = { k: ["Kritisk", "ok"], n: ["Nyttig", "acc"], u: ["Unødvendig", ""], s: ["Skadelig", "bad"] };
// Undersøkelser som gir en verdi på monitoren. Til du har målt, står det en strek.
const XVIT = { "Respirasjonsfrekvens": ["RF"], "Metning": ["SpO2"], "Puls": ["P"], "Blodtrykk": ["BT"], "Kapillærfylning": ["KFT"], "12-avlednings EKG": ["P", "EKG"], "Bevissthet (AVPU/GCS)": ["GCS"], "Blodsukker": ["BS"], "Temperatur": ["T"] };
const RCOL = { "rød": "rod", "oransje": "oransje", "gul": "gul", "grønn": "gronn" };   // hastegrad fra kasusfila → knappene
function caseHasClin(c) { return !!(c && c.kx && c.kt); }
function caseSteps(c, lv) {
  if (lv === "eksamen") return c.steps.filter(st => st.lv !== "klinisk");
  // Klinisk: arbeidsdiagnosen først, så kliniske trinn og hendelser i rekkefølge.
  return c.steps.filter(st => st.lv === "diag").concat(c.steps.filter(st => st.lv === "klinisk" || (st.s && st.lv !== "diag")));
}
function casePlan(c, lv, items) {
  const P = [{ k: "intro" }];
  if (lv === "eksamen") { items.forEach((_, i) => P.push({ k: "q", i })); P.push({ k: "end" }); return P; }
  const di = items.findIndex(it => it.st.lv === "diag");
  if (lv === "klinisk") KG.concat("S").forEach(g => P.push({ k: "g", g })); else P.push({ k: "free" }, { k: "freefb" });
  if (di >= 0) P.push({ k: "q", i: di });
  if (c.r) P.push({ k: "r" });
  if (lv === "klinisk") P.push({ k: "g", g: "V" });
  items.forEach((_, i) => { if (i !== di) P.push({ k: "q", i }); });
  P.push({ k: "end" });
  return P;
}
function caseItem(st) {
  const y = st.y || "valg";
  if (y === "flere") return { st, y, o: shuffle(st.a.map(t => ({ t, c: 1 })).concat(st.d.map(t => ({ t, c: 0 })))), sel: [], done: false };
  if (y === "rekke") { const o = st.a.map((t, i) => ({ t, i })); do shuffle(o); while (o.every((x, k) => x.i === k)); return { st, y, o, ord: [], done: false }; }
  if (y === "tekst") return { st, y, txt: "", show: false, chk: [], done: false };
  return { st, y: "valg", o: shuffle([{ t: st.a, c: 1 }].concat(st.d.map(t => ({ t, c: 0 })))), ch: null, done: false };
}
function startCase(id, lv, game) {
  const c = CASEID[id]; if (!c) return;
  const cf = csCfg(); lv = CLV.includes(lv) ? lv : cf.lv;
  if (lv !== "eksamen" && !caseHasClin(c)) { lv = "eksamen"; toast("Dette kasuset finnes bare på eksamensnivå"); }
  stopTimers(); sheet = null;
  const items = caseSteps(c, lv).map(caseItem);
  CS = { id, lv, game: game == null ? !!cf.game : !!game, items, plan: casePlan(c, lv, items), pi: 0, phase: "intro", idx: 0, g: null, shown: null, seen: [], sel: [], gd: {}, tab: "A", warn: "", rPick: null, pts: 0, t0: 0, tl: 0 };
  go("case");
}
// Bytt måte på startskjermen: samme kasus, ny måte, og valget huskes til neste gang.
function caseLevel(lv) { if (!CS || CS.phase !== "intro" || !CLV.includes(lv)) return; S.cs = Object.assign({}, S.cs || {}, { lv }); touch(); const id = CS.id, game = CS.game; startCase(id, lv, game); }
function caseAt(pi) { const p = CS.plan[pi]; CS.pi = pi; CS.phase = p.k; CS.warn = ""; if (p.k === "q") CS.idx = p.i; if (p.k === "g") CS.g = p.g; }
function caseStep() {
  if (!CS || CS.pi >= CS.plan.length - 1) return;
  caseAt(CS.pi + 1);
  if (CS.phase === "end") { caseEnd(); return; }
  render(); scrollTop(); caseClock();
}
function caseGo() { caseStep(); }
function caseNext() { caseStep(); }
function caseRNext() { caseStep(); }
function caseR(k) { if (!CS || CS.rPick) return; CS.rPick = k; if (CS.game && RCOL[CASEID[CS.id].r.c] === k) CS.pts += 50; render(); const s = document.getElementById("fb"); if (s && s.scrollIntoView) s.scrollIntoView({ block: "nearest", behavior: REDUCE.matches ? "auto" : "smooth" }); }
// ABCDE: undersøk (gratis) og velg tiltak (inntil N per bokstav).
function caseOpen() { return CS && (CS.phase === "free" || (CS.phase === "g" && !CS.gd[CS.g])); }
function caseX(i) {
  const c = CASEID[CS.id], x = c.kx[i]; if (!x || !caseOpen() || CS.seen.includes(i)) return;
  if (CS.phase === "g" && x.g !== CS.g) return;
  CS.seen.push(i); render();
}
function caseT(i) {
  const c = CASEID[CS.id], t = c.kt[i]; if (!t || !caseOpen()) return;
  if (CS.phase === "g" && t.g !== CS.g) return;
  CS.warn = "";
  const p = CS.sel.indexOf(i);
  if (p > -1) CS.sel.splice(p, 1);
  else { const n = (c.kn || {})[t.g] || 2; if (CS.sel.filter(j => c.kt[j].g === t.g).length >= n) CS.warn = t.g; else CS.sel.push(i); }
  render();
}
function caseTab(k) { if (!CS || CS.phase !== "free") return; CS.tab = k; CS.warn = ""; render(); scrollTop(); }
function caseGPts(g) {
  const e = caseGEval(CASEID[CS.id], g);
  CS.pts += 20 * e.critOk + 5 * e.chosen.filter(t => t.l === "n").length - 20 * e.harm + 5 * e.got;
}
function caseGDone() {
  if (!CS || CS.phase !== "g" || CS.gd[CS.g]) return;
  CS.gd[CS.g] = true; CS.warn = ""; if (CS.game) caseGPts(CS.g);
  render();
  const fb = document.getElementById("fb"); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: "start", behavior: REDUCE.matches ? "auto" : "smooth" });
}
function caseFreeDone() {
  if (!CS || CS.phase !== "free" || !CS.seen.length) return;
  KGALL.forEach(g => { CS.gd[g] = true; if (CS.game) caseGPts(g); });
  caseStep();
}
// Hva som ble undersøkt og valgt i en bokstav.
function caseGEval(c, g) {
  const ex = [], tl = [];
  c.kx.forEach((x, i) => { if (x.g === g) ex.push([x, i]); });
  c.kt.forEach((t, i) => { if (t.g === g) tl.push([t, i]); });
  const seen = i => CS.seen.includes(i), sel = i => CS.sel.includes(i), keys = ex.filter(([x]) => x.k), crit = tl.filter(([t]) => t.l === "k"), chosen = tl.filter(([, i]) => sel(i)).map(([t]) => t);
  return { n: ex.length, seenN: ex.filter(([, i]) => seen(i)).length, keys: keys.length, got: keys.filter(([, i]) => seen(i)).length, missKeys: keys.filter(([, i]) => !seen(i)).map(([x]) => x), avoid: ex.filter(([x, i]) => x.x && seen(i)).map(([x]) => x),
    tn: tl.length, chosen, crit: crit.length, critOk: crit.filter(([, i]) => sel(i)).length, missCrit: crit.filter(([, i]) => !sel(i)).map(([t]) => t), harm: chosen.filter(t => t.l === "s").length };
}
// Fritt oppsett: rekkefølgen du først undersøkte A–E i.
function kOrder() { const c = CASEID[CS.id], o = []; for (const i of CS.seen) { const g = c.kx[i].g; if (KG.includes(g) && !o.includes(g)) o.push(g); } return o; }
function orderNote(o) {
  const miss = KG.filter(g => !o.includes(g)); let bad = null;
  for (let k = 1; k < o.length; k++) if (KG.indexOf(o[k]) < KG.indexOf(o[k - 1])) { bad = [o[k - 1], o[k]]; break; }
  return { o, ok: !miss.length && !bad, miss, bad };
}
function caseMeasured() { const c = CASEID[CS.id], s = new Set(); for (const i of CS.seen) (XVIT[c.kx[i].n] || []).forEach(k => s.add(k)); return s; }
function caseSurvey() { return !!CS && CS.lv !== "eksamen" && (CS.phase === "intro" || CS.phase === "free" || CS.phase === "freefb" || (CS.phase === "g" && CS.g !== "V")); }
// Tid per trinn i spillmodus gjelder bare spørsmålene, aldri undersøkelsen.
function caseLimit(it) { return it.y === "tekst" ? 150e3 : it.y === "valg" ? 45e3 : 75e3; }
function caseClock() {
  clearInterval(csTimer); csTimer = null;
  if (!CS || !CS.game || CS.phase !== "q") return;
  const it = CS.items[CS.idx]; if (!it || it.done || (it.y === "tekst" && it.show)) return;
  CS.t0 = Date.now(); CS.tl = caseLimit(it);
  csTimer = setInterval(() => {
    if (!CS || view !== "case") { clearInterval(csTimer); csTimer = null; return; }
    const left = CS.t0 + CS.tl - Date.now(), el = document.getElementById("cstime");
    if (el) { el.textContent = mmss(left); el.classList.toggle("low", left < 10e3); }
    if (left > 0) return;
    clearInterval(csTimer); csTimer = null;
    const x = CS.items[CS.idx]; if (!x || x.done) return;
    if (x.y === "tekst") { const ta = document.getElementById("casetxt"); if (ta) x.txt = ta.value; x.show = true; }
    x.to = true; caseFinish(x); toast("Tiden gikk ut");
  }, 250);
}
function itemFrac(it) {
  if (it.to) return 0;
  if (it.y === "valg") return it.ch != null && it.o[it.ch] && it.o[it.ch].c ? 1 : 0;
  if (it.y === "flere") { const n = it.o.filter(o => o.c).length; let hit = 0, bad = 0; for (const i of it.sel) { if (it.o[i].c) hit++; else bad++; } return n ? Math.max(0, (hit - bad) / n) : 0; }
  if (it.y === "rekke") return it.ord.filter((oi, pos) => it.o[oi].i === pos).length / it.o.length;
  return it.st.p.length ? it.chk.length / it.st.p.length : 0;
}
function caseFinish(it) {
  if (!it || it.done) return;
  it.done = true; it.frac = itemFrac(it); it.ok = !it.to && (it.y === "tekst" ? it.frac >= 0.5 : it.frac >= 0.999);
  if (CS.game) { const sec = ((it.tu || Date.now()) - CS.t0) / 1000; it.pts = Math.round(100 * it.frac + (it.frac > 0 ? Math.max(0, Math.min(30, 30 - sec / 2)) : 0)); CS.pts += it.pts; }
  clearInterval(csTimer); csTimer = null;
  render();
  const fb = document.getElementById("fb"); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: "nearest", behavior: REDUCE.matches ? "auto" : "smooth" });
  const nb = document.getElementById("nextbtn"); if (nb) { try { nb.focus({ preventScroll: true }); } catch (e) {} }
}
function caseCur() { return CS && CS.phase === "q" ? CS.items[CS.idx] : null; }
function caseAnswer(i) { const it = caseCur(); if (!it || it.done || it.y !== "valg" || !it.o[i]) return; it.ch = i; caseFinish(it); }
function caseFlip(i) {
  const it = caseCur(); if (!it || it.done || !it.o || !it.o[i]) return;
  if (it.y === "flere") it.sel = it.sel.includes(i) ? it.sel.filter(x => x !== i) : it.sel.concat(i);
  else if (it.y === "rekke") it.ord = it.ord.includes(i) ? it.ord.filter(x => x !== i) : it.ord.concat(i);
  render();
}
function caseSubmit() { const it = caseCur(); if (!it || it.done) return; if (it.y === "flere" && !it.sel.length) return; if (it.y === "rekke" && it.ord.length < it.o.length) return; caseFinish(it); }
function caseShowKey() { const it = caseCur(); if (!it || it.y !== "tekst" || it.show) return; const ta = document.getElementById("casetxt"); if (ta) it.txt = ta.value; it.show = true; it.tu = Date.now(); clearInterval(csTimer); csTimer = null; render(); }
function caseTick(i) { const it = caseCur(); if (!it || it.y !== "tekst" || it.done || !it.show) return; it.chk = it.chk.includes(i) ? it.chk.filter(x => x !== i) : it.chk.concat(i); render(); }
// Eksamen: andelen riktige trinn. Klinisk: tiltak 40 %, nøkkelfunn 20 % og spørsmål og hastegrad 40 %. Undersøkelser trekker aldri.
function caseScore() {
  const c = CASEID[CS.id], n = CS.items.length, sf = CS.items.reduce((a, it) => a + (it.frac || 0), 0);
  const base = { n, ok: CS.items.filter(it => it.ok).length, w: CS.items.filter(it => it.done && !it.ok).length };
  if (CS.lv === "eksamen") return Object.assign(base, { pct: n ? sf / n : 0 });
  const gs = KGALL.map(g => Object.assign({ g }, caseGEval(c, g))), sum = k => gs.reduce((a, x) => a + x[k], 0);
  const crit = sum("crit"), critOk = sum("critOk"), harm = sum("harm"), keys = sum("keys"), got = sum("got");
  const rOk = c.r ? CS.rPick === RCOL[c.r.c] : null;
  const tS = crit ? Math.max(0, (critOk - 0.5 * harm) / crit) : Math.max(0, 1 - 0.5 * harm), kS = keys ? got / keys : 1;
  const qn = n + (c.r ? 1 : 0), qS = qn ? (sf + (rOk ? 1 : 0)) / qn : 1;
  return Object.assign(base, { gs, crit, critOk, harm, keys, got, rOk, pct: 0.4 * tS + 0.2 * kS + 0.4 * qS, ord: CS.lv === "fritt" ? orderNote(kOrder()) : null });
}
function caseEnd() {
  clearInterval(csTimer); csTimer = null;
  CS.phase = "end"; CS.pi = CS.plan.length - 1;
  const sc = caseScore(), p = Math.round(sc.pct * 100), prev = S.cases[CS.id] || {}, k = CLVKEY[CS.lv] || "e";
  const next = Object.assign({}, prev, { l: Date.now(), n: (prev.n || 0) + 1, last: p, lv: CS.lv, [k]: Math.max(prev[k] || 0, p) });
  CS.rec = CS.game && CS.pts > (prev.g || 0);
  if (CS.game) next.g = Math.max(prev.g || 0, CS.pts);
  S.cases = Object.assign({}, S.cases, { [CS.id]: next }); touch(); render(); scrollTop();
}
// Tilfeldig kasus: først de du ikke har tatt på denne måten, så de svakeste.
function caseRandom() {
  const cf = csCfg(), k = CLVKEY[cf.lv] || "e", list = CASES.filter(c => (!cf.t || c.t === cf.t) && (cf.lv === "eksamen" || caseHasClin(c)));
  if (!list.length) return;
  const pick = list.map(c => { const s = S.cases[c.id]; return { c, k: (s && s[k] != null ? s[k] : -60) + Math.random() * 50 + (CS && CS.id === c.id ? 200 : 0) }; }).sort((a, b) => a.k - b.k)[0].c;
  startCase(pick.id);
}

// ---------- tilbakestill ----------
function doReset(k) {
  const now = Date.now();
  if (k === "alt") {
    const keep = { sel: S.sel, size: S.size, focus: S.focus, deck: S.deck, exams: S.exams, goal: S.goal, theme: S.theme, profile: S.profile, welcomed: S.welcomed, cbm: S.cbm, plan: S.plan, planDays: S.planDays, rem: S.rem, pl: S.pl, xs: S.xs, ms: S.ms, cs: S.cs, opt: S.opt };
    S = Object.assign(blank(), keep, { z: now }); R = null; clearRound(); DRAFT = {}; saveDrafts();
  } else {
    S.zr = Object.assign({}, S.zr, { [k]: now });
    if (k === "mc") { S.mc = {}; R = null; clearRound(); }
    if (k === "ex") { S.ex = {}; DRAFT = {}; saveDrafts(); }
    if (k === "mock") S.mock = {};
    if (k === "cases") { S.cases = {}; S.lyn = {}; S.ecg = {}; S.zr.lyn = now; S.zr.ecg = now; }
  }
  SET.confirm = null; try { localStorage.removeItem(KEY + "-planday"); } catch (e) {} touch(); render(); toast("Nullstilt");
}

// ---------- påminnelse ----------
// I Claude kan ikke appen varsle på låseskjermen. Påminnelsen vises derfor i appen: som et kort på Hjem fra tidspunktet du har valgt
// til dagens mål er nådd, og som et varsel øverst hvis appen er åpen når klokka passerer tidspunktet.
function remAt(d) { const [hh, mm] = (S.rem && S.rem.t || "19:30").split(":").map(Number), x = d ? new Date(d) : new Date(); x.setHours(hh || 0, mm || 0, 0, 0); return x.getTime(); }
function goalToday() { const pi = planInfo(); return pi ? (pi.off ? 0 : pi.target) : S.goal || 20; }
function remSnoozed() { try { return localStorage.getItem(KEY + "-remday") === dayKey(); } catch (e) { return false; } }
function remDue() { return !!(S.rem && S.rem.on) && Date.now() >= remAt() && !remSnoozed() && todayCount() < goalToday(); }
let remLast = Date.now();
function remCheck() {
  const now = Date.now(), at = remAt();
  if (remLast < at && now >= at && remDue()) { toast("Påminnelse: tid for dagens økt"); if (view === "hjem" && !sheet && !typing()) render(); }
  remLast = now;
}

// ---------- navigasjon ----------
const TABS = ["hjem", "flervalg", "eksamen", "fremgang"];
const FULL = ["quiz", "oppgave", "prove", "case", "chat", "profil", "velkommen", "les", "ekg", "ekgles"];
function go(v) { if (MENU) { MENU = null; renderMenu(); } if (TABS.includes(view) && !TABS.includes(v)) fromTab = view; view = v; if (TABS.includes(v)) { try { history.replaceState(null, "", "#" + v); } catch (e) {} } render(); scrollTop(); }
function tabOf(v) { return TABS.includes(v) ? v : fromTab; }
function render() {
  let html; SWEEP = null;
  if (WEB && WEB.onView) { try { WEB.onView(view, SET && SET.page); } catch (e) {} }
  if (view === "quiz" && R) html = vQuiz();
  else if (view === "result" && R) html = vResult();
  else if (view === "oppgave" && OP) html = vTask();
  else if (view === "prove" && (OP || PV)) html = vMock();
  else if (view === "case" && CS) html = vCase();
  else if (view === "ekg" && EKG) html = vEkg();
  else if (view === "ekgles" && FEAT.ecg) html = vEkgLes();
  else if (view === "chat" && CH) html = vChat();
  else if (view === "profil") html = vProfile();
  else if (view === "velkommen") html = vWelcome();
  else if (view === "les") html = vLes();
  else if (view === "flervalg") html = vFlervalg();
  else if (view === "eksamen") html = vEksamen();
  else if (view === "fremgang") html = vStats();
  else { view = "hjem"; html = vHjem(); }
  const app = document.getElementById("app");
  app.dataset.view = view; document.documentElement.classList.toggle("ipad", ipadOn());
  app.innerHTML = html;
  const full = FULL.includes(view);
  app.classList.toggle("full", full); app.classList.toggle("chatview", view === "chat");
  document.getElementById("tabbar").classList.toggle("hidden", full);
  const cur = tabOf(view);
  document.querySelectorAll(".tabbar button").forEach(b => { if (b.dataset.tab === cur) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  renderSheet();
  if (SWEEP) runSweep();
}
