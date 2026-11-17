
// ---------- FSRS: repetisjon etter hukommelsesmodell (standardparametre fra FSRS-5) ----------
// Karakter g: 1 = feil, 2 = riktig men usikker eller gjettet, 3 = riktig.
const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const FFACTOR = 19 / 81, FDECAY = -0.5;
function fR(t, s) { return Math.pow(1 + FFACTOR * Math.max(0, t) / Math.max(0.01, s), FDECAY); }
function fClampD(d) { return Math.min(10, Math.max(1, d)); }
function fD0(g) { return fClampD(FW[4] - Math.exp(FW[5] * (g - 1)) + 1); }
function fNextD(d, g) { const d1 = d - FW[6] * (g - 3) * (10 - d) / 9; return fClampD(FW[7] * fD0(4) + (1 - FW[7]) * d1); }
function dayStart(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function fsrs(card, g, now) {
  if (!card || !(card.s > 0)) return { s: FW[g - 1], d: fD0(g) };
  const t = Math.max(0, Math.round((dayStart(now) - dayStart(card.l || now)) / DAY)), d = card.d || 5;
  let s;
  if (t < 1) {                       // samme dag: liten endring, og riktige svar senker aldri stabiliteten
    let inc = Math.exp(FW[17] * (g - 3 + FW[18])) * Math.pow(card.s, -0.1542);
    if (g >= 3) inc = Math.max(1, inc);
    s = card.s * inc;
  } else {
    const r = fR(t, card.s);
    s = g === 1 ? Math.min(card.s, FW[11] * Math.pow(d, -FW[12]) * (Math.pow(card.s + 1, FW[13]) - 1) * Math.exp(FW[14] * (1 - r)))
      : card.s * (1 + Math.exp(FW[8]) * (11 - d) * Math.pow(card.s, -FW[9]) * (Math.exp(FW[10] * (1 - r)) - 1) * (g === 2 ? FW[15] : 1));
  }
  return { s: Math.min(3650, Math.max(0.1, s)), d: fNextD(d, g) };
}
// Intervallet i dager tilsvarer 90 % sannsynlighet for å huske. Kort som ellers ville kommet etter eksamen, legges inn de siste dagene før.
function fIvl(s) {
  let ivl = Math.min(365, Math.max(1, Math.round(s)));
  const ex = nextExam();
  if (ex && ex.dl >= 3 && ivl >= ex.dl) ivl = Math.max(1, ex.dl - 1 - Math.floor(Math.random() * Math.min(4, ex.dl - 2)));
  return ivl;
}
function dueAfter(days, now) { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); }
function fDue(s, g, now) { return g === 1 ? now + 10 * MIN : dueAfter(fIvl(s), now); }
function boxOf(s, g) { return g === 1 ? 0 : s >= 21 ? 5 : s >= 10 ? 4 : s >= 5 ? 3 : s >= 2 ? 2 : 1; }
function inDaysText(ts) { const n = Math.round((dayStart(ts) - dayStart(Date.now())) / DAY); return n <= 0 ? "i dag" : n === 1 ? "i morgen" : "om " + n + " dager"; }

// ---------- studieplan ----------
// Planen regnes ut fra eksamensdatoen, studiedagene og hva du har igjen. Du kan overstyre tallene selv; anbefalingen vises ved siden av.
function newToday() { const t0 = midnight().getTime(); let n = 0; for (const id in S.mc) { const s = S.mc[id]; if (s && (s.f || 0) >= t0 && MCID[id]) n++; } return n; }
function exDoneToday() { const t0 = midnight().getTime(); return EX.filter(c => S.ex[c.id] && (S.ex[c.id].l || 0) >= t0).length; }
function unseenMc() { return MC.filter(q => !S.mc[q.id] || S.mc[q.id].b == null).length; }
// Studiedager fra og med i dag til og med datoen (begge som tidspunkt).
function studyDays(from, to, days) { let n = 0; const d = new Date(from); d.setHours(12, 0, 0, 0); const end = new Date(to); end.setHours(12, 0, 0, 0); while (d <= end && n < 4000) { if (days.includes(d.getDay())) n++; d.setDate(d.getDate() + 1); } return n; }
function planInfo() {
  const ex = nextExam(); if (!S.plan || !ex || ex.dl < 1) return null;
  const p = PL(), dl = ex.dl, today = dayKey(), now = Date.now(), hash = JSON.stringify(p);
  const autoRev = Math.min(7, Math.max(1, Math.round(dl * 0.2))), revDays = p.rev >= 0 ? Math.min(p.rev, dl) : autoRev;
  const inReview = revDays > 0 && dl <= revDays, off = !p.days.includes(new Date().getDay());
  const lastDay = dueAfter(dl - 1, now), reviewStart = dueAfter(dl - revDays, now);
  const studyLeft = Math.max(1, studyDays(now, lastDay, p.days)), learnLeft = Math.max(1, studyDays(now, revDays ? reviewStart - DAY : lastDay, p.days));
  let c = null; try { c = JSON.parse(localStorage.getItem(KEY + "-planday") || "null"); } catch (e) {}
  if (!c || c.d !== today || c.e !== ex.date || c.h !== hash) {
    const unseen = unseenMc() + newToday(), unseenEx = EX.filter(x => !S.ex[x.id]).length + exDoneToday();
    const due = MC.filter(q => isDue(q.id)).length, days = inReview ? studyLeft : learnLeft;
    const aNew = Math.min(unseen, 80, Math.max(Math.min(unseen, 5), Math.ceil(unseen / days))), aEx = inReview ? 0 : Math.min(unseenEx, Math.ceil(unseenEx / learnLeft));
    const newT = p.newN > 0 ? Math.min(unseen, p.newN) : aNew;
    c = { d: today, e: ex.date, h: hash, aNew, aEx, newT, dueT: Math.min(due, 80), exT: p.exN >= 0 ? Math.min(unseenEx, p.exN) : aEx, short: newT * days < unseen };
    try { localStorage.setItem(KEY + "-planday", JSON.stringify(c)); } catch (e) {}
  }
  return { ex, dl, p, dpw: p.days.length, revDays, autoRev, studyLeft, learnLeft, inReview, off, aNew: c.aNew, aEx: c.aEx, newT: off ? 0 : c.newT, dueT: c.dueT, exT: off ? 0 : c.exT, short: !!c.short, target: off ? Math.max(5, Math.min(20, c.dueT)) : Math.max(5, c.newT + c.dueT), reviewStart, mocks: p.mocks };
}

// ---------- EKG ----------
const FEAT = DATA.features || {};
const RH = [
  { id: "sinus", n: "Sinusrytme", f: "60–100/min", reg: "Regelmessig", p: "Normal P foran hver QRS", pr: "0,12–0,20 s", qrs: "Smal", h: "P foran hver QRS, jevn rytme, 60–100 i minuttet.", b: "Normal rytme. Vurder alltid pasienten, ikke bare strimmelen." },
  { id: "staky", n: "Sinustakykardi", f: "Over 100/min", reg: "Regelmessig", p: "Normal P foran hver QRS", pr: "Normal", qrs: "Smal", h: "Som sinusrytme, bare raskere enn 100.", b: "Oftest et svar på noe annet: smerte, feber, blødning, dehydrering eller angst. Finn årsaken." },
  { id: "sbrady", n: "Sinusbradykardi", f: "Under 60/min", reg: "Regelmessig", p: "Normal P foran hver QRS", pr: "Normal", qrs: "Smal", h: "Som sinusrytme, bare langsommere enn 60.", b: "Normalt hos veltrente. Kan også skyldes betablokker, nedkjøling eller økt trykk i hodet." },
  { id: "af", n: "Atrieflimmer", f: "Varierer, ofte 100–160", reg: "Helt uregelmessig", p: "Ingen P, ujevn grunnlinje", pr: "Kan ikke måles", qrs: "Smal", h: "Helt uregelmessig og ingen P-bølger.", b: "Gir risiko for blodpropp og hjerneslag. Rask atrieflimmer kan gi hjertesvikt." },
  { id: "flutter", n: "Atrieflutter", f: "Atriene ca. 300, ventriklene ofte 150 eller 75", reg: "Oftest regelmessig", p: "Sagtakkede flutterbølger", pr: "Kan ikke måles", qrs: "Smal", h: "Sagtenner mellom QRS-kompleksene.", b: "Regelmessig puls rundt 150 bør gi mistanke om flutter med 2:1-overledning." },
  { id: "svt", n: "Supraventrikulær takykardi (SVT)", f: "150–250/min", reg: "Regelmessig", p: "Ikke synlige", pr: "Kan ikke måles", qrs: "Smal", h: "Svært rask, regelmessig og smal.", b: "Ofte ung pasient med plutselig hjertebank. Vagale manøvrer kan stoppe anfallet." },
  { id: "vt", n: "Ventrikkeltakykardi (VT)", f: "Over 100, ofte 150–200", reg: "Regelmessig", p: "Ikke synlige", pr: "Ingen", qrs: "Bred (0,12 s eller mer)", h: "Rask, regelmessig og bred.", b: "Livstruende. Kjenn etter puls: pulsløs VT er hjertestans og behandles med HLR og støt." },
  { id: "vf", n: "Ventrikkelflimmer (VF)", f: "Kan ikke telles", reg: "Kaotisk", p: "Ingen", pr: "Ingen", qrs: "Ingen tydelige QRS", h: "Kaotiske bølger uten QRS.", b: "Hjertestans. Start HLR og gi støt så raskt som mulig." },
  { id: "asys", n: "Asystoli", f: "0", reg: "–", p: "Ingen", pr: "–", qrs: "Ingen", h: "Flat linje. Sjekk elektroder og forsterkning.", b: "Hjertestans som ikke kan defibrilleres. HLR og adrenalin." },
  { id: "av1", n: "AV-blokk grad I", f: "Ofte normal", reg: "Regelmessig", p: "P foran hver QRS", pr: "Over 0,20 s, lik hver gang", qrs: "Smal", h: "Lang PR, men hver P følges av en QRS.", b: "Oftest ufarlig. Kan skyldes legemidler som betablokker." },
  { id: "av2a", n: "AV-blokk grad II type 1 (Wenckebach)", f: "Normal eller litt lav", reg: "Gruppert, uregelmessig", p: "Regelmessige P-bølger", pr: "Blir gradvis lengre til en QRS faller ut", qrs: "Smal", h: "Lengre, lengre, lengre, så borte.", b: "Ofte godartet, for eksempel ved nedreveggsinfarkt eller hos veltrente." },
  { id: "av2b", n: "AV-blokk grad II type 2 (Mobitz II)", f: "Ofte lav", reg: "Uregelmessig ved bortfall", p: "Regelmessige P-bølger", pr: "Lik, men plutselig faller en QRS ut", qrs: "Ofte bred", h: "Lik PR, men plutselig mangler en QRS.", b: "Farlig: kan gå over i totalt AV-blokk. Pasienten må overvåkes og trenger ofte pacemaker." },
  { id: "av3", n: "AV-blokk grad III (totalt blokk)", f: "Ventriklene 30–45/min", reg: "P og QRS regelmessige hver for seg", p: "Går uavhengig av QRS", pr: "Varierer tilfeldig", qrs: "Ofte bred", h: "P-ene og QRS-ene går hver sin vei.", b: "Livstruende bradykardi. Kan gi besvimelse og hjertestans. Trenger pacing." },
  { id: "ves", n: "Ventrikulære ekstrasystoler (VES)", f: "Grunnrytmen", reg: "Uregelmessig ved ekstraslagene", p: "Ingen P foran ekstraslaget", pr: "–", qrs: "Bredt slag som kommer for tidlig", h: "Et bredt slag som kommer for tidlig, fulgt av en pause.", b: "Enkeltstående VES er vanlig og ofte ufarlig. Mange VES ved hjertesykdom eller lavt kalium er mer alvorlig." }
];
const RHID = Object.fromEntries(RH.map(r => [r.id, r]));
const RHSIM = { sinus: ["staky", "sbrady", "av1", "ves"], staky: ["sinus", "svt", "flutter", "af"], sbrady: ["sinus", "av1", "av3", "av2a"], af: ["flutter", "ves", "staky", "svt"], flutter: ["af", "svt", "staky", "sinus"], svt: ["staky", "flutter", "vt", "af"], vt: ["svt", "vf", "staky", "ves"], vf: ["vt", "asys", "af", "flutter"], asys: ["vf", "sbrady", "av3", "vt"], av1: ["sinus", "av2a", "sbrady", "av2b"], av2a: ["av2b", "av1", "av3", "ves"], av2b: ["av2a", "av3", "av1", "sbrady"], av3: ["av2b", "av2a", "sbrady", "asys"], ves: ["af", "sinus", "vt", "av2a"] };
const ECGFS = 200, ECGH = 26, ECGY0 = 16;
function eRng(seed) { let x = (seed >>> 0) || 0x9e3779b9; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function eG(t, c, a, s) { const x = (t - c) / s; return x > 6 || x < -6 ? 0 : a * Math.exp(-0.5 * x * x); }
// Ett hjerteslag (mV). n = smalt QRS, m = litt bredt, w = bredt ventrikulært slag. st = ST-heving.
function eBeat(t, b) {
  const d = t - b.t; if (d < -0.35 || d > 0.8) return 0;
  const a = b.a;
  if (b.k === "w") return eG(t, b.t, a, 0.032) + eG(t, b.t + 0.075, -0.55 * a, 0.038) + eG(t, b.t + 0.3, -0.42 * a, 0.075);
  const tT = b.t + 0.13 + 0.16 * Math.sqrt(Math.min(1.6, b.rr));
  let v = eG(t, b.t - 0.028, -0.09 * a, 0.009) + eG(t, b.t, a, b.k === "m" ? 0.017 : 0.011) + eG(t, b.t + 0.03, -0.2 * a, 0.011) + eG(t, tT, 0.27 * a, 0.048);
  if (b.st) v += eG(t, b.t + 0.1, 0.2 * a, 0.045) * (d > 0.025 ? 1 : 0.3);
  return v;
}
// Slag, P-bølger og grunnlinje for en rytme. Frekvens og form varierer litt med frøet.
function eModel(id, R, rate, dur) {
  const beats = [], ps = [], T = dur + 0.8, u = (a, b) => a + R() * (b - a); let base = () => 0;
  const sinus = (r, pr, st) => { const rr = 60 / r; let t = u(0.15, 0.15 + rr); while (t < T) { const v = rr * (1 + (R() - 0.5) * 0.05); beats.push({ t, k: "n", a: u(1, 1.2), rr: v, st }); ps.push({ t: t - pr + 0.01, a: 0.13 }); t += v; } };
  switch (id) {
    case "stemi": sinus(rate || u(70, 95), 0.16, 1); break;
    case "sinus": sinus(rate || u(64, 92), 0.16); break;
    case "staky": sinus(rate || u(112, 145), 0.14); break;
    case "sbrady": sinus(rate || u(40, 52), 0.17); break;
    case "av1": sinus(rate || u(58, 84), u(0.28, 0.36)); break;
    case "af": { let t = u(0.1, 0.5); const m = rate ? 60 / rate : u(0.45, 0.75); while (t < T) { const rr = m * u(0.62, 1.45); beats.push({ t, k: "n", a: u(0.95, 1.2), rr }); t += rr; } const f = [u(5.5, 6.5), u(7, 8), u(8.5, 9.8)], ph = [u(0, 6.3), u(0, 6.3), u(0, 6.3)], am = [u(0.04, 0.06), u(0.03, 0.045), u(0.02, 0.035)]; base = t => am[0] * Math.sin(2 * Math.PI * f[0] * t + ph[0]) + am[1] * Math.sin(2 * Math.PI * f[1] * t + ph[1]) + am[2] * Math.sin(2 * Math.PI * f[2] * t + ph[2]); break; }
    case "flutter": { const per = 0.2, t0 = u(0, per), ratio = R() < 0.6 ? 2 : 4; base = t => { const x = (((t - t0) / per) % 1 + 1) % 1; return x < 0.8 ? 0.08 - 0.25 * x / 0.8 : -0.17 + 0.25 * (x - 0.8) / 0.2; }; for (let t = t0 + 0.12; t < T; t += per * ratio) beats.push({ t, k: "n", a: u(1, 1.2), rr: per * ratio }); break; }
    case "svt": { const rr = 60 / (rate || u(165, 210)); for (let t = u(0.05, 0.3); t < T; t += rr) beats.push({ t, k: "n", a: u(0.95, 1.15), rr }); break; }
    case "vt": { const rr = 60 / (rate || u(150, 195)); for (let t = u(0.05, 0.3); t < T; t += rr) beats.push({ t, k: "w", a: u(1.05, 1.3), rr }); break; }
    case "vf": { const f1 = u(4.2, 5.8), f2 = u(2.8, 3.8), p1 = u(0, 6.3), p2 = u(0, 6.3), p3 = u(0, 6.3); base = t => (0.36 + 0.2 * Math.sin(2 * Math.PI * 0.35 * t + p3)) * (0.65 * Math.sin(2 * Math.PI * f1 * t + p1 + 0.8 * Math.sin(2 * Math.PI * 0.9 * t)) + 0.4 * Math.sin(2 * Math.PI * f2 * t + p2)); break; }
    case "asys": { const p = u(0, 6.3); base = t => 0.025 * Math.sin(2 * Math.PI * 0.22 * t + p); break; }
    case "av2a": { const pp = 60 / u(72, 86), prs = [0.2, 0.3, 0.37]; let t = u(0.1, 0.4), i = 0; while (t < T) { ps.push({ t, a: 0.13 }); const j = i % 4; if (j < 3) beats.push({ t: t + prs[j] - 0.01, k: "n", a: u(1, 1.2), rr: pp }); t += pp; i++; } break; }
    case "av2b": { const pp = 60 / u(72, 90), drop = R() < 0.5 ? 3 : 4; let t = u(0.1, 0.4), i = 0; while (t < T) { ps.push({ t, a: 0.13 }); if (i % drop !== drop - 1) beats.push({ t: t + 0.17, k: "m", a: u(1, 1.2), rr: pp * 1.5 }); t += pp; i++; } break; }
    case "av3": { const pp = 60 / u(72, 92), rr = 60 / (rate || u(32, 44)); for (let t = u(0, pp); t < T; t += pp) ps.push({ t, a: 0.13 }); for (let t = u(0.2, rr); t < T; t += rr) beats.push({ t, k: "w", a: u(1, 1.25), rr }); break; }
    case "ves": { sinus(rate || u(64, 84), 0.16); const n = beats.length, k1 = 2 + Math.floor(R() * Math.max(1, n - 4)), picks = [k1]; if (n > 7 && R() < 0.5) picks.push(Math.min(n - 2, k1 + 3)); for (const k of picks) { if (k < 1 || k >= n) continue; const prev = beats[k - 1]; beats[k] = { t: prev.t + 0.58 * prev.rr, k: "w", a: u(1.05, 1.25), rr: prev.rr }; ps[k] = null; } break; }
  }
  return { beats, ps: ps.filter(Boolean), base };
}
const ECGC = new Map();
function ecgData(id, seed, dur, rate) {
  const key = id + "|" + seed + "|" + dur + "|" + (rate || ""); if (ECGC.has(key)) return ECGC.get(key);
  const R = eRng(seed), M = eModel(id, R, rate, dur), N = Math.round(dur * ECGFS), nz = eRng((seed ^ 0x5bd1e995) >>> 0), v = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const t = i / ECGFS; let y = M.base(t) + (nz() - 0.5) * 0.012;
    for (const p of M.ps) { const d = t - p.t; if (d > -0.09 && d < 0.09) y += eG(t, p.t, p.a, 0.022); }
    for (const b of M.beats) y += eBeat(t, b);
    v[i] = y;
  }
  const out = { v, nb: M.beats.filter(b => b.t >= 0 && b.t < dur).length };
  if (ECGC.size > 60) ECGC.clear();
  ECGC.set(key, out); return out;
}
function ecgD(v, i0, i1, y0, h) { let d = ""; for (let i = i0; i <= i1; i++) d += (i > i0 ? "L" : "M") + ((i - i0) * 25 / ECGFS).toFixed(2) + " " + Math.max(0.3, Math.min(h - 0.3, y0 - v[i] * 10)).toFixed(2); return d; }
let ecgUid = 0, SWEEP = null, sweepRaf = 0;
function paperSvg(d, W, anim) {
  const u = "eg" + (++ecgUid);
  return `<svg class="ecgsvg" viewBox="0 0 ${W} ${ECGH}" aria-hidden="true"><defs><pattern id="${u}" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M1 0V5M2 0V5M3 0V5M4 0V5M0 1H5M0 2H5M0 3H5M0 4H5" fill="none" stroke-width="0.08" style="stroke:var(--ecg-g1)"/><path d="M0 0V5M0 0H5" fill="none" stroke-width="0.18" style="stroke:var(--ecg-g2)"/></pattern>${anim ? `<clipPath id="${u}c"><rect class="rev" x="0" y="0" width="0" height="${ECGH}"/></clipPath>` : ""}</defs><rect width="${W}" height="${ECGH}" style="fill:var(--ecg-bg)"/><rect width="${W}" height="${ECGH}" fill="url(#${u})"/><path d="${d}" fill="none" stroke-width="0.32" stroke-linejoin="round" stroke-linecap="round" style="stroke:var(--ecg-ink)"${anim ? ` clip-path="url(#${u}c)"` : ""}/>${anim ? `<circle class="tip" r="0.65" cx="0" cy="${ECGY0}" opacity="0" style="fill:var(--ecg-ink)"/>` : ""}</svg>`;
}
// Strimmel på EKG-papir: dur sekunder fordelt på rows rader (25 mm/s, 10 mm/mV).
function ecgPaper(id, seed, dur, rows, anim) {
  const E = ecgData(id, seed, dur), per = Math.round(dur / rows * ECGFS), a = anim && !REDUCE.matches;
  let h = ""; for (let r = 0; r < rows; r++) h += paperSvg(ecgD(E.v, r * per, (r + 1) * per, ECGY0, ECGH), per * 25 / ECGFS, a);
  if (a) SWEEP = { v: E.v, per, rows };
  return h;
}
// Skriver strimmelen i sanntid som en EKG-skriver: 25 mm/s, én rad om gangen, med pennen foran.
// Slagene kommer derfor i pasientens egen frekvens. Styres av JS, så det virker likt i Safari.
function runSweep() {
  cancelAnimationFrame(sweepRaf);
  const sw = SWEEP, box = document.querySelector(".ecg"); SWEEP = null; if (!sw || !box) return;
  const svgs = [...box.querySelectorAll("svg.ecgsvg")], rects = svgs.map(x => x.querySelector("rect.rev")), tips = svgs.map(x => x.querySelector(".tip"));
  if (svgs.length !== sw.rows || !rects.every(Boolean)) return;
  const rowSec = sw.per / ECGFS, W = rowSec * 25, total = rowSec * sw.rows; let t0 = 0;
  const frame = now => {
    if (!box.isConnected) return;
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    for (let r = 0; r < sw.rows; r++) {
      const f = Math.max(0, Math.min(1, (t - r * rowSec) / rowSec)), x = f * W;
      rects[r].setAttribute("width", x.toFixed(2));
      if (f > 0 && f < 1) { const i = Math.min(sw.v.length - 1, r * sw.per + Math.round(f * sw.per)); tips[r].setAttribute("cx", x.toFixed(2)); tips[r].setAttribute("cy", Math.max(0.3, Math.min(ECGH - 0.3, ECGY0 - sw.v[i] * 10)).toFixed(2)); tips[r].setAttribute("opacity", "1"); }
      else tips[r].setAttribute("opacity", "0");
    }
    if (t < total) sweepRaf = requestAnimationFrame(frame);
  };
  sweepRaf = requestAnimationFrame(frame);
}
// Monitorkurven tegnes statisk. En mørk stripe sveiper over (CSS), slik som på en ekte monitor.
function monSvg(id, seed, rate) {
  const E = ecgData(id, seed, 4, rate), d = ecgD(E.v, 0, 4 * ECGFS, 14, 22);
  return `<svg viewBox="0 0 100 22" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#35e08a" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function newSeed() { return Math.floor(Math.random() * 4294967295) >>> 0; }
function ekgAcc(id) { const s = S.ecg[id]; return s && s.r + s.w ? s.r / (s.r + s.w) : null; }
let EKG = null;
function startEkg(only) {
  const pool = RH.map(r => r.id), n = only ? 6 : 10;
  const wt = id => { const s = S.ecg[id]; return 1 + 3 * (s ? (s.w + 0.5) / (s.r + s.w + 1) : 0.5); };
  let picked = [];
  if (only) { const others = shuffle(RHSIM[only].slice()); picked = shuffle([only, only, only, others[0], others[1], only]); }
  else { const left = pool.slice(); while (picked.length < n && left.length) { const tot = left.reduce((a, id) => a + wt(id), 0); let x = Math.random() * tot, i = 0; for (; i < left.length - 1; i++) { x -= wt(left[i]); if (x <= 0) break; } picked.push(left.splice(i, 1)[0]); } }
  EKG = { items: picked.map(id => ({ r: id, seed: newSeed(), o: shuffle([id].concat(shuffle(RHSIM[id].slice()).slice(0, 3))), ch: null })), idx: 0, ok: 0, done: false, only: only || null, drawn: -1, wrong: [], from: view === "ekgles" || (EKG && EKG.from) ? "ekgles" : null };
  sheet = null; go("ekg");
}
function ekgAnswer(i) {
  const it = EKG && EKG.items[EKG.idx]; if (!it || it.ch !== null) return;
  it.ch = i; const ok = it.o[i] === it.r; if (ok) EKG.ok++; else if (!EKG.wrong.includes(it.r)) EKG.wrong.push(it.r);
  const s = Object.assign({ r: 0, w: 0, l: 0 }, S.ecg[it.r] || {}); if (ok) s.r++; else s.w++; s.l = Date.now(); S.ecg = Object.assign({}, S.ecg, { [it.r]: s });
  touch(); render();
  const fb = document.getElementById("fb"); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: "nearest", behavior: REDUCE.matches ? "auto" : "smooth" });
  const nb = document.getElementById("nextbtn"); if (nb) { try { nb.focus({ preventScroll: true }); } catch (e) {} }
}
function ekgNext() { if (EKG.idx < EKG.items.length - 1) { EKG.idx++; render(); scrollTop(); } else { EKG.done = true; render(); scrollTop(); } }

// ---------- kasus: monitor og vitale parametere ----------
function parseVit(str) { const o = {}; String(str || "").split("·").forEach(p => { const m = p.trim().match(/^(\S+)\s+(.+)$/); if (m) o[m[1]] = m[2].trim(); }); return o; }
function vitNum(x) { return parseFloat(String(x == null ? "" : x).replace(",", ".")); }
function applyDelta(v, X) {
  const o = Object.assign({}, v);
  for (const k in X) {
    const dl = vitNum(X[k]); if (isNaN(dl) || o[k] == null) continue;
    if (k === "BT") { const m = String(o.BT).match(/^(\d+)\/(\d+)$/); if (m) o.BT = Math.max(40, Math.round(+m[1] + dl)) + "/" + Math.max(20, Math.round(+m[2] + dl * 0.6)); continue; }
    const n = vitNum(o[k]); if (isNaN(n) || ((k === "P" || k === "RF") && n === 0)) continue;
    let x = n + dl;
    if (k === "SpO2") x = Math.min(100, Math.max(60, x)); else if (k === "GCS") x = Math.min(15, Math.max(3, x)); else if (k === "BS") x = Math.max(0.5, x); else if (k === "KFT") x = Math.min(10, Math.max(1, x)); else x = Math.max(0, x);
    o[k] = /,/.test(String(o[k]) + String(X[k])) ? x.toFixed(1).replace(".", ",") : String(Math.round(x));
  }
  return o;
}
// Verdiene ved trinn k: kasusets M, overstyrt av M på trinnene fram til k. Feil svar endrer ikke verdiene: pasienten endrer seg bare i skrevne hendelser.
function caseVit(c, cs, k) {
  if (!c.m) return null;
  let v = parseVit(c.m);
  for (let i = 0; i <= k; i++) if (cs.items[i] && cs.items[i].st.m) v = Object.assign(v, parseVit(cs.items[i].st.m));
  return v;
}
function caseVitals(c, cs) { return caseVit(c, cs, cs.phase === "q" ? cs.idx : cs.phase === "end" ? cs.items.length - 1 : -1); }
// Ny vurdering når verdiene blir dårligere i en hendelse: drillen starter alltid på A, så kommer det som har endret seg.
const REA = { SpO2: ["B", "SpO₂"], RF: ["B", "RF"], P: ["C", "puls"], BT: ["C", "BT"], KFT: ["C", "kap. fylning"], GCS: ["D", "GCS"], BS: ["D", "blodsukker"], T: ["E", "temp"] };
const REAT = {
  A: "Luftvei: Er luftveien fortsatt fri? Se, lytt og kjenn.",
  B: "Pust: Tell respirasjonen, lytt på lungene og vurder mer oksygen eller pustestøtte.",
  C: "Sirkulasjon: Kjenn puls og hud, mål blodtrykk og kapillærfylning. Tenk sjokk, blødning og oksygenmangel.",
  D: "Bevissthet: Sjekk blodsukker og pupiller, og sikre luftveien hvis bevisstheten faller.",
  E: "Eksponering: Mål temperaturen og vurder nedkjøling eller feber."
};
function reassess(c, before, after) {
  if (!before || !after) return null;
  const child = c.t === "barn", ch = [], L = new Set();
  for (const k in REA) {
    if (before[k] == null || after[k] == null || before[k] === after[k]) continue;
    const l0 = vitLevel(k, before[k], child), l1 = vitLevel(k, after[k], child);
    if (l1 > l0 || (l1 > 0 && l1 === l0)) { ch.push(REA[k][1] + " " + before[k] + " → " + after[k]); L.add(REA[k][0]); }
  }
  return ch.length ? { ch, L: ["A"].concat(["B", "C", "D", "E"].filter(x => L.has(x))) } : null;
}
// Pasientstatus til spillmodus: antall verdier i rødt.
function caseStatus(c, v, child) { if (!v) return null; let n = 0, sum = 0; for (const k of ["P", "SpO2", "BT", "RF", "GCS", "BS", "KFT", "T"]) { const l = vitLevel(k, v[k], child); sum += l; if (l === 2) n++; } const flat = vitNum(v.P) === 0; return flat || n >= 3 ? ["r", "Kritisk"] : n >= 1 || sum >= 2 ? ["y", "Ustabil"] : ["g", "Stabil"]; }
function vitLevel(k, v, child) {
  const n = vitNum(v); if (v == null || v === "–") return 0;
  if (k === "P") return child ? (n >= 160 || n < 60 ? 2 : n > 140 || n < 80 ? 1 : 0) : (n > 130 || n < 40 ? 2 : n > 100 || n < 50 ? 1 : 0);
  if (k === "SpO2") return n < 90 ? 2 : n < 95 ? 1 : 0;
  if (k === "BT") { const s = parseFloat(String(v).split("/")[0]); return isNaN(s) ? 0 : child ? (s < 70 ? 2 : s < 80 ? 1 : 0) : (s < 90 || s > 200 ? 2 : s < 100 || s > 160 ? 1 : 0); }
  if (k === "RF") return child ? (n >= 40 || n < 15 ? 2 : n > 30 || n < 20 ? 1 : 0) : (n >= 25 || n <= 8 ? 2 : n > 20 || n < 12 ? 1 : 0);
  if (k === "T") return n >= 39.1 || n <= 35 ? 2 : n > 38 || n < 36.1 ? 1 : 0;
  if (k === "GCS") return n < 15 ? 2 : 0;
  if (k === "BS") return n < 3 || n > 20 ? 2 : n < 4 || n > 11 ? 1 : 0;
  if (k === "KFT") return n >= 4 ? 2 : n > 2 ? 1 : 0;
  return 0;
}
function caseRhythm(v) { const p = vitNum(v.P); if (v.EKG) return v.EKG; return isNaN(p) || p === 0 ? "asys" : p > 100 ? "staky" : p < 60 ? "sbrady" : "sinus"; }
function caseOutcome(w, n) {
  if (!w) return { k: "ok", t: "Godt håndtert", s: "Riktige valg hele veien. Pasienten fikk best mulig behandling." };
  if (w / n >= 0.5) return { k: "bad", t: "Kritisk", s: "Mange feilvalg forverret tilstanden. Les forklaringene og ta kasuset på nytt." };
  return { k: "warn", t: w === 1 ? "Ett feilvalg" : "Flere feilvalg", s: w === 1 ? "Ett feilvalg kostet tid. Les forklaringen på trinnet du bommet på." : "Feilvalgene kostet tid, og pasienten ble dårligere underveis." };
}
