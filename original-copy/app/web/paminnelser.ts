// Glemfri · paminnelser (Supabase Edge Function)
// Sender påminnelser fra Glemfri som varsler på telefonen (Web Push). Databasen sjekker hvert 5. minutt om noen
// skal ha varsel, og kaller da denne funksjonen. Adminpanelet kaller den også når du slår på varsler eller sender et testvarsel.
//
// Slik legger du den inn: Supabase → Edge Functions → Deploy a new function → Via Editor. Kall funksjonen paminnelser,
// erstatt all koden i editoren med denne filen og trykk Deploy function. Slå deretter av «Verify JWT with legacy secret»
// under funksjonens Details og lagre.
//
// Du trenger ikke legge inn noen nøkler. Funksjonen kobler seg til databasen med SUPABASE_DB_URL, som Supabase gir den
// automatisk, og lager selv nøklene som varslene signeres med (de ligger i skjemaet privat i databasen).
// Hvem som får varsel og når, bestemmes av databasefunksjonen public.varsler_klare() i oppsett.sql.
import postgres from "npm:postgres@3.4.7";

const VERSJON = "1";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 15 });
let q = (text: string, params: unknown[] = []) => sql.unsafe(text, params as never[]) as unknown as Promise<Record<string, any>[]>;
// Brukes bare av testene, som kjører funksjonen mot en lokal database.
export function brukDatabase(fn: typeof q) { q = fn; NOKLER = null; }

export const TEKST: Record<string, (app: string) => { title: string; body: string; url: string; tag: string }> = {
  daglig: () => ({ title: "Tid for dagens økt", body: "Du har ikke øvd i dag ennå. En kort økt holder.", url: "./", tag: "glemfri-daglig" }),
  undersokelse: app => ({ title: "Har du tre minutter?", body: `Svar på undersøkelsen om ${app}. Det hjelper oss å gjøre appen bedre.`, url: "./?undersokelse=1", tag: "glemfri-undersokelse" }),
  test: app => ({ title: "Varsler er på", body: `Slik ser påminnelsen fra ${app} ut.`, url: "./", tag: "glemfri-test" })
};

// ---------- base64url og bytes ----------
const enc = new TextEncoder();
export function b64u(buf: ArrayBuffer | ArrayBufferView): string {
  const b = ArrayBuffer.isView(buf) ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) : new Uint8Array(buf); let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64u(s: string) {
  const t = s.replace(/-/g, "+").replace(/_/g, "/"), p = t + "===".slice((t.length + 3) % 4), r = atob(p), b = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i);
  return b;
}
function concat(...parts: ArrayLike<number>[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hmac(key: BufferSource, data: BufferSource) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// ---------- nøkler (VAPID) ----------
type Nokler = { offentlig: string; privat: CryptoKey };
let NOKLER: Nokler | null = null;
export async function nokler(): Promise<Nokler> {
  if (NOKLER) return NOKLER;
  let rows = await q(`select verdi from privat.nokler where navn = 'vapid'`);
  if (!rows.length) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    const offentlig = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
    // Kjører to samtidig, vinner den første. Begge leser deretter den som ble lagret.
    await q(`insert into privat.nokler (navn, verdi) values ('vapid', $1) on conflict (navn) do nothing`, [JSON.stringify({ offentlig, jwk })]);
    rows = await q(`select verdi from privat.nokler where navn = 'vapid'`);
  }
  const v = JSON.parse(rows[0].verdi);
  const jwk = { kty: "EC", crv: "P-256", x: v.jwk.x, y: v.jwk.y, d: v.jwk.d };
  const privat = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  NOKLER = { offentlig: v.offentlig, privat };
  return NOKLER;
}

// Signert lapp (VAPID, RFC 8292) som viser push-tjenesten at varselet kommer fra oss.
export async function vapid(endepunkt: string, kontakt: string, k: Nokler): Promise<string> {
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endepunkt).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: kontakt })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.privat, enc.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${k.offentlig}`;
}

// Krypterer innholdet slik at bare telefonen kan lese det (aes128gcm, RFC 8291 og 8188).
export async function krypter(p256dh: string, authSecret: string, data: ArrayLike<number>) {
  const uaPub = unb64u(p256dh), auth = unb64u(authSecret);
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const delt = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prkKey = await hmac(auth, delt);
  const ikm = await hmac(prkKey, concat(enc.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(data, new Uint8Array([2]))));
  const head = new Uint8Array(86);
  head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65; head.set(asPub, 21);
  return concat(head, ct);
}

type Rad = { endepunkt: string; p256dh: string; auth: string; opprinnelse: string | null; app: string | null; hva: string; f_daglig: string | null; f_unders: string | null; f_ant: number };

export async function send(r: Rad, k: Nokler, kontaktReserve: string, f: typeof fetch = fetch): Promise<{ status: number; tekst: string }> {
  const app = r.app || "Glemfri", t = (TEKST[r.hva] || TEKST.daglig)(app);
  const kontakt = /^https:\/\//.test(r.opprinnelse || "") && !/localhost|127\.0\.0\.1/.test(r.opprinnelse || "") ? new URL(r.opprinnelse!).origin : kontaktReserve;
  const body = await krypter(r.p256dh, r.auth, enc.encode(JSON.stringify(t)));
  const res = await f(r.endepunkt, {
    method: "POST",
    headers: { Authorization: await vapid(r.endepunkt, kontakt, k), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: r.hva === "test" ? "600" : "14400", Urgency: "normal" },
    body
  });
  let tekst = ""; try { tekst = (await res.text()).slice(0, 300); } catch (_) { /* tomt svar */ }
  return { status: res.status, tekst };
}

// Tar de som skal ha varsel nå, og merker dem i samme operasjon, så to samtidige kjøringer ikke sender dobbelt.
export const TA = `
  with k as (select distinct on (endepunkt) endepunkt, hva from public.varsler_klare() order by endepunkt, prio),
  g as (select v.endepunkt, v.sist_daglig, v.sist_undersokelse, v.ant_undersokelse from public.varsler v join k using (endepunkt))
  update public.varsler v set
    test = case when k.hva = 'test' then false else v.test end,
    sist_daglig = case when k.hva in ('daglig', 'undersokelse') then (now() at time zone v.tidssone)::date else v.sist_daglig end,
    sist_undersokelse = case when k.hva = 'undersokelse' then (now() at time zone v.tidssone)::date else v.sist_undersokelse end,
    ant_undersokelse = v.ant_undersokelse + case when k.hva = 'undersokelse' then 1 else 0 end
  from k join g on g.endepunkt = k.endepunkt
  where v.endepunkt = k.endepunkt
    and (k.hva <> 'test' or v.test)
    and (k.hva <> 'daglig' or v.sist_daglig is distinct from (now() at time zone v.tidssone)::date)
    and (k.hva <> 'undersokelse' or v.sist_undersokelse is distinct from (now() at time zone v.tidssone)::date)
  returning v.endepunkt, v.p256dh, v.auth, v.opprinnelse, v.app, k.hva,
    g.sist_daglig::text as f_daglig, g.sist_undersokelse::text as f_unders, g.ant_undersokelse as f_ant`;

export async function kjor(kilde: string, kontaktReserve: string, f: typeof fetch = fetch) {
  const k = await nokler();
  const rader = await q(TA) as unknown as Rad[];
  const res = { sendt: 0, borte: 0, feil: [] as string[], typer: {} as Record<string, number> };
  for (let i = 0; i < rader.length; i += 10) {
    await Promise.all(rader.slice(i, i + 10).map(async r => {
      let s: { status: number; tekst: string };
      try { s = await send(r, k, kontaktReserve, f); } catch (e) { s = { status: 0, tekst: String((e as Error)?.message || e) }; }
      if (s.status >= 200 && s.status < 300) {
        res.sendt++; res.typer[r.hva] = (res.typer[r.hva] || 0) + 1;
        await q(`update public.varsler set sist_sendt = now(), feil = null, feil_tid = null where endepunkt = $1`, [r.endepunkt]);
      } else if (s.status === 404 || s.status === 410) {
        // Telefonen har slått av varsler eller fått ny adresse. Abonnementet er ikke gyldig lenger.
        res.borte++;
        await q(`delete from public.varsler where endepunkt = $1`, [r.endepunkt]);
      } else {
        const tekst = `${s.status || "nettfeil"}: ${s.tekst}`.slice(0, 300);
        res.feil.push(tekst);
        // Prøv igjen ved neste kjøring (etter 30 minutter), men ikke testvarsler.
        if (r.hva === "test") await q(`update public.varsler set feil = $2, feil_tid = now() where endepunkt = $1`, [r.endepunkt, tekst]);
        else await q(`update public.varsler set feil = $2, feil_tid = now(), sist_daglig = $3::date, sist_undersokelse = $4::date, ant_undersokelse = $5 where endepunkt = $1`,
          [r.endepunkt, tekst, r.f_daglig, r.f_unders, r.f_ant]);
      }
    }));
  }
  await q(`insert into privat.nokler (navn, verdi) values ('sist_kjort', $1) on conflict (navn) do update set verdi = excluded.verdi, oppdatert = now()`,
    [JSON.stringify({ tid: new Date().toISOString(), kilde, sendt: res.sendt, borte: res.borte, feil: res.feil.length, typer: res.typer })]);
  return res;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "content-type", "Content-Type": "application/json; charset=utf-8" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: CORS });

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") {
  Deno.serve(async req => {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    try {
      const reserve = "https://" + new URL(Deno.env.get("SUPABASE_URL") || "https://glemfri.supabase.co").host;
      // GET: sjekk at funksjonen svarer, og lag nøklene hvis de mangler. POST: send det som skal sendes nå.
      if (req.method === "GET") { const k = await nokler(); return json({ ok: true, versjon: VERSJON, nokkel: k.offentlig }); }
      let kilde = "app"; try { const b = await req.json(); if (b && typeof b.kilde === "string") kilde = b.kilde.slice(0, 20); } catch (_) { /* tom kropp */ }
      const r = await kjor(kilde, reserve);
      return json(Object.assign({ ok: true, versjon: VERSJON }, r));
    } catch (e) {
      console.error(e);
      return json({ ok: false, versjon: VERSJON, feil: String((e as Error)?.message || e) }, 500);
    }
  });
}
