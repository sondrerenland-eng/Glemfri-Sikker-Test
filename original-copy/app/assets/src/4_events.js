
// ---------- deling til annen AI ----------
// Web Share er blokkert i Claude-appen, så appen åpner ChatGPT, Gemini eller Claude via vanlige lenker og kopierer teksten samtidig.
function shareAI() { syncText(); sheet = { kind: "ai", text: aiPrompt(), blank: !OP.text.trim() }; renderSheet(); }
function setPl(patch) { S.pl = Object.assign({}, S.pl || {}, patch); touch(); render(); }
let pvSaveT = null;
function typing() { const a = document.activeElement; return !!a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT"); }

// ---------- hendelser ----------
document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act],[data-tab]"); if (!el || el.disabled) return;
  const act = el.dataset.act || "tab";
  switch (act) {
    case "tab": stopTimers(); sheet = null; SET = { page: null, edit: null, confirm: null }; if (el.dataset.tab === "eksamen" && view === "eksamen") EXT = null; go(el.dataset.tab); break;
    case "profile": SET = { page: null, edit: null, confirm: null }; go("profil"); break;
    case "profback": if (SET.page && SET.from) { const f = SET.from; SET = { page: null, edit: null, confirm: null }; go(f); } else if (SET.page) { SET = { page: null, edit: null, confirm: null }; render(); scrollTop(); } else go(fromTab); break;
    case "ppage": SET = { page: el.dataset.k, edit: null, confirm: null }; render(); scrollTop(); break;
    case "addexam": SET = { page: "eksamener", edit: "new", confirm: null, from: view === "profil" ? null : view }; go("profil"); break;
    case "pexams": SET = { page: "eksamener", edit: null, confirm: null, from: view === "profil" ? null : view }; go("profil"); break;
    case "plan": SET = { page: "plan", edit: null, confirm: null, from: view === "profil" ? null : view }; go("profil"); break;
    case "plantoggle": S.plan = !S.plan; touch(); render(); break;
    case "plandays": S.planDays = +el.dataset.n; touch(); render(); break;
    // studieplan: egne valg (Auto følger anbefalingen)
    case "plday": { const d = +el.dataset.n, p = PL(), days = p.days.includes(d) ? p.days.filter(x => x !== d) : p.days.concat(d); if (!days.length) { toast("Velg minst én studiedag"); break; } setPl({ days }); break; }
    case "plnew": setPl({ newN: +el.dataset.n }); break;
    case "plex": setPl({ exN: +el.dataset.n }); break;
    case "plrev": setPl({ rev: +el.dataset.n }); break;
    case "plmock": setPl({ mocks: +el.dataset.n }); break;
    case "plord": setPl({ ord: el.dataset.n }); break;
    case "plpri": { const id = el.dataset.id, p = PL(); setPl({ pri: p.pri.includes(id) ? p.pri.filter(x => x !== id) : p.pri.concat(id) }); break; }
    case "plreset": S.pl = null; touch(); render(); toast("Planen følger anbefalingen igjen"); break;
    // av/på-valg og info
    case "ipadtoggle": setIpad(!ipadOn()); render(); toast(ipadOn() ? (window.innerWidth >= 700 ? "iPad-modus er på" : "iPad-modus er på, og vises på skjermer som er brede nok") : "iPad-modus er av"); break;
    case "opt": { const k = el.dataset.k; setOpt(k, !opt(k)); touch(); render(); break; }
    case "info": sheet = { kind: "info", k: el.dataset.k, prev: sheet && sheet.kind !== "info" ? sheet : null }; renderSheet(); break;
    case "infoclose": sheet = sheet && sheet.prev || null; renderSheet(); break;
    case "cbm": S.cbm = !S.cbm; touch(); render(); break;
    case "pick": pickOpt(+el.dataset.i); break;
    case "conf": { const it = R && R.items[R.idx]; if (it && it.pick != null) answer(it.pick, el.dataset.k); break; }
    case "miscon": { const ids = MC.filter(q => S.mc[q.id] && S.mc[q.id].cw).map(q => q.id); if (ids.length) startRound({ type: "ids", ids, label: "Sikker, men feil" }, Math.min(40, ids.length)); break; }
    case "ekgles": stopTimers(); sheet = null; go("ekgles"); break;
    case "ekg": startEkg(); break;
    case "ekgone": startEkg(el.dataset.id); break;
    case "ekgans": ekgAnswer(+el.dataset.i); break;
    case "ekgnext": ekgNext(); break;
    case "ekgquit": { const back = EKG && EKG.from; EKG = null; go(back || fromTab); break; }
    case "ekgback": go(fromTab); break;
    case "avcolor": { const v = id => ((document.getElementById(id) || {}).value || ""); SET.draft = { name: v("pname"), role: v("prole"), kull: v("pkull") }; SET.color = +el.dataset.n; render(); break; }
    case "infosave": {
      const v = id => ((document.getElementById(id) || {}).value || "").trim(), prev = S.profile || {};
      S.profile = Object.assign({ created: Date.now() }, prev, { name: v("pname").slice(0, 40), role: v("prole").slice(0, 50), kull: v("pkull").slice(0, 20), color: SET.color != null ? SET.color : avIndex(prev.color) });
      S.welcomed = true; SET = { page: null, edit: null, confirm: null }; touch(); render(); scrollTop(); toast("Profilen er lagret"); break;
    }
    case "welcome": WEL = { step: 0, auto: false }; go("velkommen"); break;
    case "welnext": WEL.step = 1; render(); scrollTop(); break;
    case "welback": WEL.step = 0; render(); scrollTop(); break;
    case "welskip": S.welcomed = true; touch(); WEL = { step: 0, auto: false }; go("hjem"); break;
    case "weldone": {
      const v = id => ((document.getElementById(id) || {}).value || "").trim();
      const name = v("wname").slice(0, 40), role = v("wrole").slice(0, 50), en = v("wexname").slice(0, 60), ed = v("wexdate");
      S.profile = Object.assign({ color: 0, created: Date.now() }, S.profile || {}, { name, role });
      if (/^\d{4}-\d{2}-\d{2}$/.test(ed)) { const list = (S.exams || []).map(e => Object.assign({}, e)), hit = list.find(e => e.date === ed); if (hit) hit.name = en || hit.name; else list.push({ id: "e" + Date.now().toString(36), name: en, date: ed }); S.exams = list.slice(-12); }
      S.welcomed = true; touch(); WEL = { step: 0, auto: false }; go("hjem"); if (name) toast("Velkommen, " + name.split(/\s+/)[0] + "!"); break;
    }
    case "extopic": sheet = { kind: "extopic" }; renderSheet(); break;
    case "extpick": EXT = el.dataset.id || null; sheet = null; EXLIM = 12; render(); scrollTop(); break;
    case "search": { LES = { t: "alle", q: "", lim: 40 }; go("les"); const s = document.getElementById("lessearch"); if (s) { try { s.focus(); } catch (e) {} } break; }
    case "daily": startDaily(); break;
    case "resume": { const r = loadRound(); if (r) { R = r; animIdx = -1; go("quiz"); } break; }
    case "start": startRound({ type: "sel" }); break;
    case "reds": startRound({ type: "reds" }); break;
    case "due": startRound({ type: "due" }); break;
    case "topic": startRound({ type: "topic", id: el.dataset.id }); break;
    case "theme": startRound({ type: "theme", id: el.dataset.id }); break;
    case "topicsheet": sheet = { kind: "topic", id: el.dataset.id }; renderSheet(); break;
    case "topictasks": { const l = exOrder(EXBYT[el.dataset.id] || []); if (l.length) { stopTimers(); PV = null; OP = null; startTask(l[0].id, { queue: l.map(c => c.id) }); } break; }
    case "redo": startRound({ type: "ids", ids: R.wrong.slice() }, R.wrong.length); break;
    case "again": startRound(R && R.src && !["ids", "daily", "lyn"].includes(R.src.type) ? R.src : { type: "sel" }); break;
    case "toggle": { const id = el.dataset.id; let sel = selected(); sel = sel.includes(id) ? sel.filter(x => x !== id) : sel.concat(id); S.sel = sel.length === TOPICS.length ? null : sel; touch(); render(); break; }
    case "all": S.sel = null; touch(); render(); break;
    case "none": S.sel = []; touch(); render(); break;
    case "focus": S.focus = !S.focus; touch(); render(); break;
    case "size": S.size = +el.dataset.n; touch(); render(); break;
    case "goal": S.goal = +el.dataset.n; touch(); render(); break;
    case "appear": S.theme = el.dataset.k; applyTheme(); touch(); render(); break;
    case "morethemes": allThemes = !allThemes; render(); break;
    case "ans": answer(+el.dataset.i); break;
    case "next": nextQ(); break;
    case "quit": if (R && R.mode === "lyn") { finishLyn(); break; } stopTimers(); if (R && R.n1) { clearRound(); go("result"); } else { R = null; clearRound(); go(fromTab); } break;
    case "lyn": startLyn(el.dataset.k); break;
    case "les": sheet = null; LES = { t: el.dataset.k || "alle", q: "", lim: 40 }; go("les"); break;
    case "lest": LES.t = el.dataset.k; LES.lim = 40; render(); break;
    case "lesmore": LES.lim += 60; { const l = document.getElementById("leslist"); if (l) l.innerHTML = lesList(); } break;
    case "lesback": go(fromTab); break;
    case "exv": EXV = el.dataset.k === "caser" ? "caser" : "oppgaver"; EXLIM = 12; go("eksamen"); break;
    case "exf": EXF = el.dataset.k; EXLIM = 12; render(); break;
    case "exmore": EXLIM += 30; render(); break;
    case "task": if (el.dataset.id) { stopTimers(); if (PV) sessLeave(); OP = null; startTask(el.dataset.id, { queue: queueFor(el.dataset.q || "rec", el.dataset.id) }); } break;
    case "warm": syncText(); startWarm(); break;
    case "warmans": { const it = OP.warm[OP.wi]; if (it.ch === null) { it.ch = +el.dataset.i; recordMc(it.id, !!it.o[it.ch].c); touch(); render(); const fb = document.getElementById("fb"); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: "nearest" }); } break; }
    case "warmnext": if (OP.wi < OP.warm.length - 1) OP.wi++; else OP.step = "svar"; render(); scrollTop(); break;
    case "skipwarm": OP.step = "svar"; render(); scrollTop(); break;
    case "fasit": syncText(); sessNote(); if (OP.inS) { pvTick(); sessKeep(); } OP.step = "sjekk"; OP.err = ""; render(); scrollTop(); break;
    case "editans": OP.step = "svar"; OP.err = ""; render(); { const ta = document.getElementById("svartekst"); if (ta) { try { ta.focus(); } catch (e) {} } } break;
    case "claude": syncText(); sessNote(); if (OP.text.trim().length < 15) { OP.err = "Skriv litt mer først, så Claude har noe å vurdere."; render(); break; } askClaude(); break;
    case "tick": { const i = +el.dataset.i; OP.checked = OP.checked.includes(i) ? OP.checked.filter(x => x !== i) : OP.checked.concat(i); OP.saved = false; render(); break; }
    case "tprev": taskMove(-1); break;
    case "tnext": taskMove(1); break;
    case "taskquit": syncText(); if (OP && OP.step === "sjekk" && !OP.saved && (OP.checked.length || OP.fb)) { const f = saveTask(); toast("Lagret: " + pct(f)); } OP = null; go(fromTab); break;
    // økter: oppsett, navigasjon, levering og gjennomgang
    case "xsetup": {
      const k = el.dataset.k, mock = k === "mock", g = mock ? el.dataset.g || (MOCKG[MOCKG.length - 1] || {}).id : null; if (mock && !MOCKID[g]) break;
      sheet = { kind: "xsetup", cfg: Object.assign(mock ? msCfg() : xsCfg(), { kind: mock ? "mock" : "fri", g, t: mock ? "" : el.dataset.t || "" }) }; renderSheet(); break;
    }
    case "xset": {
      if (!sheet || sheet.kind !== "xsetup") break; const f = el.dataset.f, v = el.dataset.v;
      // Type: bytt mellom øving og prøveeksamen i samme ark, med valgene som ble brukt sist for hver type.
      if (f === "kind") { if ((v === "mock") === (sheet.cfg.kind === "mock") || (v === "mock" && !MOCKG.length)) break; sheet.cfg = v === "mock" ? Object.assign(msCfg(), { kind: "mock", g: (MOCKID[sheet.cfg.g] ? sheet.cfg.g : MOCKG[0].id), t: "" }) : Object.assign(xsCfg(), { kind: "fri", t: "" }); renderSheet(); break; }
      sheet.cfg[f] = f === "n" || f === "min" ? +v : v; renderSheet(); break;
    }
    case "xstart": {
      if (!sheet || sheet.kind !== "xsetup") break; const k = sheet.cfg, keep = { n: k.n, fasit: k.fasit, clock: k.clock, min: k.min };
      if (k.kind === "mock") S.ms = keep; else S.xs = Object.assign(keep, { ord: k.ord });
      touch(); if (PV) sessLeave(); clearPV(); startSession(k); break;
    }
    case "sessnext": if (PV && OP) { pvTick(); sessGo(PV.idx + 1); } break;
    case "sessprev": if (PV && OP) { pvTick(); sessGo(PV.idx - 1); } break;
    case "sessend": if (PV) { pvTick(); sessEnd(); } break;
    case "sessx": {
      if (!PV) break; syncText(); sessKeep(); const kind = PV.kind;
      if (PV.ids.some(id => (PV.ans[id] || "").trim() || PV.res[id] != null)) { sessEnd(); break; }
      stopTimers(); PV = null; OP = null; clearPV(); EXV = "oppgaver"; go("eksamen"); break;
    }
    case "rvgo": if (PV && PV.ids[+el.dataset.i]) startTask(PV.ids[+el.dataset.i], { inS: true }); break;
    case "rvfirst": if (PV) { const id = PV.ids.find(x => (PV.ans[x] || "").trim() && PV.res[x] == null) || PV.ids[0]; startTask(id, { inS: true }); } break;
    case "rvnext": case "rvprev": {
      if (!PV || !OP) break; syncText(); sessKeep(); const i = PV.ids.indexOf(OP.id) + (act === "rvnext" ? 1 : -1);
      if (i < 0) break; if (i >= PV.ids.length) { OP = null; render(); scrollTop(); } else startTask(PV.ids[i], { inS: true }); break;
    }
    case "rvback": if (PV) { syncText(); sessKeep(); OP = null; render(); scrollTop(); } break;
    case "sessfin": { const kind = PV ? PV.kind : "fri"; sessLeave(); EXV = "oppgaver"; go("eksamen"); break; }
    case "sessagain": { if (!PV) break; const cfg = PV.cfg; sessLeave(); clearPV(); startSession(cfg); break; }
    case "sessresume": { const p = loadPV(); if (!p) { render(); break; } PV = p; PV.last = Date.now(); PV.bz = null; if (PV.done) { OP = null; go("prove"); } else { startTask(PV.ids[Math.min(PV.idx, PV.ids.length - 1)], { inS: true }); pvStart(); } break; }
    case "sessdrop": if (Date.now() - dropAt < 3500) { dropAt = 0; clearPV(); render(); toast("Økten er forkastet"); } else { dropAt = Date.now(); toast("Trykk på krysset en gang til for å forkaste økten"); } break;
    case "claudebatch": claudeBatch(); break;
    case "shareai": shareAI(); break;
    case "aigo": { const t = sheet && sheet.text, name = el.textContent.trim(), pre = /[?&]q=/.test(el.getAttribute("href") || ""); if (t) copyText(t).then(ok => { if (ok) toast(pre ? "Sendt til " + name + ", og kopiert" : "Kopiert. Lim inn i " + name + "."); }); setTimeout(() => { if (sheet && sheet.kind === "ai") { sheet = null; renderSheet(); } }, 900); break; }
    // Én AI-knapp ved svaret: teksten bygges på nytt med det siste svaret, kopieres, og lenken åpner AI-en utenfor appen.
    case "aiq": {
      syncText(); sessNote();
      const t = aiText(el.dataset.k); if (!t) { ev.preventDefault(); toast("Skriv et svar først"); break; }
      const href = aiLinks(t)[el.dataset.ai], pre = /[?&]q=/.test(href), name = el.textContent.trim(); el.href = href;
      copyText(t).then(ok => { if (ok) toast(pre ? "Sendt til " + name + ", og kopiert" : "Kopiert. Lim inn i " + name + "."); else if (!pre) { sheet = { kind: "copy", text: t }; renderSheet(); } else toast("Sendt til " + name); });
      break;
    }
    case "batchai": { syncText(); sessNote(); const k = el.dataset.k, n = batchItems(k).length; if (!n) break; sheet = { kind: "ai", text: aiText(k), batch: true, n }; renderSheet(); break; }
    case "sesshide": if (SESS) SESS.hide = true; render(); break;
    case "remtoggle": S.rem = cleanRem(Object.assign({}, S.rem, { on: !(S.rem && S.rem.on) })); remLast = Date.now(); touch(); render(); if (S.rem.on) toast("Påminnelse hver dag kl. " + S.rem.t); if (WEB && WEB.push) WEB.push.sync(S.rem, true); break;
    case "webpush": if (WEB && WEB.push) WEB.push.act(S.rem); break;
    case "remlater": try { localStorage.setItem(KEY + "-remday", dayKey()); } catch (e) {} render(); toast("Skjult resten av dagen"); break;
    case "aicopy": { const t = sheet && sheet.text; if (!t) break; copyText(t).then(ok => { if (ok) { toast("Kopiert. Lim inn i ChatGPT, Gemini eller Claude."); sheet = null; renderSheet(); } else { const d = document.querySelector(".sheet details"); if (d) d.open = true; toast("Merk teksten og kopier den"); } }); break; }
    case "copysel": { const ta = document.getElementById("copytext"); if (ta) { ta.removeAttribute("readonly"); ta.focus(); ta.select(); try { ta.setSelectionRange(0, ta.value.length); } catch (e) {} let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} ta.setAttribute("readonly", ""); if (ok) toast("Kopiert"); } break; }
    case "ask": openChat(el.dataset.kind, el.dataset.id); break;
    case "chatq": sendChat(el.dataset.t); break;
    case "chatsend": { const ta = document.getElementById("chatin"); if (ta) sendChat(ta.value); break; }
    case "chatback": closeChat(); break;
    case "case": startCase(el.dataset.id, el.dataset.lv || null); break;
    case "caserand": caseRandom(); break;
    case "casego": caseGo(); break;
    case "caseans": caseAnswer(+el.dataset.i); break;
    case "caseflip": caseFlip(+el.dataset.i); break;
    case "casesub": caseSubmit(); break;
    case "casetxtshow": caseShowKey(); break;
    case "casetick": caseTick(+el.dataset.i); break;
    case "casetxtdone": caseFinish(caseCur()); break;
    case "casenext": caseNext(); break;
    case "casex": caseX(+el.dataset.i); break;
    case "caset": caseT(+el.dataset.i); break;
    case "casegdone": caseGDone(); break;
    case "casestep": caseStep(); break;
    case "casetab": caseTab(el.dataset.k); break;
    case "casefree": caseFreeDone(); break;
    case "caselv": caseLevel(el.dataset.k); break;
    case "caser": caseR(el.dataset.k); break;
    case "caserok": caseRNext(); break;
    case "casequit": stopTimers(); CS = null; EXV = "caser"; go("eksamen"); break;
    case "cslv": S.cs = Object.assign({}, S.cs || {}, { lv: ["klinisk", "fritt"].includes(el.dataset.k) ? el.dataset.k : "eksamen" }); touch(); render(); break;
    case "csgame": S.cs = Object.assign({}, S.cs || {}, { game: !csCfg().game }); touch(); render(); break;
    case "report": {
      const rk = el.dataset.kind || "mc", cur = reportTarget(), t = rk === "case" || (cur && cur.id === el.dataset.id) ? cur : null, q = rk === "mc" ? MCID[el.dataset.id] : null;
      sheet = Object.assign({ kind: "report", rk, id: el.dataset.id, title: q ? q.q : "", type: null, text: "", view }, t || {}); renderSheet(); break;
    }
    // ⋯-menyen: rapporter feil i det du holder på med, gi tilbakemelding om appen eller se det du har sendt
    case "more": { const r = el.getBoundingClientRect(); MENU = MENU ? null : { y: Math.round(r.bottom + 6), r: Math.max(8, Math.round(window.innerWidth - r.right)) }; renderMenu(); break; }
    case "menuclose": MENU = null; renderMenu(); break;
    case "repopen": {
      const t = el.dataset.k === "item" ? reportTarget() : null; MENU = null; renderMenu();
      sheet = t ? Object.assign({ kind: "report", type: null, text: "", view }, t) : { kind: "report", rk: "app", id: "", title: "", ctx: "Fra: " + (TABS.includes(view) ? view : view + " (" + fromTab + ")"), type: null, text: "", view };
      renderSheet(); break;
    }
    case "repmine": MENU = null; renderMenu(); sheet = { kind: "repmine" }; renderSheet(); break;
    case "webadmin": if (WEB && typeof WEB.openAdmin === "function") WEB.openAdmin(); break;
    case "websurvey": if (WEB && WEB.survey) WEB.survey.open("profil"); break;
    case "weblogout": if (WEB && typeof WEB.logout === "function" && confirm("Logge ut av " + (BRAND || "appen") + "? Fremgangen er lagret på kontoen din.")) WEB.logout(); break;
    case "repcopy": copyText(repText(repList())).then(ok => toast(ok ? (WEB ? "Kopiert." : "Kopiert. Lim inn i chatten med Claude.") : "Kopieringen ble blokkert her")); break;
    case "repclear": if (!sheet || sheet.kind !== "repmine") break; if (!sheet.clr) { sheet.clr = true; toast("Trykk en gang til for å slette lista på denne enheten"); break; } try { localStorage.removeItem(KEY + "-rapporter"); } catch (e) {} sheet = { kind: "repmine" }; renderSheet(); toast("Lista er slettet"); break;
    case "reptype": { const ta = document.getElementById("reptext"); if (ta) sheet.text = ta.value; sheet.type = el.dataset.k; renderSheet(); break; }
    case "repsend": sendReport(); break;
    case "sheetclose": sheet = null; renderSheet(); break;
    case "examedit": SET.edit = el.dataset.id; SET.confirm = null; render(); break;
    case "examcancel": SET.edit = null; render(); break;
    case "examsave": {
      const name = ((document.getElementById("exname") || {}).value || "").trim().slice(0, 60), date = (document.getElementById("exdate") || {}).value || "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast("Velg en dato først"); break; }
      const id = el.dataset.id; let list = (S.exams || []).slice();
      if (id === "new") list.push({ id: "e" + Date.now().toString(36), name, date }); else list = list.map(e => e.id === id ? Object.assign({}, e, { name, date }) : e);
      S.exams = list.slice(-12); SET.edit = null; touch(); render(); toast("Eksamen lagret"); break;
    }
    case "examdel": S.exams = (S.exams || []).filter(e => e.id !== el.dataset.id); SET.edit = null; touch(); render(); break;
    case "reset": {
      const k = el.dataset.k;
      if (SET.confirm === k) { clearTimeout(SET.t); doReset(k); break; }
      SET.confirm = k; render(); clearTimeout(SET.t);
      SET.t = setTimeout(() => { if (SET.confirm === k) { SET.confirm = null; if (view === "innst") render(); } }, 4000); break;
    }
  }
});
document.addEventListener("input", ev => {
  const t = ev.target; if (!t) return;
  if (t.id === "lessearch") { LES.q = t.value; LES.lim = 40; const l = document.getElementById("leslist"); if (l) l.innerHTML = lesList(); }
  else if (t.id === "svartekst" && OP) {
    OP.text = t.value;
    if (OP.inS && PV) { if (t.value.trim()) PV.ans[OP.id] = t.value; else delete PV.ans[OP.id]; clearTimeout(pvSaveT); pvSaveT = setTimeout(savePV, 800); }
    else { setDraft(OP.id, t.value); sessNote(); }
    refreshAiLinks();
  }
  else if (t.id === "casetxt") { const it = caseCur(); if (it) it.txt = t.value; }
  else if (t.id === "chatin") { if (CH) CH.draft = t.value; t.style.height = "auto"; t.style.height = Math.min(140, t.scrollHeight) + "px"; }
});
document.addEventListener("change", ev => {
  const t = ev.target; if (!t) return;
  if (t.id === "xstopic" && sheet && sheet.kind === "xsetup") { sheet.cfg.t = t.value; renderSheet(); return; }
  if (t.id === "xsset" && sheet && sheet.kind === "xsetup" && MOCKID[t.value]) { sheet.cfg.g = t.value; sheet.cfg.n = 0; renderSheet(); return; }
  if (t.id === "cstopic") { S.cs = Object.assign({}, S.cs || {}, { t: t.value }); touch(); render(); return; }
  if (t.id !== "remtime") return;
  if (/^\d{2}:\d{2}$/.test(t.value)) { S.rem = cleanRem(Object.assign({}, S.rem, { t: t.value })); remLast = Date.now(); touch(); render(); toast("Påminnelse hver dag kl. " + S.rem.t); if (WEB && WEB.push) WEB.push.sync(S.rem, false); }
});
document.addEventListener("keydown", ev => {
  if (ev.target && ev.target.id === "chatin" && ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); sendChat(ev.target.value); return; }
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const tag = ev.target && ev.target.tagName; if (tag === "TEXTAREA" || tag === "INPUT") return;
  const k = (ev.key || "").toLowerCase(), onButton = !!(ev.target && ev.target.closest && ev.target.closest("button"));
  if (k === "escape") { if (sheet) { sheet = null; renderSheet(); return; } if (view === "chat") { closeChat(); return; } }
  if (view === "quiz" && R) {
    const it = R.items[R.idx]; if (!it) return;
    if (it.ch === null) {
      const idx = k.length === 1 ? Math.max("1234".indexOf(k), "abcd".indexOf(k)) : -1;
      if (idx >= 0 && idx < it.o.length) { ev.preventDefault(); if (cbmOn()) pickOpt(idx); else answer(idx); }
      else if (cbmOn() && it.pick != null && "sug".includes(k) && k.length === 1) { ev.preventDefault(); answer(it.pick, k); }
    }
    else if ((k === "enter" && !onButton) || k === "arrowright") { ev.preventDefault(); nextQ(); }
  }
  if (view === "case" && CS && CS.phase === "q") {
    const it = caseCur(); if (!it) return;
    if (!it.done && it.y === "valg") { const idx = k.length === 1 ? Math.max("1234".indexOf(k), "abcd".indexOf(k)) : -1; if (idx >= 0 && idx < it.o.length) { ev.preventDefault(); caseAnswer(idx); } }
    else if (it.done && ((k === "enter" && !onButton) || k === "arrowright")) { ev.preventDefault(); caseNext(); }
  }
  if (view === "ekg" && EKG && !EKG.done) {
    const it = EKG.items[EKG.idx]; if (!it) return;
    if (it.ch === null) { const idx = k.length === 1 ? Math.max("1234".indexOf(k), "abcd".indexOf(k)) : -1; if (idx >= 0 && idx < it.o.length) { ev.preventDefault(); ekgAnswer(idx); } }
    else if ((k === "enter" && !onButton) || k === "arrowright") { ev.preventDefault(); ekgNext(); }
  }
});
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (TABS.includes(h) && h !== view && !FULL.includes(view)) { view = h; render(); } });

// ---------- synk mot kontoen ----------
function merge(a, b) {
  if (!b || typeof b !== "object") return a;
  const out = blank(); out.z = Math.max(a.z || 0, b.z || 0);
  const eff = (s, k) => Math.max(s.z || 0, (s.zr && s.zr[k]) || 0);
  for (const k of KINDS) out.zr[k] = Math.max(eff(a, k), eff(b, k));
  const mm = (x, y, cut) => { const o = {}; for (const src of [x || {}, y || {}]) for (const k in src) { const v = src[k]; if (!v || typeof v !== "object" || (v.l || 0) < cut) continue; if (!o[k] || (v.l || 0) > (o[k].l || 0)) o[k] = v; } return o; };
  out.mc = mm(a.mc, b.mc, out.zr.mc); out.ex = mm(a.ex, b.ex, out.zr.ex); out.cases = mm(a.cases, b.cases, out.zr.cases); out.ecg = mm(a.ecg, b.ecg, out.zr.ecg);
  const zDay = out.z ? dayKey(new Date(out.z)) : "";
  for (const src of [a.days || {}, b.days || {}]) for (const d in src) { const v = src[d]; if (!Array.isArray(v) || d < zDay) continue; if (!out.days[d] || v[0] > out.days[d][0]) out.days[d] = v; }
  const codes = new Set(Object.keys(a.mock || {}).concat(Object.keys(b.mock || {})));
  // Et forsøk kan oppdateres når flere svar blir vurdert: samme tidspunkt, nyeste oppdatering vinner.
  for (const c of codes) { const by = {}; for (const e of ((a.mock || {})[c] || []).concat((b.mock || {})[c] || [])) { if (!e || (e.ts || 0) < out.zr.mock) continue; const k = String(e.ts); if (!by[k] || (e.u || 0) > (by[k].u || 0)) by[k] = e; } const l = Object.values(by); if (l.length) out.mock[c] = l.sort((x, y) => (x.ts || 0) - (y.ts || 0)).slice(-10); }
  for (const s of [a, b]) if (eff(s, "lyn") === out.zr.lyn) for (const k in (s.lyn || {})) out.lyn[k] = Math.max(out.lyn[k] || 0, +s.lyn[k] || 0);
  const newer = (b.u || 0) > (a.u || 0) ? b : a;
  out.sel = Array.isArray(newer.sel) ? newer.sel : null; out.size = [10, 20, 30, 40].includes(newer.size) ? newer.size : 20; out.focus = newer.focus !== false;
  out.deck = newer.deck || "alle"; out.goal = [10, 20, 40, 60].includes(newer.goal) ? newer.goal : 20; out.theme = ["auto", "light", "dark"].includes(newer.theme) ? newer.theme : "auto";
  out.cbm = !!newer.cbm; out.plan = newer.plan !== false; out.planDays = [4, 5, 6, 7].includes(newer.planDays) ? newer.planDays : 6; out.rem = cleanRem(newer.rem);
  const obj = x => x && typeof x === "object" && !Array.isArray(x) ? x : null;
  out.pl = obj(newer.pl); out.xs = obj(newer.xs); out.ms = obj(newer.ms); out.cs = obj(newer.cs); out.opt = obj(newer.opt);
  out.exams = Array.isArray(newer.exams) ? newer.exams.filter(e => e && typeof e.date === "string" && e.id).slice(-12) : []; out.examDate = newer.examDate || null;
  const older = newer === b ? a : b;
  out.profile = newer.profile && typeof newer.profile === "object" ? newer.profile : older.profile && typeof older.profile === "object" ? older.profile : null;
  out.welcomed = !!(a.welcomed || b.welcomed);
  out.u = Math.max(a.u || 0, b.u || 0);
  return out;
}
function setSync(st) { cloud.state = st; paintSync(); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function canon(x) { if (Array.isArray(x)) return "[" + x.map(canon).join(",") + "]"; if (x && typeof x === "object") return "{" + Object.keys(x).sort().map(k => JSON.stringify(k) + ":" + canon(x[k])).join(",") + "}"; return JSON.stringify(x === undefined ? null : x); }
function scheduleCloud(delay) { if (!cloud.ref) return; clearTimeout(cloud.timer); cloud.timer = setTimeout(syncCloud, delay === undefined ? 3000 : delay); }
// Les, flett og skriv bare når noe faktisk er nytt (én skriving om gangen per dokument).
async function syncCloud() {
  cloud.timer = null; if (!cloud.ref) return;
  if (cloud.inflight) { cloud.dirty = true; return; }
  cloud.inflight = true; cloud.dirty = false; let retryIn = 0;
  try {
    const snap = await cloud.ref.get();
    const remote = snap && snap.exists ? clone(snap.data()) : null;
    if (remote) { const before = canon(S); S = merge(S, remote); migrate(); if (canon(S) !== before) { saveLocal(); applyTheme(); if (view === "velkommen" && WEL.auto && S.welcomed) go("hjem"); else if (!FULL.includes(view) && !typing()) render(); } }
    if (!remote || canon(clone(S)) !== canon(remote)) await cloud.ref.set(clone(S));
    cloud.fails = 0; if (cloud.state !== "cloud") setSync("cloud");
  } catch (e) {
    const code = e && e.code, known = ["invalid_argument", "resource_exhausted", "quota_exceeded", "revoked", "not_granted", "capability_disabled", "capability_removed", "transform_error"];
    if ((code === "unavailable" || !known.includes(code)) && cloud.fails < 1) { cloud.fails++; retryIn = 1200 + Math.random() * 2000; }
    else if (code === "resource_exhausted" && cloud.fails < 3) { cloud.fails++; retryIn = 30000; }
    else { cloud.ref = null; setSync("local"); }
  } finally { cloud.inflight = false; if (cloud.ref && (retryIn || cloud.dirty)) scheduleCloud(retryIn || 2500); }
}
async function connectCloud(tries) {
  tries = tries || 0; const c = window.claude;
  if (!c || typeof c.use !== "function") { if (tries < 6) setTimeout(() => connectCloud(tries + 1), 800); else { setSync("local"); maybeWelcome(); } return; }
  c.use("sample").then(s => { cloud.sample = s || null; if (cloud.sample && view !== "chat" && view !== "les" && !typing()) render(); }).catch(() => {});
  const giveUp = setTimeout(() => { if (cloud.state === "connecting") setSync("local"); }, 10000);
  try {
    const db = await c.use("db"), user = await c.use("user");
    if (!db || !user || typeof user.id !== "function") throw { code: "not_granted" };
    const uid = await user.id(); if (!uid) throw { code: "no_user" };
    cloud.db = db; cloud.ref = db.doc("data/users/" + uid + "/progress");
    await syncCloud();
  } catch (e) { cloud.ref = null; setSync("local"); } finally { clearTimeout(giveUp); maybeWelcome(); if (WEB && WEB.push) { try { WEB.push.sync(S.rem, false); } catch (e) {} } }
}
// Velkomstskjermen vises én gang for nye brukere, først etter at fremgangen fra kontoen er hentet.
function maybeWelcome() { if (welcomeChecked) return; welcomeChecked = true; if (!S.welcomed && view === "hjem" && !sheet) { WEL = { step: 0, auto: true }; go("velkommen"); } }
document.addEventListener("visibilitychange", () => { if (!cloud.ref) return; if (document.visibilityState === "hidden") { if (cloud.timer) { clearTimeout(cloud.timer); syncCloud(); } } else scheduleCloud(0); });
// Påminnelsen sjekkes hvert halve minutt mens appen er åpen, og når du kommer tilbake til den.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") remCheck(); });

// ---------- intro ----------
// Introen tegnes med CSS fra første bilde. Den tas bort tidligst 1,15 sekunder etter at siden begynte å laste (rundt 1,5 sekunder med uttoning), og med en gang ved omlasting under utvikling.
function hideSplash(now) {
  const sp = document.getElementById("splash"); if (!sp) return;
  const t0 = window.performance && performance.now ? performance.now() : 0, wait = now ? 0 : REDUCE.matches ? Math.max(0, 600 - t0) : Math.max(0, 1150 - t0);
  const out = () => { if (!sp.isConnected) return; sp.classList.add("out"); setTimeout(() => sp.remove(), REDUCE.matches ? 0 : 340); };
  sp.addEventListener("click", out, { once: true });
  setTimeout(out, wait);
}

// ---------- oppstart ----------
function boot(snap) {
  applyTheme();
  if (snap && snap.view) {
    view = snap.view === "innst" ? "profil" : snap.view; R = snap.R || null; OP = snap.OP || null; PV = snap.PV || null; CS = snap.CS || null; LES = snap.LES || LES; EXV = snap.EXV || EXV; EXF = snap.EXF || EXF; fromTab = snap.fromTab || fromTab;
    EXT = snap.EXT && TOP[snap.EXT] ? snap.EXT : null; SET = Object.assign({ page: null, edit: null, confirm: null }, snap.SET || {}); WEL = snap.WEL || WEL; welcomeChecked = true;
    CH = snap.CH && Array.isArray(snap.CH.show) ? Object.assign(snap.CH, { busy: false, abort: null }) : null;
    if (R) { R.items = (R.items || []).filter(it => MCID[it.id]); R.idx = Math.min(R.idx || 0, Math.max(0, R.items.length - 1)); if (R.mode === "lyn") { R = null; if (view === "quiz") view = "hjem"; } }
    if (OP && (!EXID[OP.id] || !Array.isArray(OP.queue))) OP = null;
    if (OP && OP.step === "warm" && !(OP.warm || []).length) OP.step = "svar";
    if (OP && !["svar", "sjekk", "warm"].includes(OP.step)) OP.step = "svar";
    if (OP) OP.busy = false;
    if (CS && (!CASEID[CS.id] || !Array.isArray(CS.items) || !CS.phase || !CS.items.every(it => it && "done" in it))) CS = null;
    if (PV && (!Array.isArray(PV.ids) || !PV.ans || !PV.res)) PV = null;
    if (OP && OP.inS && !PV) OP = null;
    EKG = snap.EKG && Array.isArray(snap.EKG.items) && snap.EKG.items.every(it => RHID[it.r]) ? snap.EKG : null;
    if (CH) { CH.show = CH.show.filter(b => !b.wait); if (CH.msgs && CH.msgs.length && CH.msgs[CH.msgs.length - 1].role === "user") { CH.msgs.pop(); CH.show.pop(); } }
    if (CS && !Array.isArray(CS.plan)) CS = null;   // kasus fra før v9 (uten plan) kan ikke fortsettes
    if (view === "case" && !CS) view = "eksamen";
    if ((view === "quiz" || view === "result") && !R) view = "hjem"; if (view === "oppgave" && !OP) view = "eksamen"; if (view === "prove" && (!PV || (!OP && !PV.done))) view = "eksamen"; if (view === "case" && !CS) view = "eksamen"; if (view === "chat" && !CH) view = fromTab; if (view === "ekg" && !EKG) view = fromTab; if (view === "ekgles" && !FEAT.ecg) view = fromTab;
    if (PV) PV.bz = null;
    if (view === "prove" && PV && !PV.done) { PV.last = Date.now(); pvStart(); }
    if (view === "case" && CS && CS.phase === "q") caseClock();
  } else { const h = location.hash.slice(1); if (TABS.includes(h)) view = h; }
  if (!["oppgaver", "caser"].includes(EXV)) EXV = "oppgaver";
  if (snap && snap.SESS && Array.isArray(snap.SESS.ids)) SESS = snap.SESS;
  render(); hideSplash(!!(snap && snap.view) || !opt("intro")); connectCloud(0);
  setInterval(remCheck, 30000);
}
const hot = window.claude && window.claude.hot;
try { if (hot && typeof hot.snapshot === "function") hot.snapshot(() => JSON.parse(JSON.stringify({ view, R, OP, PV, CS, EKG, LES, EXV, EXF, EXT, WEL, SET: { page: SET.page, edit: SET.edit, from: SET.from }, fromTab, SESS, CH: CH ? Object.assign({}, CH, { abort: null }) : null }))); } catch (e) {}
if (hot && typeof hot.ready === "function") hot.ready(boot); else boot((hot && hot.data) || {});
})();
</script>
</body>
</html>
