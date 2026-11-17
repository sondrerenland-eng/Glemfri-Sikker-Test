
// ---------- felles byggeklosser ----------
const AVCOL = ["#0a6b45", "#2563eb", "#7c3aed", "#db2777", "#ea580c", "#0891b2", "#b45309", "#475569"];
function avIndex(c) { return c >= 0 && c < AVCOL.length ? c : 0; }
function avColor() { return AVCOL[avIndex(S.profile && S.profile.color)]; }
function initials(n) { const p = String(n || "").trim().split(/\s+/).filter(Boolean); return p.length ? (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() : ""; }
function firstName() { return String((S.profile && S.profile.name) || "").trim().split(/\s+/)[0] || ""; }
function avatarInner(name) { const i = initials(name === undefined ? S.profile && S.profile.name : name); return i ? esc(i) : ic("user"); }
function top(title, sub, brand) { return `<div class="stripe edge" aria-hidden="true"></div>${brand && BRAND ? `<div class="brandrow">${mark()}<span>${esc(BRAND)}</span><span class="crs">· ${esc(SUBJECT)}</span></div>` : ""}<header class="top"><div class="tl"><h1 class="appname">${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div><div class="hbtns">${moreBtn()}<button type="button" class="avatar" data-act="profile" aria-label="Profil og innstillinger" style="--av:${avColor()}">${avatarInner()}</button></div></header>`; }
function eyebrow(t, right) { return `<div class="eyebrow"><span>${esc(t)}</span>${right || ""}</div>`; }
function topbar(left, title, right, prog) { return `<div class="topbar${String(right || "").includes("morebtn") ? " w" : ""}"><div class="bar"><div class="side">${left || ""}</div><div class="ttl">${title || ""}</div><div class="side r">${right || ""}</div></div>${prog != null ? `<div class="progress" aria-hidden="true"><i style="width:${(100 * Math.max(0, Math.min(1, prog))).toFixed(1)}%"></i></div>` : ""}</div>`; }
function xbtn(act, label) { return `<button type="button" class="xbtn" data-act="${act}" aria-label="${esc(label || "Lukk")}">${ic("x")}</button>`; }
function backbtn(act, label) { return `<button type="button" class="backbtn" data-act="${act}">${ic("chevl")}${esc(label || "Tilbake")}</button>`; }
function tile(icon, title, sub, attrs, disabled) { return `<button type="button" class="tile" ${attrs}${disabled ? " disabled" : ""}>${ic(icon)}<span><span class="tt">${esc(title)}</span><span class="td">${esc(sub)}</span></span></button>`; }
function tagTopic(tid) { return `<span class="tag">${tIcon(tid)}${esc(tName(tid))}</span>`; }
function statusTag(st) { return st === "rod" ? '<span class="tag bad">Feil sist</span>' : st === "gul" ? '<span class="tag mid">På vei</span>' : st === "gronn" ? '<span class="tag ok">Mestret</span>' : '<span class="tag">Ny</span>'; }
function examTag(q) { if (q.s && q.s.length) return '<span class="tag hot">Fra eksamen</span>'; if (q.km && THEME[q.km] && THEME[q.km].exams.length >= 3) return '<span class="tag hot">Gjenganger</span>'; return ""; }
function badgeFor(c) {
  let h = c.nDocs >= 2 ? `<span class="tag hot">Gitt ${c.nDocs}×</span>` : c.imp >= 3 ? '<span class="tag hot">Gjenganger</span>' : "";
  if (c.pts) h += `<span class="tag num">${String(c.pts).replace(".", ",")} p</span>`;
  const s = S.ex[c.id]; if (s) h += `<span class="tag ${s.k === 2 ? "ok" : s.k === 1 ? "mid" : "bad"} num">Sist ${s.p} %</span>`;
  return h;
}
function tbar(t, cls) { const n = Math.max(1, t.n); return `<div class="tbar${cls ? " " + cls : ""}" aria-hidden="true"><span class="g" style="width:${100 * t.g / n}%"></span><span class="y" style="width:${100 * t.y / n}%"></span><span class="r" style="width:${100 * t.r / n}%"></span></div>`; }
const TRI = { r: "Rød", y: "Gul", g: "Grønn", n: "Ny" };
// «Sikker, men feil» teller dobbelt, fordi en misoppfatning er farligere enn et usikkert svar.
function topicTriage(tid) { const tt = tally(MCBYT[tid] || []), n = tt.right + tt.wrong; if (n < 3) return { k: "n", tt, sc: 2 }; const sc = (tt.right + 1) / (n + tt.cw + 2); return { k: sc < 0.6 ? "r" : sc < 0.85 ? "y" : "g", tt, sc }; }
function triTag(k) { return `<span class="tri ${k}">${TRI[k]}</span>`; }

// ---------- hjem ----------
function vHjem() {
  const plan = dailyPlan(), pi = plan.pi, done = todayCount(), goal = pi ? pi.target : S.goal || 20, st = streak(), ex = nextExam(), saved = loadRound(), gp = Math.min(1, done / goal), fn = firstName();
  const date = new Date().toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long" }), dateCap = date.charAt(0).toUpperCase() + date.slice(1);
  let h = BRAND ? top(fn ? "Hei, " + fn : BRAND, esc(dateCap), true) : top(SUBJECT, esc(fn ? "Hei, " + fn + " · " + date : dateCap));
  if (remDue()) { const n = plan.items.length; h += `<section class="rem" aria-label="Påminnelse"><span class="ri">${ic("bell")}</span><span class="main"><span class="t">Tid for dagens økt</span><span class="s num">Påminnelse kl. ${esc(S.rem.t)}${n ? " · " + n + " spørsmål, ca. " + Math.max(5, Math.round(n * 0.6)) + " min" : ""}</span></span><button type="button" class="btn primary sm" data-act="daily" ${n ? "" : "disabled"}>Start</button><button type="button" class="xbtn" data-act="remlater" aria-label="Skjul påminnelsen resten av dagen">${ic("x")}</button></section>`; }
  if (ex) h += `<section class="hero" aria-label="Nedtelling til eksamen"><div class="big num">${ex.dl}</div><div class="hx"><div class="hl">${ex.dl === 0 ? "Eksamen i dag" : (ex.dl === 1 ? "dag" : "dager") + " til eksamen"}</div><div class="when">${esc((ex.name ? ex.name + " · " : "") + fmtDate(ex.date))}</div></div><button type="button" class="link" data-act="pexams">Endre</button></section>`;
  else h += `<section class="hero"><div class="hx"><div class="hl">Når er eksamen?</div><div class="when">Legg inn datoen, så får du nedtelling.</div></div><button type="button" class="btn sm" data-act="addexam">Legg til</button></section>`;
  const pills = [];
  if (pi && pi.off) {
    pills.push(`<span class="pill hot">Fridag i planen</span>`);
    if (plan.due) pills.push(`<span class="pill hl">${plan.due} repetisjoner, frivillig</span>`);
  } else if (pi) {
    if (pi.inReview) pills.push(`<span class="pill hot">Repetisjon før eksamen</span>`);
    if (plan.due) pills.push(`<span class="pill hl">${plan.due} repetisjoner</span>`);
    if (plan.newLeft) pills.push(`<span class="pill">${plan.newLeft} nye i dag</span>`);
    if (plan.exLeft && plan.card) pills.push(`<span class="pill">${plan.exLeft} fritekst</span>`);
    if (!pills.length || (pills.length === 1 && pi.inReview)) pills.push(`<span class="pill high">Planen for i dag er gjort</span>`);
  } else {
    if (plan.nDue) pills.push(`<span class="pill hl">${plan.nDue} repetisjoner</span>`);
    if (plan.nNew) pills.push(`<span class="pill">${plan.nNew} nye eksamensnære</span>`);
    if (plan.card) pills.push(`<span class="pill">1 fritekst</span>`);
  }
  h += `<section class="daily" aria-label="Dagens økt"><div class="dh"><h2 class="ct">Dagens økt</h2><span class="small muted num">${st ? st + (st === 1 ? " dag" : " dager") + " på rad" : "Start en ny rekke i dag"}</span></div><div class="pills num">${pills.join("")}</div>
    <div class="prog" role="progressbar" aria-label="Dagens mål" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(done, goal)}"><div style="width:${100 * gp}%"></div></div>
    <div class="goalline num"><span>${done} av ${goal} svar i dag${pi ? " · studieplan" : ""}</span><span>${gp >= 1 ? "Mål nådd" : (goal - done) + " igjen"}</span></div>
    <div class="stack" style="margin-top:12px"><button type="button" class="btn primary" data-act="daily" ${plan.items.length ? "" : "disabled"}>${plan.off ? (plan.due ? "Ta repetisjonene" : "Ta en runde likevel") : gp >= 1 || plan.extra ? "Ta en runde til" : "Start dagens økt"}<small class="num">${plan.items.length} spørsmål · ca. ${Math.max(5, Math.round(plan.items.length * 0.6))} min</small></button>${plan.card ? `<button type="button" class="btn" data-act="task" data-id="${esc(plan.card.id)}" data-q="rec">Dagens fritekstoppgave</button>` : ""}${pi && pi.inReview && Object.keys(EXSET).length ? `<button type="button" class="btn" data-act="exv" data-k="prove">Ta en prøveeksamen</button>` : ""}</div>
    ${S.plan ? `<button type="button" class="link planlink" data-act="plan">${ic("cal")}${pi ? "Studieplan · " + (pi.inReview ? "repetisjon fram til eksamen" : pi.revDays ? "gjennomgang til " + fmtDate(dayKey(new Date(pi.reviewStart - DAY)), { day: "numeric", month: "short" }) : "gjennomgang fram til eksamen") : "Studieplan"}</button>` : ""}</section>`;
  h += resumeCard().replace('style="margin:0 0 14px"', 'style="margin-top:14px"');
  if (saved) h += `<section class="card resume"><div><div class="name">Fortsett der du slapp</div><div class="meta num">${esc(saved.label || "Flervalg")} · spørsmål ${saved.idx + 1} av ${saved.items.length}</div></div><button type="button" class="btn sm" data-act="resume">Fortsett</button></section>`;
  const weak = weakestTheme();
  if (weak) h += eyebrow("Ukas svakeste gjenganger") + `<div class="group"><button type="button" class="row" data-act="theme" data-id="${esc(weak.th.id)}">${tIcon(THEMETOPIC[weak.th.id])}<span class="main"><span class="t">${esc(weak.th.label)}</span><span class="s num">${weak.acc === null ? "Ikke øvd ennå" : pct(weak.acc) + " riktig"} · ${esc(themeGiven(weak.th).replace(/^Gitt/, "gitt"))}</span></span>${ic("chev", "chev")}</button></div>`;
  h += eyebrow("Mer å øve på") + `<div class="tiles">`
    + tile("pen", "Fritekst", EX.length + " eksamensoppgaver", 'data-act="exv" data-k="oppgaver"')
    + tile("timer", "Prøveeksamen", MOCKG.length + (MOCKG.length === 1 ? " prøveeksamen" : " prøveeksamener") + " med klokke", MOCKG.length ? `data-act="xsetup" data-k="mock" data-g="${esc(MOCKG[0].id)}"` : "", !MOCKG.length)
    + tile("amb", "Kasuser", CASES.length + " pasienter · tre måter", 'data-act="exv" data-k="caser"', !CASES.length)
    + (FEAT.ecg ? tile("ecg", "EKG-rytmer", RH.length + " rytmer på strimmel", 'data-act="ekgles"') : "")
    + tile("bolt", "Normalverdier", S.lyn.normal ? "Lynrunde · rekord " + S.lyn.normal : "Lynrunde på 60 sek", 'data-act="lyn" data-k="normal"', !LYN.normal.length)
    + tile("pill", "Legemidler", S.lyn.farma ? "Lynrunde · rekord " + S.lyn.farma : "Lynrunde på 60 sek", 'data-act="lyn" data-k="farma"', !LYN.farma.length)
    + tile("search", "Søk og les", "Alle svar og forklaringer", 'data-act="les"')
    + `</div>`;
  return h;
}
function weakestTheme() {
  const th = THEMES.filter(t => t.exams.length >= 2 && t.nMc > 0).map(t => Object.assign({ th: t }, tally(MC.filter(q => (q.k || []).includes(t.id)))));
  const tried = th.filter(x => x.right + x.wrong >= 3).map(x => Object.assign(x, { sc: (x.right + 1) / (x.right + x.wrong + 2) })).sort((a, b) => a.sc - b.sc);
  if (tried.length && tried[0].sc < 0.85) return tried[0];
  const untried = th.filter(x => x.right + x.wrong === 0).sort((a, b) => b.th.exams.length - a.th.exams.length);
  return untried[0] || tried[0] || null;
}

// ---------- flervalg ----------
function vFlervalg() {
  const sel = selected(), selSet = new Set(sel), pool = MC.filter(q => selSet.has(q.t)), all = tally(MC);
  const reds = MC.filter(q => stat(q.id) === "rod").length, due = MC.filter(q => isDue(q.id)).length;
  let h = top("Flervalg", esc(MC.length + " spørsmål med forklaring"));
  h += `<section class="card"><div class="statusline"><h2 class="ct">Status</h2><span class="small muted num">${all.g} av ${all.n} mestret</span></div>${tbar(all)}<div class="legend num"><div><b>${all.g}</b><i class="g"></i>Mestret</div><div><b>${all.y}</b><i class="y"></i>På vei</div><div><b>${all.r}</b><i class="r"></i>Feil sist</div><div><b>${all.ny}</b><i class="n"></i>Nye</div></div></section>`;
  h += `<div class="stack" style="margin-top:14px"><button type="button" class="btn primary" data-act="start" ${pool.length ? "" : "disabled"}>Start flervalg<small class="num">${Math.min(S.size, pool.length)} spørsmål · ${sel.length === TOPICS.length ? "alle tema" : sel.length + " av " + TOPICS.length + " tema"}${S.focus ? " · eksamensfokus" : ""}</small></button>
    <div class="btnrow"><button type="button" class="btn" data-act="due" ${due ? "" : "disabled"}>Repeter <span class="num">(${due})</span></button><button type="button" class="btn" data-act="reds" ${reds ? "" : "disabled"}>Feil sist <span class="num">(${reds})</span></button></div></div>`;
  h += eyebrow(FEAT.ecg ? "Lynrunder og EKG" : "Lynrunder") + `<div class="tiles">${tile("bolt", "Normalverdier", "60 sek" + (S.lyn.normal ? " · rekord " + S.lyn.normal : ""), 'data-act="lyn" data-k="normal"', !LYN.normal.length)}${tile("pill", "Legemidler", "60 sek" + (S.lyn.farma ? " · rekord " + S.lyn.farma : ""), 'data-act="lyn" data-k="farma"', !LYN.farma.length)}${FEAT.ecg ? tile("ecg", "EKG-rytmer", "Gjenkjenn rytmen på strimmelen", 'data-act="ekgles"') : ""}</div>`;
  const themes = THEMES.filter(t => t.exams.length >= 2 && t.nMc > 0).sort((a, b) => b.exams.length - a.exams.length || a.label.localeCompare(b.label, "nb"));
  if (themes.length) {
    const shown = allThemes ? themes : themes.slice(0, 5);
    h += eyebrow("Gjengangere på eksamen", themes.length > 5 ? `<button type="button" class="link" data-act="morethemes">${allThemes ? "Vis færre" : "Vis alle " + themes.length}</button>` : "") + `<div class="group">` + shown.map(t => {
      const tt = tally(MC.filter(q => (q.k || []).includes(t.id)));
      return `<button type="button" class="row" data-act="theme" data-id="${esc(t.id)}">${tIcon(THEMETOPIC[t.id])}<span class="main"><span class="t">${esc(t.label)}</span><span class="s num">${esc(themeGiven(t))}</span></span><span class="pill ${accClass(tt.acc)} num">${tt.acc === null ? "–" : pct(tt.acc)}</span></button>`;
    }).join("") + `</div>`;
  }
  const allOn = sel.length === TOPICS.length;
  h += eyebrow("Tema", `<button type="button" class="link" data-act="${allOn ? "none" : "all"}">${allOn ? "Fjern alle" : "Velg alle"}</button>`) + `<div class="group">` + TOPICS.filter(t => MCBYT[t.id]).map(t => {
    const qs = MCBYT[t.id], tt = tally(qs), on = selSet.has(t.id);
    return `<div class="rowwrap"><button type="button" class="row" data-act="topicsheet" data-id="${esc(t.id)}">${tIcon(t.id)}<span class="main"><span class="t">${esc(t.name)}</span><span class="s num">${qs.length} spørsmål${tt.acc !== null ? " · " + pct(tt.acc) + " riktig" : ""}</span>${tbar(tt, "mini")}</span></button><button type="button" class="pick" role="checkbox" aria-checked="${on}" aria-label="Ta med ${esc(t.name)} i flervalg" data-act="toggle" data-id="${esc(t.id)}"><span class="chk">${ic("check")}</span></button></div>`;
  }).join("") + `</div><p class="note">Avkryssede tema er med i «Start flervalg». Trykk på et tema for å øve bare på det.</p>`;
  return h;
}

// ---------- quiz ----------
function fbBlock(q, ok, chosen, ci, rep, idAttr, kind, cf) {
  const unsure = ok && (cf === "u" || cf === "g"), sure = !ok && cf === "s";
  const title = ok ? (cf === "u" ? "Riktig, men usikker" : cf === "g" ? "Riktig, men gjettet" : "Riktig!") : sure ? "Sikker, men feil" : "Feil – riktig svar er " + LETTERS[ci];
  let h = `<div class="fb ${ok ? "ok" : "bad"}${unsure ? " unsure" : ""}"${idAttr ? ' id="fb"' : ""} role="status"><h3>${title}</h3>`;
  if (sure) h += `<p class="cbmnote">Riktig svar er ${LETTERS[ci]}. Når du er sikker og tar feil, er det en misoppfatning. Den kommer igjen om litt, så du får rettet den.</p>`;
  if (!ok && chosen) h += `<p class="chosen">Du valgte: ${esc(chosen)}</p>`;
  h += `<p class="expl">${esc(q.e)}</p>`;
  if (q.h) h += `<div class="husk"><b>Husk</b>${esc(q.h)}</div>`;
  if (q.m) h += `<details class="more"><summary>Vis mer</summary><p>${esc(q.m)}</p></details>`;
  if (q.r) h += `<p class="ref">Les: ${esc(q.r)} i pensum</p>`;
  if (rep && !sure) h += `<p class="ref">Spørsmålet kommer igjen senere i runden, gjerne med annen ordlyd.</p>`;
  if (unsure) h += `<p class="ref">${cf === "g" ? "Spørsmålet kommer igjen senere i runden, så du får sjekket at det sitter." : "Usikre svar kommer igjen litt tidligere enn sikre."}</p>`;
  h += `<div class="fbfoot">${cloud.sample ? `<button type="button" class="askbtn" data-act="ask" data-kind="${kind || "mc"}" data-id="${esc(q.id)}">${ic("chat")}Spør Claude</button>` : "<span></span>"}<button type="button" class="textbtn" data-act="report" data-id="${esc(q.id)}">Rapporter feil</button></div></div>`;
  return h;
}
function optsHtml(it, act) {
  const answered = it.ch !== null;
  return `<ol class="opts">` + it.o.map((o, i) => { let cls = "opt"; if (answered) cls += o.c ? " correct" : i === it.ch ? " wrong" : " dim"; else if (it.pick === i) cls += " pick"; return `<li><button type="button" class="${cls}" data-act="${act}" data-i="${i}" ${answered ? "disabled" : ""}${!answered && it.pick != null ? ` aria-pressed="${it.pick === i}"` : ""}><span class="lt">${LETTERS[i]}</span><span>${esc(o.t)}</span></button></li>`; }).join("") + `</ol>`;
}
function vQuiz() {
  const it = R.items[R.idx];
  if (!it || !MCID[it.id]) { if (R.mode === "lyn") { finishLyn(); return vResult(); } view = "result"; return vResult(); }
  const q = MCID[it.id], answered = it.ch !== null, ok = answered && !!it.o[it.ch].c, lyn = R.mode === "lyn";
  const total = R.items.length, done = R.items.filter(x => x.ch !== null).length, st = answered ? (it.st0 || "ny") : stat(q.id);
  const enter = animIdx !== R.idx; animIdx = R.idx;
  let h = lyn ? topbar(xbtn("quit", "Avslutt"), esc(LYNNAME[R.kind]), `<span class="timer num" id="timer">${mmss(R.endAt - Date.now())}</span>` + moreBtn())
    : topbar(xbtn("quit", "Avslutt"), `<span class="num">Spørsmål ${R.idx + 1} av ${total}</span>`, `<span class="num">${R.ok1} riktige</span>` + moreBtn(), done / total);
  const cbm = cbmOn();
  h += `<article class="qwrap${enter ? " enter" : ""}"><div class="tags">${tagTopic(q.t)}${lyn ? `<span class="tag acc num">${R.ok1} riktige</span>` : statusTag(st) + examTag(q)}${it.rep ? '<span class="tag">Nytt forsøk</span>' : ""}</div><h1 class="qtext">${esc(qText(q, it))}</h1>${optsHtml(it, cbm ? "pick" : "ans")}`;
  if (answered) {
    const ci = it.o.findIndex(o => o.c);
    if (lyn) h += `<div class="fb ${ok ? "ok" : "bad"}" id="fb" role="status"><h3>${ok ? "Riktig!" : "Riktig svar: " + LETTERS[ci]}</h3>${ok ? "" : `<p class="expl">${esc(q.h || q.e)}</p>`}</div>`;
    else h += fbBlock(q, ok, ok ? "" : it.o[it.ch].t, ci, !ok && !it.rep, true, "mc", it.cf);
  }
  h += `</article>`;
  if (!lyn && cbm && !answered) h += `<div class="nextbar"><div class="conflbl">${it.pick == null ? "Velg et svar, og si hvor sikker du er" : "Hvor sikker er du på " + LETTERS[it.pick] + "?"}</div><div class="conf">${[["s", "Sikker"], ["u", "Usikker"], ["g", "Gjetter"]].map(([k, l]) => `<button type="button" class="btn${k === "s" ? " primary" : ""}" data-act="conf" data-k="${k}" ${it.pick == null ? "disabled" : ""}>${l}</button>`).join("")}</div></div>`;
  else if (!lyn) h += `<div class="nextbar"><button type="button" class="btn primary" id="nextbtn" data-act="next" ${answered ? "" : "disabled"}>${R.idx < total - 1 ? "Neste" : "Se resultat"}</button></div>`;
  else if (answered) h += `<div class="nextbar"><button type="button" class="btn primary" id="nextbtn" data-act="next">Neste</button></div>`;
  return h;
}
function vResult() {
  const n = R.n1, ok = R.ok1, lyn = R.mode === "lyn";
  let h = top(lyn ? "Lynrunde" : "Runde ferdig", esc(R.label || ""));
  if (lyn) h += `<section class="card"><div class="bignum num">${ok}<small> riktige</small></div><p class="small muted" style="margin:8px 0 0">${n} svar på 60 sekunder${R.record ? " · ny rekord!" : S.lyn[R.kind] ? " · rekorden din er " + S.lyn[R.kind] : ""}</p></section>`;
  else {
    h += `<section class="card"><div class="bignum num">${ok}<small>/${n}</small></div><p class="small muted" style="margin:8px 0 0">${n ? pct(ok / n) + " riktig på første forsøk" : "Ingen spørsmål besvart"}</p></section>`;
    if (R.conf) {
      const rows = [["s", "Sikker"], ["u", "Usikker"], ["g", "Gjettet"]].filter(([k]) => R.conf[k]);
      const sw = R.conf.s ? R.conf.s[0] - R.conf.s[1] : 0;
      h += `<section class="card" style="margin-top:12px"><h2 class="ct">Hvor sikker var du?</h2><div class="calib">${rows.map(([k, l]) => { const v = R.conf[k]; return `<div><b class="num">${v[1]}/${v[0]}</b><span>${l}</span></div>`; }).join("")}</div><p class="small muted" style="margin:10px 0 0">${sw ? `${sw} ${sw === 1 ? "gang" : "ganger"} var du sikker, men tok feil. Det er misoppfatninger, og de kommer oftere.` : R.conf.s ? "Når du var sikker, hadde du rett. Bra kalibrert!" : "Prøv å si «Sikker» når du vet svaret. Da blir repetisjonen mer treffsikker."}</p></section>`;
    }
    const tps = Object.entries(R.topics);
    if (tps.length > 1) h += `<div class="group" style="margin-top:12px">` + tps.sort((a, b) => a[1][1] / a[1][0] - b[1][1] / b[1][0]).map(([t, v]) => `<div class="row">${tIcon(t, "sm")}<span class="main"><span class="t n">${esc(tName(t))}</span></span><span class="pill ${accClass(v[1] / v[0])} num">${v[1]}/${v[0]}</span></div>`).join("") + `</div>`;
  }
  const card = R.src && R.src.type === "daily" ? nextCard() : null;
  h += `<div class="stack" style="margin-top:14px">`;
  if (card) h += `<button type="button" class="btn primary" data-act="task" data-id="${esc(card.id)}" data-q="rec">Ta dagens fritekstoppgave<small class="clamp1">${esc(card.q)}</small></button>`;
  if (R.wrong.length && !lyn) h += `<button type="button" class="btn${card ? "" : " primary"}" data-act="redo">Øv på feilene (${R.wrong.length})</button>`;
  h += lyn ? `<div class="btnrow"><button type="button" class="btn" data-act="lyn" data-k="${R.kind}">Prøv igjen</button><button type="button" class="btn" data-tab="hjem">Ferdig</button></div>`
    : `<div class="btnrow"><button type="button" class="btn" data-act="again">Ny runde</button><button type="button" class="btn" data-tab="${tabOf("result")}">Ferdig</button></div>`;
  h += `</div>`;
  // Gjennomgang: svaret ditt i rødt der du bommet, riktig svar i grønt. Lynrunden viser også det du kunne.
  const first = R.items.filter(it => !it.rep && it.ch !== null && MCID[it.id] && it.o[it.ch]);
  const bad = first.filter(it => !it.o[it.ch].c), good = first.filter(it => it.o[it.ch].c);
  const rev = (it, ok) => { const q = MCID[it.id], right = (it.o.find(o => o.c) || { t: q.a }).t; return `<div class="rev"><div class="q">${esc(qText(q, it))}</div>` + (ok ? `<div class="a ok">${ic("checkc")}<span>${esc(right)}</span></div>` : `<div class="a bad">${ic("xc")}<span>Du svarte: ${esc(it.o[it.ch].t)}</span></div><div class="a ok">${ic("checkc")}<span>Riktig: ${esc(right)}</span></div>${q.h ? `<div class="h">Husk: ${esc(q.h)}</div>` : ""}`) + `</div>`; };
  if (bad.length) h += eyebrow("Dette bommet du på", `<span class="cnt bad num">${bad.length}</span>`) + `<div class="group">${bad.map(it => rev(it, false)).join("")}</div>`;
  if (lyn && good.length) h += eyebrow("Dette kunne du", `<span class="cnt ok num">${good.length}</span>`) + `<div class="group">${good.map(it => rev(it, true)).join("")}</div>`;
  return h;
}

// ---------- eksamen-fanen ----------
function exList() { const l = exFilters()[EXF] || EX; return exOrder(EXT ? l.filter(c => c.t === EXT) : l); }
function exRow(c, inTopic) {
  const s = S.ex[c.id], meta = inTopic ? [] : [tName(c.t)];
  if (c.nDocs >= 2) meta.push("gitt " + c.nDocs + "×"); else if (c.imp >= 3) meta.push("gjenganger");
  if (s) meta.push("sist " + s.p + " %"); else if (inTopic) meta.push("ikke øvd");
  return `<button type="button" class="row" data-act="task" data-id="${esc(c.id)}" data-q="list">${inTopic ? "" : tIcon(c.t, "sm")}<span class="main"><span class="t n clamp2">${esc(c.q)}</span><span class="s">${esc(meta.join(" · "))}</span></span><span class="sdot${s ? " s" + s.k : ""}" role="img" aria-label="${s ? "Sist " + s.p + " prosent" : "Ikke øvd"}"></span></button>`;
}
function exTally(l) { const t = { n: l.length, g: 0, y: 0, r: 0, done: 0 }; for (const c of l) { const s = S.ex[c.id]; if (!s) continue; t.done++; if (s.k === 2) t.g++; else if (s.k === 1) t.y++; else t.r++; } return t; }
function cfgSummary(k, mock, total) {
  const g = mock ? MOCKID[k.g] : null;
  const n = mock ? (g && k.n && k.n < g.size ? k.n + (k.n === 1 ? " oppgave" : " oppgaver") : "hele prøveeksamenen") : k.n ? k.n + (k.n === 1 ? " oppgave" : " oppgaver") : "alle oppgavene";
  const clock = k.clock === "per" ? k.min + " min per oppgave" : k.clock === "alle" ? (total ? k.min * total + " min til sammen" : k.min + " min per oppgave, samlet") : k.clock === "opp" ? "stoppeklokke" : "uten klokke";
  return n + " · fasit " + (k.fasit === "hver" ? "etter hver" : "til slutt") + " · " + clock;
}
function xExplain(k, n) {
  const a = k.fasit === "hver" ? "Du ser fasit og kan få vurdering etter hver oppgave." : "Du svarer på alt først, som på eksamen. Fasit, vurdering og samlet score kommer til slutt, og du kan avslutte når du vil.";
  const b = k.clock === "per" ? " Du har " + k.min + " minutter per oppgave. Når tiden er ute, går du videre." : k.clock === "alle" ? " Du har " + k.min * n + " minutter til sammen. Når tiden er ute, leveres økten." : k.clock === "opp" ? " Stoppeklokka viser hvor lang tid du bruker." : "";
  return a + b + (k.fasit === "hver" && k.clock !== "av" ? " Klokka står stille mens du ser fasit." : "");
}
// Økt som ikke er ferdig, eller ferdig med svar som ikke er vurdert, kan åpnes igjen.
let dropAt = 0;
function resumeCard() {
  if (PV) return "";
  const p = loadPV(); if (!p) return "";
  const st = sessStats(p); if (p.done && !st.todo) { clearPV(); return ""; }
  const title = p.done ? "Vurder svarene fra økten" : "Fortsett økten";
  const sub = p.label + " · " + (p.done ? st.todo + " av " + st.ans + " svar er ikke vurdert" : "oppgave " + (p.idx + 1) + " av " + p.ids.length);
  return `<section class="card resume" style="margin:0 0 14px" aria-label="Økt som ikke er ferdig"><div class="main"><div class="name">${title}</div><div class="meta num">${esc(sub)}</div></div><div class="rbtns"><button type="button" class="xbtn" data-act="sessdrop" aria-label="Forkast økten">${ic("x")}</button><button type="button" class="btn sm primary" data-act="sessresume">${p.done ? "Åpne" : "Fortsett"}</button></div></section>`;
}
function vEksamen() {
  let h = top("Eksamen", esc(EX.length + " fritekstoppgaver · " + CASES.length + " kasuser"));
  // Én inngang til eksamensoppgavene: øving og prøveeksamen startes fra samme kort, og du velger type i oppsettet.
  h += `<div class="seg segbig" style="margin-bottom:16px">${[["oppgaver", "Fritekst"], ["caser", "Kasuser"]].map(([k, l]) => `<button type="button" data-act="exv" data-k="${k}" aria-pressed="${EXV === k}">${l}</button>`).join("")}</div>`;
  if (EXV === "caser") return h + vCaseList();
  h += resumeCard() + sessCard();
  const F = exFilters(); if (!F[EXF]) EXF = "alle";
  const chips = cnt => `<div class="chips">${[["alle", "Alle"], ["gjengangere", "Gjengangere"], ["ny", "Ikke øvd"], ["svake", "Under 40 %"]].map(([k, l]) => `<button type="button" class="chip" data-act="exf" data-k="${k}" aria-pressed="${EXF === k}">${l} <span class="n num">${cnt(F[k])}</span></button>`).join("")}</div>`;
  if (EXT && EXBYT[EXT]) {
    // Ett tema: start en økt, eller velg en oppgave fra lista.
    const t = TOP[EXT], all = EXBYT[EXT], st = exTally(all), list = exList(), xc = Object.assign(xsCfg(), { t: EXT });
    h += `<button type="button" class="backlink" data-act="extpick" data-id="">${ic("chevl")}Alle tema</button>`;
    h += `<section class="card exhead"><div class="hd">${tIcon(t.id, "lg")}<div class="main"><h2 class="ct">${esc(t.name)}</h2><div class="small muted num">${all.length} ${all.length === 1 ? "oppgave" : "oppgaver"} · ${st.done} øvd</div></div></div>${tbar(st)}<div class="stack" style="margin-top:12px"><button type="button" class="btn primary" data-act="xsetup" data-k="fri" data-t="${esc(t.id)}">Start en økt<small>${esc(cfgSummary(Object.assign(xc, { n: xc.n && xc.n < all.length ? xc.n : 0 })))}</small></button></div></section>`;
    h += eyebrow("Oppgaver") + chips(l => l.filter(c => c.t === EXT).length);
    h += list.length ? `<div class="group">${list.slice(0, EXLIM).map(c => exRow(c, true)).join("")}</div>${list.length > EXLIM ? `<div class="stack" style="margin-top:10px"><button type="button" class="btn" data-act="exmore">Vis flere <span class="num">(${list.length - EXLIM})</span></button></div>` : ""}` : `<div class="card empty">Ingen oppgaver med dette filteret.</div>`;
    return h + `<p class="note">Prikken viser forrige forsøk: rød under 40 %, gul 40–79 %, grønn 80 % eller mer.</p>`;
  }
  // Oversikt: start en økt, eller ta én anbefalt oppgave. Så temaene.
  const mh = MOCKG.flatMap(g => mockHist(g)), mbest = mh.reduce((m, x) => Math.max(m, x.pct), 0);
  h += `<section class="card startcard"><div class="sh">${mIcon("pen")}<div class="main"><h2 class="ct">Øv på eksamensoppgaver</h2><div class="small muted">Øv på et tema eller ta en prøveeksamen med klokke. Du velger antall, fasit og klokke.</div></div></div><div class="stack" style="margin-top:14px"><button type="button" class="btn primary" data-act="xsetup" data-k="fri">Start en økt<small>${esc(cfgSummary(xsCfg()))}</small></button>${MOCKG.length ? `<button type="button" class="btn tinted" data-act="xsetup" data-k="mock" data-g="${esc(MOCKG[0].id)}">Ta en prøveeksamen<small>${MOCKG.length} ${MOCKG.length === 1 ? "sett" : "sett"}${mh.length ? " · best " + mbest + " %" : ""}</small></button>` : ""}</div></section>`;
  const rec = exOrder(EX)[0];
  if (rec) h += eyebrow("Eller ta én oppgave") + `<section class="card" aria-label="Anbefalt oppgave"><div class="tags"><span class="tag hot">${ic("spark")}Anbefalt nå</span>${badgeFor(rec)}</div><div class="clamp2" style="margin:12px 0 14px;font:600 17px/1.42 var(--body)">${esc(rec.q)}</div><div style="display:flex;align-items:center;gap:10px">${tIcon(rec.t, "sm")}<span class="small muted" style="flex:1;min-width:0">${esc(tName(rec.t))}</span><button type="button" class="btn sm" data-act="task" data-id="${esc(rec.id)}" data-q="rec">Start</button></div></section>`;
  const pool = F[EXF], byT = {}; for (const c of pool) (byT[c.t] = byT[c.t] || []).push(c);
  const ts = TOPICS.filter(t => byT[t.id]);
  h += eyebrow("Tema") + chips(l => l.length);
  h += ts.length ? `<div class="group">${ts.map(t => { const l = byT[t.id], st = exTally(l), gj = l.filter(c => c.imp >= 2).length; return `<button type="button" class="row" data-act="extpick" data-id="${esc(t.id)}">${tIcon(t.id)}<span class="main"><span class="t">${esc(t.name)}</span><span class="s num">${l.length} ${l.length === 1 ? "oppgave" : "oppgaver"}${st.done ? " · " + st.done + " øvd" : ""}${EXF !== "gjengangere" && gj ? " · " + gj + (gj === 1 ? " gjenganger" : " gjengangere") : ""}</span>${tbar(st, "mini")}</span>${ic("chev", "chev")}</button>`; }).join("")}</div>` : `<div class="card empty">Ingen oppgaver med dette filteret.</div>`;
  return h + `<p class="note">Fargene viser forrige forsøk: grønn 80 % eller mer, gul 40–79 %, rød under 40 %.</p>`;
}
// ChatGPT, Gemini og Claude rett ved svaret: oppgaven, sensorveiledningen og svaret sendes med, og AI-en gir poeng.
function aiBox(label) { return opt("ai") ? `<div class="aibox"><div class="ailbl">${esc(label)}</div>${aiChips("one")}</div>` : ""; }
function batchBtn() {
  const n = batchItems("sess").length;
  return n >= 2 && opt("ai") ? `<button type="button" class="btn tinted" data-act="batchai" data-k="sess"><span class="ic">${ic("spark")}Samlet vurdering av ${n} svar</span><small>Alle svarene til én AI i én melding</small></button>` : "";
}
function sessCard() {
  if (!SESS || SESS.hide || OP || !opt("ai")) return "";
  const n = batchItems("sess").length; if (n < 2) return "";
  return `<section class="card sesscard" style="margin-bottom:14px" aria-label="Samlet vurdering"><div class="statusline"><h2 class="ct">Samlet vurdering</h2><button type="button" class="link" data-act="sesshide">Skjul</button></div><p class="small muted">Du har svart på ${n} oppgaver på rad. Send alle svarene med sensorveiledning i én melding, og få poeng på hver oppgave.</p>${aiChips("sess")}</section>`;
}
function claudeBox(f) {
  return `<section class="claude"><h3>${ic("spark")}Claude${typeof f.prosent === "number" && isFinite(f.prosent) ? ` <span class="num">· ca. ${Math.round(f.prosent)} %</span>` : ""}</h3><p>${esc(f.tilbakemelding || "")}</p>${(f.mangler || []).length ? `<div class="h">Mangler</div><ul>${f.mangler.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${(f.feil || []).length ? `<div class="h bad">Faglige feil</div><ul>${f.feil.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</section>`;
}
function warmBody() {
  const it = OP.warm[OP.wi], q = MCID[it.id], answered = it.ch !== null;
  let h = `<div class="qwrap"><div class="tags"><span class="tag acc">${ic("bolt")}Oppvarming ${OP.wi + 1} av ${OP.warm.length}</span>${tagTopic(q.t)}</div><h1 class="qtext">${esc(qText(q, it))}</h1>${optsHtml(it, "warmans")}`;
  if (answered) { const ci = it.o.findIndex(o => o.c), ok = !!it.o[it.ch].c; h += fbBlock(q, ok, ok ? "" : it.o[it.ch].t, ci, false, true); }
  h += `</div><div class="nextbar"><div class="stack"><button type="button" class="btn primary" id="nextbtn" data-act="warmnext" ${answered ? "" : "disabled"}>${OP.wi < OP.warm.length - 1 ? "Neste" : "Til oppgaven"}</button><button type="button" class="btn ghost" data-act="skipwarm">Hopp over</button></div></div>`;
  return h;
}
// Fasit med kjernepunktene merket. Uten svar i gjennomgangen vises fasit bare til lesing.
function checksHtml(c, ro) {
  const prev = S.ex[c.id], missPrev = new Set(prev && !OP.saved && prev.miss || []);
  return `<div class="checks">` + c.p.map((p, i) => { const core = !!(c.kp && c.kp.includes(i)); return `<button type="button" class="ck${core ? " core" : ""}" role="checkbox" aria-checked="${OP.checked.includes(i)}" data-act="tick" data-i="${i}"${ro ? " disabled" : ""}><span class="chk">${ic("check")}</span><span>${esc(p)}${core ? '<span class="kj">Kjernepunkt</span>' : ""}${missPrev.has(i) ? '<span class="flag">Bommet sist</span>' : ""}</span></button>`; }).join("") + `</div>`;
}
function vfBox(c) { return (c.vf || []).length ? `<section class="vfbox"><h3>${ic("help")}Vanlige feil – unngikk du dem?</h3><ul>${c.vf.map(f => `<li>${esc(f)}</li>`).join("")}</ul></section>` : ""; }
function vTask() {
  const c = EXID[OP.id], inS = !!(OP.inS && PV), rv = inS && PV.done, qi = OP.queue.indexOf(OP.id), n = OP.queue.length;
  let h;
  if (inS) {
    const i = PV.ids.indexOf(OP.id), clock = !rv && PV.clock !== "av" ? `<span class="timer num ${clockLow() ? "low" : "ok"}" id="pvtime">${clockText()}</span>` : "";
    h = topbar(rv ? backbtn("rvback", "Resultat") : xbtn("sessx", "Avslutt økten"), `<span class="num">Oppgave ${i + 1} av ${PV.ids.length}</span>`, clock + moreBtn(), rv ? null : (i + (OP.step === "sjekk" ? 1 : 0)) / PV.ids.length);
  } else h = topbar(xbtn("taskquit"), n > 1 ? `<span class="num">Oppgave ${qi + 1} av ${n}</span>` : "Fritekst", moreBtn(), n > 1 ? (qi + 1) / n : null);
  if (OP.step === "warm") return h + warmBody();
  h += `<section class="taskcard"><div class="tags">${tagTopic(c.t)}${inS ? (c.pts ? `<span class="tag num">${ptsText(c)}</span>` : "") : badgeFor(c)}</div><div class="q">${esc(c.q)}</div></section>`;
  const claudeOn = !!cloud.sample && opt("claude");
  if (OP.step === "svar") {
    if (!inS && c.warm.length && opt("warm")) h += `<div style="margin-top:12px"><button type="button" class="askbtn" data-act="warm">${ic("bolt")}Varm opp med ${c.warm.length} flervalg</button></div>`;
    h += `<div class="lbl"><span>Ditt svar</span></div><textarea class="answer" id="svartekst" placeholder="Skriv svaret ditt her. Stikkord holder.">${esc(OP.text)}</textarea>`;
    if (inS && PV.fasit === "slutt") {
      const last = PV.idx >= PV.ids.length - 1, back = PV.idx > 0 && PV.clock !== "per";
      return h + `<p class="note">Fasit og vurdering kommer når du leverer.${PV.clock === "per" ? " Når tiden er ute, går du videre til neste oppgave." : ""}</p><div class="navbar"><button type="button" class="btn nav" data-act="sessprev" ${back ? "" : "disabled"} aria-label="Forrige oppgave">${ic("chevl")}</button><button type="button" class="btn primary" data-act="sessnext">${last ? "Lever og se fasit" : "Neste oppgave"}</button></div>${last ? "" : `<div class="stack"><button type="button" class="btn ghost" data-act="sessend">Avslutt og se fasit nå</button></div>`}`;
    }
    if (claudeOn) h += `<div class="stack" style="margin-top:12px"><button type="button" class="btn primary" data-act="claude" ${OP.busy ? "disabled" : ""}><span class="ic">${OP.busy ? '<span class="spin"></span>Claude leser svaret …' : ic("spark") + "Vurder med Claude"}</span>${OP.busy ? "<small>Kan ta opptil et halvt minutt</small>" : ""}</button></div>`;
    if (OP.err) h += `<p class="err">${esc(OP.err)}</p>`;
    h += aiBox(claudeOn ? "Eller få poeng fra en annen AI" : "Få poeng fra AI");
    h += `<div class="stack" style="margin-top:12px"><button type="button" class="btn${claudeOn ? "" : " primary"}" data-act="fasit" ${OP.busy ? "disabled" : ""}><span class="ic">${ic("eye")}Vis fasit og kryss av selv</span></button>${inS ? "" : batchBtn()}</div>`;
    if (inS) { const last = PV.idx >= PV.ids.length - 1; h += `<div class="navbar"><button type="button" class="btn" data-act="sessend">Avslutt</button><button type="button" class="btn" data-act="sessnext">${last ? "Lever" : "Hopp over"}</button></div>`; }
    else h += `<div class="navbar"><button type="button" class="btn nav" data-act="tprev" ${qi > 0 ? "" : "disabled"} aria-label="Forrige oppgave">${ic("chevl")}</button><button type="button" class="btn" data-act="tnext">${qi < n - 1 ? "Hopp over" : "Avslutt"}</button></div>`;
    return h;
  }
  const answered = !!OP.text.trim(), ro = rv && !answered && !OP.checked.length, fr = fracOf(c, OP.checked);
  if (answered) h += `<div class="lbl"><span>Ditt svar</span>${OP.fb || inS ? "" : '<button type="button" class="lnk" data-act="editans">Endre</button>'}</div><div class="yours">${esc(OP.text.trim())}</div>`;
  else if (rv) h += `<p class="note" style="margin-top:16px">Du svarte ikke på denne oppgaven. Her er fasit.</p>`;
  if (OP.fb) h += claudeBox(OP.fb);
  else if (claudeOn && answered && !(rv && PV.bz && PV.bz.run)) h += `<div style="margin-top:12px"><button type="button" class="askbtn" data-act="claude" ${OP.busy ? "disabled" : ""}>${OP.busy ? '<span class="spin"></span>Claude leser svaret …' : ic("spark") + "Vurder med Claude"}</button></div>`;
  if (OP.err) h += `<p class="err">${esc(OP.err)}</p>`;
  h += `<div class="lbl"><span>${ro ? "Fasit" : OP.fb ? "Fasit · Claude har krysset av" : "Fasit · trykk det du hadde med"}</span></div>` + checksHtml(c, ro);
  if (!ro) h += `<div class="scorebar num"><span>${OP.checked.length} av ${c.p.length} punkter<small>${(c.kp || []).length ? "Kjernepunktene teller dobbelt · " : ""}${OP.saved && S.ex[c.id] ? "Lagret · kommer igjen " + inDaysText(S.ex[c.id].due) : "Lagres når du går videre"}</small></span><span class="pill ${accClass(fr)}">${pct(fr)}</span></div>`;
  h += vfBox(c);
  if (answered) h += aiBox("Få poeng og tilbakemelding fra");
  if (!inS) {
    const bb = batchBtn(); if (bb) h += `<div class="stack" style="margin-top:10px">${bb}</div>`;
    if (cloud.sample) h += `<div class="fbfoot" style="margin-top:12px"><button type="button" class="askbtn" data-act="ask" data-kind="task">${ic("chat")}Spør Claude</button><span></span></div>`;
    if (TOP[c.t] && TOP[c.t].read) h += `<p class="ref" style="margin:12px 2px 0"><b>Les:</b> ${esc(TOP[c.t].read)}</p>`;
    h += `<div class="navbar"><button type="button" class="btn nav" data-act="tprev" ${qi > 0 ? "" : "disabled"} aria-label="Forrige oppgave">${ic("chevl")}</button><button type="button" class="btn primary" data-act="tnext">${qi < n - 1 ? "Neste oppgave" : "Ferdig"}</button></div>`;
  } else if (rv) {
    const i = PV.ids.indexOf(OP.id);
    if (TOP[c.t] && TOP[c.t].read) h += `<p class="ref" style="margin:12px 2px 0"><b>Les:</b> ${esc(TOP[c.t].read)}</p>`;
    h += `<div class="navbar"><button type="button" class="btn nav" data-act="rvprev" ${i > 0 ? "" : "disabled"} aria-label="Forrige oppgave">${ic("chevl")}</button><button type="button" class="btn primary" data-act="rvnext">${i < PV.ids.length - 1 ? "Neste oppgave" : "Til resultatet"}</button></div>`;
  } else h += `<div class="navbar"><button type="button" class="btn primary" data-act="sessnext">${PV.idx >= PV.ids.length - 1 ? "Se resultatet" : "Neste oppgave"}</button></div>`;
  return h;
}
function vMock() { if (OP) return vTask(); return vSessEnd(); }
// Resultatet av en økt: score, vurdering av svarene som gjenstår (Claude eller selv), samlet vurdering fra en annen AI og oppgave for oppgave.
function vSessEnd() {
  const st = sessStats(), mock = PV.kind === "mock", main = mock ? st.exam : st.pct, run = PV.bz && PV.bz.run;
  let h = topbar(backbtn("sessfin", "Eksamen"), mock ? "Prøveeksamen" : "Økten er ferdig", "");
  h += `<section class="card" style="margin-top:16px">`;
  h += main != null && (st.done || st.ans) ? `<div class="bignum num">${Math.round(main * 100)}<small> %</small></div>` : `<div class="ct" style="font-size:22px">Vurder svarene for å få en score</div>`;
  h += `<p class="small muted" style="margin:8px 0 0">${esc(PV.label)} · ${st.ans} av ${st.n} besvart${st.done ? " · " + st.done + " vurdert" : ""}${PV.tot > 5000 ? " · " + mmss(PV.tot) + " brukt" : ""}${mock ? " · vektet etter poeng" : ""}</p>`;
  if (mock && st.exam != null && st.pct != null && st.ans < st.n) h += `<p class="small" style="margin:8px 0 0">Av det du svarte på: <b class="num">${Math.round(st.pct * 100)} %</b>. Ubesvarte oppgaver teller 0 i eksamensscoren.</p>`;
  else if (st.todo && st.done) h += `<p class="small" style="margin:8px 0 0">Scoren gjelder de ${st.done} vurderte svarene.</p>`;
  h += `</section>`;
  if (st.todo) {
    const claudeOn = !!cloud.sample && opt("claude");
    h += `<section class="card" style="margin-top:12px"><h2 class="ct">${st.todo} ${st.todo === 1 ? "svar" : "svar"} er ikke vurdert</h2><p class="small muted" style="margin:6px 0 12px">${claudeOn ? "La Claude vurdere alle mot sensorveiledningen, eller gå gjennom fasit og kryss av selv." : "Gå gjennom fasit og kryss av det du hadde med."}</p><div class="stack">`;
    if (claudeOn) h += run ? `<button type="button" class="btn primary" disabled><span class="ic"><span class="spin"></span>Claude vurderer ${PV.bz.i} av ${PV.bz.n} …</span><small>Du kan se på oppgavene imens</small></button>` : `<button type="button" class="btn primary" data-act="claudebatch"><span class="ic">${ic("spark")}Vurder alle med Claude</span><small class="num">${st.todo} svar · tar litt tid</small></button>`;
    h += `<button type="button" class="btn${claudeOn ? "" : " primary"}" data-act="rvfirst"><span class="ic">${ic("eye")}Se fasit og kryss av selv</span></button></div>${PV.bz && PV.bz.err ? `<p class="err">${esc(PV.bz.err)}</p>` : ""}</section>`;
  }
  const bi = batchItems("pv");
  if (bi.length && opt("ai")) h += `<section class="card" style="margin-top:12px"><h2 class="ct">Samlet vurdering fra en annen AI</h2><p class="small muted" style="margin:6px 0 12px">Send ${bi.length === 1 ? "svaret" : bi.length === 2 ? "begge svarene" : "alle " + bi.length + " svarene"} med sensorveiledning i én melding, og få poeng på hver oppgave og en samlet score.</p>${aiChips("pv")}<button type="button" class="textbtn" data-act="batchai" data-k="pv" style="margin-top:4px">Se teksten som sendes</button></section>`;
  h += eyebrow("Oppgave for oppgave") + `<div class="group">` + PV.ids.map((id, i) => {
    const c = EXID[id], a = !!(PV.ans[id] || "").trim(), r = PV.res[id];
    const pill = r != null ? `<span class="pill ${accClass(r)} num">${Math.round(r * 100)} %</span>` : a ? `<span class="pill hl">Vurder</span>` : `<span class="pill">Ikke besvart</span>`;
    return `<button type="button" class="row" data-act="rvgo" data-i="${i}">${tIcon(c.t, "sm")}<span class="main"><span class="t n clamp2">${esc(c.q)}</span><span class="s num">${mock ? "vekt " + String(PV.w[id]).replace(".", ",") : esc(tName(c.t))}${PV.fb[id] ? " · vurdert av Claude" : ""}</span></span>${pill}</button>`;
  }).join("") + `</div>`;
  h += `<div class="stack" style="margin-top:14px"><button type="button" class="btn" data-act="sessagain">Ny økt med samme valg</button><button type="button" class="btn primary" data-act="sessfin">Ferdig</button></div>`;
  return h;
}

// ---------- kasuser ----------
const MONK = [["P", "HR", "hr", ""], ["SpO2", "SpO₂", "sp", "%"], ["BT", "NIBP", "bt", ""], ["RF", "RF", "rf", "/min"], ["T", "Temp", "tp", "°C"]];
const CLINK = [["GCS", "GCS", ""], ["BS", "BS", "mmol/l"], ["KFT", "Kap. fylling", "s"]];
const R4 = [["rod", "Rød", "Livstruende"], ["oransje", "Oransje", "Haster svært"], ["gul", "Gul", "Haster"], ["gronn", "Grønn", "Kan vente"]];
function monitorHtml(c, v, changed, seed, off) {
  const child = c.t === "barn", rh = caseRhythm(v), rate = vitNum(v.P), flat = rh === "vf" || rh === "asys" || rate === 0;
  const cell = (k, l, cls, unit) => { const val = v[k] == null ? "–" : k === "P" && flat ? "–" : v[k]; const lv = vitLevel(k, val, child); return `<div class="mv ${cls}${lv ? " l" + lv : ""}${changed.has(k) ? " chg" : ""}"><span>${l}</span><b class="num">${esc(val)}${unit && val !== "–" ? `<i>${unit}</i>` : ""}</b></div>`; };
  const clin = CLINK.filter(([k]) => v[k] != null);
  const wave = off ? `<div class="mwave off"><span class="ml">II</span><span class="moff">Mål puls eller ta EKG</span></div>` : `<div class="mwave"><span class="ml">II</span>${monSvg(rh, seed, isNaN(rate) || flat ? 0 : rate)}</div>`;
  return `<section class="monitor" aria-label="Monitor"><div class="mtop">${wave}${cell("P", "HR", "hr", "")}</div>`
    + `<div class="mgrid">${MONK.slice(1).map(([k, l, cls, u]) => cell(k, l, cls, u)).join("")}</div>`
    + (clin.length ? `<div class="mclin">${clin.map(([k, l, u]) => cell(k, l, "cl", u)).join("")}</div>` : "") + `</section>`;
}
// Under ABCDE viser monitoren bare det du har målt. Etterpå er pasienten koblet til, og alt vises.
function caseMonitor(c) {
  let v = caseVitals(c, CS); if (!v) return "";
  let off = false;
  if (caseSurvey()) { const m = caseMeasured(); v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, m.has(k) ? x : null])); off = !m.has("P"); }
  const prev = CS.shown, changed = new Set();
  if (prev) for (const k in v) if (prev[k] != null && v[k] != null && prev[k] !== v[k]) changed.add(k);
  CS.shown = v;
  return monitorHtml(c, v, changed, hashStr(c.id + "|" + CS.pi), off);
}
const LVNOTE = {
  eksamen: "Spørsmål om sykdomslære rundt pasienten, slik som på eksamen.",
  klinisk: "Du går gjennom A, B, C, D og E i fast rekkefølge og ser hva som var riktig etter hver bokstav.",
  fritt: "Du undersøker og behandler i den rekkefølgen du vil, med faner for A–E, Spør og Tiltak. Til slutt ser du om du fulgte ABCDE."
};
function lvSeg(act, cur) { return `<div class="seg seg3" role="group" aria-label="Måte">${CLV.map(v => `<button type="button" data-act="${act}" data-k="${v}" aria-pressed="${cur === v}">${CLVNAME[v]}</button>`).join("")}</div>`; }
function vCaseList() {
  const cf = csCfg(), k = CLVKEY[cf.lv], kl = cf.lv !== "eksamen", list = CASES.filter(c => (!cf.t || c.t === cf.t) && (!kl || caseHasClin(c))), ts = TOPICS.filter(t => CASES.some(c => c.t === t.id));
  let h = `<section class="card csetup"><div class="srow"><span class="lb">Måte${ibtn("cslv")}</span></div>${lvSeg("cslv", cf.lv)}`;
  h += `<p class="small muted lvnote">${esc(LVNOTE[cf.lv])}</p>`;
  h += `<div class="srow"><label class="lb" for="cstopic">Tema</label><select id="cstopic" class="sel">${[["", "Alle tema"]].concat(ts.map(t => [t.id, tName(t.id)])).map(([v, l]) => `<option value="${esc(v)}"${cf.t === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;
  h += `<div class="srow"><span class="lb">Spillmodus${ibtn("game")}<span class="s">Tid på spørsmålene og poeng</span></span><button type="button" class="switch" role="switch" aria-checked="${!!cf.game}" aria-label="Spillmodus" data-act="csgame"></button></div>`;
  h += `<button type="button" class="btn primary" data-act="caserand" ${list.length ? "" : "disabled"} style="margin-top:14px">Start et tilfeldig kasus<small class="num">${list.length} i utvalget</small></button></section>`;
  h += eyebrow("Kasusene") + `<div class="group">` + list.map(c => {
    const s = S.cases[c.id], best = s && s[k] != null ? s[k] : null, n = caseSteps(c, cf.lv).length;
    const sub = kl ? "ABCDE + " + (n + (c.r ? 1 : 0)) + " spørsmål" : n + " trinn" + (c.m ? " · monitor" : "");
    return `<button type="button" class="row" data-act="case" data-id="${esc(c.id)}">${tIcon(c.t)}<span class="main"><span class="t">${esc(c.title)}</span><span class="s num">${esc(sub)}${s && s.g ? " · rekord " + s.g + " p" : ""}</span></span>${best != null ? `<span class="pill ${accClass(best / 100)} num">${best} %</span>` : ic("chev", "chev")}</button>`;
  }).join("") + `</div><p class="note">Prosenten er ditt beste resultat på måten du har valgt.</p>`;
  return h;
}
function caseOpts(it) {
  return `<ol class="opts">` + it.o.map((o, i) => { let cls = "opt"; if (it.done) cls += o.c ? " correct" : i === it.ch ? " wrong" : " dim"; return `<li><button type="button" class="${cls}" data-act="caseans" data-i="${i}" ${it.done ? "disabled" : ""}><span class="lt">${LETTERS[i]}</span><span>${esc(o.t)}</span></button></li>`; }).join("") + `</ol>`;
}
function caseMulti(it) {
  return `<p class="hint">Det kan være flere riktige. Trykk «Svar» når du er ferdig.</p><ol class="opts multi">` + it.o.map((o, i) => { const on = it.sel.includes(i); let cls = "opt"; if (it.done) cls += o.c ? (on ? " correct" : " missed") : on ? " wrong" : " dim"; else if (on) cls += " pick"; return `<li><button type="button" class="${cls}" data-act="caseflip" data-i="${i}" role="checkbox" aria-checked="${on}" ${it.done ? "disabled" : ""}><span class="lt box">${ic("check")}</span><span>${esc(o.t)}${it.done && o.c && !on ? '<span class="rkfix">Riktig, men ikke valgt</span>' : ""}</span></button></li>`; }).join("") + `</ol>`;
}
function caseOrder(it) {
  return `<p class="hint">Trykk i den rekkefølgen du ville gjort det. Trykk igjen for å angre.</p><ol class="opts rk">` + it.o.map((o, i) => { const pos = it.ord.indexOf(i); let cls = "opt"; if (it.done) cls += o.i === pos ? " correct" : " wrong"; else if (pos >= 0) cls += " pick"; return `<li><button type="button" class="${cls}" data-act="caseflip" data-i="${i}" ${it.done ? "disabled" : ""}><span class="lt num">${pos >= 0 ? pos + 1 : ""}</span><span>${esc(o.t)}${it.done && o.i !== pos ? `<span class="rkfix">Riktig plass: ${o.i + 1}</span>` : ""}</span></button></li>`; }).join("") + `</ol>`;
}
function caseText(it) {
  if (!it.show) return `<textarea class="answer short" id="casetxt" placeholder="Skriv kort. Stikkord holder.">${esc(it.txt)}</textarea>`;
  return (it.txt.trim() ? `<div class="lbl"><span>Ditt svar</span></div><div class="yours">${esc(it.txt.trim())}</div>` : "") + `<div class="lbl"><span>${it.done ? "Fasit" : "Fasit · trykk det du hadde med"}</span></div><div class="checks">${it.st.p.map((p, i) => `<button type="button" class="ck" role="checkbox" aria-checked="${it.chk.includes(i)}" data-act="casetick" data-i="${i}" ${it.done ? "disabled" : ""}><span class="chk">${ic("check")}</span><span>${esc(p)}</span></button>`).join("")}</div>`;
}
function reaHtml(r) { return `<div class="rea"><div class="rh">${ic("retry")}<b>Ny vurdering, start fra A</b><span class="num">${esc(r.ch.join(" · "))}</span></div><ul>${r.L.map(l => `<li><b>${l}</b><span>${esc(REAT[l])}</span></li>`).join("")}</ul></div>`; }
function caseFb(c, it) {
  const st = it.st, ok = it.ok, part = !ok && it.frac > 0;
  const title = it.to ? "Tiden gikk ut" : ok ? (it.frac < 1 ? "Godt nok" : "Riktig!") : part ? "Delvis riktig" : it.y === "valg" ? "Feil – riktig svar er " + LETTERS[it.o.findIndex(o => o.c)] : "Feil";
  let h = `<div class="fb ${ok ? "ok" : part ? "unsure" : "bad"}" id="fb" role="status"><h3>${title}${CS.game && it.pts != null && !it.to ? `<span class="ptsb num">+${it.pts}</span>` : ""}</h3>`;
  if (it.y === "valg" && !ok && it.ch != null) h += `<p class="chosen">Du valgte: ${esc(it.o[it.ch].t)}</p>`;
  if (it.y === "valg" && it.to) h += `<p class="chosen">Riktig svar: ${esc(st.a)}</p>`;
  if (it.y === "flere" && !ok) h += `<p class="chosen">Riktig: ${esc(st.a.join(" · "))}</p>`;
  if (it.y === "rekke" && !ok) h += `<div class="rkans"><b>Riktig rekkefølge</b><ol>${st.a.map(a => `<li>${esc(a)}</li>`).join("")}</ol></div>`;
  if (it.y === "tekst" && !it.to) h += `<p class="chosen num">${it.chk.length} av ${st.p.length} punkter</p>`;
  // Konsekvensen beskrives, men pasienten blir ikke dårligere av feil svar.
  if (!ok && st.f) h += `<p class="conseq">${ic("bolt")}<span><b>Konsekvensen på jobb:</b> ${esc(st.f)}</span></p>`;
  return h + `<p class="expl">${esc(st.e)}</p>${st.h ? `<div class="husk"><b>Husk</b>${esc(st.h)}</div>` : ""}<div class="fbfoot">${cloud.sample ? `<button type="button" class="askbtn" data-act="ask" data-kind="case">${ic("chat")}Spør Claude</button>` : "<span></span>"}<button type="button" class="textbtn" data-act="report" data-kind="case" data-id="${esc(c.id)}">Rapporter feil</button></div></div>`;
}

// ---------- tilbakemelding: ⋯-menyen øverst ----------
// Menyen finnes på alle faner og i alle øvingsvisninger: rapporter feil i det du holder på med, eller gi tilbakemelding om appen.
function moreBtn() { return `<button type="button" class="morebtn" data-act="more" aria-label="Mer: rapporter feil eller gi tilbakemelding" aria-haspopup="menu">${ic("more")}</button>`; }
function reportTarget() {
  if (view === "quiz" && R && R.items[R.idx]) { const it = R.items[R.idx], q = MCID[it.id]; if (q) return { rk: "mc", id: q.id, title: qText(q, it), what: "spørsmålet", sel: it.ch != null && it.o[it.ch] ? it.o[it.ch].t : "", ctx: "Flervalg · spørsmål " + (R.idx + 1) + " av " + R.items.length + (it.qi ? " · variant " + it.qi : "") }; }
  if ((view === "oppgave" || view === "prove") && OP) {
    if (OP.step === "warm") { const it = OP.warm[OP.wi], q = it && MCID[it.id]; if (q) return { rk: "mc", id: q.id, title: q.q, what: "spørsmålet" }; }
    const c = EXID[OP.id]; if (c) return { rk: "ex", id: c.id, title: c.q, what: "oppgaven" };
  }
  if (view === "case" && CS) {
    const c = CASEID[CS.id], p = CS.phase, it = p === "q" ? CS.items[CS.idx] : null;
    const where = p === "g" ? KGN[CS.g] : p === "free" ? "fritt oppsett, " + (CS.tab === "T" ? "Tiltak" : KGN[CS.tab] || CS.tab) : p === "freefb" ? "gjennomgang av vurderingen" : it ? "spørsmål: " + it.st.q : p === "r" ? "hastegrad" : p === "end" ? "gjennomgang" : "start";
    return { rk: "case", id: c.id, title: c.title, ctx: CLVNAME[CS.lv] + " · " + where, what: "kasuset" };
  }
  if (view === "ekg" && EKG && EKG.items[EKG.idx]) { const r = EKG.items[EKG.idx].r; return { rk: "ekg", id: r, title: RHID[r] ? RHID[r].n : r, what: "EKG-oppgaven" }; }
  return null;
}
function menuHtml() {
  if (!MENU) return "";
  const t = reportTarget(), n = repList().length;
  return `<div class="mscrim" data-act="menuclose"></div><div class="mmenu" role="menu" style="top:${MENU.y}px;right:${MENU.r}px">`
    + (t ? `<button type="button" role="menuitem" data-act="repopen" data-k="item">${ic("flag")}<span>Rapporter feil i ${esc(t.what)}</span></button>` : "")
    + `<button type="button" role="menuitem" data-act="repopen" data-k="app">${ic("chat")}<span>Gi tilbakemelding om appen</span></button>`
    + `<button type="button" role="menuitem" data-act="repmine">${ic("list")}<span>Mine tilbakemeldinger${n ? ` <i class="num">${n}</i>` : ""}</span></button></div>`;
}
function renderMenu() { let root = document.getElementById("menuroot"); if (!root) { root = document.createElement("div"); root.id = "menuroot"; document.body.appendChild(root); } root.innerHTML = menuHtml(); }
function repList() { try { const l = JSON.parse(localStorage.getItem(KEY + "-rapporter") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function repSave(rec) { try { const l = repList(); l.push(rec); localStorage.setItem(KEY + "-rapporter", JSON.stringify(l.slice(-200))); } catch (e) {} }
function repText(l) { return l.map((r, i) => (i + 1) + ". " + [new Date(r.at || 0).toLocaleDateString("nb-NO"), r.type || "", r.kind === "app" ? "Appen" : (r.kind || "") + (r.id ? " " + r.id : ""), r.title || "", r.ctx || ""].filter(Boolean).join(" · ") + (r.text ? "\n   " + r.text : "")).join("\n"); }
// ---------- ABCDE: steg for steg og fritt ----------
function kIcon(g) { return g === "S" ? ic("chat") : g === "V" ? ic("amb") : g; }
function dot(t) { return /[.?!:]$/.test(t) ? t : t + "."; }
function lc1(t) { return /^[A-ZÆØÅ]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
function kStepper() {
  return `<div class="kstep">${KGALL.map(g => { const cur = CS.phase === "g" && CS.g === g, done = !!CS.gd[g]; return `<span class="ks${cur ? " cur" : done ? " done" : ""}" role="img" aria-label="${KGN[g]}${cur ? ", nå" : done ? ", ferdig" : ""}">${kIcon(g)}</span>`; }).join("")}</div>`;
}
function kxRow(x, i, closed) {
  if (CS.seen.includes(i)) return `<div class="uact on${x.x ? " avoid" : ""}"><span class="ua">${x.x ? ic("warn") : ic("checkc")}<span class="un">${esc(x.n)}</span>${x.x ? '<span class="tag mid">Bør unngås</span>' : ""}</span><span class="uf">${esc(x.f)}</span></div>`;
  if (closed && x.k) return `<div class="uact miss"><span class="ua">${ic("xc")}<span class="un">${esc(x.n)}</span><span class="tag mid">Ikke sjekket</span></span><span class="uf">${esc(x.f)}</span></div>`;
  if (closed) return `<div class="uact dim"><span class="ua">${ic("plus")}<span class="un">${esc(x.n)}</span></span></div>`;
  return `<button type="button" class="uact" data-act="casex" data-i="${i}"><span class="ua">${ic("plus")}<span class="un">${esc(x.n)}</span></span></button>`;
}
function ktRow(t, i, closed) {
  const on = CS.sel.includes(i), L = KLBL[t.l], box = `<span class="cbx">${ic("check")}</span>`;
  if (!closed) return `<button type="button" class="uact trow${on ? " sel" : ""}" data-act="caset" data-i="${i}" role="checkbox" aria-checked="${on}"><span class="ua">${box}<span class="un">${esc(t.n)}</span></span></button>`;
  if (on) return `<div class="uact trow sel done"><span class="ua">${box}<span class="un">${esc(t.n)}</span><span class="tag ${L[1]}">${L[0]}</span></span><span class="uf">${esc(t.e)}</span></div>`;
  if (t.l === "k") return `<div class="uact trow miss"><span class="ua">${box}<span class="un">${esc(t.n)}</span><span class="tag bad">Glemt</span></span><span class="uf">${esc(t.e)}</span></div>`;
  return `<div class="uact trow dim"><span class="ua">${box}<span class="un">${esc(t.n)}</span>${t.l !== "u" ? `<span class="tag ${L[1]}">${L[0]}</span>` : ""}</span></div>`;
}
function kExams(c, g, closed) {
  const ex = []; c.kx.forEach((x, i) => { if (x.g === g) ex.push([x, i]); }); if (!ex.length) return "";
  const n = ex.filter(([, i]) => CS.seen.includes(i)).length;
  return `<div class="klbl"><span>${g === "S" ? "Spørsmål" : "Undersøk"}</span><span class="s num">Gratis · ${n}/${ex.length}</span></div><div class="krows">${ex.map(([x, i]) => kxRow(x, i, closed)).join("")}</div>`;
}
function kTiltak(c, g, closed) {
  const tl = []; c.kt.forEach((t, i) => { if (t.g === g) tl.push([t, i]); }); if (!tl.length) return "";
  const n = (c.kn || {})[g] || 2, used = tl.filter(([, i]) => CS.sel.includes(i)).length;
  return `<div class="klbl"><span>Tiltak</span><span class="s num">Velg inntil ${n} · ${used}/${n}</span></div><div class="krows">${tl.map(([t, i]) => ktRow(t, i, closed)).join("")}</div>${CS.warn === g ? `<p class="kwarn" role="alert">Du kan velge inntil ${n} her. Fjern ett først.</p>` : ""}`;
}
function kHead(g, sm) { return `<div class="khd${sm ? " sm" : ""}"><span class="kl">${kIcon(g)}</span><div><h2>${KGN[g]}</h2>${sm ? "" : `<p>${KGHINT[g]}</p>`}</div></div>`; }
function kFbRows(c, g) {
  const e = caseGEval(c, g), row = (cls, tag, b, txt) => `<div class="krow"><span class="tag ${cls}">${tag}</span><span><b>${esc(dot(b))}</b> ${esc(txt)}</span></div>`;
  let r = "";
  e.chosen.forEach(t => { r += row(KLBL[t.l][1], KLBL[t.l][0], t.n, t.e); });
  e.missCrit.forEach(t => { r += row("bad", "Glemt", t.n, t.e); });
  e.missKeys.forEach(x => { r += row("mid", "Ikke sjekket", x.n, x.f); });
  e.avoid.forEach(x => { r += row("mid", "Bør unngås", x.n, x.f); });
  return { r, e };
}
function kGroupFb(c, g) {
  const { r, e } = kFbRows(c, g);
  const t = e.harm ? (e.harm === 1 ? "Skadelig tiltak valgt" : e.harm + " skadelige tiltak valgt") : e.missCrit.length ? (e.missCrit.length === 1 ? "Kritisk tiltak glemt" : e.missCrit.length + " kritiske tiltak glemt") : e.missKeys.length ? "Nøkkelfunn ikke sjekket" : e.chosen.some(t => t.l === "u") ? "Ingen feil, men noe var unødvendig" : "Riktig håndtert";
  const cls = e.harm || e.missCrit.length ? "bad" : e.missKeys.length || e.avoid.length ? "unsure" : "ok";
  const none = e.tn ? `<div class="krow"><span class="tag ok">Riktig</span><span>Ingen tiltak trengs her.</span></div>` : `<p class="expl">Du fant det viktigste.</p>`;
  return `<section class="fb ${cls}" id="fb" role="status"><h3>${t}</h3>${r || none}</section>`;
}
function caseNextLabel() {
  const nx = CS.plan[CS.pi + 1]; if (!nx || nx.k === "end") return "Se gjennomgangen";
  if (nx.k === "g") return "Videre til " + (nx.g === "S" ? "Spør" : nx.g === "V" ? "transport og varsling" : nx.g);
  if (nx.k === "r") return "Videre: hastegrad";
  if (nx.k === "q") { const st = CS.items[nx.i].st; return st.lv === "diag" ? "Videre: arbeidsdiagnose" : st.s ? "Videre" : "Neste spørsmål"; }
  return "Videre";
}
function vCaseG(c) {
  const g = CS.g, done = !!CS.gd[g];
  let h = caseMonitor(c) + kStepper() + `<section class="kcard">${kHead(g)}${kExams(c, g, done)}${kTiltak(c, g, done)}</section>`;
  if (done) h += kGroupFb(c, g);
  return h + `<div class="nextbar">${done ? `<button type="button" class="btn primary" id="nextbtn" data-act="casestep">${esc(caseNextLabel())}</button>` : `<button type="button" class="btn primary" data-act="casegdone">Ferdig med ${g === "S" ? "spørsmålene" : g === "V" ? "valgene" : g}</button>`}</div>`;
}
function vCaseFree(c) {
  const tabs = KG.concat("S", "T");
  let h = caseMonitor(c) + `<div class="ktabs" role="tablist">${tabs.map(k => { const n = k === "T" ? CS.sel.length : CS.seen.filter(i => c.kx[i].g === k).length; return `<button type="button" role="tab" class="kt" data-act="casetab" data-k="${k}" aria-selected="${CS.tab === k}">${k === "S" ? "Spør" : k === "T" ? "Tiltak" : k}${n ? `<i class="num">${n}</i>` : ""}</button>`; }).join("")}</div>`;
  if (CS.tab === "T") h += KG.concat("V").map(g => `<section class="kcard kts">${kHead(g, true)}${kTiltak(c, g, false)}</section>`).join("");
  else h += `<section class="kcard">${kHead(CS.tab)}${kExams(c, CS.tab, false)}</section>`;
  h += `<p class="note">Undersøkelsene er gratis. Velg tiltak under «Tiltak». Når du er ferdig, får du gjennomgangen.</p>`;
  return h + `<div class="nextbar"><button type="button" class="btn primary" data-act="casefree" ${CS.seen.length ? "" : "disabled"}>Ferdig med vurderingen</button></div>`;
}
function ordText(on) {
  const seq = on.o.length ? "Rekkefølgen din: " + on.o.join(" → ") + "." : "Du undersøkte ingen av A–E.";
  if (on.ok) return seq + " Det er riktig drill: det som truer livet først.";
  const parts = [];
  if (on.bad) parts.push("Du undersøkte " + on.bad[0] + " før " + on.bad[1] + ".");
  if (on.miss.length) parts.push("Du undersøkte ikke " + listNo(on.miss) + ".");
  return seq + " " + parts.join(" ") + " Følg A, B, C, D og E i rekkefølge, så overser du ikke noe som truer livet.";
}
function ordCard(on) { return `<section class="card kord ${on.ok ? "ok" : "warn"}"><h2 class="ct">${on.ok ? "Du fulgte ABCDE" : "ABCDE ble ikke fulgt"}</h2><p>${esc(ordText(on))}</p></section>`; }
function vCaseFreeFb(c) {
  let h = caseMonitor(c) + ordCard(orderNote(kOrder()));
  h += KGALL.map(g => { const { r } = kFbRows(c, g); return `<section class="card kfb"><div class="kfbh"><span class="kl sm">${kIcon(g)}</span><b>${KGN[g]}</b></div>${r || '<p class="small muted" style="margin:0">Ingen merknader.</p>'}</section>`; }).join("");
  return h + `<div class="nextbar"><button type="button" class="btn primary" id="nextbtn" data-act="casestep">${esc(caseNextLabel())}</button></div>`;
}
function vCaseR(c) {
  const right = RCOL[c.r.c];
  let h = caseMonitor(c) + `<article class="qwrap"><h1 class="qtext">Hvilken hastegrad har pasienten?</h1><div class="tri4">` + R4.map(([k, l, s]) => `<button type="button" class="trib ${k}${CS.rPick === k ? " pick" : ""}${CS.rPick && right === k ? " right" : ""}" data-act="caser" data-k="${k}" ${CS.rPick ? "disabled" : ""}><b>${l}</b><span>${s}</span></button>`).join("") + `</div>`;
  if (CS.rPick) { const ok = right === CS.rPick; h += `<div class="fb ${ok ? "ok" : "bad"}" id="fb" role="status"><h3>${ok ? "Riktig hastegrad" : "Riktig hastegrad er " + R4.find(x => x[0] === right)[1].toLowerCase()}</h3><p class="expl">${esc(c.r.e)}</p></div>`; }
  return h + `</article><div class="nextbar"><button type="button" class="btn primary" id="nextbtn" data-act="caserok" ${CS.rPick ? "" : "disabled"}>${esc(caseNextLabel())}</button></div>`;
}
function caseMissList() {
  const miss = CS.items.filter(it => it.done && !it.ok);
  return miss.length ? `<div class="group">` + miss.map(it => { const st = it.st, ans = it.y === "tekst" ? st.p.join(" · ") : it.y === "rekke" ? st.a.map((a, i) => (i + 1) + ". " + a).join("  ") : Array.isArray(st.a) ? st.a.join(" · ") : st.a; return `<div class="miss"><div class="q">${esc(st.q)}</div><div class="a">${esc(ans)}</div>${st.h ? `<div class="h">Husk: ${esc(st.h)}</div>` : ""}</div>`; }).join("") + `</div>` : "";
}
function caseEndBtns(c) {
  const other = caseHasClin(c) ? CLV.filter(v => v !== CS.lv) : [];
  return `<div class="stack" style="margin-top:14px"><button type="button" class="btn primary" data-act="case" data-id="${esc(c.id)}" data-lv="${CS.lv}">Ta kasuset på nytt</button>${other.length ? `<p class="small muted" style="margin:6px 4px 0">Prøv en annen måte</p><div class="btnrow">${other.map(v => `<button type="button" class="btn tinted" data-act="case" data-id="${esc(c.id)}" data-lv="${v}">${CLVNAME[v]}</button>`).join("")}</div>` : ""}<div class="btnrow"><button type="button" class="btn" data-act="caserand">Nytt kasus</button><button type="button" class="btn" data-act="casequit">Til kasusene</button></div></div>`;
}
function vCaseEnd(c) {
  const sc = caseScore(), n = sc.n, oc = caseOutcome(sc.w, n), s = S.cases[CS.id] || {};
  let h = `<section class="card outcome ${oc.k}" style="margin-top:16px"><div class="ohd"><span class="tri ${oc.k === "ok" ? "g" : oc.k === "warn" ? "y" : "r"}">${esc(oc.t)}</span><span class="num muted small">${sc.ok} av ${n} trinn riktig · ${Math.round(sc.pct * 100)} %</span></div><p>${esc(oc.s)}</p>`;
  if (CS.game) h += `<div class="kstats"><div><b class="num">${CS.pts}</b><span>${CS.rec ? "poeng · ny rekord!" : "poeng · rekord " + (s.g || 0)}</span></div></div>`;
  h += `</section>` + caseMonitor(c);
  const ml = caseMissList(); if (ml) h += eyebrow("Trinn å lese på") + ml;
  return h + caseEndBtns(c);
}
function kModel(c, g) {
  const keys = c.kx.filter(x => x.g === g && x.k), crit = c.kt.filter(t => t.g === g && t.l === "k"), nyt = c.kt.filter(t => t.g === g && t.l === "n"), av = c.kx.filter(x => x.g === g && x.x), parts = [];
  if (keys.length) parts.push(keys.map(x => x.f.replace(/\.$/, "")).join(". ") + ".");
  if (crit.length) parts.push("Gjør: " + listNo(crit.map(t => lc1(t.n))) + ".");
  if (nyt.length) parts.push("Også nyttig: " + listNo(nyt.map(t => lc1(t.n))) + ".");
  if (av.length) parts.push("Unngå: " + listNo(av.map(x => lc1(x.n))) + ".");
  if (!parts.length) parts.push("Ingen avvik. Ingen tiltak trengs.");
  return `<div class="kml"><span class="kl sm">${kIcon(g)}</span><p>${esc(parts.join(" "))}</p></div>`;
}
function kEndText(sc) {
  const p = [], mc = sc.crit - sc.critOk, mk = sc.keys - sc.got;
  if (mc) p.push(mc === 1 ? "ett kritisk tiltak ble glemt" : mc + " kritiske tiltak ble glemt");
  if (sc.harm) p.push(sc.harm === 1 ? "ett tiltak var skadelig" : sc.harm + " tiltak var skadelige");
  if (mk) p.push(mk === 1 ? "ett nøkkelfunn ble ikke sjekket" : mk + " nøkkelfunn ble ikke sjekket");
  if (sc.rOk === false) p.push("hastegraden var feil");
  if (sc.w) p.push(sc.w === 1 ? "ett spørsmål ble feil" : sc.w + " spørsmål ble feil");
  return p.length ? "Du klarte mye, men " + listNo(p) + ". Se gjennomgangen og modellen under, og ta kasuset på nytt." : "Les modellgjennomgangen og ta kasuset på nytt.";
}
function vCaseKEnd(c) {
  const sc = caseScore(), p = Math.round(sc.pct * 100), s = S.cases[CS.id] || {};
  const oc = !sc.harm && sc.critOk === sc.crit && p >= 80 ? { k: "ok", t: "Godt håndtert", s: "Du fant det viktigste, gjorde de kritiske tiltakene og unngikk skadelige valg." } : p >= 50 && sc.harm <= 1 ? { k: "warn", t: "Delvis", s: kEndText(sc) } : { k: "bad", t: "Øv mer på dette kasuset", s: kEndText(sc) };
  let h = `<section class="card outcome ${oc.k}" style="margin-top:16px"><div class="ohd"><span class="tri ${oc.k === "ok" ? "g" : oc.k === "warn" ? "y" : "r"}">${esc(oc.t)}</span><span class="num muted small">${p} %</span></div><p>${esc(oc.s)}</p>`;
  const ks = [`<div><b class="num">${sc.critOk}/${sc.crit}</b><span>kritiske tiltak</span></div>`, `<div><b class="num">${sc.harm}</b><span>skadelige valg</span></div>`, `<div><b class="num">${sc.got}/${sc.keys}</b><span>nøkkelfunn</span></div>`];
  if (sc.rOk != null) ks.push(`<div><b>${sc.rOk ? "Riktig" : "Feil"}</b><span>hastegrad</span></div>`);
  if (CS.game) ks.push(`<div><b class="num">${CS.pts}</b><span>${CS.rec ? "poeng · ny rekord!" : "poeng · rekord " + (s.g || 0)}</span></div>`);
  h += `<div class="kstats">${ks.join("")}</div><p class="small muted" style="margin:10px 0 0">Undersøkelser trekker aldri. Det er tiltakene, funnene og svarene som teller.</p></section>`;
  if (sc.ord) h += ordCard(sc.ord);
  h += eyebrow("ABCDE-kort") + `<div class="group">${sc.gs.map(x => { const t = [x.keys ? "funn " + x.got + "/" + x.keys : "", x.crit ? "kritisk " + x.critOk + "/" + x.crit : "", x.harm ? x.harm + " skadelig" : ""].filter(Boolean).join(" · ") || "ingen merknader"; return `<div class="row kline"><span class="kl sm">${kIcon(x.g)}</span><span class="main"><span class="t">${KGN[x.g]}</span><span class="s num">${esc(t)}</span></span><span class="sdot ${x.harm || x.missCrit.length ? "s0" : x.missKeys.length || x.avoid.length ? "s1" : "s2"}" role="img" aria-label="${x.harm || x.missCrit.length ? "Feil" : x.missKeys.length || x.avoid.length ? "Merknad" : "Riktig"}"></span></div>`; }).join("")}</div>`;
  const rows = KGALL.map(g => kFbRows(c, g).r).join("");
  if (rows) h += eyebrow("Gjennomgang") + `<section class="card kfb">${rows}</section>`;
  const ml = caseMissList(); if (ml) h += eyebrow("Spørsmål å lese på") + ml;
  h += eyebrow("Modellgjennomgang") + `<section class="card kmodel">${KGALL.map(g => kModel(c, g)).join("")}</section>`;
  return h + caseEndBtns(c);
}
function vCaseIntro(c) {
  const kl = CS.lv !== "eksamen";
  let h = `<section class="taskcard"><div class="tags">${tagTopic(c.t)}<span class="tag${kl ? " acc" : ""}">${CLVNAME[CS.lv]}</span>${CS.game ? `<span class="tag hot">${ic("bolt")}Spillmodus</span>` : ""}</div>`;
  if (kl) h += `<div class="amk"><div class="al">${ic("amb")}Melding fra AMK</div><p>${esc(c.amk)}</p></div><div class="amk sc"><div class="al">${ic("eye")}Du kommer fram</div><p>${esc(c.sc)}</p></div>`;
  else h += `<div class="q" style="font-weight:500">${esc(c.intro)}</div>`;
  h += `</section>`;
  if (!kl) h += caseMonitor(c);
  if (caseHasClin(c)) h += `<div class="lvpick">${lvSeg("caselv", CS.lv)}</div>`;
  const note = CS.lv === "eksamen" ? "Spørsmål om sykdomslære rundt pasienten, slik som på eksamen." + (c.m ? " Monitoren viser pasienten nå." : "")
    : CS.lv === "klinisk" ? "Du går gjennom A, B, C, D og E i fast rekkefølge. Undersøkelsene er gratis, og verdiene kommer på monitoren når du måler dem. Etter hver bokstav ser du hva som var riktig."
    : "Undersøk og behandle i den rekkefølgen du vil. Undersøkelsene er gratis, og verdiene kommer på monitoren når du måler dem. Når du er ferdig, ser du også om du fulgte ABCDE.";
  h += `<p class="note">${esc(note + (CS.game ? " Spillmodus: spørsmålene har tid, og kritiske tiltak gir poeng. Klokka går aldri mens du undersøker." : ""))}</p>`;
  return h + `<div class="nextbar"><button type="button" class="btn primary" data-act="casego">${kl ? "Start ABCDE" : "Start kasuset"}</button></div>`;
}
function vCase() {
  const c = CASEID[CS.id], ph = CS.phase, it = ph === "q" ? CS.items[CS.idx] : null, steps = CS.plan.length - 2, pos = ph === "end" ? steps + 1 : CS.pi;
  let right = "";
  if (ph === "q" && CS.game && it && !it.done) { const run = !(it.y === "tekst" && it.show) && CS.t0; right = `<span class="timer num${run && CS.t0 + CS.tl - Date.now() < 10e3 ? " low" : ""}" id="cstime">${mmss(run ? CS.t0 + CS.tl - Date.now() : caseLimit(it))}</span>`; }
  else if (ph !== "intro" && ph !== "end") right = `<span class="num">${pos}/${steps}</span>`;
  let h = topbar(xbtn("casequit"), esc(c.title), right + moreBtn(), pos / Math.max(1, steps + 1));
  if (CS.game && ph !== "intro") { const v = caseVitals(c, CS), st = caseSurvey() ? null : caseStatus(c, v, c.t === "barn"); h += `<div class="hud"><span class="hp num">${ic("bolt")}${CS.pts} poeng</span>${st ? `<span class="hs ${st[0]}">${st[1]}</span>` : ""}</div>`; }
  if (ph === "intro") return h + vCaseIntro(c);
  if (ph === "g") return h + vCaseG(c);
  if (ph === "free") return h + vCaseFree(c);
  if (ph === "freefb") return h + vCaseFreeFb(c);
  if (ph === "r") return h + vCaseR(c);
  if (ph === "end") return h + (CS.lv === "eksamen" ? vCaseEnd(c) : vCaseKEnd(c));
  const st = it.st;
  h += caseMonitor(c);
  if (st.s) { const r = reassess(c, caseVit(c, CS, CS.idx - 1), caseVit(c, CS, CS.idx)); h += `<section class="event"><span class="tag mid">${ic("bolt")}Hendelse</span><p class="evs">${esc(st.s)}</p>${st.w ? `<p class="evw">${ic("info")}<span>${esc(st.w)}</span></p>` : ""}${r ? reaHtml(r) : ""}</section>`; }
  h += `<article class="qwrap">${st.lv === "diag" && CS.lv !== "eksamen" ? `<div class="tags" style="margin-bottom:10px"><span class="tag acc">${ic("target")}Arbeidsdiagnose</span></div>` : st.lv === "klinisk" && !st.s ? `<div class="tags" style="margin-bottom:10px"><span class="tag acc">${ic("amb")}Klinisk valg</span></div>` : ""}<h1 class="qtext">${esc(st.q)}</h1>`;
  h += it.y === "flere" ? caseMulti(it) : it.y === "rekke" ? caseOrder(it) : it.y === "tekst" ? caseText(it) : caseOpts(it);
  if (it.done) h += caseFb(c, it);
  h += `</article>`;
  const nextL = caseNextLabel();
  const btn = it.done ? `<button type="button" class="btn primary" id="nextbtn" data-act="casenext">${esc(nextL)}</button>`
    : it.y === "tekst" ? (it.show ? `<button type="button" class="btn primary" data-act="casetxtdone">Ferdig – lagre vurderingen</button>` : `<button type="button" class="btn primary" data-act="casetxtshow">Vis fasit</button>`)
    : it.y === "flere" ? `<button type="button" class="btn primary" data-act="casesub" ${it.sel.length ? "" : "disabled"}>Svar</button>`
    : it.y === "rekke" ? `<button type="button" class="btn primary" data-act="casesub" ${it.ord.length === it.o.length ? "" : "disabled"}>Svar</button>`
    : `<button type="button" class="btn primary" id="nextbtn" disabled>${esc(nextL)}</button>`;
  return h + `<div class="nextbar">${btn}</div>`;
}

// ---------- EKG ----------
function ekgTable(r) { return `<dl class="ecgtab">${[["Frekvens", r.f], ["Rytme", r.reg], ["P-bølger", r.p], ["PR-tid", r.pr], ["QRS", r.qrs]].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`; }
function vEkg() {
  const n = EKG.items.length;
  if (EKG.done) {
    let h = top("EKG-rytmer", "Runde ferdig") + `<section class="card"><div class="bignum num">${EKG.ok}<small>/${n}</small></div><p class="small muted" style="margin:8px 0 0">${EKG.ok === n ? "Alle rytmene riktig." : "Øv på rytmene du bommet på, eller les gjennom dem."}</p></section>`;
    if (EKG.wrong.length) h += eyebrow("Bommet på") + `<div class="group">${EKG.wrong.map(id => `<button type="button" class="row" data-act="ekgone" data-id="${id}">${ic("ecg")}<span class="main"><span class="t">${esc(RHID[id].n)}</span><span class="s">${esc(RHID[id].h)}</span></span><span class="pill hl">Øv</span></button>`).join("")}</div>`;
    return h + `<div class="stack" style="margin-top:14px"><button type="button" class="btn primary" data-act="ekg">Ny runde</button><div class="btnrow"><button type="button" class="btn" data-act="ekgles">Lær rytmene</button><button type="button" class="btn" data-act="ekgquit">Ferdig</button></div></div>`;
  }
  const it = EKG.items[EKG.idx], answered = it.ch !== null, r = RHID[it.r], ok = answered && it.o[it.ch] === it.r, anim = !answered && EKG.drawn !== EKG.idx;
  EKG.drawn = EKG.idx;
  let h = topbar(xbtn("ekgquit", "Avslutt"), `<span class="num">${EKG.only ? esc(RHID[EKG.only].n.split(" (")[0]) + " · " : ""}${EKG.idx + 1} av ${n}</span>`, `<span class="num">${EKG.ok} riktige</span>` + moreBtn(), EKG.items.filter(x => x.ch !== null).length / n);
  h += `<article class="qwrap"><div class="ecg">${ecgPaper(it.r, it.seed, 6, 2, anim)}</div><p class="ecgcap">Avledning II · 25 mm/s · 10 mm/mV · 6 sekunder${anim && !REDUCE.matches ? " · skrives i sanntid" : ""}</p><h1 class="qtext">Hvilken rytme er dette?</h1><ol class="opts">` + it.o.map((id, i) => { let cls = "opt"; if (answered) cls += id === it.r ? " correct" : i === it.ch ? " wrong" : " dim"; return `<li><button type="button" class="${cls}" data-act="ekgans" data-i="${i}" ${answered ? "disabled" : ""}><span class="lt">${LETTERS[i]}</span><span>${esc(RHID[id].n)}</span></button></li>`; }).join("") + `</ol>`;
  if (answered) {
    const ch = RHID[it.o[it.ch]], nb = ecgData(it.r, it.seed, 6).nb, ci = it.o.indexOf(it.r);
    h += `<div class="fb ${ok ? "ok" : "bad"}" id="fb" role="status"><h3>${ok ? "Riktig!" : "Feil – riktig svar er " + LETTERS[ci]}</h3>${ok ? "" : `<p class="chosen">${esc(ch.n)}: ${esc(ch.h)}</p>`}<p class="expl"><b>${esc(r.n)}.</b> ${esc(r.b)}</p>${ekgTable(r)}<div class="husk"><b>Husk</b>${esc(r.h)}</div>${nb && !["vf", "asys"].includes(it.r) ? `<p class="ref num">Tell QRS-kompleksene på strimmelen: ${nb} på 6 sekunder × 10 ≈ ${nb * 10} i minuttet.</p>` : ""}</div>`;
  }
  h += `</article><div class="nextbar"><button type="button" class="btn primary" id="nextbtn" data-act="ekgnext" ${answered ? "" : "disabled"}>${EKG.idx < n - 1 ? "Neste strimmel" : "Se resultat"}</button></div>`;
  return h;
}
function vEkgLes() {
  const tried = RH.filter(r => S.ecg[r.id]).length;
  let h = topbar(backbtn("ekgback", ""), "EKG-rytmer", "");
  h += `<p class="note" style="margin:14px 2px 0">${RH.length} rytmer i avledning II. Hver strimmel lages på nytt, så du lærer å kjenne igjen mønsteret, ikke ett bestemt bilde.</p><div class="stack" style="margin-top:12px"><button type="button" class="btn primary" data-act="ekg">Start en runde<small class="num">10 strimler · flest av dem du bommer på</small></button></div>`;
  h += eyebrow("Rytmene", `<span class="small num" style="letter-spacing:0;text-transform:none;font:500 13px var(--body)">${tried} av ${RH.length} øvd</span>`) + `<div class="stack">` + RH.map(r => {
    const a = ekgAcc(r.id);
    return `<details class="card rh"><summary><span class="rhh"><span class="t">${esc(r.n)}</span>${a === null ? "" : `<span class="pill ${accClass(a)} num">${pct(a)}</span>`}${ic("chevd", "chev")}</span><span class="ecg one">${ecgPaper(r.id, hashStr("les-" + r.id), 4, 1, false)}</span><span class="rhk">${esc(r.h)}</span></summary>${ekgTable(r)}<p class="small" style="margin:10px 0 12px">${esc(r.b)}</p><button type="button" class="btn sm" data-act="ekgone" data-id="${r.id}">Øv på denne rytmen</button></details>`;
  }).join("") + `</div>`;
  return h;
}
function ekgStats() {
  const tried = RH.filter(r => S.ecg[r.id] && S.ecg[r.id].r + S.ecg[r.id].w);
  let h = eyebrow("EKG-rytmer", `<span class="small num" style="letter-spacing:0;text-transform:none;font:500 13px var(--body)">${tried.length} av ${RH.length} øvd</span>`);
  if (!tried.length) return h + `<div class="card empty">Ingen EKG-runder ennå.<div class="stack" style="margin-top:12px"><button type="button" class="btn sm" data-act="ekgles">Til EKG-rytmene</button></div></div>`;
  const rows = tried.map(r => ({ r, a: ekgAcc(r.id), n: S.ecg[r.id].r + S.ecg[r.id].w })).sort((x, y) => x.a - y.a).slice(0, 5);
  return h + `<div class="group">${rows.map(x => `<button type="button" class="row" data-act="ekgone" data-id="${x.r.id}">${ic("ecg")}<span class="main"><span class="t">${esc(x.r.n)}</span><span class="s num">${x.n} strimler</span></span><span class="pill ${accClass(x.a)} num">${pct(x.a)}</span></button>`).join("")}</div>`;
}

// ---------- hukommelse og misoppfatninger ----------
function memoryCard() {
  // Vises først når minst ti spørsmål ble sist øvd før i dag; rett etter øving er anslaget trivielt nær 100 %.
  const seen = MC.filter(q => S.mc[q.id] && S.mc[q.id].s > 0), t0 = midnight().getTime(); if (seen.filter(q => (S.mc[q.id].l || 0) < t0).length < 10) return "";
  const now = Date.now(), ex = nextExam(), avg = f => seen.reduce((a, q) => a + f(S.mc[q.id]), 0) / seen.length;
  const rNow = avg(s => fR((now - (s.l || now)) / DAY, s.s));
  const exTs = ex ? dueAfter(ex.dl, now) + 9 * 3600e3 : 0, rEx = ex && ex.dl > 0 ? avg(s => fR((exTs - (s.l || now)) / DAY, s.s)) : null;
  return eyebrow("Hukommelse") + `<section class="card"><div class="memrow"><div><div class="bignum num">${Math.round(rNow * 100)}<small> %</small></div><p class="small muted" style="margin:6px 0 0">Anslått hvor mye du husker nå av de ${seen.length} spørsmålene du har sett.</p></div></div>${rEx !== null ? `<p class="small" style="margin:12px 0 0">Uten mer repetisjon faller det til ca. <b class="num">${Math.round(rEx * 100)} %</b> på eksamensdagen. Repetisjonene i dagens økt holder tallet oppe.</p>` : ""}</section>`;
}
function misconCard() {
  const mis = MC.filter(q => S.mc[q.id] && S.mc[q.id].cw).sort((a, b) => (S.mc[b.id].cw - S.mc[a.id].cw) || (S.mc[b.id].l - S.mc[a.id].l)); if (!mis.length) return "";
  return eyebrow("Sikker, men feil") + `<section class="card weak"><p class="small" style="margin:0">Du har svart «sikker» og tatt feil på ${mis.length} ${mis.length === 1 ? "spørsmål" : "spørsmål"}. Det er misoppfatninger, og de er de viktigste å rette før eksamen.</p>${mis.slice(0, 3).map(q => `<div class="missq">${esc(q.q)}</div>`).join("")}<div class="stack" style="margin-top:12px"><button type="button" class="btn sm" data-act="miscon">Øv på disse <span class="num">(${mis.length})</span></button></div></section>`;
}

// ---------- spør Claude ----------
function bubbles() { return CH.show.map((b, i) => `<div class="bub ${b.me ? "me" : "ai"}${b.wait ? " wait" : ""}"${!b.me && i === CH.show.length - 1 ? ' id="lastbub"' : ""}>${b.me ? esc(b.t) : b.wait ? '<span class="spin"></span>' : md(b.t)}</div>`).join(""); }
function vChat() {
  let h = topbar(backbtn("chatback", ""), "Spør Claude", "");
  h += `<div class="chatctx clamp3">${esc(CH.title)}</div><div class="chat" id="chat">${bubbles()}</div><p class="err" id="chaterr"${CH.err ? "" : " hidden"}>${esc(CH.err)}</p>`;
  h += `<div class="suggest" id="suggest"${CH.show.length ? " hidden" : ""}>${CH.sugg.map(s => `<button type="button" data-act="chatq" data-t="${esc(s)}">${esc(s)}</button>`).join("")}</div>`;
  h += `<div class="composer"><textarea id="chatin" rows="1" placeholder="Still et spørsmål …" enterkeyhint="send" aria-label="Spørsmål til Claude">${esc(CH.draft || "")}</textarea><button type="button" class="sendbtn" id="sendbtn" data-act="chatsend" aria-label="Send" ${CH.busy ? "disabled" : ""}>${ic("send")}</button></div>`;
  return h;
}
function paintBubble(b) { const el = document.getElementById("lastbub"); if (el) { el.classList.remove("wait"); el.innerHTML = md(b.t); } }
function paintChat(scroll) {
  if (view !== "chat" || !CH) return;
  const box = document.getElementById("chat"); if (box) box.innerHTML = bubbles();
  const er = document.getElementById("chaterr"); if (er) { er.textContent = CH.err; er.hidden = !CH.err; }
  const sg = document.getElementById("suggest"); if (sg) sg.hidden = !!CH.show.length;
  const sb = document.getElementById("sendbtn"); if (sb) sb.disabled = CH.busy;
  if (scroll) { const last = box && box.lastElementChild; if (last && last.scrollIntoView) last.scrollIntoView({ block: "end", behavior: REDUCE.matches ? "auto" : "smooth" }); }
}

// ---------- les ----------
function lesList() {
  const q = LES.q.trim().toLowerCase();
  const mcs = MC.filter(x => (LES.t === "alle" || x.t === LES.t) && (!q || (x.q + " " + (x.v || []).join(" ") + " " + x.a + " " + x.e + " " + (x.h || "")).toLowerCase().includes(q)));
  const exs = EX.filter(x => (LES.t === "alle" || x.t === LES.t) && (!q || (x.q + " " + x.p.join(" ")).toLowerCase().includes(q)));
  let h = `<p class="note num" style="margin:4px 2px 8px">${mcs.length} flervalg${exs.length ? " · " + exs.length + " fritekst" : ""}</p>`;
  if (!mcs.length && !exs.length) return h + `<div class="card empty">Ingen treff.</div>`;
  if (mcs.length) h += `<div class="group">` + mcs.slice(0, LES.lim).map(x => `<div class="lesitem"><div class="q">${esc(x.q)}</div><div class="a">${ic("check")}<span>${esc(x.a)}</span></div><div class="e">${esc(x.e)}</div>${x.h ? `<div class="husk"><b>Husk</b>${esc(x.h)}</div>` : ""}<div class="f"><span class="small muted">${esc(tName(x.t))}</span><button type="button" class="textbtn" data-act="report" data-id="${esc(x.id)}">Rapporter feil</button></div></div>`).join("") + `</div>`;
  if (mcs.length > LES.lim) h += `<div class="stack" style="margin-top:10px"><button type="button" class="btn" data-act="lesmore">Vis flere <span class="num">(${mcs.length - LES.lim})</span></button></div>`;
  if (exs.length) h += eyebrow("Fritekst") + `<div class="group">` + exs.slice(0, 30).map(x => `<div class="lesitem"><div class="q">${esc(x.q)}</div><ul>${x.p.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>`).join("") + `</div>`;
  return h;
}
function vLes() {
  let h = topbar(backbtn("lesback", ""), "Søk og les", "");
  h += `<div style="margin-top:14px"><input type="search" class="search" id="lessearch" placeholder="Søk, f.eks. «kalium» eller «sepsis»" value="${esc(LES.q)}" aria-label="Søk i spørsmålene" enterkeyhint="search" autocomplete="off"></div>`;
  h += `<div class="chips" style="margin-top:12px">${[["alle", "Alle", ""]].concat(TOPICS.filter(t => MCBYT[t.id]).map(t => [t.id, tName(t.id), tIcon(t.id)])).map(([k, l, i]) => `<button type="button" class="chip" data-act="lest" data-k="${esc(k)}" aria-pressed="${LES.t === k}">${i}${esc(l)}</button>`).join("")}</div>`;
  return h + `<div id="leslist">${lesList()}</div>`;
}

// ---------- fremgang ----------
function vStats() {
  const all = tally(MC), answered = all.right + all.wrong;
  let h = top("Fremgang", esc(answered + " svar totalt · " + all.g + " mestret"));
  h += `<div class="kpis"><div class="kpi"><b>${answered}</b><span>svar totalt</span></div><div class="kpi"><b>${all.acc === null ? "–" : pct(all.acc)}</b><span>riktige svar</span></div><div class="kpi"><b>${streak()}</b><span>dager på rad</span></div></div>`;
  const days = [], now = new Date();
  for (let i = 13; i >= 0; i--) { const d = new Date(now); d.setDate(now.getDate() - i); days.push(d); }
  const vals = days.map(d => S.days[dayKey(d)] || [0, 0]), max = Math.max(10, ...vals.map(v => v[0])), wk = ["S", "M", "T", "O", "T", "F", "L"];
  h += memoryCard() + misconCard();
  h += eyebrow("Siste 14 dager", `<span class="small num" style="letter-spacing:0;text-transform:none;font:500 13px var(--body)">grønt = riktig</span>`) + `<section class="card"><div class="chart" role="img" aria-label="Antall svar per dag de siste 14 dagene">` + vals.map(v => { if (!v[0]) return `<div class="col nil"></div>`; const hw = 100 * (v[0] - v[1]) / max, hc = 100 * v[1] / max; return `<div class="col">${hw > 0 ? `<i class="w" style="height:${hw}%"></i>` : ""}${hc > 0 ? `<i class="c" style="height:${hc}%"></i>` : ""}</div>`; }).join("") + `</div><div class="chartx">${days.map((d, i) => `<span class="${i === 13 ? "today" : ""}">${wk[d.getDay()]}</span>`).join("")}</div><p class="small muted num" style="margin:10px 0 0">Øvd ${vals.filter(v => v[0]).length} av de siste 14 dagene · ${vals.reduce((a, v) => a + v[0], 0)} svar</p></section>`;
  const ts = TOPICS.map(t => { const qs = MCBYT[t.id] || []; return Object.assign({ t, qs }, tally(qs), { tri: topicTriage(t.id) }); }).filter(x => x.n);
  const weak = ts.filter(x => x.right + x.wrong >= 4).map(x => Object.assign(x, { sc: (x.right + 1) / (x.right + x.wrong + 2) })).filter(x => x.sc < 0.85).sort((a, b) => a.sc - b.sc || b.r - a.r).slice(0, 3);
  h += eyebrow("Øv mer på dette");
  if (answered < 15) h += `<div class="card empty">Svar på minst 15 spørsmål, så får du forslag til hva du bør øve mer på.</div>`;
  else if (!weak.length) h += `<div class="card empty">Ingen svake tema akkurat nå. Ta gjengangerne eller et tema du ikke har startet på.</div>`;
  else h += `<div class="stack">` + weak.map(x => { const miss = x.qs.filter(q => S.mc[q.id] && S.mc[q.id].w).sort((a, b) => (S.mc[b.id].w - S.mc[a.id].w) || (S.mc[b.id].l - S.mc[a.id].l)).slice(0, 2); return `<section class="card weak"><div class="hd">${tIcon(x.t.id)}<div class="main"><div style="font:600 17px/1.25 var(--body)">${esc(x.t.name)}</div><div class="small muted num">${x.right} av ${x.right + x.wrong} riktige · ${x.r} feil sist</div></div>${triTag(x.tri.k)}</div>${x.t.read ? `<div class="read"><b>Les:</b> ${esc(x.t.read)}</div>` : ""}${miss.map(q => `<div class="missq">${esc(q.q)}</div>`).join("")}<div class="btnrow" style="margin-top:12px"><button type="button" class="btn sm" style="width:100%" data-act="topic" data-id="${esc(x.t.id)}">Øv på temaet</button><button type="button" class="btn sm" style="width:100%" data-act="les" data-k="${esc(x.t.id)}">Les svarene</button></div></section>`; }).join("") + `</div>`;
  const ex = [0, 0, 0]; let seen = 0; for (const c of EX) { const s = S.ex[c.id]; if (s) { ex[s.k]++; seen++; } }
  h += eyebrow("Fritekst", `<span class="small num" style="letter-spacing:0;text-transform:none;font:500 13px var(--body)">${seen} av ${EX.length} øvd</span>`) + `<section class="card"><div class="legend num" style="margin:0"><div><b>${ex[2]}</b><i class="g"></i>80–100 %</div><div><b>${ex[1]}</b><i class="y"></i>40–79 %</div><div><b>${ex[0]}</b><i class="r"></i>0–39 %</div><div><b>${EX.length - seen}</b><i class="n"></i>Ikke øvd</div></div></section>`;
  const mocks = MOCKG.filter(g => mockHist(g).length);
  if (mocks.length) h += eyebrow("Prøveeksamener") + `<div class="group">` + mocks.map(e => { const l = mockHist(e), last = l[l.length - 1], best = l.reduce((m, x) => Math.max(m, x.pct), 0); return `<button type="button" class="row" data-act="xsetup" data-k="mock" data-g="${esc(e.id)}">${ic("timer")}<span class="main"><span class="t">${esc(e.label)}</span><span class="s num">best ${best} % · tatt ${l.length} ${l.length === 1 ? "gang" : "ganger"}</span></span><span class="pill ${accClass(last.pct / 100)} num">${last.pct} %</span></button>`; }).join("") + `</div>`;
  const ord = { r: 0, y: 1, g: 2, n: 3 }, order = ts.slice().sort((a, b) => ord[a.tri.k] - ord[b.tri.k] || a.tri.sc - b.tri.sc);
  h += eyebrow("Triage per tema") + `<div class="group">` + order.map(x => `<button type="button" class="row" data-act="topicsheet" data-id="${esc(x.t.id)}">${tIcon(x.t.id)}<span class="main"><span class="t">${esc(x.t.name)}</span><span class="s num">${x.right + x.wrong ? x.g + " mestret · " + x.r + " feil sist · " + (x.acc === null ? "" : pct(x.acc) + " riktig") : "Ikke startet · " + x.n + " spørsmål"}</span>${tbar(x, "mini")}</span>${triTag(x.tri.k)}</button>`).join("") + `</div>`;
  const lyn = Object.keys(LYN).filter(k => LYN[k].length);
  if (FEAT.ecg) h += ekgStats();
  if (lyn.length || CASES.length) h += eyebrow("Lynrunder og kasuser") + `<div class="group">${lyn.map(k => `<div class="setrow"><span class="t">${esc(LYNNAME[k])}</span><span class="muted num">${S.lyn[k] ? "rekord " + S.lyn[k] : "ikke tatt"}</span></div>`).join("")}${CASES.length ? `<div class="setrow"><span class="t">Kasuser fullført</span><span class="muted num">${Object.keys(S.cases).filter(id => CASEID[id]).length} av ${CASES.length}</span></div>` : ""}</div>`;
  return h;
}

// ---------- profil og innstillinger ----------
function syncInner() { const on = cloud.state === "cloud"; const txt = on ? (WEB ? "Lagret på kontoen din" : "Lagret på Claude-kontoen") : cloud.state === "connecting" ? "Kobler til …" : (localOK ? "Lagret på denne enheten" : "Lagres ikke"); return `<span class="syncdot${on ? " on" : ""}"></span>${txt}`; }
function whereText() { if (cloud.state === "cloud") return "Fremgangen er privat og følger deg mellom enhetene."; if (localOK) return "Åpner du appen et annet sted, starter du på nytt der."; return "Fremgangen kan ikke lagres i denne visningen."; }
function paintSync() { const el = document.getElementById("sync"); if (el) el.innerHTML = syncInner(); const n = document.getElementById("where"); if (n) n.textContent = whereText(); }
function vProfile() {
  const pg = SET.page;
  if (pg === "info") return vPInfo();
  if (pg === "eksamener") return vPExams();
  if (pg === "innst") return vPSettings();
  if (pg === "reset") return vPReset();
  if (pg === "hjelp") return vPHelp();
  if (pg === "plan") return vPPlan();
  const p = S.profile || {}, ex = nextExam();
  let h = topbar(backbtn("profback", ""), "Profil", "");
  h += `<section class="phead"><div class="bigav" style="--av:${avColor()}">${avatarInner()}</div><h2 class="pname">${esc(p.name || "Hei!")}</h2><div class="prole">${esc([p.role || "", p.kull ? "Kull " + p.kull : ""].filter(Boolean).join(" · ") || "Legg til navn og studie")}</div></section>`;
  const rows = [
    ["user", "Min informasjon", "Navn, studie og farge", 'data-act="ppage" data-k="info"'],
    ["cal", "Eksamener", ex ? (ex.name || "Eksamen") + " · " + dlText(ex.dl) : "Legg inn eksamensdato", 'data-act="ppage" data-k="eksamener"'],
    ["target", "Studieplan", !S.plan ? "Av" : ex ? planSummary() : "Trenger eksamensdato", 'data-act="ppage" data-k="plan"'],
    ["sliders", "Innstillinger", S.rem && S.rem.on ? "Påminnelse kl. " + S.rem.t + " · valg for øving og kasuser" : "Valg for øving, kasuser og utseende", 'data-act="ppage" data-k="innst"'],
    ["chart", "Fremgang", "Statistikk og hva du bør øve mer på", 'data-tab="fremgang"'],
    ["retry", "Tilbakestill", "Nullstill deler av fremgangen", 'data-act="ppage" data-k="reset"'],
    ["help", "Slik bruker du appen", "Kort om funksjonene", 'data-act="ppage" data-k="hjelp"'],
    ["chat", "Tilbakemeldinger", "Rapporter feil og se det du har sendt", 'data-act="repmine"'],
    ["spark", "Åpne velkomstskjerm", "", 'data-act="welcome"']
  ];
  if (WEB && WEB.admin) rows.unshift(["shield", "Adminpanel", (WEB.adminSummary && WEB.adminSummary()) || "Rapporter, testere, bruk, undersøkelse og innhold", 'data-act="webadmin"']);
  if (WEB && WEB.survey && WEB.survey.row()) rows.splice(rows.length - 1, 0, ["list", "Spørreundersøkelse", WEB.survey.row(), 'data-act="websurvey"']);
  if (WEB) rows.push(["logout", "Logg ut", WEB.email || "", 'data-act="weblogout"']);
  h += `<div class="group" style="margin-top:18px">${rows.map(([i, t, s, a]) => `<button type="button" class="row" ${a}>${ic(i)}<span class="main"><span class="t">${t}</span>${s ? `<span class="s">${esc(s)}</span>` : ""}</span>${ic("chev", "chev")}</button>`).join("")}</div>`;
  h += eyebrow("Konto") + `<div class="group"><div class="setrow"><span><span class="t" id="sync">${syncInner()}</span><span class="s" id="where">${esc(whereText())}</span></span></div></div><p class="note">${WEB ? "Du er logget inn som " + esc(WEB.email || "") + ". Fremgangen lagres på kontoen din, så du kan bytte telefon uten å miste den." : "Du er logget inn med Claude-kontoen din. Deler du appen, får hver person sin egen profil og sin egen fremgang."}</p>`;
  return h;
}
function vPInfo() {
  const p = Object.assign({}, S.profile || {}, SET.draft || {}), col = SET.color != null ? SET.color : avIndex(p.color);
  let h = topbar(backbtn("profback", "Profil"), "Min informasjon", "");
  h += `<section class="phead"><div class="bigav" style="--av:${AVCOL[col]}">${avatarInner(p.name)}</div></section>`;
  h += `<div class="card" style="display:grid;gap:14px"><label class="field"><span>Navn</span><input type="text" id="pname" value="${esc(p.name || "")}" placeholder="Fornavn og etternavn" maxlength="40" autocomplete="name"></label><label class="field"><span>Studie eller rolle</span><input type="text" id="prole" value="${esc(p.role || "")}" placeholder="F.eks. Paramedisinstudent" maxlength="50"></label><label class="field"><span>Kull</span><input type="text" id="pkull" value="${esc(p.kull || "")}" placeholder="F.eks. 2024" maxlength="20"></label><div class="field"><span>Farge</span><div class="avpick">${AVCOL.map((c, i) => `<button type="button" data-act="avcolor" data-n="${i}" aria-pressed="${col === i}" aria-label="Farge ${i + 1}" style="--av:${c}"></button>`).join("")}</div></div></div>`;
  return h + `<div class="stack" style="margin-top:14px"><button type="button" class="btn primary" data-act="infosave">Lagre</button></div><p class="note">Navnet er bare synlig for deg og lagres sammen med fremgangen din.</p>`;
}
function examEditor(e) {
  return `<div class="examedit"><label class="field"><span>Navn (valgfritt)</span><input type="text" id="exname" value="${esc(e.name || "")}" placeholder="F.eks. ${esc(SUBJECT)}" maxlength="60" autocomplete="off"></label><label class="field"><span>Dato</span><input type="date" id="exdate" value="${esc(e.date || "")}"></label><div class="btnrow">${e.id !== "new" ? `<button type="button" class="btn sm danger" data-act="examdel" data-id="${esc(e.id)}">Slett</button>` : `<button type="button" class="btn sm" data-act="examcancel">Avbryt</button>`}<button type="button" class="btn primary sm" data-act="examsave" data-id="${esc(e.id)}" style="min-height:42px">Lagre</button></div></div>`;
}
function vPExams() {
  let h = topbar(backbtn("profback", "Profil"), "Eksamener", "") + `<div class="group" style="margin-top:18px">`;
  for (const e of examsSorted()) {
    if (SET.edit === e.id) { h += examEditor(e); continue; }
    h += `<button type="button" class="row" data-act="examedit" data-id="${esc(e.id)}">${ic("cal")}<span class="main"><span class="t">${esc(e.name || "Eksamen")}</span><span class="s">${esc(fmtDate(e.date, { weekday: "short", day: "numeric", month: "long", year: "numeric" }))} · ${dlText(daysTo(e.date))}</span></span>${ic("chev", "chev")}</button>`;
  }
  h += SET.edit === "new" ? examEditor({ id: "new" }) : `<button type="button" class="row accent" data-act="examedit" data-id="new">${ic("plus")}<span class="main"><span class="t">Legg til eksamen</span></span></button>`;
  return h + `</div><p class="note">Nærmeste eksamen får nedtelling på Hjem. Navnet er valgfritt.</p>`;
}
// Info under «i»: hva valget gjør, et eksempel og hvorfor det kan være nyttig.
const INFO = {
  focus: ["Eksamensfokus", "Spørsmål som har vært gitt på eksamen, eller som handler om temaer som går igjen, kommer oftere og tidligere.", "Kalium ved nyresvikt er gitt på flere eksamener. Med eksamensfokus kommer det før et spørsmål om et tema som aldri har vært gitt.", "Tiden din går først til det som mest sannsynlig kommer på eksamen."],
  cbm: ["Hvor sikker er du?", "Du velger et svar og sier om du er sikker, usikker eller gjetter, før fasit vises.", "Du svarer «Sikker» på at lavt kalium gir høye, spisse T-takker. Det er feil (det passer med høyt kalium), så appen merker det som en misoppfatning og spør igjen om to spørsmål.", "Sikre feil er de farligste å ta med på eksamen og på jobb. Når du merker dem, blir de rettet tidlig, og du blir flinkere til å vite hva du faktisk kan."],
  vary: ["Varianter av spørsmålene", "Et spørsmål kan komme tilbake med en annen ordlyd og andre feile alternativer.", "«Hva er normal kaliumverdi?» kan neste gang komme som «Hvilken kaliumverdi er normal hos en voksen?», med nye alternativer.", "Du lærer innholdet, ikke hvor svaret sto eller hvordan spørsmålet så ut."],
  warm: ["Oppvarming før fritekst", "Før en fritekstoppgave kan du ta ett til tre flervalg om det samme.", "Før oppgaven om hjertesvikt får du et flervalg om forskjellen på venstre- og høyresidig svikt.", "Når du først henter fram det du kan, blir det lettere å skrive et godt svar."],
  ai: ["Knapper for ChatGPT, Gemini og Claude", "Ved fritekstsvarene kan du sende oppgaven, sensorveiledningen og svaret ditt til en annen AI med ett trykk.", "Du skriver svaret og trykker ChatGPT. Du får «Poeng: 7 av 10», hva som manglet og et eksempel på et fullt svar.", "En annen AI gir en ny vurdering, og der kan du stille oppfølgingsspørsmål."],
  claude: ["Vurder med Claude", "Claude sammenligner svaret ditt med sensorveiledningen og krysser av punktene du har med. Kjernepunktene teller dobbelt.", "Du skriver om hypovolemi. Claude krysser av tre av fire punkter og skriver at du manglet at blodtrykksfall er et sent tegn.", "Du slipper å krysse av selv, og du får konkret beskjed om hva som mangler."],
  cslv: ["Tre måter å ta kasusene", "Eksamen: spørsmål om sykdomslære rundt pasienten, slik som på eksamen. Steg for steg: du går gjennom A, B, C, D og E i fast rekkefølge og ser hva som var riktig etter hver bokstav. Fritt: du undersøker og behandler i den rekkefølgen du vil og ser til slutt om du fulgte ABCDE.", "Ved anafylaksi undersøker du luftveien først og finner hes stemme og hovne lepper. Etter C ser du at adrenalin i muskel var kritisk. Senere blir hun dårligere, og du må bestemme hva du gjør.", "Undersøkelsene er alltid gratis, så du øver på å følge drillen. Det som teller, er tiltakene, og menyen er lik i alle kasus, så den avslører ikke svaret."],
  game: ["Spillmodus", "Spørsmålene i kasusene får tid og poeng, og kritiske tiltak gir poeng. Klokka går aldri mens du undersøker.", "Du har 45 sekunder på arbeidsdiagnosen. Raske, riktige svar gir bonuspoeng, og du kan slå rekorden din.", "Litt tidspress ligner mer på jobb og gjør det morsommere. Slå det av når du vil lære i ro."],
  plan: ["Studieplan", "Regner ut hvor mange nye spørsmål og fritekstoppgaver du bør ta hver studiedag for å rekke alt før eksamen, med repetisjon til slutt. Du kan endre dagene og tallene selv.", "30 dager igjen og 400 nye spørsmål: omtrent 16 nye per studiedag, og en repetisjonsuke før eksamen.", "Du rekker hele pensum uten å måtte pugge alt de siste dagene."],
  rem: ["Daglig påminnelse", WEB ? "Har du ikke øvd når klokka passerer tidspunktet du velger, får du et varsel på telefonen. I appen ligger et kort øverst på Hjem til du har nådd dagens mål." : "Fra tidspunktet du velger, ligger et kort øverst på Hjem til du har nådd dagens mål.", WEB ? "Kl. 19.30 kommer «Tid for dagens økt» på låseskjermen, og på Hjem står det «Tid for dagens økt · 20 spørsmål, ca. 12 min»." : "Kl. 19.30 står det «Tid for dagens økt · 20 spørsmål, ca. 12 min» på Hjem.", "Korte, faste økter hver dag gir bedre hukommelse enn lange økter innimellom."],
  intro: ["Intro ved oppstart", "Den korte animasjonen med glemselskurven når appen åpner.", "Kurven tegnes, prikkene løfter den, og navnet kommer fram på godt under to sekunder.", "Slå den av hvis du vil rett inn i appen."],
  fasit: ["Fasit etter hver eller til slutt", "Etter hver oppgave: du ser fasit og kan få vurdering med en gang. Til slutt: du svarer på alt først, som på eksamen, og får fasit, vurdering og samlet score til slutt.", "Du tar fem oppgaver om hjertet med fasit til slutt. Etterpå " + (WEB ? "går du gjennom fasit og får poeng på hver oppgave og en samlet score." : "trykker du «Vurder alle med Claude» og får poeng på hver oppgave og en samlet score."), "Fasit underveis gir rask læring. Fasit til slutt trener deg på å svare uten hjelp, slik som på eksamen."],
  clock: ["Klokke", "Stoppeklokke viser hvor lang tid du bruker. Per oppgave og hele økten teller ned, og når tiden er ute, går du videre eller leverer.", "Med 8 minutter per oppgave og fem oppgaver har du 40 minutter. Klokka står stille mens du ser fasit.", "Tidspress trener deg på å prioritere det viktigste først, slik du må på eksamen."]
};
function ibtn(k) { return `<button type="button" class="ibtn" data-act="info" data-k="${k}" aria-label="Om ${esc(INFO[k] ? INFO[k][0] : "valget")}">i</button>`; }
function swRow(label, sub, on, act, info, k) { return `<div class="setrow"><span class="t"><span class="tl2">${esc(label)}${info ? ibtn(info) : ""}</span>${sub ? `<span class="s">${esc(sub)}</span>` : ""}</span><button type="button" class="switch" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-act="${act}"${k ? ` data-k="${k}"` : ""}></button></div>`; }
const DAYN = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
function planSummary() { const p = PL(); return (p.days.length === 7 ? "Alle dager" : [1, 2, 3, 4, 5, 6, 0].filter(d => p.days.includes(d)).map(d => DAYN[d]).join(", ")) + " · " + (p.newN ? p.newN + " nye per dag" : "nye regnes ut") + (S.pl ? " · tilpasset" : " · anbefalt"); }
function vPSettings() {
  const seg = (act, vals, cur) => `<div class="seg">${vals.map(v => `<button type="button" data-act="${act}" data-n="${v}" aria-pressed="${cur === v}">${v}</button>`).join("")}</div>`, cf = csCfg(), rem = S.rem || {};
  let h = topbar(backbtn("profback", "Profil"), "Innstillinger", "");
  h += eyebrow("Flervalg") + `<div class="group"><div class="setrow"><span class="t">Spørsmål per runde</span>${seg("size", [10, 20, 30, 40], S.size)}</div><div class="setrow"><span class="t">Dagens mål<span class="s">antall svar uten studieplan</span></span>${seg("goal", [10, 20, 40, 60], S.goal || 20)}</div>${swRow("Eksamensfokus", "Eksamensnære spørsmål kommer oftere", S.focus, "focus", "focus")}${swRow("Hvor sikker er du?", "Si hvor sikker du er før svaret vises", S.cbm, "cbm", "cbm")}${swRow("Varianter", "Annen ordlyd når spørsmål kommer igjen", opt("vary"), "opt", "vary", "vary")}</div>`;
  h += eyebrow("Fritekst") + `<div class="group">${swRow("Oppvarming", "Flervalg før fritekstoppgaven", opt("warm"), "opt", "warm", "warm")}${swRow("ChatGPT, Gemini og Claude", "Knapper for vurdering fra en annen AI", opt("ai"), "opt", "ai", "ai")}${WEB ? "" : swRow("Vurder med Claude", "Claude vurderer svaret i appen", opt("claude"), "opt", "claude", "claude")}</div>`;
  h += eyebrow("Kasuser") + `<div class="group"><div class="setrow"><span class="t"><span class="tl2">Nivå${ibtn("cslv")}</span></span><div class="seg seg3">${[["eksamen", "Eksamen"], ["klinisk", "Steg for steg"], ["fritt", "Fritt"]].map(([v, l]) => `<button type="button" data-act="cslv" data-k="${v}" aria-pressed="${cf.lv === v}">${l}</button>`).join("")}</div></div>${swRow("Spillmodus", "Tid per trinn og poeng", cf.game, "csgame", "game")}</div>`;
  h += eyebrow("Studieplan") + `<div class="group">${swRow("Studieplan", "Dagsmålet regnes ut fra eksamensdatoen", S.plan, "plantoggle", "plan")}${S.plan ? `<button type="button" class="row" data-act="ppage" data-k="plan">${ic("target")}<span class="main"><span class="t">Se og tilpass planen</span><span class="s">${esc(planSummary())}</span></span>${ic("chev", "chev")}</button>` : ""}</div>`;
  const pr = WEB && WEB.push && rem.on ? WEB.push.row() : null, kl = esc((rem.t || "19:30").replace(":", "."));
  const prow = !pr ? "" : pr.act ? `<button type="button" class="row" data-act="webpush">${ic("bell")}<span class="main"><span class="t">${esc(pr.t)}</span><span class="s">${esc(pr.s)}</span></span>${ic("chev", "chev")}</button>` : `<div class="setrow"><span class="t">${esc(pr.t)}<span class="s">${esc(pr.s)}</span></span></div>`;
  const remNote = WEB ? (!rem.on ? "Slå på for å få et varsel på telefonen de dagene du ikke har øvd." : pr && pr.on ? "Kl. " + kl + " får du et varsel på telefonen hvis du ikke har øvd i dag. I appen ligger påminnelsen øverst på Hjem til du har nådd dagens mål." : "Fra kl. " + kl + " ligger påminnelsen øverst på Hjem til du har nådd dagens mål.")
    : (rem.on ? "Fra kl. " + kl + " ligger påminnelsen øverst på Hjem til du har nådd dagens mål, og du får et varsel hvis appen er åpen akkurat da. " : "") + "I Claude kan ikke appen sende varsler til låseskjermen, så påminnelsen vises i appen.";
  h += eyebrow("Påminnelse") + `<div class="group">${swRow("Daglig påminnelse", WEB ? "Varsel de dagene du ikke har øvd" : "Til dagens mål er nådd", rem.on, "remtoggle", "rem")}${rem.on ? `<div class="setrow"><label class="t" for="remtime">Tidspunkt</label><input type="time" class="timein num" id="remtime" value="${esc(rem.t || "19:30")}" step="300"></div>` : ""}${prow}</div><p class="note">${remNote}</p>`;
  h += eyebrow("Utseende") + `<div class="group"><div class="setrow"><span class="t">Modus</span><div class="seg">${[["auto", "Auto"], ["light", "Lys"], ["dark", "Mørk"]].map(([k, l]) => `<button type="button" data-act="appear" data-k="${k}" aria-pressed="${(S.theme || "auto") === k}">${l}</button>`).join("")}</div></div>${swRow("Intro ved oppstart", "Kort animasjon når appen åpner", opt("intro"), "opt", "intro", "intro")}${swRow("iPad-modus", "Sidemeny og to kolonner på store skjermer. Gjelder bare denne enheten", ipadOn(), "ipadtoggle")}</div>`;
  return h + `<p class="note">Trykk på «i» for et eksempel og hvorfor valget kan hjelpe. ${MC.length} flervalg · ${EX.length} fritekst · ${CASES.length} kasuser${FEAT.ecg ? " · " + RH.length + " EKG-rytmer" : ""} · oppdatert ${esc(fmtDate(DATA.built, { day: "numeric", month: "long", year: "numeric" }))}</p>`;
}
// Tilpass planen: studiedager, tall per dag, repetisjon, rekkefølge og prioriterte tema. Auto følger anbefalingen.
function planEditor(pi) {
  const p = PL(), dn = [[1, "M"], [2, "T"], [3, "O"], [4, "T"], [5, "F"], [6, "L"], [0, "S"]], full = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const segp = (act, vals, cur) => `<div class="seg wide">${vals.map(([v, l]) => `<button type="button" data-act="${act}" data-n="${v}" aria-pressed="${cur === v}">${l}</button>`).join("")}</div>`;
  let h = eyebrow("Tilpass planen", S.pl ? `<button type="button" class="link" data-act="plreset">Tilbakestill</button>` : "") + `<div class="group">`;
  h += `<div class="setcol"><span class="t">Studiedager<span class="s">${p.days.length} ${p.days.length === 1 ? "dag" : "dager"} i uka. Fridager har bare frivillig repetisjon.</span></span><div class="days">${dn.map(([d, l]) => `<button type="button" data-act="plday" data-n="${d}" aria-pressed="${p.days.includes(d)}" aria-label="${full[d]}">${l}</button>`).join("")}</div></div>`;
  h += `<div class="setcol"><span class="t">Nye flervalg per studiedag<span class="s">${pi ? "Anbefalt nå: " + pi.aNew : "Auto regnes ut fra eksamensdatoen"}</span></span>${segp("plnew", [[0, "Auto"], [10, "10"], [20, "20"], [40, "40"], [80, "80"]], p.newN)}</div>`;
  h += `<div class="setcol"><span class="t">Fritekst per studiedag<span class="s">${pi ? "Anbefalt nå: " + pi.aEx : "Auto regnes ut fra eksamensdatoen"}</span></span>${segp("plex", [[-1, "Auto"], [0, "0"], [1, "1"], [2, "2"], [3, "3"]], p.exN)}</div>`;
  h += `<div class="setcol"><span class="t">Repetisjon før eksamen<span class="s">Dager med bare repetisjon og prøveeksamener${pi ? " · anbefalt " + pi.autoRev : ""}</span></span>${segp("plrev", [[-1, "Auto"], [0, "Ingen"], [3, "3"], [7, "7"], [14, "14"]], p.rev)}</div>`;
  h += `<div class="setcol"><span class="t">Prøveeksamener i repetisjonen</span>${segp("plmock", [[0, "0"], [1, "1"], [2, "2"], [3, "3"]], p.mocks)}</div>`;
  h += `<div class="setcol"><span class="t">Rekkefølge på nye spørsmål</span>${segp("plord", [["fokus", "Eksamensfokus"], ["tema", "Tema for tema"], ["svak", "Svakest først"]], p.ord)}</div>`;
  h += `<div class="setcol"><span class="t">Prioriterte tema<span class="s">Nye spørsmål fra disse kommer først</span></span><div class="chips wrap">${TOPICS.filter(t => MCBYT[t.id]).map(t => `<button type="button" class="chip" data-act="plpri" data-id="${esc(t.id)}" aria-pressed="${p.pri.includes(t.id)}">${tIcon(t.id)}${esc(tName(t.id))}</button>`).join("")}</div></div>`;
  return h + `</div><p class="note">Auto betyr at appen regner ut tallet hver dag ut fra hva du har igjen. Velger du et fast tall, bruker appen det i stedet.</p>`;
}
function vPPlan() {
  const ex = nextExam(), back = backbtn("profback", SET.from ? "" : "Profil");
  let h = topbar(back, "Studieplan", "");
  const sw = `<div class="group" style="margin-top:14px">${swRow("Studieplan", "Dagsmålet regnes ut fra eksamensdatoen", S.plan, "plantoggle", "plan")}</div>`;
  if (!S.plan) return h + `<div class="card empty" style="margin-top:16px">Studieplanen er slått av. Appen bruker da det faste dagsmålet ditt.</div>` + sw;
  if (!ex) return h + `<div class="card empty" style="margin-top:16px">Legg inn eksamensdatoen, så lager appen en plan for hver dag fram til eksamen.<div class="stack" style="margin-top:12px"><button type="button" class="btn primary sm" data-act="addexam">Legg til eksamen</button></div></div>` + planEditor(null) + sw;
  if (ex.dl === 0) return h + `<section class="hero" style="margin-top:16px"><div class="hx"><div class="hl">Eksamen i dag</div><div class="when">${esc(ex.name || "Lykke til!")}</div></div></section><p class="note">Ta gjerne en kort lynrunde for å varme opp, og les gjennom huskereglene. Lykke til!</p>` + sw;
  const pi = planInfo(), seenMc = MC.length - unseenMc(), seenEx = EX.filter(c => S.ex[c.id]).length, unseen = MC.length - seenMc;
  const done = todayCount(), gp = Math.min(1, done / pi.target), mocks = Object.values(S.mock).reduce((a, l) => a + l.length, 0);
  const d = ts => fmtDate(dayKey(new Date(ts)), { day: "numeric", month: "short" }), lastDay = dueAfter(ex.dl - 1, Date.now());
  h += `<section class="hero" style="margin-top:16px"><div class="big num">${ex.dl}</div><div class="hx"><div class="hl">${ex.dl === 1 ? "dag" : "dager"} til eksamen</div><div class="when">${esc((ex.name ? ex.name + " · " : "") + fmtDate(ex.date))}</div></div></section>`;
  const pills = pi.off ? `<span class="pill hot">Fridag i planen</span>${pi.dueT ? `<span class="pill hl">${pi.dueT} repetisjoner, frivillig</span>` : ""}` : `${pi.newT ? `<span class="pill">${pi.newT} nye</span>` : ""}${pi.dueT ? `<span class="pill hl">${pi.dueT} repetisjoner</span>` : ""}${pi.exT ? `<span class="pill">${pi.exT} fritekst</span>` : ""}${!pi.newT && !pi.dueT && !pi.exT ? `<span class="pill high">Ingenting igjen i dag</span>` : ""}`;
  h += `<section class="daily"><div class="dh"><h2 class="ct">I dag</h2><span class="small muted num">${done} av ${pi.target} svar</span></div><div class="pills num">${pills}</div><div class="prog" role="progressbar" aria-label="Dagens mål" aria-valuemin="0" aria-valuemax="${pi.target}" aria-valuenow="${Math.min(done, pi.target)}"><div style="width:${100 * gp}%"></div></div><div class="stack" style="margin-top:12px"><button type="button" class="btn primary" data-act="daily">${pi.off ? "Ta repetisjonene" : "Start dagens økt"}</button></div></section>`;
  const perDay = pi.p.newN || pi.aNew, ph = [
    { on: !pi.inReview, n: 1, t: "Gjennomgang", when: pi.inReview ? "ferdig" : "i dag – " + d(pi.revDays ? pi.reviewStart - DAY : lastDay), s: pi.inReview ? "" : `Lær alt nytt: ${unseen} flervalg og ${EX.length - seenEx} fritekst igjen. ${perDay ? "Ca. " + perDay + " nye flervalg per studiedag, " : ""}${pi.learnLeft} ${pi.learnLeft === 1 ? "studiedag" : "studiedager"} igjen.` }
  ];
  if (pi.revDays) ph.push({ on: pi.inReview, n: 2, t: "Repetisjon", when: (pi.inReview ? "i dag" : d(pi.reviewStart)) + " – " + d(lastDay), s: `Mest repetisjon${pi.mocks ? ` og ${pi.mocks} ${pi.mocks === 1 ? "hel prøveeksamen" : "hele prøveeksamener"} på tid` : ""}${mocks ? ` (du har tatt ${mocks})` : ""}.` });
  ph.push({ on: false, n: ph.length + 1, t: "Eksamen", when: fmtDate(ex.date, { weekday: "long", day: "numeric", month: "long" }), s: "Sov godt natten før. Les huskereglene om morgenen." });
  h += eyebrow("Planen") + `<div class="group plan">${ph.map(x => `<div class="ph${x.on ? " on" : ""}"><span class="phn num">${x.n}</span><span class="main"><span class="t">${x.t}<span class="when num">${esc(x.when)}</span></span>${x.s ? `<span class="s">${esc(x.s)}</span>` : ""}</span></div>`).join("")}</div>`;
  if (pi.short) h += `<p class="note warnnote">Med ${pi.newT || perDay} nye spørsmål per studiedag rekker du ikke alt før ${pi.revDays ? "repetisjonen" : "eksamen"}. Appen tar de mest eksamensnære først. Øk tallet, legg til studiedager eller kort ned repetisjonen.</p>`;
  h += eyebrow("Status") + `<section class="card"><div class="statusline"><span class="t">Flervalg sett</span><span class="small muted num">${seenMc} av ${MC.length}</span></div><div class="prog" style="margin-top:8px"><div style="width:${100 * seenMc / Math.max(1, MC.length)}%"></div></div><div class="statusline" style="margin-top:14px"><span class="t">Fritekst øvd</span><span class="small muted num">${seenEx} av ${EX.length}</span></div><div class="prog" style="margin-top:8px"><div style="width:${100 * seenEx / Math.max(1, EX.length)}%"></div></div></section>`;
  return h + planEditor(pi) + sw + `<p class="note">Planen regnes ut på nytt hver dag ut fra hva du har igjen. Når du skal repetere hvert spørsmål, styres av en hukommelsesmodell (FSRS), så du ser det rett før du ville glemt det.</p>`;
}
function vPReset() {
  const nm = Object.keys(S.mc).length, ne = Object.keys(S.ex).length, nk = Object.values(S.mock).reduce((a, l) => a + l.length, 0), nc = Object.keys(S.cases).length + Object.keys(S.lyn).length + Object.keys(S.ecg || {}).length;
  const rs = [["mc", "Nullstill flervalg", nm + " spørsmål besvart"], ["ex", "Nullstill fritekst", ne + " oppgaver øvd, utkast slettes"], ["mock", "Nullstill prøveeksamener", nk + " forsøk"], ["cases", FEAT.ecg ? "Nullstill kasuser, EKG og lynrunder" : "Nullstill kasuser og lynrunder", nc + " resultater"], ["alt", "Nullstill alt", "All fremgang slettes. Profil og innstillinger beholdes."]];
  return topbar(backbtn("profback", "Profil"), "Tilbakestill", "") + `<div class="group" style="margin-top:18px">${rs.map(([k, l, s]) => `<button type="button" class="row danger" data-act="reset" data-k="${k}"><span class="main"><span class="t">${SET.confirm === k ? "Trykk igjen for å bekrefte" : l}</span><span class="s num">${SET.confirm === k ? "Dette kan ikke angres" : s}</span></span></button>`).join("")}</div><p class="note">Nullstillingen gjelder alle enhetene dine.</p>`;
}
function vPHelp() {
  const items = [["list", "Dagens økt", "Blander repetisjoner med nye eksamensnære spørsmål. Spørsmål du svarer feil på, kommer igjen, ofte med en annen ordlyd og andre feile alternativer."],
    ["target", "Studieplan", "Legger du inn eksamensdato, regner appen ut hvor mange nye spørsmål du bør ta hver studiedag for å rekke alt, med repetisjon til slutt. Du velger selv studiedager, tall per dag, rekkefølge og hvilke tema som kommer først."],
    ["retry", "Smart repetisjon", "Appen beregner når du er i ferd med å glemme hvert spørsmål, og tar det fram akkurat da. Spørsmål du kan godt, kommer sjeldnere."],
    ["check", "Hvor sikker er du?", "Slå på under Innstillinger. Du velger svar og sier om du er sikker, usikker eller gjetter. Sikre feil er misoppfatninger og kommer oftere."],
    ["chart", "Triage", "Hvert tema får en farge: rød må øves, gul er på vei, grønn sitter. Grå betyr at du ikke har svart nok til å vurdere det."],
    ["pen", "Økter med fritekst", "Velg antall oppgaver, om fasit skal komme etter hver oppgave eller til slutt, og om du vil ha klokke. Til slutt får du samlet score" + (WEB ? " og går gjennom svarene mot fasit." : " og kan la Claude vurdere alle svarene på én gang.")],
    ["eye", "Sensorveiledning", "Hver oppgave har kjernepunkter, som teller dobbelt, og vanlige feil. Det samme brukes når Claude, ChatGPT eller Gemini gir poeng."],
    ["spark", "Samlet vurdering", "Etter en økt kan du sende alle svarene til en annen AI i én melding og få poeng på hver oppgave og en samlet score."],
    ["timer", "Prøveeksamen", "Prøveeksamener satt sammen av oppgaver fra flere tidligere sett, med eller uten klokke. Scoren vektes etter hvor mye hver oppgave teller."],
    ["amb", "Kasuser", "Tre måter: Eksamen gir spørsmål om sykdomslære rundt pasienten. Steg for steg går gjennom A, B, C, D og E i fast rekkefølge. Fritt lar deg undersøke og behandle i den rekkefølgen du vil. Når noe skjer med pasienten, starter du en ny vurdering fra A. Spillmodus gir tid og poeng."],
    ["bell", "Påminnelse", WEB ? "Slå på under Innstillinger og velg tidspunkt. Du får et varsel på telefonen de dagene du ikke har øvd, og påminnelsen ligger øverst på Hjem til du har nådd dagens mål." : "Slå på under Innstillinger og velg tidspunkt. Påminnelsen ligger øverst på Hjem til du har nådd dagens mål."],
    ["chat", "Spør Claude", "Still oppfølgingsspørsmål etter et svar, for eksempel om du vil ha en enklere forklaring eller et modellsvar."]].filter(x => !(WEB && x[1] === "Spør Claude")).concat(FEAT.ecg ? [["ecg", "EKG-rytmer", "Gjenkjenn rytmen på en strimmel. Hver gang lages en ny strimmel, så du lærer mønsteret og ikke bildet."]] : []);
  return topbar(backbtn("profback", "Profil"), "Slik bruker du appen", "") + `<div class="group" style="margin-top:18px">${items.map(([i, t, s]) => `<div class="helpitem"><h3>${ic(i)}${t}</h3><p>${s}</p></div>`).join("")}</div>`;
}
function vWelcome() {
  if (WEL.step === 0) {
    const feats = [["list", "Flervalg med forklaring", "Eksamensnære spørsmål. Det du bommer på, kommer igjen."], ["pen", "Fritekst med fasit", "Skriv svaret, se fasit og få poeng fra Claude, ChatGPT eller Gemini."], ["amb", "Kasuser med monitor", FEAT.ecg ? "Pasienter steg for steg, EKG-rytmer og lynrunder på tid." : "Pasienter steg for steg og lynrunder på tid."], ["chart", "Triage av temaene", "Rødt, gult og grønt viser hva du bør lese på."]];
    return `<div class="stripe edge" aria-hidden="true"></div><div class="welcome"><div class="wbrand">${BRAND ? mark("lg") : ""}<div><div class="appname">${esc(BRAND || SUBJECT)}</div>${BRAND ? `<div class="sub">${esc(SUBJECT + (DATA.subtitle ? " · " + DATA.subtitle : ""))}</div>` : ""}</div><p class="wtag">Øv til eksamen kort, ofte og med fokus på det som går igjen.</p></div><div class="group" style="margin-top:18px">${feats.map(([i, t, s]) => `<div class="row">${ic(i)}<span class="main"><span class="t">${t}</span><span class="s">${s}</span></span></div>`).join("")}</div><div class="navbar"><div class="stack" style="width:100%"><button type="button" class="btn primary" data-act="welnext">Kom i gang</button><button type="button" class="btn ghost" data-act="welskip">Hopp over</button></div></div></div>`;
  }
  const p = S.profile || {}, ex = nextExam();
  return `<div class="stripe edge" aria-hidden="true"></div><div class="welcome"><div class="wstep">Steg 2 av 2</div><h1 class="appname" style="margin-top:8px">Hvem øver?</h1><div class="card" style="display:grid;gap:14px;margin-top:18px"><label class="field"><span>Navn</span><input type="text" id="wname" value="${esc(p.name || "")}" placeholder="Fornavn og etternavn" maxlength="40" autocomplete="name"></label><label class="field"><span>Studie eller rolle</span><input type="text" id="wrole" value="${esc(p.role || "Paramedisinstudent")}" maxlength="50"></label><label class="field"><span>Eksamen (valgfritt)</span><input type="text" id="wexname" value="${esc(ex ? ex.name || "" : "")}" placeholder="F.eks. ${esc(SUBJECT)}" maxlength="60"></label><label class="field"><span>Eksamensdato (valgfritt)</span><input type="date" id="wexdate" value="${esc(ex ? ex.date : "")}"></label></div><p class="note">Alt kan endres senere under profilen.</p><div class="navbar"><div class="stack" style="width:100%"><button type="button" class="btn primary" data-act="weldone">Ferdig</button><button type="button" class="btn ghost" data-act="welback">Tilbake</button></div></div></div>`;
}

// ---------- ark ----------
// Når samme ark tegnes på nytt (for eksempel etter et valg), beholdes rulleposisjonen, og arket animeres ikke inn igjen.
function renderSheet() {
  const root = document.getElementById("sheetroot"), old = root.querySelector(".sheet"), same = !!(old && sheet && root.dataset.k === sheet.kind), y = old ? old.scrollTop : 0;
  sheetBody(root, same);
  root.dataset.k = sheet ? sheet.kind : "";
  const nw = root.querySelector(".sheet"); if (nw && same) nw.scrollTop = y;
}
function sheetBody(root, same) {
  if (!sheet) { root.innerHTML = ""; return; }
  const open = (label, body) => `<div class="scrim${same ? " still" : ""}" data-act="sheetclose"></div><div class="sheet${same ? " still" : ""}" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab"></div>${body}</div>`;
  if (sheet.kind === "topic") {
    const t = TOP[sheet.id], qs = MCBYT[sheet.id] || [], tt = tally(qs), exs = EXBYT[sheet.id] || [], tri = topicTriage(sheet.id);
    root.innerHTML = open(t.name, `<div class="hd">${tIcon(t.id, "lg")}<div class="main"><h2>${esc(t.name)}</h2><div class="small muted num">${qs.length} flervalg${exs.length ? " · " + exs.length + " fritekst" : ""}</div></div>${triTag(tri.k)}</div>${tbar(tt)}<div class="small muted num" style="margin:8px 2px 16px">${tt.g} mestret · ${tt.acc === null ? "ikke øvd ennå" : pct(tt.acc) + " riktige svar"}</div>
      <div class="stack"><button type="button" class="btn primary" data-act="topic" data-id="${esc(t.id)}" ${qs.length ? "" : "disabled"}>Øv flervalg</button>${exs.length ? `<button type="button" class="btn" data-act="topictasks" data-id="${esc(t.id)}">Fritekstoppgaver <span class="num">(${exs.length})</span></button>` : ""}<button type="button" class="btn" data-act="les" data-k="${esc(t.id)}">Les svar og forklaringer</button></div>${t.read ? `<p class="note" style="margin-top:14px"><b>Les i pensum:</b> ${esc(t.read)}</p>` : ""}`);
    return;
  }
  if (sheet.kind === "extopic") {
    root.innerHTML = open("Velg tema", `<h2>Velg tema</h2><div class="group" style="margin-top:12px"><button type="button" class="row" data-act="extpick" data-id="">${ic("list")}<span class="main"><span class="t">Alle tema</span><span class="s num">${EX.length} oppgaver</span></span>${EXT ? "" : ic("check", "chev")}</button>${TOPICS.filter(t => EXBYT[t.id]).map(t => `<button type="button" class="row" data-act="extpick" data-id="${esc(t.id)}">${tIcon(t.id, "sm")}<span class="main"><span class="t">${esc(t.name)}</span><span class="s num">${EXBYT[t.id].length} oppgaver</span></span>${EXT === t.id ? ic("check", "chev") : ""}</button>`).join("")}</div>`);
    return;
  }
  if (sheet.kind === "info") {
    const x = INFO[sheet.k] || ["", "", "", ""];
    root.innerHTML = open(x[0], `<h2>${esc(x[0])}</h2><p class="ip">${esc(x[1])}</p><div class="ibox"><div class="il">${ic("spark")}Eksempel</div><p>${esc(x[2])}</p></div><div class="ibox why"><div class="il">${ic("target")}Hvorfor det hjelper</div><p>${esc(x[3])}</p></div><button type="button" class="btn primary" data-act="infoclose" style="margin-top:16px">${sheet.prev ? "Tilbake" : "Lukk"}</button>`);
    return;
  }
  if (sheet.kind === "xsetup") {
    const k = sheet.cfg, mock = k.kind === "mock", g = mock ? MOCKID[k.g] : null; if (mock && !g) { sheet = null; root.innerHTML = ""; return; }
    const pool = mock ? g.size : sessPool(k.t).length, nSel = k.n && k.n < pool ? k.n : 0, n = nSel || pool, ts = TOPICS.filter(t => EXBYT[t.id]);
    const segX = (f, opts, cur, cls) => `<div class="seg${cls ? " " + cls : ""}">${opts.map(([v, l]) => `<button type="button" data-act="xset" data-f="${f}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${esc(l)}</button>`).join("")}</div>`;
    const nOpts = (mock ? [[1, "1"], [5, "5"], [10, "10"]] : [[1, "1"], [5, "5"], [10, "10"], [16, "16"]]).filter(([v]) => v < pool).concat([[0, mock ? "Hele (" + pool + ")" : "Alle"]]);
    const ttl = "Ny økt", hist = mock ? mockHist(g) : [], best = hist.reduce((m, x) => Math.max(m, x.pct), 0);
    let b = `<h2>${esc(ttl)}</h2>`;
    if (MOCKG.length) b += `<div class="xrow"><span class="lb">Type</span>${segX("kind", [["fri", "Øving"], ["mock", "Prøveeksamen"]], mock ? "mock" : "fri")}</div>`;
    if (mock && MOCKG.length > 1) b += `<label class="xrow"><span class="lb">Prøveeksamen</span><select id="xsset" class="sel">${MOCKG.map(x => `<option value="${esc(x.id)}"${x.id === g.id ? " selected" : ""}>${esc(x.label)} · ${x.size < x.ids.length ? x.size + " av " + x.ids.length : x.size} oppgaver</option>`).join("")}</select></label>`;
    b += `<p class="small muted" style="margin:4px 0 6px">${mock ? (g.whole ? "Hele prøveeksamenen i riktig rekkefølge, eller et tilfeldig utvalg av oppgavene." : g.mixed ? "Oppgaver fra flere eksamener, satt sammen til én prøveeksamen av vanlig lengde. Velg færre oppgaver for en kortere økt." : "Oppgavene trekkes fra flere sett, med høyst noen få per tema.") + (hist.length ? " Best så langt: " + best + " % (" + hist.length + (hist.length === 1 ? " gang" : " ganger") + ")." : "") : "Velg hvordan du vil øve. Appen husker valgene til neste gang."}</p>`;
    if (!mock) b += `<label class="xrow"><span class="lb">Tema</span><select id="xstopic" class="sel"><option value="">Alle tema (${EX.length})</option>${ts.map(t => `<option value="${esc(t.id)}"${k.t === t.id ? " selected" : ""}>${esc(tName(t.id))} (${EXBYT[t.id].length})</option>`).join("")}</select></label>`;
    b += `<div class="xrow"><span class="lb">Antall oppgaver</span>${segX("n", nOpts, nSel)}</div>`;
    if (!mock) b += `<div class="xrow"><span class="lb">Rekkefølge</span>${segX("ord", [["rec", "Anbefalt"], ["rnd", "Tilfeldig"]], k.ord)}</div>`;
    b += `<div class="xrow"><span class="lb">Fasit${ibtn("fasit")}</span>${segX("fasit", [["hver", "Etter hver oppgave"], ["slutt", "Til slutt"]], k.fasit)}</div>`;
    b += `<div class="xrow"><span class="lb">Klokke${ibtn("clock")}</span>${segX("clock", [["av", "Av"], ["opp", "Stoppeklokke"], ["per", "Per oppgave"], ["alle", "Hele økten"]], k.clock, "g2")}</div>`;
    if (k.clock === "per" || k.clock === "alle") b += `<div class="xrow"><span class="lb">Minutter per oppgave${k.clock === "alle" ? `<span class="s num">${k.min * n} min til sammen</span>` : ""}</span>${segX("min", [[3, "3"], [5, "5"], [8, "8"], [12, "12"], [20, "20"]], k.min)}</div>`;
    b += `<p class="note xnote">${esc(xExplain(k, n))}</p><button type="button" class="btn primary" data-act="xstart" style="margin-top:12px">Start<small>${esc(cfgSummary(Object.assign({}, k, { n: nSel }), mock, n))}</small></button>`;
    root.innerHTML = open(ttl, b);
    return;
  }
  if (sheet.kind === "ai") {
    const L = aiLinks(sheet.text), long = !/[?&]q=/.test(L.gpt), ttl = sheet.batch ? "Samlet vurdering" : "Send til annen AI";
    const what = sheet.batch ? `${sheet.n} oppgaver med fasit og svarene dine sendes i én melding. Du får poeng på hver oppgave, en samlet score og det du bør øve mer på.` : sheet.blank ? "Oppgaven og fasit sendes med, og du får en forklaring og et eksempelsvar." : "Oppgaven, fasit og svaret ditt sendes med, og du får poeng og tilbakemelding.";
    root.innerHTML = open(ttl, `<h2>${ttl}</h2><p class="small muted" style="margin:6px 0 14px">${esc(what)} ${long ? "Teksten er for lang til å sendes i lenken, så den kopieres. Lim den inn når AI-en åpner." : "Teksten kopieres samtidig, så du kan lime den inn hvis den ikke kommer med av seg selv."}</p><div class="aigrid"><a class="btn primary" href="${esc(L.gpt)}" target="_blank" rel="noopener" data-act="aigo">ChatGPT</a><a class="btn tinted" href="${esc(L.gem)}" target="_blank" rel="noopener" data-act="aigo">Gemini</a><a class="btn tinted" href="${esc(L.cla)}" target="_blank" rel="noopener" data-act="aigo">Claude</a></div><div class="stack" style="margin-top:10px"><button type="button" class="btn" data-act="aicopy">${ic("copy")}Bare kopier teksten</button></div><details class="more" style="margin-top:6px"><summary>Se teksten som sendes</summary><textarea id="copytext" readonly style="min-height:150px">${esc(sheet.text)}</textarea></details>`);
    return;
  }
  if (sheet.kind === "copy") {
    root.innerHTML = open("Kopier tekst", `<h2>Kopier til annen AI</h2><p class="small muted" style="margin:6px 0 12px">Kopieringen ble blokkert her. Trykk «Merk alt», kopier, og lim inn i ChatGPT, Gemini eller en annen AI.</p><textarea id="copytext" readonly style="min-height:180px">${esc(sheet.text)}</textarea><div class="btnrow" style="margin-top:12px"><button type="button" class="btn" data-act="sheetclose">Lukk</button><button type="button" class="btn primary" data-act="copysel" style="min-height:52px">Merk alt</button></div>`);
    return;
  }
  if (sheet.kind === "repmine") {
    const l = repList().slice().reverse();
    // Nettversjonen: status for hver rapport (mottatt, skal rettes, rettet i en oppdatering) hentes fra kontoen.
    const stat = WEB && WEB.reportStatus ? WEB.reportStatus() : null;
    if (WEB && WEB.loadReportStatus && !sheet.loading) { sheet.loading = true; WEB.loadReportStatus().then(() => { if (sheet && sheet.kind === "repmine") renderSheet(); }).catch(() => {}); }
    const pill = r => { const s = stat && stat[r.at]; if (!s) return ""; const m = { ny: ["Mottatt", ""], skal: ["Skal rettes", " acc"], lansert: ["Rettet" + (s.versjon ? " i " + s.versjon : ""), " ok"], avvist: ["Ikke en feil", ""] }[s.status] || ["Mottatt", ""]; return `<span class="tag${m[1]}" style="margin-left:6px">${esc(m[0])}</span>`; };
    const note = r => { const s = stat && stat[r.at]; return s && s.svar ? `<div class="rx" style="color:var(--brand-text)">${esc("Svar fra " + (BRAND || "oss") + ": " + s.svar)}</div>` : ""; };
    root.innerHTML = open("Mine tilbakemeldinger", `<h2>Mine tilbakemeldinger</h2><p class="small muted" style="margin:6px 0 12px">${l.length ? (WEB ? "Alt du sender, samles hos oss og gås gjennom hver uke. Her ser du status for det du har sendt fra denne telefonen." : cloud.db ? "Tilbakemeldingene lagres også på kontoen din, så Claude kan lese dem når du ber om endringer. Du kan også kopiere dem og lime dem inn i chatten." : "Kopier dem og lim dem inn i chatten med Claude når du vil ha dem rettet.") : "Du har ikke sendt noen tilbakemeldinger ennå. Bruk ⋯-knappen øverst i appen."}</p>${l.length ? `<div class="group replist">${l.slice(0, 30).map(r => `<div class="repitem"><div class="rt"><span><span class="tag${r.kind === "app" ? " acc" : ""}">${esc(r.type || "Annet")}</span>${pill(r)}</span><span class="small muted num">${esc(new Date(r.at || 0).toLocaleDateString("nb-NO"))}</span></div>${r.title ? `<div class="rq">${esc(r.title)}</div>` : ""}${r.text ? `<div class="rx">${esc(r.text)}</div>` : ""}${note(r)}</div>`).join("")}</div>${WEB ? `<button type="button" class="btn primary" data-act="sheetclose" style="margin-top:14px">Lukk</button>` : ""}<textarea id="copytext" readonly style="position:absolute;left:-9999px;height:1px">${esc(repText(repList()))}</textarea>${WEB ? "" : `<div class="btnrow" style="margin-top:14px"><button type="button" class="btn" data-act="repclear">Slett lista</button><button type="button" class="btn primary" data-act="repcopy" style="min-height:52px">${ic("copy")}Kopier alle</button></div>`}` : `<button type="button" class="btn primary" data-act="sheetclose" style="margin-top:4px">Lukk</button>`}`);
    return;
  }
  const app = sheet.rk === "app", ttl = app ? "Tilbakemelding" : "Rapporter feil";
  const types = app ? ["Noe virker ikke", "Forslag", "Design og tekst", "Annet"] : sheet.rk === "case" ? ["Feil i fasit", "Kan gi feillæring", "Uklar tekst", "Annet"] : ["Feil fasit", "Uklart spørsmål", "Uklar forklaring", "Skrivefeil", "Annet"];
  if (sheet.sent) { root.innerHTML = open(ttl, `<h2>Takk!</h2><p class="small" style="margin:8px 0 16px">${esc(sheet.sent)}</p><button type="button" class="btn primary" data-act="sheetclose">Lukk</button>`); return; }
  root.innerHTML = open(ttl, `<h2>${app ? "Gi tilbakemelding om appen" : "Rapporter feil"}</h2>${sheet.title ? `<p class="small muted" style="margin:6px 0 0">${esc(sheet.title)}</p>` : ""}${sheet.ctx ? `<p class="small muted" style="margin:2px 0 0">${esc(sheet.ctx)}</p>` : ""}
    <div class="opts2">${types.map(t => `<button type="button" data-act="reptype" data-k="${t}" aria-pressed="${sheet.type === t}">${t}</button>`).join("")}</div>
    <textarea id="reptext" placeholder="${app ? (sheet.type === "Noe virker ikke" ? "Hva gjorde du, og hva skjedde?" : "Hva bør endres eller legges til?") : "Hva er feil? Skriv gjerne hva som er riktig."}">${esc(sheet.text || "")}</textarea>
    <div class="btnrow" style="margin-top:12px"><button type="button" class="btn" data-act="sheetclose">Avbryt</button><button type="button" class="btn primary" data-act="repsend" style="min-height:52px" ${sheet.type ? "" : "disabled"}>Send</button></div>`);
}
async function sendReport() {
  const ta = document.getElementById("reptext"); if (ta) sheet.text = ta.value;
  const q = sheet.rk === "mc" || !sheet.rk ? MCID[sheet.id] : null;
  const rec = { kind: sheet.rk || "mc", id: sheet.id || "", title: String(sheet.title || (q && q.q) || "").slice(0, 300), ctx: String(sheet.ctx || "").slice(0, 300), sel: String(sheet.sel || "").slice(0, 300), type: sheet.type, text: (sheet.text || "").slice(0, 2000), view: sheet.view || view, tab: tabOf(sheet.view || view), at: Date.now(), ver: DATA.built || "" };
  repSave(rec);
  try {
    if (!cloud.db) throw new Error("ingen db");
    await cloud.db.collection("rapporter").add(rec);
    sheet.sent = WEB ? "Takk! Tilbakemeldingen er registrert. Du ser status under «Mine tilbakemeldinger» i ⋯-menyen." : "Tilbakemeldingen er lagret på kontoen din. Be Claude se på tilbakemeldingene, så blir den lest.";
  } catch (e) {
    sheet.sent = WEB ? "Fikk ikke sendt den nå, så den er lagret på telefonen. Send den gjerne på nytt når du har nett." : "Tilbakemeldingen er lagret på denne enheten. Under «Mine tilbakemeldinger» i ⋯-menyen kan du kopiere alle og lime dem inn til Claude.";
  }
  renderSheet();
}
