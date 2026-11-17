/* Glemfri på nett: innlogging, testtilgang med sluttdato, låst innhold, fremgang, rapporter og adminpanel.
   Kobles til Supabase med adressen og den offentlige nøkkelen i config.js. Spørsmålene ligger i en privat lagringsbøtte
   og hentes først når brukeren er godkjent. Appen (app.js) startes etterpå, med window.DECK, window.GLEMFRI_WEB og en
   liten window.claude-adapter som lagrer fremgang og rapporter i Supabase. */
(function () {
  "use strict";
  const CFG = window.GLEMFRI_CONFIG || {};
  const APP_VER = "__APPVER__", BUILD = "__BUILD__";
  const BUCKET = "innhold", DECK = "deck.json", CACHE = "glemfri-innhold", LS = "glemfri-web";
  const ADMIN_NAME = CFG.adminName || "utvikleren";
  const BRAND = CFG.appName || "Glemfri";
  const app = document.getElementById("app");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAY = 864e5;
  // Kallenavn i stedet for e-post: «kari23» lagres som kari23@<domene> i Supabase. Ingen e-post sendes (Confirm email er av).
  const NICK_DOMAIN = CFG.userDomain || "glemfri.netlify.app";
  function toLogin(v) {
    v = String(v || "").trim().toLowerCase();
    if (v.includes("@")) return /^\S+@\S+\.\S+$/.test(v) ? v : null;
    const n = v.replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a").replace(/\s+/g, "").replace(/[^a-z0-9._-]/g, "");
    return /^[a-z0-9][a-z0-9._-]{2,29}$/.test(n) ? n + "@" + NICK_DOMAIN : null;
  }
  const isNick = e => String(e || "").toLowerCase().endsWith("@" + NICK_DOMAIN);
  const showUser = e => (isNick(e) ? String(e).split("@")[0] : String(e || ""));
  let sb = null, session = null, ST = null, booted = false, recovering = false, lastCheck = 0, installEvt = null, UPGRADED = false;

  // ---------- lokal status (for bruk uten nett) ----------
  function readLocal() { try { return JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { return {}; } }
  function writeLocal(o) { try { localStorage.setItem(LS, JSON.stringify(Object.assign(readLocal(), o))); } catch (e) {} }

  // ---------- utseende for skjermene før appen starter ----------
  function injectCss() {
    const st = document.createElement("style");
    st.textContent = `
body.gate .tabbar{display:none}
.gw{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;justify-content:center;gap:16px;max-width:440px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 28px) 20px calc(env(safe-area-inset-bottom) + 28px)}
.gw .gb{display:flex;align-items:center;gap:14px;margin-bottom:4px}
.gw .gb .nm{font:700 30px/1.05 var(--display);letter-spacing:-.02em;color:var(--ink)}
.gw .gb .sb{margin-top:3px;font:500 15px/1.3 var(--body);color:var(--muted)}
.gw h1{margin:0;font:700 26px/1.15 var(--display);letter-spacing:-.01em;color:var(--ink)}
.gw p{margin:0;font:400 16px/1.45 var(--body);color:var(--ink2)}
.gw .card{display:grid;gap:12px}
.gw .gerr{padding:10px 14px;border-radius:14px;background:var(--bad-bg);color:var(--bad);font:500 15px/1.4 var(--body)}
.gw .gok{padding:10px 14px;border-radius:14px;background:var(--ok-bg);color:var(--ok);font:500 15px/1.4 var(--body)}
.gw .glink{border:0;background:none;padding:6px 0;color:var(--brand-text);font:600 15px/1.3 var(--body);text-align:center}
.gw .gguide{padding:14px 16px;border-radius:18px;background:var(--hivis-soft);color:var(--ink);font:500 14.5px/1.45 var(--body)}
.gw .gguide>b{display:block;margin-bottom:3px;color:var(--hivis-ink);font-size:16px}
.gw .gguide ol{margin:8px 0 0;padding-left:20px}.gw .gguide li{margin:4px 0}
.gw .gwarn{margin:-2px 0 12px;padding:10px 12px;border-radius:12px;background:var(--bad-soft,#fde8e8);color:var(--ink)}.gw .gwarn b{display:block;color:var(--bad,#c0392b)}
.gw .ghint{display:block;margin-top:5px;font:500 13px/1.4 var(--body);color:var(--muted)}
.gw .gtip{padding:12px 14px;border-radius:16px;background:var(--hivis-soft);color:var(--ink);font:500 14.5px/1.45 var(--body)}
.gw .gtip b{display:block;margin-bottom:3px;color:var(--hivis-ink)}
.gw .gsmall{font:400 13.5px/1.45 var(--body);color:var(--muted);text-align:center}
.gw .spinb{display:flex;align-items:center;justify-content:center;gap:10px;color:var(--muted);font:500 15px/1.3 var(--body)}
.gspin{width:22px;height:22px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--brand);animation:gspin .8s linear infinite}
@keyframes gspin{to{transform:rotate(360deg)}}
.wa{position:fixed;inset:0;z-index:80;overflow:auto;background:var(--bg);-webkit-overflow-scrolling:touch}
.wa .wh{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top) + 10px) 16px 10px;background:var(--glass-strong,var(--bg));-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
.wa .wh h2{flex:1;margin:0;font:700 20px/1.2 var(--display);color:var(--ink)}
.wa .wh button{min-height:40px;padding:8px 14px;border:0;border-radius:999px;background:var(--surface2);color:var(--ink);font:600 15px/1 var(--body)}
.wa .wb{max-width:640px;margin:0 auto;padding:6px 16px calc(env(safe-area-inset-bottom) + 40px)}
.wa .wt{display:flex;gap:6px;margin:6px 0 14px;padding:4px;border-radius:999px;background:var(--seg-bg,var(--surface2))}
.wa .wt button{flex:1;min-height:40px;border:0;border-radius:999px;background:none;color:var(--ink2);font:600 15px/1 var(--body)}
.wa .wt button[aria-pressed=true]{background:var(--card-solid,var(--card));color:var(--ink);box-shadow:var(--sh1)}
.wa .wl{display:grid;gap:10px}
.wa .wi{padding:14px 16px;border-radius:20px;background:var(--card);box-shadow:var(--sh1)}
.wa .wi .t{display:flex;align-items:center;justify-content:space-between;gap:10px;font:600 16px/1.3 var(--body);color:var(--ink)}
.wa .wi .s{margin-top:4px;font:400 14px/1.4 var(--body);color:var(--muted);word-break:break-word}
.wa .wi .x{margin-top:8px;font:400 15px/1.45 var(--body);color:var(--ink2);white-space:pre-line;word-break:break-word}
.wa .wi .a{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.wa .wi .a button,.wa .wi .a select{min-height:40px;padding:8px 14px;border:0;border-radius:999px;background:var(--surface2);color:var(--ink);font:600 14.5px/1 var(--body)}
.wa .wi .a button.p{background:var(--brand);color:#fff}
.wa .wi .a button.d{background:var(--bad-bg);color:var(--bad)}
.wa .pill{flex:0 0 auto;padding:4px 10px;border-radius:999px;font:700 12.5px/1.2 var(--body)}
.wa .pill.v{background:var(--hivis-soft);color:var(--hivis-ink)}
.wa .pill.ok{background:var(--ok-bg);color:var(--ok)}
.wa .pill.u{background:var(--surface2);color:var(--muted)}
.wa .pill.ad{background:var(--brand-soft);color:var(--brand-text)}
.wa .wm{margin:4px 2px 12px;font:400 14.5px/1.45 var(--body);color:var(--muted)}
.wa .wbtn{display:block;width:100%;min-height:50px;margin:0 0 12px;border:0;border-radius:999px;background:var(--surface2);color:var(--ink);font:600 16px/1 var(--body)}
.wa .wbtn.p{background:linear-gradient(180deg,var(--brand2),var(--brand));color:#fff}
.ginst{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 86px);z-index:70;display:flex;gap:10px;align-items:flex-start;max-width:520px;margin:0 auto;padding:14px 14px 14px 16px;border-radius:20px;background:var(--card-solid,var(--card));box-shadow:var(--sh2,var(--sh1));color:var(--ink);font:500 14.5px/1.45 var(--body)}
.ginst .gx{flex:0 0 auto;width:32px;height:32px;border:0;border-radius:50%;background:var(--surface2);color:var(--ink);font:600 18px/1 var(--body)}
.ginst .gi{flex:1}
.ginst .gi b{display:block;margin-bottom:2px;font:700 15px/1.3 var(--body)}
.ginst .gi button{margin-top:8px;min-height:38px;padding:8px 14px;border:0;border-radius:999px;background:var(--brand);color:#fff;font:600 14.5px/1 var(--body)}
body:has(#sheetroot > *) .ginst,body:has(#menuroot > *) .ginst,body:has(#wadmin) .ginst,body:has(#wsurvey) .ginst{visibility:hidden}
.ginst .gbtns{display:flex;flex-wrap:wrap;gap:8px}.ginst .gi button.sec{background:var(--surface2);color:var(--ink)}
.ginst .gul{margin:4px 0 0;padding-left:18px}.ginst .gul li{margin:2px 0}.ginst p{margin:6px 0 0}
.wa .werr{margin:0 0 12px;padding:10px 14px;border-radius:14px;background:var(--bad-bg);color:var(--bad);font:500 15px/1.4 var(--body)}
.wa .wok{margin:0 0 12px;padding:10px 14px;border-radius:14px;background:var(--ok-bg);color:var(--ok);font:500 15px/1.4 var(--body)}
.wa .wspin{display:flex;gap:10px;align-items:center;justify-content:center;padding:30px;color:var(--muted)}
.wa .wt{flex-wrap:wrap;border-radius:22px}.wa .wt button{flex:1 1 auto;padding:0 12px;white-space:nowrap}
.wa .wt2{margin-top:0}
.wa .wlink{margin-top:8px;padding:0;border:0;background:none;color:var(--brand-text);font:600 14.5px/1.3 var(--body)}
.wa .wpre{padding:10px 12px;border-radius:12px;background:var(--surface2)}
.wa .pill.d{background:var(--bad-bg);color:var(--bad)}
.wa .wgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px}
.wa .wgrid div{padding:12px 14px;border-radius:18px;background:var(--card);box-shadow:var(--sh1)}
.wa .wgrid b{display:block;font:700 22px/1.15 var(--round);color:var(--ink)}.wa .wgrid span{font:500 13px/1.3 var(--body);color:var(--muted)}
.wa .wh3{margin:18px 2px 8px;font:700 16px/1.3 var(--body);color:var(--ink)}
.wa .wtab{padding:6px 14px;border-radius:18px;background:var(--card);box-shadow:var(--sh1)}
.wa .wrow{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) auto;gap:10px;align-items:center;padding:7px 0;font:500 14px/1.3 var(--body);color:var(--ink2)}
.wa .wrow+.wrow{box-shadow:0 -.5px 0 var(--line)}.wa .wrow .num{text-align:right;color:var(--muted);white-space:nowrap}
.wa .wrow:not(:has(.wbar)){grid-template-columns:minmax(0,1fr) auto}
.wa .wbar{display:block;height:8px;border-radius:999px;background:var(--surface2);overflow:hidden}.wa .wbar i{display:block;height:100%;border-radius:999px;background:var(--brand)}
.wa .wfile{position:relative;display:flex;align-items:center;justify-content:center;margin-top:12px;cursor:pointer}.wa .wfile input{position:absolute;width:1px;height:1px;opacity:0}
.wa .wsq{margin:0 0 14px;padding:16px;border-radius:20px;background:var(--card);box-shadow:var(--sh1)}
.wa .wsq h3{margin:0 0 10px;font:650 16.5px/1.35 var(--body);color:var(--ink)}
.wa .wsc{display:grid;gap:5px}.wa .wsc button{min-height:42px;padding:0;border:0;border-radius:12px;background:var(--surface2);color:var(--ink);font:600 15px/1 var(--body)}
.wa .wsc button[aria-pressed=true],.wa .wch button[aria-pressed=true]{background:var(--brand);color:#fff}
.wa .wsc6{grid-template-columns:1.9fr repeat(5,minmax(0,1fr))}.wa .wsc6 button:first-child{font-size:13px}
.wa .wscl{display:flex;justify-content:space-between;margin-top:5px;font:500 12.5px/1.2 var(--body);color:var(--muted)}
.wa .wch{display:grid;gap:6px}.wa .wch button{min-height:44px;padding:8px 14px;border:0;border-radius:14px;background:var(--surface2);color:var(--ink);font:600 15px/1.2 var(--body);text-align:left}
.wa .wdel{margin:0 0 10px}.wa .wdel>span{display:block;margin:0 0 5px;font:600 14.5px/1.3 var(--body);color:var(--ink2)}
.wa .wsq .wq2{margin-top:20px}.wa .wlab{display:block;margin:16px 0 0;font:600 15px/1.3 var(--body);color:var(--ink)}.wa .wlab span{font-weight:500;color:var(--muted)}.wa .wsec{margin:22px 6px 8px;font:700 12.5px/1.2 var(--body);letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}
.wa .wch2{grid-template-columns:repeat(2,minmax(0,1fr))}.wa .wch2 button{min-height:48px;font-size:14.5px}.wa .wch2 button:last-child{grid-column:1/-1}
.wa .wkom{margin-top:10px;padding:4px 0;border:0;background:none;color:var(--brand-text);font:600 14.5px/1.3 var(--body)}
.wa .wta{display:block;width:100%;margin-top:10px;padding:10px 12px;border:0;border-radius:14px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);font:400 16px/1.4 var(--body);color:var(--ink);resize:vertical}
.wa .wta:focus{outline:none;box-shadow:0 0 0 3px var(--brand-soft),inset 0 0 0 1.5px var(--brand-text)}
`;
    document.head.appendChild(st);
  }
  function markSvg() { return `<span class="mark lg" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4.5 7c1.1 5.5 2.5 8.5 4.5 9V8c1.6 3.6 3 4.8 5 5V8.5c1.8 1.5 3.6 2 5.5 2" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19.5" cy="10.5" r="1.9" fill="#ffd21f"/></svg></span>`; }
  function brandHead() { return `<div class="gb">${markSvg()}<div><div class="nm">${esc(BRAND)}</div><div class="sb">${esc(CFG.subtitle || "Øv kort. Husk lenge.")}</div></div></div>`; }
  function show(html) {
    document.body.classList.add("gate");
    const sp = document.getElementById("splash"); if (sp) sp.remove();
    app.innerHTML = `<div class="stripe edge" aria-hidden="true"></div><div class="gw">${html}</div>`;
    window.scrollTo(0, 0);
  }

  // ---------- installering på hjemskjermen ----------
  const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; });
  function installTip() {
    if (standalone()) return "";
    if (isIos()) return `<div class="gtip"><b>Få ${esc(BRAND)} som app</b>Åpne siden i Safari, trykk Del-knappen og velg «Legg til på Hjem-skjerm». Da får du eget ikon og fullskjerm.</div>`;
    return `<div class="gtip"><b>Få ${esc(BRAND)} som app</b>I Chrome: trykk menyen ⋮ og velg «Installer app» eller «Legg til på startskjermen».</div>`;
  }
  // Første skjerm på mobil: legg appen på Hjem-skjermen før du lager bruker (iPhone holder Safari og appen hver for seg).
  const inApp = () => /FBAN|FBAV|Instagram|Snapchat|Line\/|MicroMessenger|LinkedInApp|TikTok/i.test(navigator.userAgent || "");
  function installGuide() {
    const ios = isIos(), android = /android/i.test(navigator.userAgent || "");
    if (!ios && !android) return "";
    const steg = ios ? `<ol><li>Åpne lenken i <b>Safari</b>.</li><li>Trykk <b>Del</b>-knappen. I nyere Safari ligger den under <b>⋯</b> eller <b>≡</b> ved adressefeltet.</li><li>Velg <b>Legg til på Hjem-skjerm</b>, la «Åpne som nettapp» være på, og trykk <b>Legg til</b>.</li><li>Åpne <b>${esc(BRAND)}</b> fra Hjem-skjermen og lag bruker der.</li></ol>`
      : `<ol><li>Åpne lenken i <b>Chrome</b>.</li><li>Trykk menyen <b>⋮</b> og velg <b>Installer app</b> eller <b>Legg til på startsiden</b>.</li><li>Åpne <b>${esc(BRAND)}</b> fra startskjermen og lag bruker der.</li></ol>`;
    return `<div class="gguide">${inApp() ? `<div class="gwarn"><b>Åpne i ${ios ? "Safari" : "Chrome"} først</b>Du har åpnet lenken inne i en annen app. Trykk ⋯ eller ↗ og velg «Åpne i ${ios ? "Safari" : "nettleser"}».</div>` : ""}<b>Først: legg ${esc(BRAND)} på Hjem-skjermen</b>Da åpnes den som en vanlig app, virker uten nett og kan minne deg på å øve.${steg}</div>`;
  }
  function installBanner() {
    if (standalone() || readLocal().noInstall) return;
    const native = !isIos() && installEvt;
    showCard({ title: "Legg " + BRAND + " på hjemskjermen", html: isIos() ? "Trykk Del-knappen i Safari og velg «Legg til på Hjem-skjerm»." : native ? "Da åpnes den som en vanlig app." : "Åpne nettlesermenyen og velg «Installer app» eller «Legg til på startskjermen».",
      buttons: native ? [{ label: "Installer", onClick: async () => { installEvt.prompt(); try { await installEvt.userChoice; } catch (x) {} installEvt = null; } }] : [],
      onClose: () => writeLocal({ noInstall: true }) });
  }

  // ---------- feilmeldinger fra Supabase på norsk ----------
  function errText(e) {
    const m = String((e && (e.message || e.error_description || e.msg)) || e || "");
    if (/invalid login credentials/i.test(m)) return "Feil e-post eller passord.";
    if (/already registered|already been registered|user already exists/i.test(m)) return "Det finnes allerede en bruker med denne e-posten. Logg inn i stedet.";
    if (/password should be at least|weak password|password is too short/i.test(m)) return "Passordet må ha minst 8 tegn.";
    if (/unable to validate email|invalid email|email address .* is invalid/i.test(m)) return "Skriv en gyldig e-postadresse.";
    if (/email not confirmed/i.test(m)) return "E-posten er ikke bekreftet ennå. Sjekk innboksen din.";
    if (/rate limit|too many|security purposes/i.test(m)) return "For mange forsøk. Vent litt og prøv igjen.";
    if (/signups not allowed|signup is disabled/i.test(m)) return "Registrering er stengt akkurat nå.";
    if (/failed to fetch|network|load failed|fetch/i.test(m)) return "Fikk ikke kontakt. Sjekk at du er på nett og prøv igjen.";
    return "Noe gikk galt" + (m ? ": " + m : ".");
  }

  // ---------- skjermene ----------
  function screenNotConfigured() {
    show(`${brandHead()}<div class="card"><h1>Ikke koblet til ennå</h1><p>Appen mangler adressen til databasen. Fyll inn <b>config.js</b> og last opp på nytt.</p></div>`);
  }
  function screenForgot() {
    show(`${brandHead()}<div class="card"><h1>Glemt passordet?</h1><p>Si fra til den som inviterte deg. Da sletter vi den gamle brukeren din, og du lager en ny med samme kallenavn. Fremgangen starter da på nytt.</p><button type="button" class="glink" data-g="mode" data-k="inn">Tilbake til innlogging</button></div>`);
  }
  function screenLogin(mode, msg, err) {
    mode = mode || "inn";
    if (mode === "glemt") return screenForgot();
    const reg = mode === "ny", forgot = mode === "glemt";
    const title = reg ? "Lag bruker" : forgot ? "Glemt passord" : "Logg inn";
    show(`${brandHead()}${standalone() ? "" : installGuide()}
      <div class="card">
        ${reg || forgot ? "" : `<div class="seg" role="group" aria-label="Velg"><button type="button" data-g="mode" data-k="inn" aria-pressed="true">Logg inn</button><button type="button" data-g="mode" data-k="ny" aria-pressed="false">Lag bruker</button></div>`}
        ${reg ? `<div class="seg" role="group" aria-label="Velg"><button type="button" data-g="mode" data-k="inn" aria-pressed="false">Logg inn</button><button type="button" data-g="mode" data-k="ny" aria-pressed="true">Lag bruker</button></div>` : ""}
        ${reg || forgot ? `<h1>${title}</h1>` : ""}
        ${reg ? `<p>Du trenger ikke e-post. Velg et kallenavn og et enkelt passord, så godkjenner vi deg. Under testen ser vi hvor mye du øver, hvilke deler av appen du bruker og det du rapporterer, men ikke hva du svarer.</p>` : forgot ? `<p>Skriv e-posten din, så sender vi en lenke der du kan velge nytt passord.</p>` : ""}
        ${err ? `<div class="gerr" role="alert">${esc(err)}</div>` : ""}${msg ? `<div class="gok" role="status">${esc(msg)}</div>` : ""}
        <form id="gform" class="card" style="padding:0;background:none;box-shadow:none;gap:12px" novalidate>
          ${reg ? `<label class="field"><span>Navn</span><input id="gnavn" autocomplete="name" required maxlength="60"><small class="ghint">Så vi vet hvem du er. Fornavn holder.</small></label>` : ""}
          <label class="field"><span>${reg ? "Kallenavn" : "Kallenavn eller e-post"}</span><input id="gepost" type="text" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required maxlength="80">${reg ? `<small class="ghint">Du logger inn med dette. For eksempel kari23. Du trenger ikke e-post.</small>` : ""}</label>
          ${forgot ? "" : `<label class="field"><span>Passord</span><input id="gpass" type="password" autocomplete="${reg ? "new-password" : "current-password"}" required minlength="8">${reg ? `<small class="ghint">Lag et enkelt passord bare for denne appen, for eksempel glemfri123. Ikke bruk et passord du bruker andre steder. Minst 8 tegn.</small>` : ""}</label>`}
          <button type="submit" class="btn primary" id="gsub">${reg ? "Lag bruker" : forgot ? "Send lenke" : "Logg inn"}</button>
        </form>
        ${reg || forgot ? `<button type="button" class="glink" data-g="mode" data-k="inn">Tilbake til innlogging</button>` : `<button type="button" class="glink" data-g="mode" data-k="glemt">Glemt passordet?</button>`}
      </div>
      ${reg || standalone() ? "" : installTip()}
      <p class="gsmall">${esc(BRAND)} er under testing. Spørsmålene er laget for øving og kan inneholde feil – rapporter dem gjerne i appen.</p>`);
    const f = document.getElementById("gform");
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const raw = document.getElementById("gepost").value.trim(), epost = toLogin(raw) || "", pass = forgot ? "" : document.getElementById("gpass").value;
      const navn = reg ? document.getElementById("gnavn").value.trim() : "";
      if (reg && !navn) return screenLogin(mode, "", "Skriv navnet ditt.");
      if (!epost) return screenLogin(mode, "", raw.includes("@") ? "Skriv en gyldig e-postadresse, eller bruk et kallenavn." : "Kallenavnet må ha 3–30 tegn: bokstaver, tall, punktum, bindestrek eller understrek.");
      if (!forgot && pass.length < 8) return screenLogin(mode, "", "Passordet må ha minst 8 tegn.");
      const btn = document.getElementById("gsub"); btn.disabled = true; btn.textContent = "Vent litt …";
      try {
        if (forgot) {
          const { error } = await sb.auth.resetPasswordForEmail(epost, { redirectTo: location.origin + location.pathname });
          if (error) throw error;
          return screenLogin("inn", "Hvis e-posten finnes, får du en lenke om litt. Sjekk også søppelpost.");
        }
        if (reg) {
          const { data, error } = await sb.auth.signUp({ email: epost, password: pass, options: { data: { navn } } });
          if (error) throw error;
          if (!data.session) {
            // Krever e-postbekreftelse (innstillingen «Confirm email» er på).
            return screenLogin("inn", "Brukeren er laget. Bekreft e-posten via lenken vi sendte, og logg så inn.");
          }
          session = data.session;
        } else {
          const { data, error } = await sb.auth.signInWithPassword({ email: epost, password: pass });
          if (error) throw error;
          session = data.session;
        }
        await enter();
      } catch (x) {
        const m = String((x && x.message) || "");
        if (reg && /already|registered|exists/i.test(m)) return screenLogin(mode, "", isNick(epost) ? "Kallenavnet er tatt. Velg et annet." : "Det finnes allerede en bruker med denne e-posten. Logg inn i stedet.");
        if (!reg && /invalid login|credentials/i.test(m)) return screenLogin(mode, "", "Feil kallenavn eller passord.");
        screenLogin(mode, "", errText(x));
      }
    });
  }
  function screenWaiting(st, note) {
    show(`${brandHead()}<div class="card"><h1>Venter på godkjenning</h1><p>Takk${st.navn ? ", " + esc(st.navn.split(" ")[0]) : ""}! Vi må godkjenne deg før du kan begynne. Du får beskjed når testen starter.</p>${note ? `<div class="gok" role="status">${esc(note)}</div>` : ""}<button type="button" class="btn primary" data-g="recheck">Sjekk igjen</button><button type="button" class="btn" data-g="logout">Logg ut</button></div>${installTip()}<p class="gsmall">Logget inn som ${esc(st.epost)}</p>`);
  }
  function screenExpired(st) {
    show(`${brandHead()}<div class="card"><h1>Testperioden er over</h1><p>Takk for at du testet ${esc(BRAND)}${st.navn ? ", " + esc(st.navn.split(" ")[0]) : ""}! Tilgangen din gikk ut ${esc(fmtDate(st.utloper))}. Ta kontakt med oss hvis du vil fortsette.</p><button type="button" class="btn" data-g="recheck">Sjekk igjen</button><button type="button" class="btn" data-g="logout">Logg ut</button></div><p class="gsmall">Logget inn som ${esc(st.epost)}</p>`);
  }
  function screenLoading(text) { show(`${brandHead()}<div class="spinb" role="status"><span class="gspin"></span>${esc(text || "Henter spørsmålene …")}</div>`); }
  function screenError(text, canRetry) {
    show(`${brandHead()}<div class="card"><h1>Det gikk ikke</h1><p>${esc(text)}</p>${canRetry !== false ? `<button type="button" class="btn primary" data-g="recheck">Prøv igjen</button>` : ""}<button type="button" class="btn" data-g="logout">Logg ut</button></div>`);
  }
  function screenRecovery(err) {
    recovering = true;
    show(`${brandHead()}<div class="card"><h1>Velg nytt passord</h1>${err ? `<div class="gerr" role="alert">${esc(err)}</div>` : ""}<form id="grec" class="card" style="padding:0;background:none;box-shadow:none;gap:12px" novalidate><label class="field"><span>Nytt passord</span><input id="gnew" type="password" autocomplete="new-password" minlength="8" required></label><button type="submit" class="btn primary">Lagre passord</button></form></div>`);
    document.getElementById("grec").addEventListener("submit", async e => {
      e.preventDefault();
      const p = document.getElementById("gnew").value; if (p.length < 8) return screenRecovery("Passordet må ha minst 8 tegn.");
      try { const { error } = await sb.auth.updateUser({ password: p }); if (error) throw error; recovering = false; history.replaceState(null, "", location.pathname); await enter(); }
      catch (x) { screenRecovery(errText(x)); }
    });
  }
  function fmtDate(iso) { try { return new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long" }); } catch (e) { return String(iso || ""); } }
  function fmtDateTime(iso) { try { const d = new Date(iso); return d.toLocaleDateString("nb-NO", { day: "numeric", month: "short" }) + " kl. " + d.toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }

  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-g]"); if (!b || !app.contains(b)) return;
    const g = b.dataset.g;
    if (g === "mode") { e.preventDefault(); screenLogin(b.dataset.k); }
    else if (g === "recheck") { screenLoading("Sjekker …"); await enter(); }
    else if (g === "logout") logout();
  });

  // ---------- status, innhold og oppstart ----------
  async function loadStatus() {
    const uid = session.user.id;
    const [r1, r2] = await Promise.all([
      sb.from("testere").select("navn, epost, utloper, godkjent, opprettet").eq("id", uid).maybeSingle(),
      sb.rpc("er_admin")
    ]);
    if (r1.error) throw r1.error;
    if (r2.error) throw r2.error;
    const row = r1.data || {};
    return { uid, navn: row.navn || (session.user.user_metadata && session.user.user_metadata.navn) || "", epost: row.epost || session.user.email || "", utloper: row.utloper || null, godkjent: row.godkjent || null, opprettet: row.opprettet || null, admin: r2.data === true };
  }
  const active = st => st.admin || (st.utloper && new Date(st.utloper).getTime() > Date.now());

  async function cachedDeck() {
    if (!("caches" in window)) return null;
    try { const c = await caches.open(CACHE), hit = await c.match(DECK); return hit ? await hit.json() : null; } catch (e) { return null; }
  }
  async function clearDeck() { try { if ("caches" in window) await caches.delete(CACHE); } catch (e) {} writeLocal({ deckVer: null }); }
  async function deckMeta() {
    const { data, error } = await sb.storage.from(BUCKET).list("", { search: DECK, limit: 10 });
    if (error) throw error;
    return (data || []).find(f => f.name === DECK) || null;
  }
  async function getDeck(online) {
    const loc = readLocal();
    let meta = null, metaOk = false;
    if (online) { try { meta = await deckMeta(); metaOk = true; } catch (e) {} }
    const ver = meta ? String(meta.updated_at || meta.created_at || meta.id || "") : null;
    const cached = await cachedDeck();
    if (cached && (!metaOk || (ver && loc.deckVer === ver))) return cached;
    if (metaOk && !meta) { if (cached) return cached; throw { code: "nodeck" }; }
    if (!online && cached) return cached;
    screenLoading();
    const { data, error } = await sb.storage.from(BUCKET).download(DECK);
    if (error) { if (cached) return cached; throw error; }
    const txt = await data.text(); const deck = JSON.parse(txt);
    if (!deck || !Array.isArray(deck.mc) || !Array.isArray(deck.ex)) throw { message: "Innholdsfilen er ugyldig." };
    try { if ("caches" in window) { const c = await caches.open(CACHE); await c.put(DECK, new Response(txt, { headers: { "Content-Type": "application/json" } })); } } catch (e) {}
    if (loc.deckVer && ver && loc.deckVer !== ver) UPGRADED = true;
    writeLocal({ deckVer: ver });
    return deck;
  }

  async function enter() {
    if (recovering) return screenRecovery();
    if (!session) { const { data } = await sb.auth.getSession(); session = data.session; }
    if (!session) return screenLogin();
    let st = null, online = true;
    try { st = await loadStatus(); writeLocal({ st: Object.assign({}, st, { at: Date.now() }) }); }
    catch (e) {
      online = false;
      const loc = readLocal().st;
      if (loc && loc.uid === session.user.id) st = loc;
      else return screenError(errText(e));
    }
    ST = st; lastCheck = Date.now();
    if (!active(st)) {
      if (st.utloper) { await clearDeck(); return screenExpired(st); }
      return screenWaiting(st);
    }
    let deck = null;
    try { deck = await getDeck(online); }
    catch (e) {
      if (e && e.code === "nodeck") {
        if (st.admin) { boot(null, st); return openAdmin("innhold"); }
        return screenError("Spørsmålene er ikke lastet opp ennå. Prøv igjen senere.");
      }
      return screenError(online ? "Fikk ikke hentet spørsmålene. " + errText(e) : "Du er ikke på nett, og spørsmålene er ikke lagret på denne telefonen ennå.");
    }
    boot(deck, st);
  }

  // Adapter for appens skylagring: fremgang i tabellen fremgang, rapporter i tabellen rapporter. Claude-funksjonene finnes ikke her.
  function shim(st) {
    const uid = st.uid;
    const wrap = e => { const m = String((e && (e.code || e.message)) || ""); const x = new Error((e && e.message) || "feil"); x.code = /42501|permission|policy|row-level/i.test(m) ? "revoked" : /jwt|token|401/i.test(m) ? "session_expired" : "unavailable"; return x; };
    const db = {
      doc(path) {
        return {
          async get() { const { data, error } = await sb.from("fremgang").select("data").eq("user_id", uid).maybeSingle(); if (error) throw wrap(error); return { exists: !!data, data: () => (data ? data.data : undefined) }; },
          async set(obj) { const { error } = await sb.from("fremgang").upsert({ user_id: uid, data: obj, oppdatert: new Date().toISOString() }); if (error) throw wrap(error); }
        };
      },
      collection(name) {
        return {
          async add(rec) {
            if (name !== "rapporter") throw wrap({ message: "ukjent samling" });
            // Hvor var feilen: element, visning, valgt svar, versjon og enhet, pluss et øyeblikksbilde av spørsmålet slik det sto.
            const kontekst = Object.assign({}, rec, { enhet: device(), app: APP_VER, innhold: deckVersion(), skjerm: LOG.cur || rec.view || "", element: snapshot(rec.kind, rec.id) });
            const { error } = await sb.from("rapporter").insert({ type: String(rec.type || ""), tekst: String(rec.text || "").slice(0, 2000), kontekst });
            if (error) throw wrap(error);
            return { id: "" };
          }
        };
      }
    };
    const user = { id: async () => uid, me: async () => ({ id: uid, name: st.navn || "" }), isOwner: () => !!st.admin, canEdit: () => false, can: () => null, profiles: async () => ({}) };
    return { use: async n => (n === "db" ? db : n === "user" ? user : null) };
  }

  function boot(deck, st) {
    if (booted) return;
    if (!deck) { show(`${brandHead()}<div class="card"><h1>Last opp spørsmålene</h1><p>Det ligger ikke noe innhold i databasen ennå. Last opp deck.json i adminpanelet.</p><button type="button" class="btn primary" id="gopenadm">Åpne adminpanelet</button><button type="button" class="btn" data-g="logout">Logg ut</button></div>`); document.getElementById("gopenadm").onclick = () => openAdmin("innhold"); return; }
    booted = true;
    window.DECK = deck;
    window.GLEMFRI_WEB = { email: showUser(st.epost), navn: st.navn, admin: !!st.admin, adminName: ADMIN_NAME, logout, openAdmin,
      adminSummary: () => ADMSUM, reportStatus: () => RSTAT, loadReportStatus, onView,
      survey: { row: surveyRow, open: k => openSurvey(k || "profil") },
      push: { row: pushRow, act: pushAct, sync: pushSync } };
    window.claude = shim(st);
    document.body.classList.remove("gate");
    app.innerHTML = "";
    const s = document.createElement("script"); s.src = "app.js?v=" + APP_VER;
    s.onerror = () => { booted = false; screenError("Fikk ikke lastet appen. Sjekk nettet og prøv igjen."); };
    s.onload = () => { afterBoot(st, UPGRADED).catch(() => {}); };
    document.body.appendChild(s);
  }

  // Ny versjon på nettsiden? Telefoner holder ofte appen åpen i dagevis, så vi sjekker når den kommer fram igjen
  // (høyst hvert tiende minutt) og når en ny service worker tar over. Fremgangen er lagret, så det er trygt å laste på nytt.
  let lastUpd = Date.now(), updShown = false;
  async function checkUpdate(force) {
    if (updShown || !booted || (!force && Date.now() - lastUpd < 10 * 60e3)) return;
    lastUpd = Date.now();
    try {
      const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
      const j = await r.json();
      if (!j.build || j.build === BUILD || /^__/.test(BUILD)) return;
      updShown = true;
      showCard({ title: "Ny versjon av " + BRAND, html: "Trykk Oppdater for å ta den i bruk. Fremgangen din er lagret.", buttons: [{ label: "Oppdater", onClick: () => { location.reload(); } }] });
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(false); });
  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => checkUpdate(true));

  // Sjekk tilgangen igjen når appen kommer fram igjen (høyst hvert tiende minutt), så en utløpt testperiode stenger appen.
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible" || !booted || !ST || ST.admin || Date.now() - lastCheck < 10 * 60e3) return;
    lastCheck = Date.now();
    try { const st = await loadStatus(); ST = st; writeLocal({ st: Object.assign({}, st, { at: Date.now() }) }); if (!active(st)) { await clearDeck(); location.reload(); } } catch (e) {}
  });

  async function logout() {
    await pushLogout();
    try { await sb.auth.signOut(); } catch (e) {}
    await clearDeck();
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    location.replace(location.pathname);
  }

  // ---------- kort nederst på skjermen (ett om gangen) ----------
  const CARDS = [];
  function showCard(c) { CARDS.push(c); if (CARDS.length === 1) drawCard(); }
  function drawCard() {
    const c = CARDS[0]; if (!c) return;
    const el = document.createElement("div"); el.className = "ginst"; el.setAttribute("role", "status");
    el.innerHTML = `<div class="gi"><b>${esc(c.title)}</b>${c.html}${(c.buttons || []).length ? `<div class="gbtns">${c.buttons.map((b, i) => `<button type="button" data-ci="${i}"${b.secondary ? ' class="sec"' : ""}>${esc(b.label)}</button>`).join("")}</div>` : ""}</div><button type="button" class="gx" aria-label="Lukk" data-ci="x">×</button>`;
    el.addEventListener("click", async e => {
      const b = e.target.closest("[data-ci]"); if (!b) return;
      const btn = b.dataset.ci === "x" ? null : c.buttons[+b.dataset.ci];
      try { if (btn && btn.onClick) await btn.onClick(); } catch (x) {}
      if (c.onClose) { try { c.onClose(btn); } catch (x) {} }
      el.remove(); CARDS.shift(); setTimeout(drawCard, 600);
    });
    document.body.appendChild(el);
  }

  // ---------- enhet og kontekst ----------
  function device() {
    const ua = navigator.userAgent || "";
    const os = isIos() ? "iOS" : /android/i.test(ua) ? "Android" : /mac os/i.test(ua) ? "Mac" : /windows/i.test(ua) ? "Windows" : "Annet";
    const br = /edg\//i.test(ua) ? "Edge" : /crios|chrome/i.test(ua) ? "Chrome" : /fxios|firefox/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "Annen";
    return { os, nettleser: br, app: standalone(), skjerm: window.innerWidth + "x" + window.innerHeight, nett: navigator.onLine };
  }
  function deviceText(d) { return d ? [d.os, d.nettleser, d.app ? "installert" : "i nettleser", d.skjerm].filter(Boolean).join(" · ") : ""; }
  function deckVersion() { const d = window.DECK || {}; return (d.endringer && d.endringer.versjon) || d.built || ""; }
  // Øyeblikksbilde av det rapporten gjelder, så rapporten viser hva som sto i appen selv om innholdet endres senere.
  function topicName(t) { const x = ((window.DECK || {}).topics || []).find(y => y.id === t); return x ? x.name || x.short || t : t || ""; }
  function snapshot(kind, id) {
    const d = window.DECK || {}; if (!id) return null;
    if (kind === "mc") { const q = (d.mc || []).find(x => x.id === id); return q ? { tema: topicName(q.t), sporsmal: q.q, varianter: q.v || [], riktig: q.a, feil: q.d, forklaring: q.e } : null; }
    if (kind === "ex") { const c = (d.ex || []).find(x => x.id === id); return c ? { tema: topicName(c.t), oppgave: c.q, fasit: c.p } : null; }
    if (kind === "case") { const c = (d.cases || []).find(x => x.id === id); return c ? { tittel: c.title, tema: topicName(c.t) } : null; }
    if (kind === "ekg") return { rytme: id };
    return null;
  }

  // ---------- bruksanalyse: økter, tid, funksjoner og feil (ikke hva testerne svarer) ----------
  const KEEPK = new Set(["xsetup", "cslv", "ppage", "opt", "repopen", "exv", "appear", "aigo", "plnew"]);
  const LOG = { okt: rid(), acts: {}, views: {}, cur: null, curAt: Date.now(), hiddenAt: 0, timer: null, errs: 0, seen: {}, sending: false };
  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function qload() { try { return JSON.parse(localStorage.getItem(LS + "-q") || "[]") || []; } catch (e) { return []; } }
  function qsave(a) { try { localStorage.setItem(LS + "-q", JSON.stringify(a.slice(-300))); } catch (e) {} }
  function logEvent(type, data) { if (!ST || !booted) return; const a = qload(); a.push({ okt: LOG.okt, type, data: data || {}, tid: new Date().toISOString() }); qsave(a); }
  function tickView(now) { if (LOG.cur && document.visibilityState === "visible") { const s = Math.min(600, Math.round((now - LOG.curAt) / 1000)); if (s > 0) LOG.views[LOG.cur] = (LOG.views[LOG.cur] || 0) + s; } LOG.curAt = now; }
  function onView(v, page) {
    const name = v === "profil" && page ? "profil:" + page : String(v || "");
    if (name !== LOG.cur) { const now = Date.now(); tickView(now); LOG.cur = name; LOG.curAt = now; }
    if (v === "hjem") surveyMaybe();
  }
  function onAct(e) {
    if (!booted) return;
    const el = e.target.closest("[data-act],[data-tab]"); if (!el || el.closest("#wadmin,#wsurvey,.ginst")) return;
    let n = el.dataset.act || "tab:" + el.dataset.tab;
    const k = el.dataset.k; if (k && KEEPK.has(el.dataset.act) && /^[a-z0-9_-]{1,20}$/i.test(k)) n += ":" + k;
    LOG.acts[n] = (LOG.acts[n] || 0) + 1;
    markDay();
  }
  // Teller dager med bruk (minst tre handlinger) til spørreundersøkelsen. Bare datoer, ikke hva som ble gjort.
  function markDay() {
    const t = new Date(), d = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
    const b = Object.assign({}, readLocal().brukt); if (b[d] >= 3) return;
    b[d] = (b[d] || 0) + 1;
    const keep = Object.keys(b).sort().slice(-60); writeLocal({ brukt: Object.fromEntries(keep.map(k => [k, b[k]])) });
    if (b[d] === 3 && LOG.cur === "hjem") surveyMaybe();
  }
  function flushUse() {
    tickView(Date.now());
    const acts = LOG.acts, views = LOG.views; LOG.acts = {}; LOG.views = {};
    const sek = Object.values(views).reduce((a, b) => a + b, 0);
    if (sek > 0 || Object.keys(acts).length) logEvent("bruk", { sek, handlinger: acts, visninger: views });
    sendQueue();
  }
  async function sendQueue() {
    if (LOG.sending || !navigator.onLine || !sb) return;
    const a = qload(); if (!a.length) return;
    LOG.sending = true;
    try { const rows = a.slice(0, 100); const { error } = await sb.from("hendelser").insert(rows); if (!error) qsave(qload().slice(rows.length)); } catch (e) {}
    LOG.sending = false;
  }
  function logError(msg, src, line, stack) {
    if (!booted || LOG.errs >= 20) return;
    const key = String(msg || "").slice(0, 120); if (LOG.seen[key]) return; LOG.seen[key] = 1; LOG.errs++;
    logEvent("feil", Object.assign({ melding: String(msg || "").slice(0, 300), kilde: String(src || "").split("/").pop().split("?")[0].slice(0, 60), linje: line || 0, stakk: String(stack || "").slice(0, 800), visning: LOG.cur, versjon: APP_VER, innhold: deckVersion() }, device()));
  }
  window.addEventListener("error", e => logError(e.message, e.filename, e.lineno, e.error && e.error.stack));
  window.addEventListener("unhandledrejection", e => { const r = e.reason; logError("Promise: " + ((r && (r.message || r.code)) || r), "", 0, r && r.stack); });
  document.addEventListener("click", onAct, true);
  document.addEventListener("visibilitychange", () => {
    if (!booted) return;
    if (document.visibilityState === "hidden") { LOG.hiddenAt = Date.now(); flushUse(); }
    else {
      const now = Date.now();
      if (LOG.hiddenAt && now - LOG.hiddenAt > 30 * 60e3) { LOG.okt = rid(); logEvent("start", Object.assign({ versjon: APP_VER, innhold: deckVersion() }, device())); }
      LOG.curAt = now; sendQueue();
    }
  });
  function startLogging() {
    logEvent("start", Object.assign({ versjon: APP_VER, innhold: deckVersion() }, device()));
    clearInterval(LOG.timer); LOG.timer = setInterval(() => { if (document.visibilityState === "visible") flushUse(); }, 60e3);
    setTimeout(sendQueue, 3000);
  }

  // ---------- rapportstatus for testerne ----------
  let RSTAT = null;
  async function loadReportStatus() {
    if (!ST) return;
    const { data, error } = await sb.from("rapporter").select("status, versjon, svar, at:kontekst->at").eq("user_id", ST.uid);
    if (error) throw error;
    const m = {}; for (const r of data || []) if (r.at != null) m[r.at] = { status: r.status || "ny", versjon: r.versjon || "", svar: r.svar || "" };
    RSTAT = m;
  }

  // ---------- spørreundersøkelsen ----------
  // Tilbys etter 5 dager med bruk. Velger testeren å prøve appen litt lenger, kommer en påminnelse på datoen admin har satt
  // (30. november, to uker før eksamen 14. desember), og igjen hver fjerde dag etter det. Slutter tilgangen før det, kommer den 3 dager før.
  const SURVEY = { v: "v2", done: null, cfg: null, shown: false, prev: null };
  const DELER = [["daily", "Dagens økt"], ["flervalg", "Flervalg"], ["fritekst", "Fritekst med sensorveiledning"], ["prove", "Prøveeksamen"], ["kasuser", "Kasuser"], ["ekg", "EKG"], ["fremgang", "Fremgang og studieplan"]];
  const OMR = [["hjem", "Hjem"], ["flervalg", "Flervalg"], ["fritekst", "Fritekst og prøveeksamen"], ["kasuser", "Kasuser"], ["fremgang", "Fremgang"], ["profil", "Profil og innstillinger"]];
  const FEILSETT = ["Nei", "Ja, og jeg rapporterte det", "Ja, men jeg rapporterte det ikke"];
  const NAVN = ["Bra, behold det", "Greit", "Ikke så bra"];
  const OVING = ["Mye mindre", "Mindre", "Omtrent likt", "Mer", "Mye mer"];
  const PRIS = ["Ingenting", "Under 50 kr", "50–99 kr", "100–199 kr", "200 kr eller mer"];
  const ecgOn = () => !!(window.DECK && window.DECK.features && window.DECK.features.ecg);
  const delerNå = () => DELER.filter(d => d[0] !== "ekg" || ecgOn());
  async function surveyLoad() {
    try {
      const [a, b] = await Promise.all([
        sb.from("undersokelse").select("svar").eq("user_id", ST.uid).eq("versjon", SURVEY.v).maybeSingle(),
        sb.from("innstillinger").select("nokkel, verdi")
      ]);
      if (!a.error) { SURVEY.done = !!a.data; SURVEY.prev = a.data ? a.data.svar : null; }
      if (!b.error) SURVEY.cfg = Object.fromEntries((b.data || []).map(r => [r.nokkel, r.verdi]));
    } catch (e) {}
  }
  // En dag teller som brukt når testeren har svart på flervalg (appens egen dagslogg) eller gjort minst tre ting i appen.
  function activeDays() {
    const set = new Set();
    try {
      const s = JSON.parse(localStorage.getItem((window.DECK && window.DECK.storageKey) || "") || "{}") || {}, d = s.days || {};
      for (const k in d) { const v = d[k]; if ((Array.isArray(v) ? +v[0] : +v) > 0) set.add(k); }
    } catch (e) {}
    const b = readLocal().brukt || {}; for (const k in b) if (b[k] >= 3) set.add(k);
    return set.size;
  }
  function surveyCfg() { const c = SURVEY.cfg || {}, d = c.undersokelse_dato == null ? "2026-11-30" : c.undersokelse_dato; return { on: c.undersokelse !== "av", dager: +c.undersokelse_dager || 5, dato: /^\d{4}-\d\d-\d\d$/.test(d) ? d : "" }; }
  const datoMs = () => surveyCfg().dato ? new Date(surveyCfg().dato + "T07:00:00").getTime() : Infinity;
  const eligible = () => activeDays() >= surveyCfg().dager;
  // Når skal undersøkelsen dukke opp av seg selv? "klar" første gang, "paminnelse" fra datoen (høyst hver 4. dag), "slutt" når tilgangen snart går ut.
  function surveyDue() {
    if (!ST || ST.admin || SURVEY.done !== false) return null;
    const c = surveyCfg(); if (!c.on || !eligible()) return null;
    const now = Date.now(), loc = readLocal();
    const end = ST.utloper ? new Date(ST.utloper).getTime() : Infinity;
    if (end - now < 3 * DAY) return loc.svEnd && now - loc.svEnd < DAY ? null : "slutt";
    if (!loc.svFirst) return "klar";
    const sist = Math.max(loc.svFirst || 0, loc.svRem || 0);
    if (now >= datoMs() && now - sist >= (loc.svRem ? 4 : 2) * DAY) return "paminnelse";
    return null;
  }
  function surveyMaybe() {
    if (SURVEY.shown || document.getElementById("wsurvey")) return;
    const due = surveyDue(); if (!due) return;
    SURVEY.shown = true;
    setTimeout(() => { if (LOG.cur === "hjem" && !document.getElementById("wadmin")) openSurvey("auto", due); else SURVEY.shown = false; }, 1500);
  }
  function surveyRow() {
    if (!ST) return null;
    if (ST.admin) return "Forhåndsvis spørsmålene (svar lagres ikke)";
    if (SURVEY.done) return "Takk for svarene! Trykk for å endre";
    if (!surveyCfg().on || !eligible()) return null;
    return "3 minutter · hjelp oss å gjøre appen bedre";
  }
  let SV = null;
  function openSurvey(kilde, due) {
    const prev = SURVEY.prev || {};
    SV = { step: kilde === "auto" ? "intro" : "form", kilde, due: due || null, preview: !!(ST && ST.admin), err: "",
      a: Object.assign({ deler: {}, rotete: [], darlig: [] }, JSON.parse(JSON.stringify(prev.svar || {}))), kom: Object.assign({}, prev.kommentarer || {}), open: {} };
    for (const k in SV.kom) if (SV.kom[k]) SV.open[k] = true;
    if (kilde === "auto") { const n = Date.now(); writeLocal(Object.assign({ svFirst: readLocal().svFirst || n }, due === "slutt" ? { svEnd: n } : due === "paminnelse" ? { svRem: n } : {})); }
    let root = document.getElementById("wsurvey");
    if (!root) { root = document.createElement("div"); root.id = "wsurvey"; root.className = "wa"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Spørreundersøkelse"); document.body.appendChild(root); root.addEventListener("click", surveyClick); root.addEventListener("input", surveyInput); }
    logEvent("undersokelse", { hendelse: "vist", kilde, når: due || "" });
    surveyRender();
  }
  function closeSurvey() { const r = document.getElementById("wsurvey"); if (r) r.remove(); SV = null; }
  function scale(key, from, to, lo, hi) {
    const v = SV.a[key];
    let h = `<div class="wsc" style="grid-template-columns:repeat(${to - from + 1},minmax(0,1fr))">`;
    for (let i = from; i <= to; i++) h += `<button type="button" data-s="set" data-k="${key}" data-v="${i}" aria-pressed="${v === i}">${i}</button>`;
    return h + `</div><div class="wscl"><span>${esc(lo)}</span><span>${esc(hi)}</span></div>`;
  }
  function choice(key, opts) { const v = SV.a[key]; return `<div class="wch">${opts.map((o, i) => `<button type="button" data-s="set" data-k="${key}" data-v="${i}" aria-pressed="${v === i}">${esc(o)}</button>`).join("")}</div>`; }
  function multi(key, opts, none) { const v = SV.a[key] || []; return `<div class="wch wch2">${opts.map(([k, l]) => `<button type="button" data-s="multi" data-k="${key}" data-v="${k}" aria-pressed="${v.includes(k)}">${esc(l)}</button>`).join("")}<button type="button" data-s="multi" data-k="${key}" data-v="ingen" aria-pressed="${v.includes("ingen")}">${esc(none)}</button></div>`; }
  function comment(key) {
    if (!SV.open[key]) return `<button type="button" class="wkom" data-s="kom" data-k="${key}">＋ Legg til kommentar</button>`;
    return `<textarea class="wta" data-s="kt" data-k="${key}" rows="2" placeholder="Kommentar (valgfritt)">${esc(SV.kom[key] || "")}</textarea>`;
  }
  const datoTekst = () => { try { return new Date(surveyCfg().dato + "T12:00:00").toLocaleDateString("nb-NO", { day: "numeric", month: "long" }); } catch (e) { return surveyCfg().dato; } };
  function surveyRender() {
    const root = document.getElementById("wsurvey"); if (!root || !SV) return;
    let b = "";
    const lagre = SV.step === "form" && root.querySelector(".wb") ? root.scrollTop : 0;
    if (SV.step === "intro") {
      const forDato = !!surveyCfg().dato && Date.now() < datoMs();
      const t = SV.due === "slutt" ? ["Testen din slutter snart", "Senere"] : SV.due === "paminnelse" ? ["Har du tid til undersøkelsen nå?", "Senere"] : ["Du har øvd med " + BRAND + " på " + activeDays() + " ulike dager", forDato ? "Jeg vil prøve appen litt lenger først" : "Senere"];
      b = `<div class="wsq"><h3>${esc(t[0])}</h3><p class="wm">Hvordan er ${esc(BRAND)} så langt? 15 korte spørsmål, rundt 3 minutter. Du kan skrive kommentarer til alt, og svarene leses uten navn.</p>
        <button type="button" class="wbtn p" data-s="start">Svar nå</button>
        <button type="button" class="wbtn" data-s="later">${esc(t[1])}</button>
        <p class="wm" style="margin:6px 2px 0">${SV.due === "klar" && forDato ? `Vil du prøve lenger, minner vi deg på det ${esc(datoTekst())}. ` : ""}Du finner undersøkelsen også under Profil.</p></div>`;
    } else if (SV.step === "takk") {
      b = `<div class="wsq"><h3>Takk!</h3><p class="wm">Svarene er lagret og hjelper oss å bestemme hva som skal bli bedre. Du kan endre dem under Profil → Spørreundersøkelse.</p><button type="button" class="wbtn p" data-s="close">Lukk</button></div>`;
    } else {
      const sec = t => `<p class="wsec">${esc(t)}</p>`;
      if (SV.preview) b += `<p class="wm" style="color:var(--hivis-ink)">Forhåndsvisning for admin: svarene lagres ikke.</p>`;
      if (SV.err) b += `<div class="werr" role="alert">${esc(SV.err)}</div>`;
      b += sec("Helhet");
      b += `<div class="wsq"><h3>1. Hvor sannsynlig er det at du anbefaler ${esc(BRAND)} til en medstudent?</h3>${scale("nps", 0, 10, "Ikke sannsynlig", "Svært sannsynlig")}${comment("nps")}</div>`;
      b += `<div class="wsq"><h3>2. ${esc(BRAND)} dekker det jeg trenger for å øve til eksamen.</h3>${scale("behov", 1, 7, "Helt uenig", "Helt enig")}<h3 class="wq2">3. ${esc(BRAND)} er lett å bruke.</h3>${scale("lett", 1, 7, "Helt uenig", "Helt enig")}${comment("umux")}</div>`;
      b += sec("Utseende og navn");
      b += `<div class="wsq"><h3>4. Appen ser ryddig og oversiktlig ut.</h3>${scale("ryddig", 1, 7, "Helt uenig", "Helt enig")}<h3 class="wq2">5. Jeg finner lett fram til det jeg vil gjøre.</h3>${scale("finne", 1, 7, "Helt uenig", "Helt enig")}<label class="wlab" for="sv-ut">Har du forslag til utseendet? <span>Valgfritt</span></label><textarea class="wta" id="sv-ut" data-s="txt" data-k="utseende" rows="2" placeholder="Farger, skrift, ikoner, oppsett …">${esc(SV.a.utseende || "")}</textarea></div>`;
      b += `<div class="wsq"><h3>6. Hva synes du om navnet «${esc(BRAND)}»?</h3>${choice("navn", NAVN)}<label class="wlab" for="sv-navn">Har du forslag til et annet navn? <span>Valgfritt</span></label><textarea class="wta" id="sv-navn" data-s="txt" data-k="navnforslag" rows="2" placeholder="Skriv gjerne flere">${esc(SV.a.navnforslag || "")}</textarea></div>`;
      b += `<div class="wsq"><h3>7. Var noe rotete eller vanskelig å finne?</h3><p class="wm" style="margin:0 0 8px">Velg alle som passer.</p>${multi("rotete", OMR, "Ingenting var rotete")}${comment("rotete")}</div>`;
      b += sec("Funksjonene");
      b += `<div class="wsq"><h3>8. Hvor nyttig er hver del for deg?</h3><p class="wm" style="margin:0 0 8px">1 = lite nyttig, 5 = svært nyttig</p>${delerNå().map(([k, l]) => { const v = SV.a.deler[k]; return `<div class="wdel"><span>${esc(l)}</span><div class="wsc wsc6"><button type="button" data-s="del" data-k="${k}" data-v="0" aria-pressed="${v === 0}">Ikke brukt</button>${[1, 2, 3, 4, 5].map(i => `<button type="button" data-s="del" data-k="${k}" data-v="${i}" aria-pressed="${v === i}">${i}</button>`).join("")}</div></div>`; }).join("")}${comment("deler")}</div>`;
      b += `<div class="wsq"><h3>9. Fungerte noe dårlig, eller var noe unødvendig?</h3><p class="wm" style="margin:0 0 8px">Velg alle som passer.</p>${multi("darlig", delerNå(), "Nei, ingenting")}${comment("darlig")}</div>`;
      b += `<div class="wsq"><h3>10. Har du sett feil i spørsmål eller fasit?</h3>${choice("feil", FEILSETT)}${comment("feil")}</div>`;
      b += sec("Effekt og pris");
      b += `<div class="wsq"><h3>11. Har du øvd mer eller mindre enn du ellers ville gjort?</h3>${choice("oving", OVING)}${comment("oving")}</div>`;
      b += `<div class="wsq"><h3>12. Hva er det meste du ville betalt for ${esc(BRAND)} i ett emne?</h3>${choice("pris", PRIS)}${comment("pris")}</div>`;
      b += sec("Med egne ord");
      b += `<div class="wsq"><h3>13. Hva er det beste med ${esc(BRAND)}?</h3><textarea class="wta" data-s="txt" data-k="best" rows="3">${esc(SV.a.best || "")}</textarea><h3 class="wq2">14. Hva bør bli bedre, eller hva mangler?</h3><textarea class="wta" data-s="txt" data-k="bedre" rows="3">${esc(SV.a.bedre || "")}</textarea><h3 class="wq2">15. Andre kommentarer</h3><textarea class="wta" data-s="txt" data-k="annet" rows="3">${esc(SV.a.annet || "")}</textarea></div>`;
      b += `<button type="button" class="wbtn p" data-s="send"${SV.busy ? " disabled" : ""}>${SV.busy ? "Sender …" : SV.preview ? "Lukk forhåndsvisningen" : "Send svarene"}</button>`;
    }
    root.innerHTML = `<div class="wh"><h2>Spørreundersøkelse</h2><button type="button" data-s="close">${SV.step === "form" ? "Avbryt" : "Lukk"}</button></div><div class="wb">${b}</div>`;
    root.scrollTop = SV.keepScroll != null ? SV.keepScroll : lagre; SV.keepScroll = null;
  }
  function surveyInput(e) {
    const el = e.target; if (!SV || !el.dataset) return;
    if (el.dataset.s === "kt") SV.kom[el.dataset.k] = el.value.slice(0, 1500);
    if (el.dataset.s === "txt") SV.a[el.dataset.k] = el.value.slice(0, 3000);
  }
  async function surveyClick(e) {
    const b = e.target.closest("[data-s]"); if (!b || !SV) return;
    const s = b.dataset.s, root = document.getElementById("wsurvey");
    if (s === "close") { closeSurvey(); return; }
    if (s === "start") { SV.step = "form"; SV.keepScroll = 0; return surveyRender(); }
    if (s === "later") { logEvent("undersokelse", { hendelse: "utsatt", kilde: SV.kilde, når: SV.due || "" }); closeSurvey(); return; }
    SV.keepScroll = root.scrollTop;
    if (s === "set") { SV.a[b.dataset.k] = +b.dataset.v; return surveyRender(); }
    if (s === "del") { SV.a.deler[b.dataset.k] = +b.dataset.v; return surveyRender(); }
    if (s === "multi") {
      const k = b.dataset.k, v = b.dataset.v, cur = (SV.a[k] || []).filter(x => x !== "ingen" || v === "ingen");
      SV.a[k] = v === "ingen" ? (cur.includes("ingen") ? [] : ["ingen"]) : cur.includes(v) ? cur.filter(x => x !== v) : cur.concat(v);
      return surveyRender();
    }
    if (s === "kom") { SV.open[b.dataset.k] = true; surveyRender(); const t = document.querySelector(`#wsurvey textarea[data-k="${b.dataset.k}"]`); if (t) t.focus(); return; }
    if (s === "send") {
      if (SV.preview) { closeSurvey(); return; }
      if (typeof SV.a.nps !== "number") { SV.err = "Velg et tall fra 0 til 10 i spørsmål 1."; SV.keepScroll = 0; return surveyRender(); }
      SV.busy = true; SV.err = ""; surveyRender();
      const kom = Object.fromEntries(Object.entries(SV.kom).filter(([, v]) => String(v || "").trim()));
      const payload = { svar: SV.a, kommentarer: kom, kilde: SV.kilde, dager: activeDays(), enhet: device(), app: APP_VER, innhold: deckVersion() };
      try {
        const { error } = await sb.from("undersokelse").upsert({ user_id: ST.uid, versjon: SURVEY.v, svar: payload, tid: new Date().toISOString() }, { onConflict: "user_id,versjon" });
        if (error) throw error;
        SURVEY.done = true; SURVEY.prev = payload; SV.busy = false; SV.step = "takk"; SV.keepScroll = 0;
        logEvent("undersokelse", { hendelse: "besvart", kilde: SV.kilde }); surveyRender();
      } catch (x) { SV.busy = false; SV.err = errText(x); SV.keepScroll = 0; surveyRender(); }
    }
  }

  // ---------- varsler på telefonen (påminnelser) ----------
  // «Daglig påminnelse» i appen gir et varsel på låseskjermen de dagene testeren ikke har øvd. Funksjonen paminnelser i Supabase
  // sender varslene; her abonnerer telefonen og lagrer adressen sin. På iPhone virker det bare når appen ligger på Hjem-skjermen.
  const FN_URL = String(CFG.url || "").replace(/\/+$/, "") + "/functions/v1/paminnelser";
  const PUSH = { state: null, msg: "", busy: false, key: undefined };
  const pushOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext !== false;
  const needsInstall = () => isIos() && !standalone();
  const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Oslo"; } catch (e) { return "Europe/Oslo"; } };
  function b64uBytes(s) { const t = s.replace(/-/g, "+").replace(/_/g, "/"), r = atob(t + "===".slice((t.length + 3) % 4)), b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; }
  function sameBytes(a, b) { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function pushRender() { try { const A = window.GLEMFRI_WEB && window.GLEMFRI_WEB.app; if (A && A.render) A.render(); } catch (e) {} }
  async function pushKey() {
    if (PUSH.key) return PUSH.key;
    const { data, error } = await sb.rpc("varsel_nokkel"); if (error) throw error;
    PUSH.key = data || null; return PUSH.key;
  }
  // Tilstanden som vises under Profil → Innstillinger → Påminnelse.
  function pushState() {
    if (needsInstall()) return "ios";
    if (!pushOk()) return "ingen";
    if (Notification.permission === "denied") return "blokkert";
    if (PUSH.busy) return "venter";
    if (PUSH.state === "feil" || PUSH.state === "ikke-klar") return PUSH.state;
    if (Notification.permission === "granted") return PUSH.state === "på" ? "på" : "klar";
    return "spør";
  }
  function pushRow() {
    const s = pushState(), t = "Varsel på telefonen";
    const R = {
      "på": { s: PUSH.msg || "På · trykk for å sende et testvarsel", act: true, on: true },
      klar: { s: "Trykk for å slå på varsler", act: true },
      "spør": { s: "Trykk for å tillate varsler på låseskjermen", act: true },
      venter: { s: PUSH.msg || "Slår på …", act: false },
      blokkert: { s: "Blokkert. Tillat varsler for " + BRAND + " i innstillingene på telefonen.", act: false },
      ios: { s: "Legg appen på Hjem-skjermen først (Del → Legg til på Hjem-skjerm). Da kan den varsle.", act: false },
      ingen: { s: "Denne nettleseren kan ikke vise varsler. Påminnelsen vises i appen.", act: false },
      "ikke-klar": { s: "Varsler er ikke slått på for appen ennå. Påminnelsen vises i appen.", act: false },
      feil: { s: "Fikk ikke slått på varsler (" + (PUSH.msg || "ukjent feil") + "). Trykk for å prøve igjen.", act: true }
    }[s];
    return Object.assign({ t, state: s }, R);
  }
  function askPermission() {
    return new Promise(res => { try { const r = Notification.requestPermission(res); if (r && typeof r.then === "function") r.then(res, () => res("default")); } catch (e) { res("default"); } });
  }
  // Må kalles direkte fra et trykk: iPhone spør bare om lov når brukeren nettopp har trykket.
  function pushEnable(rem) {
    if (!ST || !pushOk() || needsInstall()) return;
    if (Notification.permission === "default") {
      PUSH.busy = true; PUSH.msg = "Svar på spørsmålet om varsler …"; pushRender();
      askPermission().then(r => { PUSH.busy = false; PUSH.msg = ""; if (r === "granted") return pushSave(rem); logEvent("varsel", { hendelse: r === "denied" ? "avslått" : "ikke svart" }); pushRender(); });
      return;
    }
    if (Notification.permission === "granted") pushSave(rem);
  }
  async function pushSave(rem) {
    if (!ST || PUSH.saving) return; PUSH.saving = true; PUSH.busy = true; pushRender();
    try {
      const key = await pushKey();
      if (!key) { PUSH.state = "ikke-klar"; return; }
      const reg = await navigator.serviceWorker.ready, want = b64uBytes(key);
      let sub = await reg.pushManager.getSubscription();
      const have = sub && sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
      if (sub && have && !sameBytes(have, want)) { try { await sub.unsubscribe(); } catch (e) {} sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
      const j = sub.toJSON(), first = readLocal().pushEp !== j.endpoint;
      const { error } = await sb.rpc("lagre_varsel", { p_endepunkt: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_daglig: !!(rem && rem.on), p_klokke: (rem && rem.t) || "19:30",
        p_tidssone: tz(), p_opprinnelse: location.origin + location.pathname.replace(/[^/]*$/, ""), p_app: BRAND, p_enhet: deviceText(device()) });
      if (error) throw error;
      PUSH.state = "på"; PUSH.msg = ""; writeLocal({ pushEp: j.endpoint });
      if (first) logEvent("varsel", { hendelse: "på", klokke: (rem && rem.t) || "" });
    } catch (e) { PUSH.state = "feil"; PUSH.msg = (e && e.name === "NotAllowedError") ? "ikke tillatt" : errText(e); }
    finally { PUSH.busy = false; PUSH.saving = false; pushRender(); }
  }
  async function pushOff() {
    const ep = readLocal().pushEp; PUSH.state = null; PUSH.msg = "";
    if (!ep) return;
    try { const { error } = await sb.rpc("slett_varsel", { p_endepunkt: ep }); if (!error) { writeLocal({ pushEp: null }); logEvent("varsel", { hendelse: "av" }); } } catch (e) {}
  }
  // Kalles av appen når påminnelsen slås av eller på, klokkeslettet endres, og når fremgangen er hentet ved oppstart.
  function pushSync(rem, gesture) {
    if (!ST || !pushOk() || needsInstall()) return;
    if (!rem || !rem.on) { pushOff().then(pushRender); return; }
    if (Notification.permission === "default") { if (gesture) pushEnable(rem); return; }
    if (Notification.permission === "granted") pushSave(rem);
  }
  async function pushTest() {
    PUSH.busy = true; PUSH.msg = "Sender testvarsel …"; pushRender();
    try {
      const { data: n, error } = await sb.rpc("test_varsel"); if (error) throw error;
      if (!n) { PUSH.state = null; return; }
      const r = await fetch(FN_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kilde: "test" }) });
      const j = await r.json().catch(() => ({}));
      PUSH.msg = j.ok && j.sendt ? "Testvarsel sendt. Det kommer om noen sekunder." : "Fikk ikke sendt testvarsel" + (j.feil ? ": " + [].concat(j.feil).join("; ") : "") + ".";
    } catch (e) { PUSH.msg = "Fikk ikke sendt testvarsel: " + errText(e); }
    finally { PUSH.busy = false; pushRender(); setTimeout(() => { PUSH.msg = ""; pushRender(); }, 8000); }
  }
  // Trykk på raden under Påminnelse.
  function pushAct(rem) { const s = pushState(); if (s === "på") return pushTest(); if (s === "spør" || s === "klar" || s === "feil") { PUSH.state = null; return pushEnable(rem || { on: true, t: "19:30" }); } }
  async function pushLogout() {
    const ep = readLocal().pushEp;
    try { if (ep) await sb.rpc("slett_varsel", { p_endepunkt: ep }); } catch (e) {}
    try { if (pushOk()) { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } } catch (e) {}
  }
  // Én gang: tilby påminnelse som varsel, når testeren har brukt appen et par dager og varsler er satt opp.
  async function pushOffer() {
    if (!ST || ST.admin || !pushOk() || needsInstall() || Notification.permission !== "default" || readLocal().pushOffer || !readLocal().introSeen || activeDays() < 2) return;
    let key = null; try { key = await pushKey(); } catch (e) {}
    if (!key) return;
    const A = window.GLEMFRI_WEB && window.GLEMFRI_WEB.app, rem = (A && A.rem && A.rem()) || {}, kl = rem.on ? rem.t || "19:30" : "19:30";
    showCard({ title: rem.on ? "Få påminnelsen som varsel?" : "Vil du få påminnelse på telefonen?", html: `Et varsel kl. ${esc(kl.replace(":", "."))} de dagene du ikke har øvd. Du kan endre klokkeslettet under Profil → Innstillinger.`,
      buttons: [{ label: rem.on ? "Ja, tillat varsler" : "Ja, slå på", onClick: () => { pushEnable({ on: true, t: kl }); if (!rem.on && A && A.setRem) A.setRem(true, kl); } }, { label: "Nei takk", secondary: true }],
      onClose: btn => { writeLocal({ pushOffer: Date.now() }); logEvent("varsel", { hendelse: btn && !btn.secondary ? "tilbud ja" : "tilbud nei" }); } });
  }
  async function pushPing() {
    try {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(FN_URL, { signal: ctl.signal }); clearTimeout(tm);
      let j = {}; try { j = await r.json(); } catch (e) {}
      return { ok: r.ok && j.ok === true, status: r.status, versjon: j.versjon || "", feil: j.feil || "" };
    } catch (e) { return { ok: false, status: 0, feil: e && e.name === "AbortError" ? "svarte ikke på 15 sekunder" : "fikk ikke kontakt" }; }
  }

  // ---------- adminpanel ----------
  const PRI = { "Feil fasit": 3, "Feil i fasit": 3, "Kan gi feillæring": 3, "Noe virker ikke": 3, "Uklart spørsmål": 2, "Uklar forklaring": 2, "Uklar tekst": 2 };
  const PRIN = { 3: "Høy", 2: "Middels", 1: "Lav" };
  const KINDN = { mc: "Flervalg", ex: "Fritekst", case: "Kasus", ekg: "EKG", app: "Appen" };
  const STATN = { ny: "Ny", skal: "Skal fikses", lansert: "Rettet", avvist: "Ikke en feil" };
  const AREA = [
    ["Dagens økt", ["daily", "resume"]],
    ["Flervalg", ["start", "ans", "next", "topic", "theme", "topicsheet", "reds", "due", "lyn", "redo", "again", "conf", "pick", "miscon", "quit", "tab:flervalg"]],
    ["Fritekst", ["task", "fasit", "tick", "warm", "warmans", "warmnext", "skipwarm", "editans", "tprev", "tnext", "taskquit", "exv", "extopic", "extpick", "topictasks", "tab:eksamen"]],
    ["Prøveeksamen og økter", ["xsetup", "xset", "xstart", "sessnext", "sessprev", "sessend", "sessfin", "sessagain", "sessresume", "rvgo", "rvfirst", "rvnext", "rvprev", "rvback"]],
    ["Kasuser", ["case", "caserand", "casego", "caseans", "caseflip", "casesub", "casetxtshow", "casetick", "casetxtdone", "casenext", "casex", "caset", "casegdone", "casestep", "casetab", "casefree", "caselv", "caser", "caserok", "casequit", "cslv", "csgame"]],
    ["EKG", ["ekg", "ekgone", "ekgans", "ekgnext", "ekgquit", "ekgles", "ekgback"]],
    ["Lesing", ["les", "lest", "lesmore", "lesback"]],
    ["Annen AI (ChatGPT, Gemini, Claude)", ["shareai", "aigo", "aiq", "batchai", "aicopy", "copysel"]],
    ["Studieplan", ["plan", "plantoggle", "plandays", "plday", "plnew", "plex", "plrev", "plmock", "plord", "plpri", "plreset"]],
    ["Fremgang", ["tab:fremgang"]],
    ["Profil og innstillinger", ["profile", "ppage", "opt", "cbm", "size", "goal", "focus", "appear", "remtoggle", "avcolor", "infosave", "addexam", "examsave", "info"]],
    ["Rapporter og tilbakemeldinger", ["more", "repopen", "repsend", "repmine", "reptype", "websurvey"]],
    ["Søk", ["search"]]
  ];
  const AREAOF = {}; for (const [n, l] of AREA) for (const a of l) AREAOF[a] = n;
  const LABEL = { daily: "Startet dagens økt", resume: "Fortsatte en økt", start: "Startet flervalgsrunde", ans: "Svarte på flervalg", lyn: "Lynrunde", reds: "Øvde på røde tema", due: "Tok repetisjoner", topic: "Valgte tema", task: "Åpnet fritekstoppgave", fasit: "Så fasit", tick: "Krysset av fasitpunkter", warm: "Oppvarming før fritekst", "xsetup:mock": "Åpnet prøveeksamen", "xsetup:fri": "Åpnet fritekstøkt", xstart: "Startet økt eller prøveeksamen", sessfin: "Fullførte økt", casego: "Startet kasus", caserand: "Tilfeldig kasus", "cslv:eksamen": "Kasus: eksamen", "cslv:klinisk": "Kasus: steg for steg", "cslv:fritt": "Kasus: fritt", caseans: "Svarte i kasus", casesub: "Leverte svar i kasus", casex: "Undersøkte i kasus", caset: "Valgte tiltak i kasus", ekg: "Startet EKG-runde", ekgans: "Svarte på EKG", ekgles: "Åpnet EKG-lesing", les: "Åpnet lesing", aigo: "Åpnet annen AI", shareai: "Delte svar med annen AI", "tab:hjem": "Fanen Hjem", "tab:flervalg": "Fanen Flervalg", "tab:eksamen": "Fanen Eksamen", "tab:fremgang": "Fanen Fremgang", plan: "Åpnet studieplan", plantoggle: "Slo studieplan av/på", profile: "Åpnet profilen", "repopen:item": "Åpnet rapport om innhold", "repopen:app": "Åpnet tilbakemelding om appen", repsend: "Sendte rapport", repmine: "Så egne tilbakemeldinger", search: "Søkte", websurvey: "Åpnet spørreundersøkelsen", remtoggle: "Slo påminnelse av/på" };
  const VIEWN = { hjem: "Hjem", flervalg: "Flervalg (oversikt)", quiz: "Flervalg (runde)", result: "Resultat etter runde", eksamen: "Eksamen (oversikt)", oppgave: "Fritekstoppgave", prove: "Fritekstøkt og prøveeksamen", case: "Kasus", ekg: "EKG", ekgles: "EKG-lesing", les: "Lesing", fremgang: "Fremgang", velkommen: "Velkomst", chat: "Spør Claude", profil: "Profil" };
  const viewName = v => VIEWN[v] || (String(v).startsWith("profil:") ? "Profil: " + String(v).slice(7) : v);
  let ADMSUM = "", ADMC = { nye: 0, venter: 0 };
  const AD = { tab: "rapporter", filter: "ny", testere: [], aktiv: {}, svart: {}, rapporter: [], meta: null, hend: null, unders: null, msg: "", err: "", busy: false, vis: {} };
  async function adminCounts() {
    try {
      const [r, t] = await Promise.all([sb.from("rapporter").select("id").eq("status", "ny"), sb.from("testere").select("id, utloper")]);
      const nye = (r.data || []).length, venter = (t.data || []).filter(x => !x.utloper && x.id !== ST.uid).length;
      ADMSUM = [nye ? nye + (nye === 1 ? " ny rapport" : " nye rapporter") : "", venter ? venter + " venter på godkjenning" : ""].filter(Boolean).join(" · ");
      ADMC = { nye, venter };
      return ADMC;
    } catch (e) { return { nye: 0, venter: 0 }; }
  }
  function openAdmin(tab) {
    AD.tab = tab || (ADMC.venter ? "testere" : "rapporter"); AD.msg = ""; AD.err = "";
    let root = document.getElementById("wadmin");
    if (!root) { root = document.createElement("div"); root.id = "wadmin"; root.className = "wa"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Testere og rapporter"); document.body.appendChild(root); root.addEventListener("click", adminClick); root.addEventListener("change", adminChange); }
    adminLoad();
  }
  function closeAdmin() { const r = document.getElementById("wadmin"); if (r) r.remove(); adminCounts(); }
  async function fetchAll(make) {
    const out = [];
    for (let from = 0; from < 100000; from += 1000) { const { data, error } = await make().range(from, from + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) break; }
    return out;
  }
  async function adminLoad() {
    AD.busy = true; adminRender();
    try {
      const [t, f, u] = await Promise.all([
        sb.from("testere").select("id, navn, epost, opprettet, utloper, godkjent").order("opprettet", { ascending: false }),
        sb.from("fremgang").select("user_id, oppdatert, days:data->days"),
        sb.from("undersokelse").select("user_id, versjon")
      ]);
      if (t.error) throw t.error;
      AD.testere = t.data || []; AD.aktiv = {}; AD.svart = {};
      for (const r of (f.data || [])) { let n = 0, d = 0; const days = r.days || {}; for (const k in days) { const v = days[k], c = Array.isArray(v) ? +v[0] || 0 : +v || 0; if (c > 0) { n += c; d++; } } AD.aktiv[r.user_id] = { sist: r.oppdatert, svar: n, dager: d }; }
      for (const r of (u.data || [])) AD.svart[r.user_id] = true;
      if (AD.tab === "rapporter") AD.rapporter = await fetchAll(() => sb.from("rapporter").select("id, opprettet, type, tekst, kontekst, status, versjon, svar, user_id").order("opprettet", { ascending: false }));
      if (AD.tab === "bruk") AD.hend = await fetchAll(() => sb.from("hendelser").select("user_id, tid, okt, type, data").gte("tid", new Date(Date.now() - 90 * DAY).toISOString()).order("tid", { ascending: true }));
      if (AD.tab === "undersokelse") {
        const [a, b, h] = await Promise.all([sb.from("undersokelse").select("user_id, versjon, tid, svar"), sb.from("innstillinger").select("nokkel, verdi"), fetchAll(() => sb.from("hendelser").select("user_id, data").eq("type", "undersokelse"))]);
        if (a.error) throw a.error; AD.unders = a.data || []; AD.svhend = h || []; SURVEY.cfg = Object.fromEntries(((b.data) || []).map(r => [r.nokkel, r.verdi]));
      }
      if (AD.tab === "innhold") {
        const [m, st, ping] = await Promise.all([deckMeta(), sb.rpc("varsel_status"), pushPing()]);
        AD.meta = m; AD.push = { st: st.error ? null : st.data, stErr: st.error ? errText(st.error) : "", ping };
      }
      AD.err = "";
    } catch (e) { AD.err = errText(e); }
    AD.busy = false; adminRender();
  }
  const navnOf = id => { const t = AD.testere.find(x => x.id === id); return t ? (t.navn || showUser(t.epost)) : ""; };
  function stateOf(t) {
    if (t.id === (ST && ST.uid) && ST.admin) return ["Admin", "ad"];
    if (!t.utloper) return ["Venter", "v"];
    return new Date(t.utloper).getTime() > Date.now() ? ["Aktiv til " + fmtDate(t.utloper), "ok"] : ["Utløpt", "u"];
  }
  // Rapporter gruppert per sak: samme spørsmål eller kasus = én sak, en tilbakemelding om appen = én sak.
  function groups() {
    const g = {};
    for (const r of AD.rapporter) {
      const k = r.kontekst || {}, kind = k.kind || "mc", key = kind === "app" || !k.id ? "app:" + r.id : kind + ":" + k.id;
      const x = g[key] || (g[key] = { key, kind, id: k.id || "", title: k.title || "", el: k.element || snapshot(kind, k.id), list: [], pri: 1, last: "" });
      x.list.push(r); x.pri = Math.max(x.pri, PRI[r.type] || 1); if (!x.last || r.opprettet > x.last) x.last = r.opprettet;
      if (!x.el && k.element) x.el = k.element;
    }
    const rank = { ny: 0, skal: 1, lansert: 2, avvist: 3 };
    for (const x of Object.values(g)) x.status = x.list.map(r => r.status || "ny").sort((a, b) => rank[a] - rank[b])[0];
    return Object.values(g).sort((a, b) => b.pri - a.pri || b.list.length - a.list.length || (b.last > a.last ? 1 : -1));
  }
  function elText(x) {
    const e = x.el || {};
    if (x.kind === "mc") return [e.sporsmal ? "Spørsmål: " + e.sporsmal : "", e.riktig ? "Riktig svar: " + e.riktig : "", e.feil && e.feil.length ? "Feil alternativer: " + e.feil.join(" | ") : "", e.forklaring ? "Forklaring: " + e.forklaring : ""].filter(Boolean).join("\n");
    if (x.kind === "ex") return [e.oppgave ? "Oppgave: " + e.oppgave : "", e.fasit ? "Fasit: " + e.fasit.join(" | ") : ""].filter(Boolean).join("\n");
    if (x.kind === "case") return e.tittel ? "Kasus: " + e.tittel : "";
    if (x.kind === "ekg") return e.rytme ? "Rytme: " + e.rytme : "";
    return "";
  }
  function exportText(list) {
    const n = list.reduce((a, x) => a + x.list.length, 0);
    let t = `Rapporter fra testerne av ${BRAND}: ${list.length} ${list.length === 1 ? "sak" : "saker"}, ${n} ${n === 1 ? "rapport" : "rapporter"}. Innhold ${deckVersion()}, app ${APP_VER}.\nRett sakene og lag ny deck.json med endringer.rettet = rapportnumrene som er rettet.\n`;
    list.forEach((x, i) => {
      const k0 = x.list[0].kontekst || {};
      t += `\nSak ${i + 1} · ${PRIN[x.pri]} · ${KINDN[x.kind] || x.kind}${x.id ? " · id " + x.id : ""} · rapport ${x.list.map(r => "#" + r.id).join(", ")}\n`;
      if (x.kind !== "app" && x.title) t += `Vist tekst: ${x.title}\n`;
      const el = elText(x); if (el) t += el + "\n";
      if (x.kind === "app") t += `Hvor: ${viewName(k0.view || "")}${k0.tab && k0.tab !== k0.view ? " (" + viewName(k0.tab) + ")" : ""}\n`; else if (k0.ctx) t += `Hvor: ${k0.ctx}\n`;
      for (const r of x.list) { const k = r.kontekst || {}; t += `- #${r.id} ${r.type || "Rapport"} (${navnOf(r.user_id) || "ukjent"}, ${fmtDateTime(r.opprettet)}${k.sel ? ", valgte «" + k.sel + "»" : ""}${x.kind === "app" ? ", " + [k.ctx, deviceText(k.enhet), "app " + (k.app || "")].filter(Boolean).join(", ") : ""}): ${r.tekst || "(ingen tekst)"}\n`; }
    });
    return t;
  }
  function statsBar(n, max) { const w = max ? Math.round(100 * n / max) : 0; return `<span class="wbar"><i style="width:${w}%"></i></span>`; }
  function adminRender() {
    const root = document.getElementById("wadmin"); if (!root) return;
    const nyeR = AD.rapporter.filter(r => (r.status || "ny") === "ny").length, venter = AD.testere.filter(t => !t.utloper && !(t.id === ST.uid && ST.admin)).length;
    const tabs = [["rapporter", "Rapporter" + (nyeR ? " (" + nyeR + ")" : "")], ["testere", "Testere" + (venter ? " (" + venter + ")" : "")], ["bruk", "Bruk"], ["undersokelse", "Undersøkelse"], ["innhold", "Innhold"]];
    let b = `<div class="wt" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-w="tab" data-k="${k}" aria-pressed="${AD.tab === k}">${esc(l)}</button>`).join("")}</div>`;
    if (AD.err) b += `<div class="werr" role="alert">${esc(AD.err)}</div>`;
    if (AD.msg) b += `<div class="wok" role="status">${esc(AD.msg)}</div>`;
    if (AD.busy) b += `<div class="spinb wspin"><span class="gspin"></span>Henter …</div>`;
    else if (AD.tab === "rapporter") b += adminReports();
    else if (AD.tab === "testere") b += adminTesters();
    else if (AD.tab === "bruk") b += adminUse();
    else if (AD.tab === "undersokelse") b += adminSurvey();
    else b += adminContent();
    root.innerHTML = `<div class="wh"><h2>Admin</h2><button type="button" data-w="refresh">Oppdater</button><button type="button" data-w="close">Lukk</button></div><div class="wb">${b}</div>`;
  }
  function adminReports() {
    const all = groups(), cnt = s => all.filter(x => x.status === s).length;
    const list = AD.filter === "alle" ? all : all.filter(x => x.status === AD.filter);
    let b = `<p class="wm">Ukentlig rutine: gå gjennom nye saker, merk dem «Skal fikses» eller «Ikke en feil», og kopier sakene som skal fikses til Claude. Når du laster opp den nye deck.json under Innhold, blir de merket som rettet, og testerne ser det.</p>`;
    b += `<div class="wt wt2">${[["ny", "Nye"], ["skal", "Skal fikses"], ["lansert", "Rettet"], ["avvist", "Ikke feil"], ["alle", "Alle"]].map(([k, l]) => `<button type="button" data-w="filter" data-k="${k}" aria-pressed="${AD.filter === k}">${l}${k !== "alle" && cnt(k) ? " " + cnt(k) : ""}</button>`).join("")}</div>`;
    if (list.length) b += `<button type="button" class="wbtn p" data-w="copyrep">Kopier ${list.length === 1 ? "saken" : "disse " + list.length + " sakene"} til Claude</button>`;
    b += `<div class="wl">` + list.map((x, i) => {
      const k0 = x.list[0].kontekst || {}, el = elText(x), open = AD.vis[x.key];
      const acts = x.status === "ny" ? `<button type="button" class="p" data-w="st" data-v="skal" data-i="${i}">Skal fikses</button><button type="button" data-w="st" data-v="avvist" data-i="${i}">Ikke en feil</button>`
        : x.status === "skal" ? `<button type="button" data-w="st" data-v="ny" data-i="${i}">Tilbake til ny</button><button type="button" data-w="st" data-v="avvist" data-i="${i}">Ikke en feil</button>`
        : `<button type="button" data-w="st" data-v="ny" data-i="${i}">Åpne igjen</button>`;
      return `<div class="wi"><div class="t"><span>${esc(KINDN[x.kind] || x.kind)}${x.el && x.el.tema ? " · " + esc(x.el.tema) : ""}${x.list.length > 1 ? ` <span class="pill u">${x.list.length} rapporter</span>` : ""}</span><span class="pill ${x.pri === 3 ? "d" : x.pri === 2 ? "v" : "u"}">${PRIN[x.pri]}</span></div>
        ${x.kind !== "app" && x.title ? `<div class="x"><b>${esc(x.title)}</b></div>` : ""}
        ${x.kind === "app" ? `<div class="s">Hvor: ${esc(viewName(k0.view || "") + (k0.tab && k0.tab !== k0.view ? " (" + viewName(k0.tab) + ")" : ""))}</div>` : k0.ctx ? `<div class="s">Hvor: ${esc(k0.ctx)}</div>` : ""}
        ${x.list.map(r => { const k = r.kontekst || {}; return `<div class="x">• <b>${esc(r.type || "Rapport")}</b> #${r.id}${k.sel ? ` · valgte «${esc(k.sel)}»` : ""}<br>${esc(r.tekst || "(ingen tekst)")}<br><span class="s">${esc(navnOf(r.user_id) || "Ukjent")} · ${esc(fmtDateTime(r.opprettet))}${x.kind === "app" ? " · " + esc(deviceText(k.enhet)) : ""}${r.status && r.status !== "ny" ? " · " + esc(STATN[r.status] || r.status) + (r.versjon ? " i " + esc(r.versjon) : "") : ""}${r.svar ? " · svar: " + esc(r.svar) : ""}</span></div>`; }).join("")}
        ${el ? `<button type="button" class="wlink" data-w="vis" data-i="${i}">${open ? "Skjul" : "Vis"} ${x.kind === "mc" ? "spørsmålet" : "innholdet"}</button>${open ? `<div class="x wpre">${esc(el)}</div>` : ""}` : ""}
        <div class="a">${acts}<button type="button" data-w="svar" data-i="${i}">Svar testeren</button></div></div>`;
    }).join("") + `</div>`;
    if (!list.length) b += `<p class="wm">${all.length ? "Ingen saker her." : "Ingen rapporter ennå."}</p>`;
    AD.list = list;
    return b;
  }
  function adminTesters() {
    let b = `<p class="wm">Send lenken til testerne. De lager bruker selv, og du godkjenner dem her med en sluttdato. Etter sluttdatoen stenges appen for dem.</p><button type="button" class="wbtn p" data-w="copylink">Kopier lenken til appen</button>`;
    const venter = AD.testere.filter(t => !t.utloper && !(t.id === ST.uid && ST.admin));
    b += `<div class="wl">` + venter.concat(AD.testere.filter(t => !venter.includes(t))).map(t => {
      const [lbl, cls] = stateOf(t), a = AD.aktiv[t.id], me = t.id === ST.uid && ST.admin;
      const akt = a ? `Sist aktiv ${fmtDateTime(a.sist)} · ${a.svar} svar · ${a.dager} ${a.dager === 1 ? "dag" : "dager"}` : "Har ikke øvd ennå";
      let acts = "";
      if (!me) {
        if (!t.utloper) acts = `<select data-w="dager" data-id="${t.id}" aria-label="Antall dager">${[7, 14, 21, 30, 60].map(d => `<option value="${d}"${d === 21 ? " selected" : ""}>${d} dager</option>`).join("")}</select><button type="button" class="p" data-w="godkjenn" data-id="${t.id}">Godkjenn</button>`;
        else if (new Date(t.utloper).getTime() > Date.now()) acts = `<button type="button" data-w="forleng" data-id="${t.id}">Forleng 7 dager</button><button type="button" class="d" data-w="avslutt" data-id="${t.id}">Avslutt nå</button>`;
        else acts = `<button type="button" class="p" data-w="forleng" data-id="${t.id}">Gi 7 dager til</button>`;
      }
      return `<div class="wi"><div class="t"><span>${esc(t.navn || "Uten navn")}</span><span class="pill ${cls}">${esc(lbl)}</span></div><div class="s">${esc(showUser(t.epost))}</div><div class="s">${esc(me ? "Det er deg" : akt)}${AD.svart[t.id] ? " · har svart på undersøkelsen" : ""}</div>${acts ? `<div class="a">${acts}</div>` : ""}</div>`;
    }).join("") + `</div>`;
    if (!AD.testere.length) b += `<p class="wm">Ingen har registrert seg ennå.</p>`;
    return b;
  }
  function useStats() {
    const H = AD.hend || [], me = ST.uid, ev = H.filter(h => h.user_id !== me);
    const users = {}, days = {}, okts = {}, acts = {}, views = {}, errs = {};
    const u = id => users[id] || (users[id] = { okt: new Set(), sek: 0, dager: new Set(), sist: "", app: false, enhet: "" });
    for (const h of ev) {
      const x = u(h.user_id), d = String(h.tid).slice(0, 10), data = h.data || {};
      x.okt.add(h.okt); x.dager.add(d); if (h.tid > x.sist) x.sist = h.tid;
      const D = days[d] || (days[d] = { users: new Set(), okt: new Set(), sek: 0 }); D.users.add(h.user_id); D.okt.add(h.okt);
      const O = okts[h.okt] || (okts[h.okt] = { sek: 0 });
      if (h.type === "start") { if (data.app) x.app = true; x.enhet = deviceText(data); }
      if (h.type === "bruk") {
        const s = +data.sek || 0; x.sek += s; D.sek += s; O.sek += s;
        for (const [k, n] of Object.entries(data.handlinger || {})) { const A = acts[k] || (acts[k] = { n: 0, users: new Set() }); A.n += +n || 0; A.users.add(h.user_id); }
        for (const [k, n] of Object.entries(data.visninger || {})) { const V = views[k] || (views[k] = { sek: 0, users: new Set() }); V.sek += +n || 0; V.users.add(h.user_id); }
      }
      if (h.type === "feil") { const key = data.melding || "?"; const E = errs[key] || (errs[key] = { n: 0, users: new Set(), sist: "", versjon: "", kilde: "", visning: "", enhet: "" }); E.n++; E.users.add(h.user_id); if (h.tid > E.sist) { E.sist = h.tid; E.versjon = data.versjon || ""; E.kilde = (data.kilde || "") + (data.linje ? ":" + data.linje : ""); E.visning = data.visning || ""; E.enhet = deviceText(data); } }
    }
    const areas = {};
    for (const [k, A] of Object.entries(acts)) { const base = k.split(":")[0], an = AREAOF[k] || AREAOF[base] || "Annet"; const R = areas[an] || (areas[an] = { n: 0, users: new Set() }); R.n += A.n; A.users.forEach(x => R.users.add(x)); }
    return { users, days, okts, acts, views, errs, areas };
  }
  function adminUse() {
    if (!AD.hend) return "";
    const S = useStats(), uids = Object.keys(S.users), godkjent = AD.testere.filter(t => t.utloper && !(t.id === ST.uid && ST.admin)).length;
    const now = Date.now(), active7 = uids.filter(id => now - new Date(S.users[id].sist).getTime() < 7 * DAY).length;
    const oktL = Object.values(S.okts), totMin = Math.round(oktL.reduce((a, o) => a + o.sek, 0) / 60), snitt = oktL.length ? Math.round(totMin / oktL.length) : 0;
    let b = `<p class="wm">Bruken logges som økter, tid, hvilke knapper og skjermer som brukes, og tekniske feil. Ikke hva testerne svarer. Dine egne økter er holdt utenfor.</p>`;
    b += `<div class="wgrid"><div><b>${godkjent}</b><span>godkjente testere</span></div><div><b>${active7}</b><span>aktive siste 7 dager</span></div><div><b>${oktL.length}</b><span>økter</span></div><div><b>${snitt} min</b><span>snitt per økt</span></div><div><b>${uids.filter(id => S.users[id].app).length} av ${uids.length}</b><span>bruker installert app</span></div><div><b>${Object.values(S.errs).reduce((a, e) => a + e.n, 0)}</b><span>tekniske feil</span></div></div>`;
    b += `<button type="button" class="wbtn p" data-w="copyuse">Kopier analysen til Claude</button><button type="button" class="wbtn" data-w="csv">Last ned rådata (CSV)</button>`;
    const first = Object.keys(S.days).sort()[0], dl = [];
    for (let i = 0; i < 21; i++) { const d = new Date(now - i * DAY).toISOString().slice(0, 10); if (first && d < first) break; dl.push([d, S.days[d]]); }
    const maxU = Math.max(1, ...dl.map(([, D]) => D ? D.users.size : 0));
    if (dl.length) b += `<h3 class="wh3">Aktive per dag</h3><div class="wtab">${dl.map(([d, D]) => `<div class="wrow"><span>${esc(fmtDate(d + "T12:00:00"))}</span>${statsBar(D ? D.users.size : 0, maxU)}<span class="num">${D ? D.users.size : 0} · ${D ? Math.round(D.sek / 60) : 0} min</span></div>`).join("")}</div>`;
    const areas = Object.entries(S.areas).sort((a, b) => b[1].n - a[1].n), maxA = Math.max(1, ...areas.map(([, A]) => A.n));
    b += `<h3 class="wh3">Funksjoner</h3><div class="wtab">${areas.map(([n, A]) => `<div class="wrow"><span>${esc(n)}</span>${statsBar(A.n, maxA)}<span class="num">${A.n} · ${A.users.size} pers.</span></div>`).join("") || `<p class="wm">Ingen bruk logget ennå.</p>`}</div>`;
    const top = Object.entries(S.acts).sort((a, b) => b[1].n - a[1].n).slice(0, 15);
    if (top.length) b += `<h3 class="wh3">Mest brukte knapper</h3><div class="wtab">${top.map(([k, A]) => `<div class="wrow"><span>${esc(LABEL[k] || LABEL[k.split(":")[0]] || k)}</span><span class="num">${A.n} · ${A.users.size} pers.</span></div>`).join("")}</div>`;
    const vs = Object.entries(S.views).sort((a, b) => b[1].sek - a[1].sek).slice(0, 12);
    if (vs.length) b += `<h3 class="wh3">Tid per skjerm</h3><div class="wtab">${vs.map(([k, V]) => `<div class="wrow"><span>${esc(viewName(k))}</span><span class="num">${Math.round(V.sek / 60)} min · ${V.users.size} pers.</span></div>`).join("")}</div>`;
    b += `<h3 class="wh3">Per tester</h3><div class="wl">${uids.sort((a, c) => S.users[c].sek - S.users[a].sek).map(id => { const x = S.users[id], a = AD.aktiv[id]; return `<div class="wi"><div class="t"><span>${esc(navnOf(id) || "Ukjent")}</span><span class="pill ${x.app ? "ok" : "u"}">${x.app ? "Installert" : "Nettleser"}</span></div><div class="s">${x.okt.size} økter · ${Math.round(x.sek / 60)} min · ${x.dager.size} dager · sist ${esc(fmtDateTime(x.sist))}${a ? " · " + a.svar + " svar" : ""}</div>${x.enhet ? `<div class="s">${esc(x.enhet)}</div>` : ""}</div>`; }).join("")}</div>`;
    const errs = Object.entries(S.errs).sort((a, b) => b[1].n - a[1].n);
    if (errs.length) b += `<h3 class="wh3">Tekniske feil</h3><div class="wl">${errs.map(([m, E]) => `<div class="wi"><div class="t"><span>${esc(m)}</span><span class="pill d">${E.n}×</span></div><div class="s">${E.users.size} pers. · sist ${esc(fmtDateTime(E.sist))} · ${esc(viewName(E.visning || ""))} · ${esc(E.kilde)} · app ${esc(E.versjon)}</div><div class="s">${esc(E.enhet)}</div></div>`).join("")}</div>`;
    return b;
  }
  function useText() {
    const S = useStats();
    const lines = [`Bruk av ${BRAND} (testversjon), hentet ${fmtDateTime(new Date().toISOString())}. App ${APP_VER}, innhold ${deckVersion()}.`, ""];
    lines.push("Per tester: navn | økter | minutter | dager | installert | sist aktiv | antall svar");
    for (const [id, x] of Object.entries(S.users)) lines.push(`${navnOf(id) || id} | ${x.okt.size} | ${Math.round(x.sek / 60)} | ${x.dager.size} | ${x.app ? "ja" : "nei"} | ${fmtDateTime(x.sist)} | ${AD.aktiv[id] ? AD.aktiv[id].svar : 0}`);
    lines.push("", "Funksjoner: område | handlinger | personer");
    for (const [n, A] of Object.entries(S.areas).sort((a, b) => b[1].n - a[1].n)) lines.push(`${n} | ${A.n} | ${A.users.size}`);
    lines.push("", "Knapper: handling | antall | personer");
    for (const [k, A] of Object.entries(S.acts).sort((a, b) => b[1].n - a[1].n)) lines.push(`${LABEL[k] || k} (${k}) | ${A.n} | ${A.users.size}`);
    lines.push("", "Tid per skjerm: skjerm | minutter | personer");
    for (const [k, V] of Object.entries(S.views).sort((a, b) => b[1].sek - a[1].sek)) lines.push(`${viewName(k)} | ${Math.round(V.sek / 60)} | ${V.users.size}`);
    const errs = Object.entries(S.errs); if (errs.length) { lines.push("", "Tekniske feil: melding | antall | personer | sist | skjerm | kilde | app"); for (const [m, E] of errs) lines.push(`${m} | ${E.n} | ${E.users.size} | ${fmtDateTime(E.sist)} | ${E.visning} | ${E.kilde} | ${E.versjon}`); }
    return lines.join("\n");
  }
  function csvText() {
    const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const rows = [["tid", "tester", "okt", "type", "data"].join(";")];
    for (const h of AD.hend || []) rows.push([h.tid, navnOf(h.user_id) || h.user_id, h.okt, h.type, JSON.stringify(h.data || {})].map(q).join(";"));
    return "﻿" + rows.join("\n");
  }
  function surveyStats() {
    const L = (AD.unders || []).filter(r => r.versjon === SURVEY.v && r.user_id !== ST.uid).map(r => Object.assign({ tid: r.tid }, (r.svar || {}).svar || {}, { kom: (r.svar || {}).kommentarer || {} }));
    const n = L.length, nps = L.map(x => x.nps).filter(v => typeof v === "number");
    const pro = nps.filter(v => v >= 9).length, det = nps.filter(v => v <= 6).length;
    const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
    const num = k => L.map(x => x[k]).filter(v => typeof v === "number");
    const umux = L.filter(x => typeof x.behov === "number" && typeof x.lett === "number").map(x => ((x.behov - 1) + (x.lett - 1)) / 12 * 100);
    const tell = (k, list, ingen) => list.map(([id, l]) => [l, L.filter(x => (x[k] || []).includes(id)).length]).sort((a, b) => b[1] - a[1]).concat([[ingen, L.filter(x => (x[k] || []).includes("ingen")).length]]);
    const H = (AD.svhend || []).filter(h => h.user_id !== ST.uid), who = e => new Set(H.filter(h => (h.data || {}).hendelse === e).map(h => h.user_id)).size;
    return { L, n, nps, npsScore: nps.length ? Math.round(100 * (pro - det) / nps.length) : null, pro, det, umux: avg(umux), behov: avg(num("behov")), lett: avg(num("lett")), ryddig: avg(num("ryddig")), finne: avg(num("finne")),
      rotete: tell("rotete", OMR, "Ingenting var rotete"), darlig: tell("darlig", delerNå(), "Nei, ingenting"),
      deler: delerNå().map(([k, l]) => { const v = L.map(x => (x.deler || {})[k]).filter(v => typeof v === "number"); return [l, avg(v.filter(x => x > 0)), v.filter(x => x > 0).length, v.filter(x => x === 0).length]; }),
      feil: FEILSETT.map((o, i) => [o, L.filter(x => x.feil === i).length]), navn: NAVN.map((o, i) => [o, L.filter(x => x.navn === i).length]), oving: OVING.map((o, i) => [o, L.filter(x => x.oving === i).length]), pris: PRIS.map((o, i) => [o, L.filter(x => x.pris === i).length]),
      vist: who("vist"), utsatt: who("utsatt") };
  }
  const KOM = [["nps", "anbefalingen"], ["umux", "behov og brukervennlighet"], ["rotete", "det som var rotete"], ["deler", "nytten av delene"], ["darlig", "det som fungerte dårlig"], ["feil", "feil i spørsmål eller fasit"], ["oving", "øving"], ["pris", "pris"]];
  const f1 = v => v == null ? "–" : (Math.round(v * 10) / 10).toString().replace(".", ",");
  function adminSurvey() {
    const c = SURVEY.cfg || {}, cf = surveyCfg(), S = surveyStats(), godkjent = AD.testere.filter(t => t.utloper && !(t.id === ST.uid && ST.admin)).length;
    let b = `<p class="wm">Testerne får tilbud om undersøkelsen når de har øvd på ${esc(cf.dager)} ulike dager. Vil de prøve appen lenger først, får de en påminnelse på datoen under, og deretter høyst hver fjerde dag til de har svart. Har noen 3 dager igjen av tilgangen, får de den uansett. Den ligger også under Profil.</p>`;
    b += `<div class="wi"><div class="t"><span>Undersøkelsen er ${cf.on ? "på" : "av"}</span><span class="a" style="margin:0"><button type="button" data-w="svtoggle">${cf.on ? "Slå av" : "Slå på"}</button></span></div><div class="a"><label class="s" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">Påminnelse (2 uker før eksamen) <input type="date" data-w="svdato" value="${esc(c.undersokelse_dato == null ? cf.dato : c.undersokelse_dato)}"></label></div></div>`;
    b += `<div class="wgrid"><div><b>${S.n} av ${godkjent}</b><span>har svart (${S.vist} har fått tilbudet, ${S.utsatt} har utsatt)</span></div><div><b>${S.npsScore == null ? "–" : S.npsScore}</b><span>NPS (${S.pro} anbefaler, ${S.det} kritiske)</span></div><div><b>${S.umux == null ? "–" : Math.round(S.umux)}</b><span>UMUX-Lite (0–100)</span></div><div><b>${f1(S.ryddig)} / ${f1(S.finne)}</b><span>ryddig / lett å finne fram (av 7)</span></div></div>`;
    if (S.n) {
      b += `<button type="button" class="wbtn p" data-w="copysv">Kopier svarene til Claude</button>`;
      const bars = (title, list, max) => `<h3 class="wh3">${esc(title)}</h3><div class="wtab">${list.map(([o, k]) => `<div class="wrow"><span>${esc(o)}</span>${statsBar(k, max)}<span class="num">${k}</span></div>`).join("")}</div>`;
      const maxN = Math.max(1, ...Array.from({ length: 11 }, (_, i) => S.nps.filter(v => v === i).length));
      b += bars("Anbefaling (0–10)", Array.from({ length: 11 }, (_, i) => 10 - i).map(i => [String(i), S.nps.filter(v => v === i).length]), maxN);
      b += `<h3 class="wh3">Helhet og utseende (snitt av 7)</h3><div class="wtab">${[["Dekker behovet", S.behov], ["Lett å bruke", S.lett], ["Ryddig og oversiktlig", S.ryddig], ["Lett å finne fram", S.finne]].map(([l, v]) => `<div class="wrow"><span>${esc(l)}</span>${statsBar(v || 0, 7)}<span class="num">${f1(v)}</span></div>`).join("")}</div>`;
      b += bars("Navnet «" + BRAND + "»", S.navn, S.n);
      b += bars("Rotete eller vanskelig å finne", S.rotete, S.n);
      b += `<h3 class="wh3">Nytte per del (snitt av 5)</h3><div class="wtab">${S.deler.map(([l, a, n, ikke]) => `<div class="wrow"><span>${esc(l)}</span><span class="num">${f1(a)} · ${n} brukte · ${ikke} ikke brukt</span></div>`).join("")}</div>`;
      b += bars("Fungerte dårlig eller unødvendig", S.darlig, S.n);
      b += bars("Har sett feil i spørsmål eller fasit", S.feil, S.n);
      b += bars("Øvd mer eller mindre", S.oving, S.n) + bars("Betalingsvilje per emne", S.pris, S.n);
      const txt = (title, get) => { const l = S.L.map(get).filter(t => String(t || "").trim()); return l.length ? `<h3 class="wh3">${esc(title)}</h3><div class="wl">${l.map(t => `<div class="wi"><div class="x">${esc(t)}</div></div>`).join("")}</div>` : ""; };
      b += txt("Forslag til utseendet", x => x.utseende) + txt("Forslag til navn", x => x.navnforslag);
      b += txt("Det beste", x => x.best) + txt("Bør bli bedre eller mangler", x => x.bedre) + txt("Andre kommentarer", x => x.annet);
      for (const [k, l] of KOM) b += txt("Kommentarer om " + l, x => x.kom[k]);
    } else b += `<p class="wm">Ingen svar ennå.</p>`;
    return b;
  }
  function surveyText() {
    const S = surveyStats(), lst = a => a.map(([o, k]) => o + " " + k).join(", ");
    const l = [`Spørreundersøkelse ${BRAND} (${SURVEY.v}): ${S.n} svar, ${S.vist} har fått tilbudet, ${S.utsatt} har utsatt. NPS ${S.npsScore == null ? "–" : S.npsScore} (${S.pro} anbefaler, ${S.det} kritiske). UMUX-Lite ${S.umux == null ? "–" : Math.round(S.umux)}.`,
      `Snitt av 7: dekker behovet ${f1(S.behov)}, lett å bruke ${f1(S.lett)}, ryddig ${f1(S.ryddig)}, lett å finne fram ${f1(S.finne)}.`, ""];
    l.push("Navnet: " + lst(S.navn), "Rotete eller vanskelig å finne: " + lst(S.rotete), "Fungerte dårlig eller unødvendig: " + lst(S.darlig), "Har sett feil: " + lst(S.feil), "");
    l.push("Nytte per del (snitt av 5 · brukte · ikke brukt):"); for (const [n, a, k, ik] of S.deler) l.push(`- ${n}: ${f1(a)} · ${k} · ${ik}`);
    l.push("", "Øvd mer/mindre: " + lst(S.oving), "Betalingsvilje: " + lst(S.pris), "");
    const navn = (list, ids) => (ids || []).map(id => id === "ingen" ? "ingenting" : ((list.find(x => x[0] === id) || [])[1] || id)).join(", ") || "–";
    S.L.forEach((x, i) => {
      l.push(`Svar ${i + 1}: anbefaling ${x.nps}, behov ${x.behov ?? "–"}, lett ${x.lett ?? "–"}, ryddig ${x.ryddig ?? "–"}, finne fram ${x.finne ?? "–"}, navnet ${x.navn != null ? NAVN[x.navn] : "–"}, rotete: ${navn(OMR, x.rotete)}, dårlig: ${navn(DELER, x.darlig)}, feil sett: ${x.feil != null ? FEILSETT[x.feil] : "–"}, øving ${x.oving != null ? OVING[x.oving] : "–"}, pris ${x.pris != null ? PRIS[x.pris] : "–"}`);
      for (const [k, v] of Object.entries({ "Forslag til utseendet": x.utseende, "Forslag til navn": x.navnforslag, "Det beste": x.best, "Bør bli bedre": x.bedre, "Annet": x.annet })) if (String(v || "").trim()) l.push(`  ${k}: ${v}`);
      for (const [k, t] of KOM) if (String(x.kom[k] || "").trim()) l.push(`  Kommentar om ${t}: ${x.kom[k]}`);
    });
    return l.join("\n");
  }
  function adminContent() {
    const m = AD.meta, d = window.DECK || {}, e = d.endringer || null;
    let b = `<p class="wm">Spørsmålene ligger i filen deck.json i en låst lagringsbøtte. Bare godkjente testere og du kan hente den. Last opp en ny fil én gang i uken med rettelsene, så får testerne den neste gang de åpner appen.</p>`;
    b += `<div class="wi"><div class="t"><span>deck.json</span><span class="pill ${m ? "ok" : "v"}">${m ? "Lastet opp" : "Mangler"}</span></div><div class="s">${m ? "Oppdatert " + esc(fmtDateTime(m.updated_at || m.created_at)) + (m.metadata && m.metadata.size ? " · " + Math.round(m.metadata.size / 1024) + " KB" : "") : "Last opp filen du fikk fra Claude."}</div>${booted ? `<div class="s">Versjon i appen: ${esc(deckVersion())}${e && e.rettet ? " · " + e.rettet.length + " rettede rapporter" : ""}</div>` : ""}</div>`;
    b += `<label class="wbtn p wfile">Velg ny deck.json<input type="file" accept=".json,application/json" data-w="fil"></label>`;
    return b + adminPush();
  }
  // Varsler: status for funksjonen, sjekken hvert 5. minutt og hvem som har slått på påminnelse.
  function adminPush() {
    const P = AD.push || {}, s = P.st || {}, ping = P.ping || {};
    const fnTxt = ping.ok ? "svarer" + (ping.versjon ? " (versjon " + ping.versjon + ")" : "") : ping.status === 404 ? "finnes ikke ennå" : ping.status === 401 ? "krever nøkkel. Slå av «Verify JWT with legacy secret» under funksjonens Details" : ping.status ? "svarer med feil " + ping.status + (ping.feil ? ": " + ping.feil : "") : "ikke funnet (" + (ping.feil || "fikk ikke kontakt") + "). Sjekk at den heter paminnelser og at «Verify JWT with legacy secret» er av";
    const on = !!(ping.ok && s.url && s.cron && s.nokkel);
    let h = `<h3 class="wh3">Varsler på telefonen</h3><p class="wm">Testere som slår på Daglig påminnelse, får et varsel de dagene de ikke har øvd. På påminnelsesdatoen for undersøkelsen får de som ikke har svart, et varsel om den i stedet.</p>`;
    h += `<div class="wi"><div class="t"><span>Påminnelser</span><span class="pill ${on ? "ok" : "v"}">${on ? "På" : "Ikke på ennå"}</span></div>`;
    h += `<div class="s">Funksjonen paminnelser: ${esc(fnTxt)}</div>`;
    if (P.stErr) h += `<div class="s">Databasen: ${esc(P.stErr)}. Har du kjørt den nyeste oppsett.sql?</div>`;
    else h += `<div class="s">Sjekk hvert 5. minutt: ${s.cron ? "på" : "av"}${s.url ? "" : " · funksjonen er ikke koblet til ennå"}</div><div class="s">${s.personer || 0} har slått på påminnelse (${s.enheter || 0} ${s.enheter === 1 ? "enhet" : "enheter"})</div>`;
    if (s.sist && s.sist.tid) h += `<div class="s">Sist sendt ${esc(fmtDateTime(s.sist.tid))}: ${s.sist.sendt || 0} varsler${s.sist.feil ? ", " + s.sist.feil + " feil" : ""}</div>`;
    for (const f of (s.feil || []).slice(0, 3)) h += `<div class="s">Feil på ${esc(f.enhet || "en enhet")}: ${esc(f.feil)}</div>`;
    h += `</div>`;
    if (!on) h += `<button type="button" class="wbtn p" data-w="pushstart">Slå på varsler</button>`;
    h += `<button type="button" class="wbtn" data-w="pushtest">Send testvarsel til meg</button>`;
    return h;
  }
  async function adminClick(e) {
    const b = e.target.closest("[data-w]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
    const w = b.dataset.w, id = b.dataset.id;
    AD.msg = ""; AD.err = "";
    try {
      if (w === "close") { closeAdmin(); if (!booted) enter(); return; }
      if (w === "refresh") return adminLoad();
      if (w === "tab") { AD.tab = b.dataset.k; return adminLoad(); }
      if (w === "filter") { AD.filter = b.dataset.k; return adminRender(); }
      if (w === "vis") { const x = AD.list[+b.dataset.i]; if (x) AD.vis[x.key] = !AD.vis[x.key]; return adminRender(); }
      if (w === "copylink") { await copy(location.origin + location.pathname); AD.msg = "Lenken er kopiert."; return adminRender(); }
      if (w === "copyrep") { await copy(exportText(AD.list || [])); AD.msg = "Kopiert. Lim sakene inn i chatten med Claude."; return adminRender(); }
      if (w === "st" || w === "svar") {
        const x = AD.list[+b.dataset.i]; if (!x) return;
        const patch = { oppdatert: new Date().toISOString() };
        if (w === "st") { patch.status = b.dataset.v; if (b.dataset.v === "ny") patch.versjon = null; }
        if (w === "svar" || b.dataset.v === "avvist") {
          const t = prompt(w === "svar" ? "Svar til testeren (vises under «Mine tilbakemeldinger»):" : "Kort begrunnelse til testeren (valgfritt):", x.list[0].svar || "");
          if (t === null) return; if (t.trim() || w === "svar") patch.svar = t.trim().slice(0, 500);
        }
        const ids = x.list.map(r => r.id);
        const { error } = await sb.from("rapporter").update(patch).in("id", ids); if (error) throw error;
        for (const r of AD.rapporter) if (ids.includes(r.id)) Object.assign(r, patch);
        AD.msg = w === "svar" ? "Svaret er lagret." : "Saken er merket «" + (STATN[patch.status] || patch.status) + "».";
        return adminRender();
      }
      if (w === "godkjenn") {
        const sel = document.querySelector(`select[data-w="dager"][data-id="${id}"]`), d = sel ? +sel.value : 21;
        const t = AD.testere.find(x => x.id === id);
        const { error } = await sb.from("testere").update(Object.assign({ utloper: new Date(Date.now() + d * DAY).toISOString() }, t && !t.godkjent ? { godkjent: new Date().toISOString() } : {})).eq("id", id); if (error) throw error;
        AD.msg = "Godkjent i " + d + " dager."; return adminLoad();
      }
      if (w === "forleng") {
        const t = AD.testere.find(x => x.id === id); const base = t && t.utloper && new Date(t.utloper).getTime() > Date.now() ? new Date(t.utloper).getTime() : Date.now();
        const { error } = await sb.from("testere").update({ utloper: new Date(base + 7 * DAY).toISOString() }).eq("id", id); if (error) throw error;
        AD.msg = "Forlenget med 7 dager."; return adminLoad();
      }
      if (w === "avslutt") {
        if (!confirm("Avslutte testen for denne personen nå? Appen stenges for dem.")) return;
        const { error } = await sb.from("testere").update({ utloper: new Date().toISOString() }).eq("id", id); if (error) throw error;
        AD.msg = "Tilgangen er avsluttet."; return adminLoad();
      }
      if (w === "copyuse") { await copy(useText()); AD.msg = "Kopiert. Lim analysen inn i chatten med Claude."; return adminRender(); }
      if (w === "csv") { download("glemfri-bruk-" + new Date().toISOString().slice(0, 10) + ".csv", csvText()); AD.msg = "Filen lastes ned."; return adminRender(); }
      if (w === "copysv") { await copy(surveyText()); AD.msg = "Kopiert. Lim svarene inn i chatten med Claude."; return adminRender(); }
      if (w === "pushstart") {
        AD.busy = true; adminRender();
        const ping = await pushPing(); AD.busy = false;
        if (!ping.ok) { await adminLoad(); AD.err = ping.status === 401 ? "Funksjonen paminnelser krever nøkkel. Slå av «Verify JWT with legacy secret» under funksjonens Details i Supabase, og trykk igjen." : "Fant ikke funksjonen paminnelser. Lag den i Supabase (Edge Functions → Deploy a new function → Via Editor), kall den paminnelser, og slå av «Verify JWT with legacy secret». Trykk så igjen."; return adminRender(); }
        const { data, error } = await sb.rpc("start_varsler", { p_url: FN_URL }); if (error) throw error;
        PUSH.key = undefined;
        AD.msg = data && data.cron ? "Varsler er på. Slå på Daglig påminnelse under Profil → Innstillinger på telefonen din, og send et testvarsel." : "Funksjonen er koblet til, men sjekken hvert 5. minutt kom ikke i gang (" + ((data && data.feil) || "ukjent feil") + "). Slå på pg_cron under Integrations → Cron i Supabase, og trykk igjen.";
        return adminLoad();
      }
      if (w === "pushtest") {
        const { data: n, error } = await sb.rpc("test_varsel"); if (error) throw error;
        if (!n) { AD.err = "Du har ingen enheter med varsler ennå. Slå på Daglig påminnelse under Profil → Innstillinger på telefonen din, tillat varsler, og trykk igjen."; return adminRender(); }
        const r = await fetch(FN_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kilde: "test" }) });
        const j = await r.json().catch(() => ({}));
        if (j.ok && j.sendt) AD.msg = "Testvarsel sendt til " + j.sendt + (j.sendt === 1 ? " enhet" : " enheter") + ". Det kommer om noen sekunder." + (j.feil && j.feil.length ? " Feil: " + j.feil.join("; ") : "");
        else { await adminLoad(); AD.err = "Fikk ikke sendt testvarsel" + (j.feil ? ": " + [].concat(j.feil).join("; ") : " (svar " + r.status + ")") + "."; return adminRender(); }
        return adminLoad();
      }
      if (w === "svtoggle") {
        const v = (SURVEY.cfg || {}).undersokelse === "av" ? "på" : "av";
        const { error } = await sb.from("innstillinger").upsert({ nokkel: "undersokelse", verdi: v }); if (error) throw error;
        SURVEY.cfg = Object.assign({}, SURVEY.cfg, { undersokelse: v }); AD.msg = "Undersøkelsen er slått " + v + "."; return adminRender();
      }
    } catch (x) { AD.err = errText(x); adminRender(); }
  }
  async function adminChange(e) {
    const el = e.target; if (!el || !el.dataset) return;
    if (el.dataset.w === "svdato") {
      try { const { error } = await sb.from("innstillinger").upsert({ nokkel: "undersokelse_dato", verdi: el.value || "" }); if (error) throw error; SURVEY.cfg = Object.assign({}, SURVEY.cfg, { undersokelse_dato: el.value }); AD.msg = el.value ? "Påminnelsen kommer " + fmtDate(el.value + "T12:00:00") + "." : "Påminnelsen er slått av. Testerne får bare tilbudet etter " + surveyCfg().dager + " dager."; }
      catch (x) { AD.err = errText(x); }
      return adminRender();
    }
    if (el.dataset.w !== "fil" || !el.files || !el.files[0]) return;
    const file = el.files[0]; AD.msg = ""; AD.err = "";
    try {
      const txt = await file.text(); let deck;
      try { deck = JSON.parse(txt); } catch (x) { throw { message: "Filen er ikke gyldig JSON." }; }
      if (!deck || !Array.isArray(deck.mc) || !Array.isArray(deck.ex)) throw { message: "Dette ser ikke ut som en deck.json fra Glemfri." };
      AD.busy = true; adminRender();
      const { error } = await sb.storage.from(BUCKET).upload(DECK, new Blob([txt], { type: "application/json" }), { upsert: true, contentType: "application/json", cacheControl: "60" });
      if (error) throw error;
      // Endringsloggen i filen merker rapportene som er rettet, så testerne ser «Rettet i …».
      const en = deck.endringer || {}, ids = (en.rettet || []).map(Number).filter(Boolean);
      let marked = 0;
      if (ids.length) { const r = await sb.from("rapporter").update({ status: "lansert", versjon: en.versjon || deck.built || "", oppdatert: new Date().toISOString() }).in("id", ids); if (!r.error) marked = ids.length; }
      await clearDeck();
      AD.msg = "Lastet opp" + (en.versjon ? " «" + en.versjon + "»" : "") + ": " + deck.mc.length + " flervalg og " + deck.ex.length + " fritekstoppgaver." + (marked ? " " + marked + " rapporter er merket som rettet." : "") + " Testerne får det nye innholdet neste gang de åpner appen.";
      AD.meta = await deckMeta().catch(() => null);
      if (!booted) { AD.busy = false; closeAdmin(); return enter(); }
    } catch (x) { AD.err = errText(x); }
    AD.busy = false; adminRender();
  }
  function download(name, text) {
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {} ta.remove(); return true;
  }

  // ---------- etter oppstart: velkomst for testere, nyheter, admin-oversikt og installering ----------
  async function afterBoot(st, upgraded) {
    startLogging();
    if (st.admin) {
      const c = await adminCounts();
      if ((c.nye || c.venter) && readLocal().admNote !== new Date().toISOString().slice(0, 10)) {
        writeLocal({ admNote: new Date().toISOString().slice(0, 10) });
        showCard({ title: "Siden sist", html: esc(ADMSUM) + ".", buttons: [{ label: "Åpne adminpanelet", onClick: () => openAdmin(c.venter ? "testere" : "rapporter") }] });
      }
    } else {
      await surveyLoad();
      if (LOG.cur === "hjem") surveyMaybe();
      if (!readLocal().introSeen) {
        showCard({ title: "Takk for at du tester " + BRAND + "!", html: `Ser du en feil eller noe uklart? Trykk <b>⋯</b> øverst og velg <b>Rapporter feil</b>. Under «Mine tilbakemeldinger» ser du når det er rettet.`, buttons: [{ label: "Skjønner" }], onClose: () => writeLocal({ introSeen: true }) });
      }
      const en = (window.DECK || {}).endringer;
      if (upgraded && en && en.versjon && readLocal().seenVer !== en.versjon) {
        let mine = 0; try { await loadReportStatus(); mine = Object.values(RSTAT || {}).filter(s => s.status === "lansert" && s.versjon === en.versjon).length; } catch (e) {}
        const notes = (en.notater || []).slice(0, 4).map(n => `<li>${esc(n)}</li>`).join("");
        showCard({ title: "Nytt i " + BRAND + " · " + en.versjon, html: (notes ? `<ul class="gul">${notes}</ul>` : "") + (mine ? `<p>${mine} av rapportene dine er rettet. Takk!</p>` : ""), buttons: [{ label: "Fint" }], onClose: () => { writeLocal({ seenVer: en.versjon }); logEvent("oppdatering_sett", { versjon: en.versjon }); } });
      } else if (en && en.versjon && !readLocal().seenVer) writeLocal({ seenVer: en.versjon });
      // Trykk på varselet om undersøkelsen åpner den.
      if (/[?&]undersokelse=1/.test(location.search)) {
        try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
        if (SURVEY.done === false && surveyCfg().on) setTimeout(() => { if (!document.getElementById("wsurvey")) openSurvey("varsel"); }, 900);
      }
      setTimeout(() => { pushOffer().catch(() => {}); }, 2500);
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => {
      if (e.data && e.data.glemfri === "undersokelse" && ST && !ST.admin && SURVEY.done === false && !document.getElementById("wsurvey")) openSurvey("varsel");
    });
    if (!standalone() && !readLocal().noInstall && (readLocal().introSeen || st.admin)) setTimeout(installBanner, 6000);
  }

  // ---------- start ----------
  async function start() {
    injectCss();
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) { navigator.serviceWorker.register("sw.js").catch(() => {}); }
    if (!CFG.url || !CFG.key || /DIN-|xxxx/i.test(CFG.url + CFG.key) || !window.supabase || typeof window.supabase.createClient !== "function") return screenNotConfigured();
    sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "glemfri-auth" } });
    const isRecovery = /type=recovery/.test(location.hash + location.search);
    sb.auth.onAuthStateChange((ev, s) => { session = s; if (ev === "PASSWORD_RECOVERY" && !booted) { recovering = true; screenRecovery(); } });
    let s = null;
    try { const { data } = await sb.auth.getSession(); s = data.session; } catch (e) {}
    session = s;
    if (isRecovery || recovering) { recovering = true; screenRecovery(); return; }
    if (!session) return screenLogin();
    await enter();
  }
  start();
})();
