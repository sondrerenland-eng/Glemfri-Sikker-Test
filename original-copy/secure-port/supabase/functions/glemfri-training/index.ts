// Secure Glemfri learning API; deploy only to an ISOLATED Supabase test project.
// Never send the full bank, keys, algorithms, or correct answers before submission.
import {createClient} from "npm:@supabase/supabase-js@2.95.0";
const url=Deno.env.get("SUPABASE_URL")||"";
const anon=Deno.env.get("SUPABASE_ANON_KEY")||"";
const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const STATIC_ORIGIN=Deno.env.get("APP_ORIGIN")||"";
if(!url||!anon||!secret)throw Error("Missing mandatory secure config");
const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
const rhythms:Record<string,[string,string]> = {
 sinus:["Sinusrytme","Regelmessig rytme med P foran hver QRS, 60–100/min."],
 staky:["Sinustakykardi","Sinusrytme over 100/min."],
 sbrady:["Sinusbradykardi","Sinusrytme under 60/min."],
 af:["Atrieflimmer","Helt uregelmessige RR-avstander, ingen tydelige P-bølger."],
 flutter:["Atrieflutter","Sagtakkede flutterbølger og ofte 2:1-overledning."],
 svt:["Supraventrikulær takykardi","Regelmessig rask smalkomplekset takykardi."],
 vt:["Ventrikkeltakykardi","Rask bredkomplekset takykardi."],
 vf:["Ventrikkelflimmer","Kaotiske bølger uten organiserte QRS."],
 asys:["Asystoli","Flat linje uten organiserte QRS. Kontroller elektroder."],
 av1:["AV-blokk grad I","Forlenget PR-intervall, alle P ledes til QRS."],
 av2a:["AV-blokk grad II type 1","PR forlenges gradvis til QRS faller bort."],
 av2b:["AV-blokk grad II type 2","QRS faller bort uten gradvis PR-forlengelse."],
 av3:["AV-blokk grad III","AV-dissosiasjon; P og QRS går uavhengig."],
 ves:["Ventrikulære ekstrasystoler","Premature brede QRS med kompenserende pause."],
};
const rhythmKeys=Object.keys(rhythms);
const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const FFACTOR = 19 / 81, FDECAY = -0.5;
function fR(t, s) { return Math.pow(1 + FFACTOR * Math.max(0, t) / Math.max(0.01, s), FDECAY); }
function fClampD(d) { return Math.min(10, Math.max(1, d)); }
function fD0(g) { return fClampD(FW[4] - Math.exp(FW[5] * (g - 1)) + 1); }
function fNextD(d, g) { const d1 = d - FW[6] * (g - 3) * (10 - d) / 9; return fClampD(FW[7] * fD0(4) + (1 - FW[7]) * d1); }
function dayStart(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function fsrs(card, g, now) {
  if (!card || !(card.s > 0)) return { s: FW[g - 1], d: fD0(g) };
  const t = Math.max(0, Math.round((dayStart(now) - dayStart(card.l || now)) / 86400000)), d = card.d || 5;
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

const rand=(n:number)=>{if(n<1||n>4294967295)throw Error("bad range");const a=new Uint32Array(1);const limit=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(a);}while(a[0]>=limit);return a[0]%n;};
function shuffle<T>(data:T[]){const a=data.slice();for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[j],a[i]]=[a[i],a[j]];}return a;}
function json(data:unknown,status:number,origin:string,allowedOrigin:string){
 const cors=origin===allowedOrigin?{"Access-Control-Allow-Origin":allowedOrigin,"Vary":"Origin","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"}:{};
 return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private, max-age=0","Pragma":"no-cache","X-Content-Type-Options":"nosniff",...cors}});
}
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

// PNG encoding is private to the Edge Function. Only pixels reach the browser.
// Browser users may save a shown image, but receive neither waveform data nor simulation logic.
function pngU32(n) {
 const out=new Uint8Array(4);new DataView(out.buffer).setUint32(0,n>>>0,false);return out;
}
function pngConcat(parts) {
 const len=parts.reduce((sum,x)=>sum+x.length,0),out=new Uint8Array(len);let off=0;
 for(const part of parts){out.set(part,off);off+=part.length;}return out;
}
function pngCrc(bytes) {
 let crc=0xffffffff;
 for(const v of bytes){
   crc^=v;
   for(let j=0;j<8;j++)crc=(crc&1)?(0xedb88320^(crc>>>1)):(crc>>>1);
 }
 return (crc^0xffffffff)>>>0;
}
function pngChunk(name,payload) {
 const id=new TextEncoder().encode(name);
 const body=pngConcat([id,payload]);
 return pngConcat([pngU32(payload.length),body,pngU32(pngCrc(body))]);
}
async function encodePngRGBA(width,height,rgba) {
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||
    width>1600||height>900||rgba.length!==width*height*4)throw Error("Invalid PNG dimensions");
 const lineSize=width*4,scanlines=new Uint8Array(height*(lineSize+1));
 for(let y=0;y<height;y++)scanlines.set(rgba.subarray(y*lineSize,(y+1)*lineSize),y*(lineSize+1)+1);
 const compressed=new Uint8Array(await new Response(
   new Blob([scanlines]).stream().pipeThrough(new CompressionStream("deflate"))
 ).arrayBuffer());
 const ihdr=pngConcat([pngU32(width),pngU32(height),new Uint8Array([8,6,0,0,0])]);
 return pngConcat([
   new Uint8Array([137,80,78,71,13,10,26,10]),
   pngChunk("IHDR",ihdr),pngChunk("IDAT",compressed),pngChunk("IEND",new Uint8Array(0))
 ]);
}
async function renderEcgPng(id) {
 if(!rhythms[id]&&id!=="stemi")throw Error("Unsupported ECG rhythm");
 const seed=crypto.getRandomValues(new Uint32Array(1))[0];
 const values=ecgData(id,seed,6).v;
 const w=900,h=156,rgba=new Uint8Array(w*h*4);
 // A fixed ECG grid and the generated rhythm are both composed server-side.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,minor=x%30===0||y%30===0,major=x%150===0||y%150===0;
   rgba[i]=major?231:minor?246:255;
   rgba[i+1]=major?179:minor?220:249;
   rgba[i+2]=major?179:minor?220:246;
   rgba[i+3]=255;
 }
 const ink=(x,y)=>{if(x<0||x>=w||y<0||y>=h)return;const i=(y*w+x)*4;
   rgba[i]=23;rgba[i+1]=33;rgba[i+2]=30;rgba[i+3]=255;};
 const line=(x0,y0,x1,y1)=>{
   const count=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*1.5));
   for(let j=0;j<=count;j++){
     const t=j/count,x=Math.round(x0+(x1-x0)*t),y=Math.round(y0+(y1-y0)*t);
     ink(x,y);ink(x,y-1);
   }
 };
 let lastX=0,lastY=Math.round(ECGY0*6);
 for(let i=0;i<values.length;i++){
   const x=Math.round(i*(w-1)/(values.length-1));
   const y=Math.round(Math.max(.3,Math.min(ECGH-.3,ECGY0-values[i]*10))*6);
   if(i)line(lastX,lastY,x,y);lastX=x;lastY=y;
 }
 const bytes=await encodePngRGBA(w,h,rgba);
 let base64="";
 for(let i=0;i<bytes.length;i+=8192)
   base64+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return "data:image/png;base64,"+btoa(base64);
}
async function takeQuota(user:string,action:string){
 const now=new Date().toISOString();
 for(const [bucket,cap] of [["d:"+now.slice(0,10),400],["m:"+now.slice(0,16),120]] as [string,number][]) {
  const {data,error}=await db.rpc("secure_claim_quota",{p_user:user,p_bucket:bucket,p_action:"all",p_limit:cap});
  if(error)throw Error("Quota service unavailable");
  if(!data)return false;
 }
 return true;
}
// Every distinct delivered content item consumes a daily, per-account allowance.
async function claimContent(user:string,contentKey:string){
 const {data,error}=await db.rpc("secure_claim_exposure",{
   p_user:user,p_content_key:contentKey,p_limit:50
 });
 if(error)throw Error("Content allowance unavailable");
 return data===true;
}
async function activeQuestion(user:string,mode:string){
 const {data:active,error}=await db.from("secure_sessions")
   .select("id,created_at,delivery").eq("user_id",user).eq("kind",mode)
   .is("answered_at",null).is("abandoned_at",null).limit(1).maybeSingle();
 if(error)throw error;
 if(!active)return null;
 if(Date.now()-Date.parse(active.created_at)<15*60*1000){
   const d=active.delivery as Record<string,unknown>;
   if(!d||typeof d.prompt!=="string"||!Array.isArray(d.options))
     throw Error("Missing secure delivery record");
   return {session:active.id,...d};
 }
 const {error:abandonError}=await db.from("secure_sessions")
   .update({abandoned_at:new Date().toISOString()}).eq("id",active.id)
   .eq("user_id",user).is("answered_at",null).is("abandoned_at",null);
 if(abandonError)throw abandonError;
 return null;
}

async function next(user:string,mode:string,topics:string[]|null=null){
 const old=await activeQuestion(user,mode);
 if(old)return old;
 let prompt:string,options:string[],codes:string[],right:string,expl:string,qid:string|null=null,wave:string|undefined,contentRef:string|null=null;
 if(mode==="written"){
  const {count,error:e}=await db.from("secure_written").select("id",{head:true,count:"exact"});
  if(e)throw e;
  if(!count)return {error:"Ingen fritekstoppgaver er importert",status:404};
  const offset=rand(count);
  const {data:q,error:qerr}=await db.from("secure_written")
    .select("id,prompt,rubric,core_points,common_errors").order("id").range(offset,offset).single();
  if(qerr||!q)throw qerr||Error("Written prompt missing");
  qid=null;contentRef=q.id;prompt=q.prompt;options=[];codes=[];
  right="written";
  expl=JSON.stringify({rubric:q.rubric,core_points:q.core_points,common_errors:q.common_errors});
 }else if(mode==="ekg"){
  const {data:dueEkg,error:dueErr}=await db.from("secure_progress")
    .select("content_id").eq("user_id",user).eq("kind","ekg")
    .lte("due_at",new Date().toISOString()).limit(20).order("due_at");
  if(dueErr)throw dueErr;
  const repetition=dueEkg?.length?dueEkg[rand(dueEkg.length)].content_id.split(":")[1]:null;
  right=repetition&&rhythms[repetition]?repetition:rhythmKeys[rand(rhythmKeys.length)];
  codes=shuffle([right,...shuffle(rhythmKeys.filter(x=>x!==right)).slice(0,3)]);
  options=codes.map(x=>rhythms[x][0]);prompt="Hvilken rytme vises på EKG-strimmelen?";
  expl=rhythms[right][1];wave=await renderEcgPng(right);
 }else{
  let countQuery=db.from("secure_questions").select("id",{head:true,count:"exact"}).eq("kind",mode);
  if(topics)countQuery=countQuery.in("topic",topics);
  const {count,error:e}=await countQuery;
  if(e)throw e;
  if(!count)return {error:"Ingen oppgaver er importert",status:404};
  // All scheduling and question selection happens server-side.
  const {data:due,error:dueErr}=await db.from("secure_progress")
    .select("content_id").eq("user_id",user).eq("kind",mode).lte("due_at",new Date().toISOString())
    .order("due_at",{ascending:true}).limit(40);
  if(dueErr)throw dueErr;
  const dueId=due?.length?due[rand(Math.min(20,due.length))].content_id:null;
  let q:any=null,e2:any=null;
  if(dueId) {
    let dueQuery=db.from("secure_questions")
      .select("id,prompt,options,correct_code,explanation").eq("kind",mode).eq("id",dueId);
    if(topics)dueQuery=dueQuery.in("topic",topics);
    const result=await dueQuery.maybeSingle();
    if(result.error)throw result.error;
    q=result.data;
  }
  if(!q) {
    const {data:recent,error:recentErr}=await db.from("secure_sessions")
      .select("question_id").eq("user_id",user).eq("kind",mode)
      .gte("created_at",new Date(Date.now()-30*60*1000).toISOString()).limit(70);
    if(recentErr)throw recentErr;
    const exclude=new Set((recent||[]).map(x=>x.question_id));
    for(let attempt=0;attempt<8;attempt++){
      const offset=rand(count);
      let pickQuery=db.from("secure_questions")
        .select("id,prompt,options,correct_code,explanation").eq("kind",mode);
      if(topics)pickQuery=pickQuery.in("topic",topics);
      const result=await pickQuery.order("id").range(offset,offset).maybeSingle();
      if(result.error)throw result.error;
      if(result.data) {q=result.data;if(!exclude.has(q.id))break;}
    }
  }
  if(e2||!q)throw e2||Error("Task unavailable");
  qid=q.id;prompt=q.prompt;right=String(q.correct_code);expl=q.explanation;
  const raw=q.options as string[];codes=shuffle(raw.map((_v,i)=>String(i)));options=codes.map(x=>raw[Number(x)]);
 }
 const key=mode==="ekg"?"ecg:"+right:
   mode==="written"?"written:"+contentRef:String(qid);
 if(!await claimContent(user,key))
   return {error:"Dagens grense for nye oppgaver er nådd. Prøv igjen neste dag.",status:429};
 const delivery={mode,prompt,options,wave};
 const {data:s,error}=await db.from("secure_sessions").insert({
   user_id:user,kind:mode,question_id:qid,content_ref:contentRef,
   answer_code:right,chosen_codes:codes,explanation:expl,delivery
 }).select("id").single();
 if(error){
   if(error.code==="23505"){
     const existing=await activeQuestion(user,mode);
     if(existing)return existing;
   }
   throw error;
 }
 return {session:s.id,...delivery};
}

// All spaced repetition state is stored privately in Postgres.
async function trackProgress(user:string,kind:string,contentId:string,correct:boolean){
 const {data:old,error:readErr}=await db.from("secure_progress")
   .select("stability,difficulty,last_seen,correct_count,wrong_count")
   .eq("user_id",user).eq("kind",kind).eq("content_id",contentId).maybeSingle();
 if(readErr)throw readErr;
 const now=Date.now();
 const prev=old&&old.stability>0?{s:Number(old.stability),d:Number(old.difficulty),
   l:Date.parse(old.last_seen||new Date(now).toISOString())}:null;
 const rating=correct?3:1;
 const updated=fsrs(prev,rating,now);
 const interval=correct?Math.min(365,Math.max(1,Math.round(updated.s)))*86400000:10*60000;
 const {error}=await db.from("secure_progress").upsert({
   user_id:user,kind,content_id:contentId,stability:updated.s,
   difficulty:updated.d,last_seen:new Date(now).toISOString(),
   due_at:new Date(now+interval).toISOString(),
   correct_count:Number(old?.correct_count||0)+(correct?1:0),
   wrong_count:Number(old?.wrong_count||0)+(correct?0:1)
 },{onConflict:"user_id,kind,content_id"});
 if(error)throw error;
}

async function answer(user:string,id:string,index:unknown,submittedText?:unknown){
 if(!/^[a-f0-9-]{36}$/i.test(id))return {error:"Ugyldig oppgave-ID",status:400};
 const {data:s,error}=await db.from("secure_sessions").select("*").eq("id",id).eq("user_id",user).maybeSingle();
 if(error)throw error;if(!s)return {error:"Oppgaven finnes ikke",status:404};
 if(s.abandoned_at)return {error:"Oppgaven har utløpt",status:410};
 if(s.answered_at)return {error:"Allerede besvart",status:409};
 if(Date.now()-Date.parse(s.created_at)>15*60*1000)return {error:"Oppgaven er utløpt",status:410};
 if(s.kind==="written"){
   if(typeof submittedText!=="string"||submittedText.trim().length<3||submittedText.length>4000)
     return {error:"Besvarelsen må være mellom 3 og 4000 tegn",status:400};
   const {data:saved,error:saveErr}=await db.from("secure_sessions")
     .update({answered_at:new Date().toISOString(),selected_code:submittedText.trim()})
     .eq("id",id).eq("user_id",user).is("answered_at",null).select("id").maybeSingle();
   if(saveErr)throw saveErr;
   if(!saved)return {error:"Besvarelsen er allerede registrert",status:409};
   const review=JSON.parse(s.explanation);
   const points=Array.isArray(review.rubric)?review.rubric.map((v:string,i:number)=>(i+1)+". "+v):[];
   const common=Array.isArray(review.common_errors)?review.common_errors.map((v:string)=>"- "+v):[];
   const feedbackText=["Sensorveiledning",...points,
      ...(common.length?["Vanlige feil:",...common]:[])].join("\n");
   return {feedbackText};
 }
 if(!Number.isInteger(index)||Number(index)<0||Number(index)>6)
   return {error:"Ugyldig svaralternativ",status:400};
 const codes=s.chosen_codes as string[],selected=codes[Number(index)];
 if(selected===undefined)return {error:"Ugyldig alternativ",status:400};
 const {data:marked,error:err}=await db.from("secure_sessions").update({answered_at:new Date().toISOString(),selected_code:selected}).eq("id",id).eq("user_id",user).is("answered_at",null).select("id").maybeSingle();
 if(err)throw err;if(!marked)return {error:"Allerede besvart",status:409};
 const correct=selected===s.answer_code;
 await trackProgress(user,s.kind,s.question_id||("ekg:"+s.answer_code),correct);
 return {
   correctIndex:codes.indexOf(s.answer_code),
   feedbackText:(correct?"Riktig. ":"Ikke riktig. ")+s.explanation
 };
}

// Case state is never held in the browser or exposed as a complete deck.
// A case's hidden correct answers, reasons and clinical treatments live in private Postgres.
type CaseFields=Record<string,string[]>;
function words(v:unknown):string[]{
 return Array.isArray(v)?v.map(x=>String(x)):[];
}
function caseModel(row:any) {
 const body=row?.body;
 if(!body||!Array.isArray(body.steps)||typeof body.metadata!=="object")
   throw Error("Invalid case data");
 return body as {metadata:CaseFields,steps:Array<{fields:CaseFields}>};
}
function orderOfOptions(runId:string,index:number,optionCount:number):number[]{
 const hash=(text:string)=>{
   let h=2166136261;
   for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
   return h>>>0;
 };
 return Array.from({length:optionCount},(_x,i)=>i)
   .sort((a,b)=>hash(runId+":"+index+":"+a)-hash(runId+":"+index+":"+b));
}
async function caseCard(run:any,c:any) {
 const data=caseModel(c);
 const fields=data.steps[run.step_index]?.fields;
 if(!fields)throw Error("Unknown case step");
 const m=data.metadata;
 const type=words(fields.Y)[0]||"valg";
 const a=words(fields.A),d=words(fields.D);
 const options=type==="tekst"?[]:(type==="rekke"?a:a.concat(d));
 const ord=orderOfOptions(run.id,run.step_index,options.length);
 const monitor=words(fields.M)[0]||words(m.M)[0]||"";
 const mt=monitor.match(/(?:^|[·\s])EKG\s+([a-z0-9]+)/i);
 let wave:string|undefined;
 if(mt&&mt[1]&&((mt[1]==="stemi")||rhythms[mt[1]])){
   wave=await renderEcgPng(mt[1]);
 }
 return {
   run:run.id,case_title:c.title,case_mode:type,
   current_step:run.step_index+1,total_steps:data.steps.length,
   intro:run.step_index===0?words(m.I).join("\n"):undefined,
   event:words(fields.S)[0]||undefined,prompt:words(fields.Q)[0]||"",
   options:ord.map(i=>options[i]),wave,answered:!!run.answered_at,monitor:monitor.replace(/\bEKG\s+[a-z0-9]+/gi,"EKG")
 };
}
async function loadCaseRun(user:string,id:string) {
 if(!/^[a-f0-9-]{36}$/i.test(id))return {error:"Ugyldig kasus-ID",status:400};
 const {data:run,error:e}=await db.from("secure_case_runs")
   .select("*").eq("id",id).eq("user_id",user).maybeSingle();
 if(e)throw e;
 if(!run)return {error:"Ingen slik kasusøkt",status:404};
 if(run.abandoned_at||run.finished_at)return {error:"Kasusøkten er avsluttet",status:410};
 if(Date.now()-Date.parse(run.created_at)>2*60*60*1000)
   return {error:"Kasusøkten har utløpt",status:410};
 const {data:c,error:ce}=await db.from("secure_cases")
   .select("id,topic,title,body").eq("id",run.case_id).single();
 if(ce||!c)throw ce||Error("Case missing");
 return {run,c};
}
async function startCase(user:string) {
 const {data:active,error:ae}=await db.from("secure_case_runs")
  .select("id,created_at").eq("user_id",user).is("finished_at",null)
  .is("abandoned_at",null).limit(1).maybeSingle();
 if(ae)throw ae;
 if(active){
   if(Date.now()-Date.parse(active.created_at)<2*60*60*1000){
     const resumed=await loadCaseRun(user,active.id);
     if("error" in resumed)return resumed;
     return await caseCard(resumed.run,resumed.c);
   }
   const {error:expireErr}=await db.from("secure_case_runs")
     .update({abandoned_at:new Date().toISOString()}).eq("id",active.id)
     .eq("user_id",user).is("finished_at",null).is("abandoned_at",null);
   if(expireErr)throw expireErr;
 }
 const {count,error:e}=await db.from("secure_cases")
   .select("id",{head:true,count:"exact"});
 if(e)throw e;
 if(!count)return {error:"Ingen kasuser importert",status:404};
 const offset=rand(count);
 const {data:one,error:oe}=await db.from("secure_cases")
   .select("id,topic,title,body").order("id").range(offset,offset).single();
 if(oe||!one)throw oe||Error("Case unavailable");
 if(!await claimContent(user,"case:"+one.id+":0"))
   return {error:"Dagens grense for nytt kasusinnhold er nådd.",status:429};
 const {data:run,error:re}=await db.from("secure_case_runs")
   .insert({user_id:user,case_id:one.id}).select("*").single();
 if(re){
   if(re.code==="23505"){
     const {data:other,error:otherError}=await db.from("secure_case_runs")
       .select("id").eq("user_id",user).is("finished_at",null)
       .is("abandoned_at",null).limit(1).maybeSingle();
     if(otherError)throw otherError;
     if(other){
       const resumed=await loadCaseRun(user,other.id);
       if("error" in resumed)return resumed;
       return await caseCard(resumed.run,resumed.c);
     }
   }
   throw re;
 }
 return await caseCard(run,one);
}
async function answerCase(user:string,id:string,input:unknown) {
 const loaded=await loadCaseRun(user,id);
 if("error" in loaded)return loaded;
 const {run,c}=loaded;
 if(run.answered_at)return {error:"Trinnet er allerede besvart",status:409};
 const data=caseModel(c);
 const f=data.steps[run.step_index].fields,mode=words(f.Y)[0]||"valg";
 const a=words(f.A),d=words(f.D);
 const all=mode==="rekke"?a:a.concat(d);
 const ord=orderOfOptions(run.id,run.step_index,all.length);
 let correct:boolean|null=null,submitted:unknown=input,guide:string[]=[];
 const numeric=(x:unknown):x is number=>Number.isInteger(x)&&Number(x)>=0&&Number(x)<ord.length;
 if(mode==="valg"){
   if(!numeric(input))return {error:"Velg ett alternativ",status:400};
   correct=ord[input]===0;
 }else if(mode==="flere"){
   if(!Array.isArray(input)||input.length<1||input.length>ord.length||
      !input.every(numeric)||new Set(input).size!==input.length)
     return {error:"Velg ett eller flere unike alternativer",status:400};
   const submittedOriginal=input.map(x=>ord[x]).sort((a,b)=>a-b);
   const expected=Array.from({length:a.length},(_x,i)=>i);
   correct=JSON.stringify(submittedOriginal)===JSON.stringify(expected);
 }else if(mode==="rekke"){
   if(!Array.isArray(input)||input.length!==ord.length||
      !input.every(numeric)||new Set(input).size!==ord.length)
     return {error:"Oppgi alle alternativene i rekkefølge",status:400};
   correct=input.every((x,i)=>ord[x]===i);
 }else if(mode==="tekst"){
   if(typeof input!=="string"||input.trim().length<3||input.length>4000)
     return {error:"Skriv et svar på 3–4000 tegn",status:400};
   submitted=input.trim();guide=words(f.P);
 }else return {error:"Ukjent oppgavetype",status:400};
 const {data:saved,error:e}=await db.from("secure_case_runs")
   .update({answered_at:new Date().toISOString(),selected_answer:submitted,updated_at:new Date().toISOString()})
   .eq("id",run.id).eq("user_id",user).eq("step_index",run.step_index)
   .is("answered_at",null).select("id").maybeSingle();
 if(e)throw e;
 if(!saved)return {error:"Trinnet er allerede besvart",status:409};
 const correctOptions=mode==="tekst"?[]:
   mode==="rekke"?Array.from({length:a.length},(_x,i)=>ord.indexOf(i)):
   Array.from({length:a.length},(_x,i)=>ord.indexOf(i)).sort((x,y)=>x-y);
 const label=correct===null?"Sammenlign med sensorpunktene":correct?"Riktig":"Ikke riktig";
 const right=correct===false&&correctOptions.length?
   "\nRiktige alternativer: "+correctOptions.map(i=>String.fromCharCode(65+i)).join(", "):"";
 const points=guide.length?"\n\nSensorpunkter:\n"+guide.map((x,i)=>(i+1)+". "+x).join("\n"):"";
 const feedbackText=label+". "+(words(f.E)[0]||"")+right+points;
 return {feedbackText,next:run.step_index+1<data.steps.length};
}
async function nextCase(user:string,id:string) {
 const loaded=await loadCaseRun(user,id);
 if("error" in loaded)return loaded;
 const {run,c}=loaded;
 if(!run.answered_at)return {error:"Svar på trinnet før du går videre",status:409};
 const steps=caseModel(c).steps;
 if(run.step_index+1>=steps.length){
   const {data:marked,error:finishError}=await db.from("secure_case_runs")
     .update({finished_at:new Date().toISOString()})
     .eq("id",run.id).eq("user_id",user).is("finished_at",null)
     .not("answered_at","is",null).select("id").maybeSingle();
   if(finishError)throw finishError;
   if(!marked)return {error:"Kasusøkten er allerede avsluttet",status:409};
   return {done:true,completed:steps.length,case_title:c.title};
 }
 if(!await claimContent(user,"case:"+c.id+":"+(run.step_index+1)))
   return {error:"Dagens grense for nytt kasusinnhold er nådd.",status:429};
 const {data:updated,error:e}=await db.from("secure_case_runs")
   .update({step_index:run.step_index+1,answered_at:null,selected_answer:null,updated_at:new Date().toISOString()})
   .eq("id",run.id).eq("user_id",user).eq("step_index",run.step_index)
   .not("answered_at","is",null).select("*").maybeSingle();
 if(e)throw e;if(!updated)return {error:"Kasusøkten er allerede flyttet videre",status:409};
 return await caseCard(updated,c);
}


// Original-Glemfri's tester/admin workflow, implemented only on the isolated server.
// No frontend has SQL privileges to modify accounts, access, reports, or content.
const testerDays = new Set([7,14,21,30,60]);
const safeUUID = (v:unknown) => typeof v==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
function testerState(access:any){
 if(!access)return "pending";
 if(access.revoked)return "revoked";
 const until=Date.parse(String(access.approved_until));
 if(access.is_admin && until>Date.now())return "admin";
 if(until>Date.now())return "active";
 return until<=new Date("1971-01-01").getTime()?"pending":"expired";
}
async function whoAmI(user:string,access:any){
 const {data:p,error}=await db.from("secure_profiles")
   .select("username,display_name").eq("user_id",user).maybeSingle();
 if(error)throw error;
 return {state:testerState(access),username:p?.username||"",displayName:p?.display_name||"",
   approvedUntil:access?.approved_until||null,isAdmin:testerState(access)==="admin"};
}
async function adminList(){
 const [{data:p,error:pe},{data:a,error:ae}]=await Promise.all([
  db.from("secure_profiles").select("user_id,username,display_name,created_at")
    .order("created_at",{ascending:false}).limit(200),
  db.from("secure_access").select("user_id,approved_until,revoked,is_admin").limit(200),
 ]);
 if(pe||ae)throw pe||ae;
 const map=new Map((a||[]).map(x=>[x.user_id,x]));
 return (p||[]).map(x=>{
  const v=map.get(x.user_id);
  return {id:x.user_id,username:x.username,name:x.display_name,
   createdAt:x.created_at,state:testerState(v),approvedUntil:v?.approved_until||null,
   isAdmin:v?.is_admin===true};
 });
}
async function manageTester(actingUser:string,action:string,body:any){
 if(!safeUUID(body.userId)||actingUser===body.userId)
  return {error:"Ugyldig bruker",status:400};
 const id=String(body.userId);
 const {data:account,error:ae}=await db.from("secure_access")
   .select("user_id,approved_until,is_admin").eq("user_id",id).maybeSingle();
 if(ae)throw ae;
 if(!account)return {error:"Fant ikke testeren",status:404};
 if(account.is_admin)return {error:"Administratorkonto kan ikke endres her",status:403};
 let patch:any;
 if(action==="admin_approve"){
  if(!Number.isInteger(body.days)||!testerDays.has(body.days))
   return {error:"Velg 7, 14, 21, 30 eller 60 dager",status:400};
  patch={revoked:false,approved_until:new Date(Date.now()+body.days*86400000).toISOString()};
 }else if(action==="admin_extend"){
  const base=Math.max(Date.now(),Date.parse(account.approved_until)||0);
  patch={revoked:false,approved_until:new Date(base+7*86400000).toISOString()};
 }else if(action==="admin_revoke"){
  patch={revoked:true,approved_until:new Date().toISOString()};
 }else return {error:"Ukjent handling",status:400};
 const {error:e}=await db.from("secure_access").update(patch)
  .eq("user_id",id).eq("is_admin",false);
 if(e)throw e;
 return {ok:true};
}
async function adminReports(){
 const {data,error}=await db.from("secure_reports")
  .select("id,user_id,created_at,type,text_body,context,status,reply")
  .order("created_at",{ascending:false}).limit(150);
 if(error)throw error;
 return data||[];
}
async function reportSubmit(user:string,body:any){
 const type=String(body.type||"annet");
 const text=typeof body.text==="string"?body.text.trim():"";
 if(!["feil","faglig","forslag","annet"].includes(type)||text.length<5||text.length>2000)
  return {error:"Rapporten må inneholde 5–2000 tegn",status:400};
 const {count,error:ce}=await db.from("secure_reports")
  .select("id",{head:true,count:"exact"}).eq("user_id",user);
 if(ce)throw ce;
 if((count||0)>=50)return {error:"Maksimalt 50 rapporter per bruker",status:429};
 const context=body.context&&typeof body.context==="object"&&!Array.isArray(body.context)
   ? {mode:String(body.context.mode||"").slice(0,40)}:{};
 const {error}=await db.from("secure_reports")
   .insert({user_id:user,type,text_body:text,context});
 if(error)throw error;
 return {ok:true};
}
async function reportUpdate(body:any){
 if(!Number.isInteger(body.id)||body.id<1)return {error:"Ugyldig rapport",status:400};
 if(!["ny","skal","lansert","avvist"].includes(body.status))
  return {error:"Ugyldig status",status:400};
 if(body.reply!==undefined && (typeof body.reply!=="string"||body.reply.length>500))
  return {error:"Svaret er for langt",status:400};
 const patch:any={status:body.status,updated_at:new Date().toISOString()};
 if(body.reply!==undefined)patch.reply=body.reply;
 const {data,error}=await db.from("secure_reports").update(patch)
   .eq("id",body.id).select("id").maybeSingle();
 if(error)throw error;
 return data?{ok:true}:{error:"Rapporten ble ikke funnet",status:404};
}
async function adminUsage(){
 const [{data:s,error:se},{data:c,error:ce},{data:p,error:pe}]=await Promise.all([
  db.from("secure_sessions").select("user_id,answered_at").limit(5000),
  db.from("secure_case_runs").select("user_id,finished_at").limit(2000),
  db.from("secure_profiles").select("user_id,display_name,username").limit(200)
 ]);
 if(se||ce||pe)throw se||ce||pe;
 const counters=new Map<string,{answers:number,completedCases:number}>();
 const add=(id:string)=>{if(!counters.has(id))counters.set(id,{answers:0,completedCases:0});return counters.get(id)!;};
 for(const x of s||[])if(x.answered_at)add(x.user_id).answers++;
 for(const x of c||[])if(x.finished_at)add(x.user_id).completedCases++;
 return (p||[]).map(x=>({id:x.user_id,name:x.display_name,username:x.username,
  answers:counters.get(x.user_id)?.answers||0,
  completedCases:counters.get(x.user_id)?.completedCases||0}));
}
async function adminContentStats(){
 const tables=["secure_questions","secure_written","secure_cases"];
 const result:any={};
 for(const t of tables){
  const {count,error}=await db.from(t).select("id",{head:true,count:"exact"});
  if(error)throw error;
  result[t]=count||0;
 }
 return result;
}
async function surveySubmit(user:string,body:any){
 if(!Number.isInteger(body.score)||body.score<0||body.score>10)
  return {error:"Velg en vurdering fra 0 til 10",status:400};
 const liked=typeof body.liked==="string"?body.liked.trim():"";
 const improvements=typeof body.improvements==="string"?body.improvements.trim():"";
 if(liked.length>1000||improvements.length>1000)return {error:"Svaret er for langt",status:400};
 const {error}=await db.from("secure_surveys").upsert({
  user_id:user,score:body.score,liked,improvements,submitted_at:new Date().toISOString()
 },{onConflict:"user_id"});
 if(error)throw error;
 return {ok:true};
}
// Progress is aggregated on the server, never inferred from local browser storage.
async function progressSummary(user:string){
 const [{data:cards,error:cardErr},{data:completed,error:sessionErr},{data:caseRuns,error:caseErr}]=await Promise.all([
   db.from("secure_progress").select("kind,content_id,due_at,correct_count,wrong_count")
     .eq("user_id",user).limit(5000),
   db.from("secure_sessions").select("kind,selected_code,answer_code")
     .eq("user_id",user).not("answered_at","is",null).limit(5000),
   db.from("secure_case_runs").select("id")
     .eq("user_id",user).not("finished_at","is",null).limit(2000)
 ]);
 if(cardErr||sessionErr||caseErr)throw cardErr||sessionErr||caseErr;
 const now=Date.now(), modes:Record<string,{reviewed:number;due:number;correct:number;wrong:number}>={};
 for(const card of cards||[]){
   const kind=String(card.kind);
   const entry=modes[kind] ||= {reviewed:0,due:0,correct:0,wrong:0};
   entry.reviewed++;
   if(Date.parse(card.due_at)<=now)entry.due++;
   entry.correct+=Number(card.correct_count||0);
   entry.wrong+=Number(card.wrong_count||0);
 }
 return {answered:(completed||[]).length,byMode:modes,
   completedCases:(caseRuns||[]).length};
}
async function adminSurveys(){
 const {data,error}=await db.from("secure_surveys")
  .select("user_id,submitted_at,score,liked,improvements")
  .order("submitted_at",{ascending:false}).limit(150);
 if(error)throw error;
 return data||[];
}

Deno.serve(async(req)=>{
 const origin=req.headers.get("Origin")||"";
 const {data:cfg,error:cfgErr}=STATIC_ORIGIN
   ? {data:null,error:null}
   : await db.from("secure_config").select("value").eq("key","allowed_origin").maybeSingle();
 const allowedOrigin=STATIC_ORIGIN||(cfgErr?"":String(cfg?.value||""));
 const respond=(payload:unknown,status:number,responseOrigin:string=origin)=>json(payload,status,responseOrigin,allowedOrigin);
 if(!allowedOrigin||origin!==allowedOrigin)return respond({error:"Forbidden origin"},403,"");
 if(req.method==="OPTIONS")return respond({},200,origin);
 if(req.method!=="POST")return respond({error:"Only POST"},405,origin);
 try{
  const bearer=req.headers.get("Authorization")||"";
  if(!bearer.startsWith("Bearer "))return respond({error:"Ingen sesjon"},401,origin);
  const authClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await authClient.auth.getUser(bearer.slice(7));
  if(error||!user)return respond({error:"Ugyldig sesjon"},401,origin);
  const declared=Number(req.headers.get("content-length")||0);
  if(declared>16000)return respond({error:"Forespørselen er for stor"},413,origin);
  const payload=await req.text();
  if(payload.length>16000)return respond({error:"Forespørselen er for stor"},413,origin);
  let body:any;
  try{body=JSON.parse(payload);}catch{return respond({error:"Ugyldig JSON"},400,origin);}
  if(!body||typeof body!=="object"||Array.isArray(body))
    return respond({error:"Ugyldig forespørsel"},400,origin);
  const action=body.action;
  const actions=["status","next","answer","case_start","case_answer","case_next",
    "admin_users","admin_approve","admin_extend","admin_revoke",
    "admin_reports","admin_report_update","admin_usage","admin_content","admin_surveys",
    "report_submit","survey_submit","catalog","progress_summary"];
  if(!actions.includes(action))return respond({error:"Ukjent handling"},400,origin);
  if(!await takeQuota(user.id,action))
    return respond({error:"Grense for forespørsler nådd"},429,origin);
  const {data:access,error:accessErr}=await db.from("secure_access")
    .select("user_id,approved_until,revoked,is_admin").eq("user_id",user.id).maybeSingle();
  if(accessErr)throw accessErr;
  if(action==="status")return respond(await whoAmI(user.id,access),200,origin);
  const state=testerState(access);
  if(state!=="active"&&state!=="admin")
    return respond({error:state==="pending"?"Venter på godkjenning":state==="expired"?"Testperioden er utløpt":"Ingen godkjent tilgang"},403,origin);
  const adminActions=new Set(["admin_users","admin_approve","admin_extend","admin_revoke",
    "admin_reports","admin_report_update","admin_usage","admin_content","admin_surveys"]);
  if(adminActions.has(action)){
    if(state!=="admin")return respond({error:"Kun administrator har tilgang"},403,origin);
    let result:any;
    if(action==="admin_users")result={users:await adminList()};
    else if(["admin_approve","admin_extend","admin_revoke"].includes(action))
      result=await manageTester(user.id,action,body);
    else if(action==="admin_reports")result={reports:await adminReports()};
    else if(action==="admin_report_update")result=await reportUpdate(body);
    else if(action==="admin_usage")result={usage:await adminUsage()};
    else if(action==="admin_content")result={content:await adminContentStats()};
    else result={surveys:await adminSurveys()};
    return respond(result,"status" in result?result.status:200,origin);
  }
  if(action==="progress_summary")return respond(await progressSummary(user.id),200,origin);
  if(action==="catalog"){
    const {data:entry,error:catalogErr}=await db.from("secure_catalog")
      .select("catalog").eq("catalog_key","sykdomslaere").single();
    if(catalogErr||!entry)return respond({error:"Fagkatalogen er ikke tilgjengelig"},503,origin);
    // Only taxonomy/configuration; no question bank, answer key, ECG waveform or FSRS code.
    const catalog=entry.catalog;
    return respond({catalog},200,origin);
  }
  if(action==="report_submit"){
    const result=await reportSubmit(user.id,body);
    return respond(result,"status" in result?result.status:200,origin);
  }
  if(action==="survey_submit"){
    const result=await surveySubmit(user.id,body);
    return respond(result,"status" in result?result.status:200,origin);
  }
  if(action==="case_start"||action==="case_answer"||action==="case_next"){
    const result=action==="case_start"?await startCase(user.id):
      action==="case_answer"?await answerCase(user.id,String(body.run||""),body.answer):
      await nextCase(user.id,String(body.run||""));
    return respond(result,"status" in result?result.status:200,origin);
  }
  if(action==="next"){
    if(!["mc","drill-normal","drill-farma","ekg","written"].includes(body.mode))
      return respond({error:"Ugyldig kategori"},400,origin);
    const topics=body.topics;
    if(topics!==undefined){
      if(body.mode!=="mc"||!Array.isArray(topics)||!topics.length||topics.length>20||
         topics.some((t:unknown)=>typeof t!=="string"||!/^[a-z]{2,20}$/.test(t))||
         new Set(topics).size!==topics.length)
        return respond({error:"Ugyldig temavalg"},400,origin);
      const {data:cat,error:catErr}=await db.from("secure_catalog")
        .select("catalog").eq("catalog_key","sykdomslaere").single();
      if(catErr||!cat)throw catErr||Error("Missing topic catalog");
      const allowedTopics=new Set((cat.catalog?.topics||[]).map((t:{id:string})=>t.id));
      if(!topics.every((t:string)=>allowedTopics.has(t)))
        return respond({error:"Ugyldig temavalg"},400,origin);
    }
    const result=await next(user.id,body.mode,topics||null);
    return respond(result,"status" in result?result.status:200,origin);
  }
  const result=await answer(user.id,String(body.session||""),body.answer,body.text);
  return respond(result,"status" in result?result.status:200,origin);
 }catch(e){
  console.error("Secure learning API error",e instanceof Error?e.message:"unknown");
  return respond({error:"Serverfeil"},500,origin);
 }
});
