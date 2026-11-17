// New secure staging controller. The original copied source files remain read-only.
// No client-side question bank, answer checking, ECG synthesis, or repetition algorithm.
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.95.0";
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from "./config.js";
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
 auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}
});
const app=document.getElementById("app");
const nav=document.getElementById("tabbar");
const E=(v)=>String(v??"").replace(/[&<>"']/g,(c)=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[c]);
const MODES={"mc":"Flervalg","written":"Fritekst","case":"Pasientkasus",
 "ekg":"EKG-rytmer","drill-normal":"Normalverdier","drill-farma":"Legemidler"};
let userState=null,catalog=null,progress=null,activeTab="hjem";
let mode=null,question=null,run=null,selected=[],feedback=null;
let errorText="",busy=false,selectedTopics=new Set();
const button=(title,action,klass="btn")=>'<button type="button" class="'+klass+'" data-act="'+E(action)+'">'+E(title)+'</button>';
const tile=(title,subtitle,action)=>'<button type="button" class="tile" data-act="'+E(action)+'"><span><span class="tt">'+E(title)+'</span><span class="td">'+E(subtitle)+'</span></span></button>';
const heading=(title,subtitle)=>'<div class="stripe edge" aria-hidden="true"></div>'+
 '<div class="brandrow"><span>✳ Glemfri</span><span class="crs">· Sykdomslære</span></div>'+
 '<header class="top"><div class="tl"><h1 class="appname">'+E(title)+'</h1><div class="sub">'+E(subtitle||"BPA301-2 Sykdomslære")+'</div></div>'+
 button("Logg ut","logout","btn sm")+'</header>';
const errorMarkup=()=>errorText?'<p class="note" role="alert" style="color:var(--bad)">'+E(errorText)+'</p>':"";
const modeTiles=()=>tile("Fritekst","Sensorveiledning fra serveren","written")+
 tile("Pasientkasus","Ett trinn om gangen","case")+
 tile("EKG-rytmer","Strimmel generert på server","ekg")+
 tile("Normalverdier","Serverstyrt Drill","drill-normal")+
 tile("Legemidler","Serverstyrt Drill","drill-farma");

async function call(payload){
 const result=await supabase.functions.invoke("glemfri-training",{body:payload});
 if(result.error){
   const context=result.error.context;
   const details=context&&typeof context.json==="function"?
     await context.json().catch(()=>null):null;
   throw Error((details&&details.error)||result.error.message||"Serveren svarte ikke");
 }
 if(result.data&&result.data.error)throw Error(result.data.error);
 return result.data;
}
function loginEmail(nick){
 const n=String(nick||"").trim().toLowerCase().replace(/æ/g,"ae").replace(/ø/g,"o").replace(/å/g,"a");
 if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(n))throw Error("Kallenavnet må ha 3–30 tegn");
 return n+"@monumental-babka-239925.netlify.app";
}
function isAuthorized(){return userState&&["admin","active"].includes(userState.state);}
function render(){
 document.getElementById("splash")?.remove();
 const authorized=isAuthorized();
 nav.hidden=!authorized||!!mode;
 nav.style.display=!authorized||mode?"none":"";
 for(const b of nav.querySelectorAll("[data-tab]")){
   const current=b.dataset.tab===activeTab;
   b.setAttribute("aria-current",current?"page":"false");
 }
 app.className="app"+(!authorized||mode?" full":"");
 if(!userState){
   app.innerHTML=heading("Glemfri","Sikker test — separat fra originalen")+
    '<section class="card"><h2 class="ct">Logg inn</h2><form id="login">'+
    '<label>Kallenavn<input name="nick" required autocomplete="username"></label>'+
    '<label>Passord<input type="password" name="pass" required minlength="8" autocomplete="current-password"></label>'+
    '<button type="submit" class="btn primary">Logg inn</button></form></section>'+
    '<section class="card" style="margin-top:14px"><h2 class="ct">Lag testbruker</h2><form id="signup">'+
    '<label>Navn<input name="name" required maxlength="60"></label>'+
    '<label>Kallenavn<input name="nick" required maxlength="30"></label>'+
    '<label>Passord<input type="password" name="pass" required minlength="8"></label>'+
    '<button type="submit" class="btn">Registrer</button></form></section>'+errorMarkup();
   return;
 }
 if(!authorized){
   const msg=userState.state==="pending"?"Venter på at administrator godkjenner tilgang":
     "Tilgang er ikke aktiv. Kontakt administrator.";
   app.innerHTML=heading("Glemfri","Tilgangskontroll")+
     '<section class="card"><h2 class="ct">'+E(msg)+'</h2>'+button("Sjekk tilgang på nytt","refresh","btn primary")+'</section>'+errorMarkup();
   return;
 }
 if(mode){renderQuestion();return;}
 if(activeTab==="hjem"){
   const today=new Date().toLocaleDateString("nb-NO",{weekday:"long",day:"numeric",month:"long"});
   app.innerHTML=heading("Glemfri",today)+
    '<section class="hero"><div class="hx"><div class="hl">BPA301-2 Sykdomslære</div><div class="when">Øv kort. Husk lenge.</div></div></section>'+
    '<section class="daily" style="margin-top:14px"><h2 class="ct">Dagens økt</h2>'+
    '<p class="small muted">Oppgaver og repetisjon styres fra serveren.</p>'+
    button("Start flervalg","mc","btn primary")+'</section>'+
    '<h2 class="eyebrow">Mer å øve på</h2><div class="tiles">'+modeTiles()+'</div>'+
    '<p class="note">Forhåndsvisning. Originalens fulle studieplan og eksamensfunksjoner er ennå ikke portert.</p>'+errorMarkup();
   return;
 }
 if(activeTab==="flervalg"){
   const choices=(catalog?.topics||[]).map((t)=>
     '<div class="rowwrap"><button type="button" class="row" data-act="topic-only" data-topic="'+E(t.id)+'">'+
     '<span class="main"><span class="t">'+E(t.name)+'</span><span class="s">'+E(t.short||"Øv dette temaet")+'</span></span></button>'+
     '<button type="button" class="pick" role="checkbox" aria-label="Velg '+E(t.name)+'" aria-checked="'+selectedTopics.has(t.id)+
     '" data-act="topic-toggle" data-topic="'+E(t.id)+'"><span class="chk">'+(selectedTopics.has(t.id)?"✓":"")+'</span></button></div>').join("");
   app.innerHTML=heading("Flervalg","Velg tema for økten")+
     '<section class="card">'+button("Start flervalg ("+selectedTopics.size+" tema)","mc","btn primary")+
     '<div class="btnrow" style="margin-top:10px">'+button("Velg alle","topics-all","btn sm")+
     button("Fjern alle","topics-none","btn sm")+'</div></section>'+
     '<h2 class="eyebrow">Temaer</h2><div class="group">'+choices+'</div>'+errorMarkup();
   return;
 }
 if(activeTab==="eksamen"){
   const exams=(catalog?.exams||[]).map((x)=>
     '<div class="row"><span class="main"><span class="t">'+E(x.label)+'</span>'+
     '<span class="s">'+E(x.file)+' · ikke migrert til sikker server ennå</span></span></div>').join("");
   app.innerHTML=heading("Eksamen","Fritekst, kasus og EKG")+
    '<div class="tiles">'+tile("Fritekst","Se veiledning etter innlevering","written")+
    tile("Pasientkasus","Klinisk problemløsning","case")+
    tile("EKG","Rytmetrening","ekg")+'</div>'+
    '<h2 class="eyebrow">Prøveeksamener</h2><div class="group">'+exams+'</div>'+errorMarkup();
   return;
 }
 const info=progress||{};
 const items=Object.entries(info.byMode||{}).map(([k,v])=>
   '<div class="row"><span class="main"><span class="t">'+E(MODES[k]||k)+'</span>'+
   '<span class="s">'+Number(v.reviewed||0)+' gjennomgått · '+Number(v.due||0)+
   ' til repetisjon · '+Number(v.correct||0)+' riktig</span></span></div>').join("");
 app.innerHTML=heading("Fremgang","Beregnes på serveren")+
   '<section class="card"><h2 class="ct">Oversikt</h2><p>'+
   Number(info.answered||0)+' innleverte svar · '+
   Number(info.completedCases||0)+' fullførte kasus</p>'+
   button("Oppdater","reload-progress","btn sm")+'</section>'+
   '<h2 class="eyebrow">Repetisjon</h2><div class="group">'+items+'</div>'+errorMarkup();
}
function waveMarkup(value){
 if(typeof value!=="string"||value.length>250000||
    !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return "";
 return '<div style="margin:12px 0;padding:8px;border-radius:14px;background:var(--ecg-bg)">'+
   '<img alt="Servergenerert EKG-strimmel" style="width:100%;height:auto" src="'+value+'"></div>';
}
function renderQuestion(){
 let html=heading(MODES[mode]||"Øvelse",question?.case_title||"Serverstyrt øving")+
   button("‹ Tilbake","back","btn ghost sm")+
   '<section class="card" style="margin-top:14px">';
 if(!question){
   app.innerHTML=html+'<p>Henter oppgave fra serveren …</p></section>'+errorMarkup();return;
 }
 const prompt=mode==="case"?
   [question.intro,question.event,question.prompt].filter(Boolean).join("\n\n"):
   question.prompt||"Fullført.";
 html+='<div class="qwrap"><p class="qtext" style="white-space:pre-wrap">'+E(prompt)+'</p>';
 html+=waveMarkup(question.wave);
 if(feedback!==null||question.answered){
   html+='<div class="fb"><h3>Tilbakemelding</h3><p style="white-space:pre-wrap">'+
     E(feedback||"Trinnet er besvart.")+'</p></div>'+
     button(mode==="case"?"Neste trinn":"Neste oppgave","next","btn primary");
 }else if(mode==="written"||(mode==="case"&&question.case_mode==="tekst")){
   html+='<label>Ditt svar<textarea id="written-answer" maxlength="4000" rows="7" style="width:100%;min-height:145px"></textarea></label>'+
     button("Lever og vis veiledning","submit-written","btn primary");
 }else{
   html+='<div class="stack">'+(question.options||[]).map((option,i)=>{
     const order=mode==="case"&&question.case_mode==="rekke"&&selected.includes(i)?
       "("+String(selected.indexOf(i)+1)+") ":"";
     const chosen=selected.includes(i)?" tinted":"";
     return '<button type="button" class="btn'+chosen+'" data-act="choose" data-index="'+i+'">'+
       order+String.fromCharCode(65+i)+'. '+E(option)+'</button>';
   }).join("")+'</div>';
   if(mode==="case"&&["flere","rekke"].includes(question.case_mode)){
     html+='<p class="note">'+(question.case_mode==="rekke"?"Velg i ønsket rekkefølge":"Velg alle riktige alternativer")+
       ' · '+selected.length+' valgt</p><div class="btnrow">'+button("Lever svar","submit-case","btn primary")+
       button("Nullstill","clear-selection","btn")+'</div>';
   }
 }
 app.innerHTML=html+'</div></section>'+errorMarkup();
}
async function refresh(){
 const {data:{session}}=await supabase.auth.getSession();
 if(!session){userState=null;catalog=null;render();return;}
 try{
   userState=await call({action:"status"});
   if(isAuthorized()){
     const requests=await Promise.allSettled([call({action:"catalog"}),call({action:"progress_summary"})]);
     if(requests[0].status==="fulfilled")catalog=requests[0].value.catalog;
     if(requests[1].status==="fulfilled")progress=requests[1].value;
     if(!selectedTopics.size)selectedTopics=new Set((catalog?.topics||[]).map(x=>x.id));
   }
   errorText="";
 }catch(e){userState={state:"pending"};errorText=e.message;}
 render();
}
async function start(nextMode){
 if(busy)return;
 if(nextMode==="mc"&&!selectedTopics.size){errorText="Velg minst ett tema.";render();return;}
 mode=nextMode;question=null;feedback=null;selected=[];run=null;errorText="";render();
 busy=true;
 try{
   let payload=nextMode==="case"?{action:"case_start"}:{action:"next",mode:nextMode};
   if(nextMode==="mc")payload.topics=[...selectedTopics];
   question=await call(payload);
   run=question.run||null;
 }catch(e){errorText=e.message;}
 busy=false;render();
}
async function submitAnswer(answer){
 if(busy||!question)return;
 busy=true;
 try{
   const payload=mode==="case"?{action:"case_answer",run,answer}:
     typeof answer==="string"?{action:"answer",session:question.session,text:answer}:
     {action:"answer",session:question.session,answer};
   const response=await call(payload);
   feedback=response.feedbackText||"Svar registrert.";
   errorText="";
 }catch(e){errorText=e.message;}
 busy=false;render();
}
async function advance(){
 if(mode!=="case"){await start(mode);return;}
 if(!run){await start("case");return;}
 busy=true;
 try{
   const next=await call({action:"case_next",run});
   if(next.done){run=null;question={prompt:"Kasuset er fullført. Start et nytt kasus."};feedback="Fullført.";}
   else{question=next;selected=[];feedback=null;}
   errorText="";
 }catch(e){errorText=e.message;}
 busy=false;render();
}
nav.addEventListener("click",async(event)=>{
 const b=event.target.closest("[data-tab]");
 if(!b||!isAuthorized())return;
 activeTab=b.dataset.tab;mode=null;feedback=null;
 if(activeTab==="fremgang"){
   try{progress=await call({action:"progress_summary"});errorText="";}
   catch(e){errorText=e.message;}
 }
 render();
});
app.addEventListener("submit",async(event)=>{
 event.preventDefault();
 if(busy)return;
 const form=event.target,values=new FormData(form);
 busy=true;
 try{
   if(form.id==="login"){
     const {error}=await supabase.auth.signInWithPassword({
       email:loginEmail(values.get("nick")),password:String(values.get("pass"))});
     if(error)throw error;
   }else if(form.id==="signup"){
     const displayName=String(values.get("name")||"").trim();
     if(!displayName||displayName.length>60)throw Error("Skriv inn navn.");
     const {data,error}=await supabase.auth.signUp({
       email:loginEmail(values.get("nick")),password:String(values.get("pass")),
       options:{data:{navn:displayName}}});
     if(error)throw error;
     if(!data.session)throw Error("Konto opprettet, men innlogging krever aktivering.");
   }else return;
   errorText="";
   await refresh();
 }catch(e){errorText=e.message;}
 busy=false;render();
});
app.addEventListener("click",async(event)=>{
 const b=event.target.closest("[data-act]");
 if(!b||busy)return;
 const action=b.dataset.act,topic=b.dataset.topic;
 try{
   if(action==="logout"){await supabase.auth.signOut();userState=null;mode=null;render();}
   else if(action==="refresh")await refresh();
   else if(action==="back"){mode=null;question=null;feedback=null;render();}
   else if(action==="topics-all"){selectedTopics=new Set((catalog?.topics||[]).map(x=>x.id));render();}
   else if(action==="topics-none"){selectedTopics.clear();render();}
   else if(action==="topic-toggle"&&(catalog?.topics||[]).some(t=>t.id===topic)){
     selectedTopics.has(topic)?selectedTopics.delete(topic):selectedTopics.add(topic);render();
   }
   else if(action==="topic-only"&&(catalog?.topics||[]).some(t=>t.id===topic)){
     selectedTopics=new Set([topic]);await start("mc");
   }
   else if(Object.hasOwn(MODES,action))await start(action);
   else if(action==="choose"){
     const index=Number(b.dataset.index);
     if(mode==="case"&&["flere","rekke"].includes(question.case_mode)){
       if(question.case_mode==="flere"){
         selected=selected.includes(index)?selected.filter(x=>x!==index):[...selected,index];
       }else if(!selected.includes(index))selected.push(index);
       render();
     }else await submitAnswer(index);
   }
   else if(action==="submit-case"&&selected.length&&
      (question.case_mode!=="rekke"||selected.length===question.options.length))await submitAnswer([...selected]);
   else if(action==="clear-selection"){selected=[];render();}
   else if(action==="submit-written"){
     const answer=document.getElementById("written-answer")?.value.trim();
     if(!answer||answer.length<3)throw Error("Skriv minst tre tegn.");
     await submitAnswer(answer);
   }
   else if(action==="next")await advance();
   else if(action==="reload-progress"){progress=await call({action:"progress_summary"});render();}
 }catch(e){errorText=e.message;render();}
});
supabase.auth.onAuthStateChange(()=>queueMicrotask(()=>void refresh()));
void refresh();
