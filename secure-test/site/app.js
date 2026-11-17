import {createClient} from "https://esm.sh/@supabase/supabase-js@2.95.0";
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from "./config.js";

if(!SUPABASE_URL.startsWith("https://")||!SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_"))
 throw Error("Glemfri sikker test er ikke konfigurert.");
const auth=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
const $=id=>document.getElementById(id);
let current=null,mode=null,busy=false,caseRun=null,caseSelected=[];
const names={"mc":"Flervalg","drill-normal":"Drill: Normalverdier",
 "drill-farma":"Drill: Legemidler","ekg":"EKG-rytmer","written":"Fritekst","case":"Pasientkasuser"};
function message(text){$("message").textContent=text||"";}

const NICK_DOMAIN="monumental-babka-239925.netlify.app";
let authStatus=null;
let adminTab="testere";
const tabs={"rapporter":"Rapporter","testere":"Testere","bruk":"Bruk",
 "undersokelse":"Undersøkelse","innhold":"Innhold"};
function toNick(raw) {
 const n=String(raw||"").trim().toLowerCase()
   .replace(/æ/g,"ae").replace(/ø/g,"o").replace(/å/g,"a");
 if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(n))throw Error("Kallenavnet må ha 3–30 tegn: bokstaver, tall, punktum, bindestrek eller understrek.");
 return n;
}
function toEmail(raw){return toNick(raw)+"@"+NICK_DOMAIN;}
function showAuthScreen(state) {
 $("login-panel").classList.toggle("hidden",state!=="guest");
 $("access-panel").classList.toggle("hidden",state!=="pending"&&state!=="expired"&&state!=="revoked");
 $("app-panel").classList.toggle("hidden",state!=="active"&&state!=="admin");
 $("admin-panel").classList.add("hidden");
 $("status").textContent={guest:"Ikke innlogget",pending:"Venter på godkjenning",
  expired:"Testperioden er over",revoked:"Tilgang avsluttet",
  active:"Godkjent tester",admin:"Administrator"}[state]||"Ikke innlogget";
 if(state==="pending"||state==="expired"||state==="revoked"){
  $("access-title").textContent=state==="pending"?"Venter på godkjenning":
   state==="expired"?"Testperioden er over":"Tilgangen er avsluttet";
  $("access-message").textContent=state==="pending"?
   "Administrator må godkjenne deg før du kan begynne. Trykk «Sjekk igjen» etter godkjenning.":
   "Ta kontakt med administrator dersom du ønsker tilgang.";
 }
 $("open-admin").classList.toggle("hidden",state!=="admin");
 if(state!=="active"&&state!=="admin"){
  current=null;caseRun=null;$("exercise").classList.add("hidden");
 }
}
function showMode(registration){
 $("login").classList.toggle("hidden",registration);
 $("register").classList.toggle("hidden",!registration);
 $("switch-login").classList.toggle("selected",!registration);
 $("switch-register").classList.toggle("selected",registration);
 $("auth-title").textContent=registration?"Lag bruker":"Logg inn";
 $("auth-info").textContent=registration?
  "Velg navn, kallenavn og passord. Ingen e-post kreves. Du må godkjennes før du får tilgang.":
  "Logg inn med kallenavn og passord, slik som i original-Glemfri.";
 message("");
}
async function call(body) {
 const {data,error}=await auth.functions.invoke("glemfri-training",{body});
 if(error) {
   const details=typeof error.context?.json==="function"
     ? await error.context.json().catch(()=>null):null;
   throw Error(details?.error||error.message||"Kunne ikke kontakte serveren");
 }
 if(data?.error)throw Error(data.error);
 return data;
}
async function refreshAccess(){
 const {data:{session},error}=await auth.auth.getSession();
 if(error||!session){authStatus=null;showAuthScreen("guest");return;}
 try{
  const st=await call({action:"status"});
  authStatus=st;
  showAuthScreen(st.state);
 }catch(e){
  authStatus=null;
  // Do not grant exercise access if the server fails to verify authorization.
  showAuthScreen("pending");
  message(e.message||"Kunne ikke kontrollere tilgangen");
 }
}
$("switch-login").addEventListener("click",()=>showMode(false));
$("switch-register").addEventListener("click",()=>showMode(true));
$("login").addEventListener("submit",async ev=>{
 ev.preventDefault();message("");const btn=ev.target.querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const {data,error}=await auth.auth.signInWithPassword({
   email:toEmail($("nickname").value),password:$("password").value
  });
  if(error)throw error;
  if(!data.session)throw Error("Innlogging er ikke aktivert for denne kontoen");
  $("password").value="";
  await refreshAccess();
 }catch(err){message(/invalid login credentials/i.test(err.message||"")?
   "Feil kallenavn eller passord.":err.message||"Innlogging feilet");}
 finally{btn.disabled=false;}
});
$("register").addEventListener("submit",async ev=>{
 ev.preventDefault();message("");const btn=ev.target.querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const nickname=toNick($("new-nickname").value);
  const name=$("display-name").value.trim();
  const pass=$("new-password").value;
  if(!name||name.length>60)throw Error("Skriv inn navn eller fornavn.");
  if(pass.length<8)throw Error("Passordet må ha minst 8 tegn.");
  const {data,error}=await auth.auth.signUp({
   email:toEmail(nickname),password:pass,options:{data:{navn:name}}
  });
  if(error)throw error;
  $("new-password").value="";
  if(!data.session){
   showMode(false);
   message("Brukeren er opprettet, men innlogging krever en serverinnstilling. Kontakt administrator.");
   return;
  }
  await refreshAccess();
 }catch(err){
  message(/already registered|already been registered|user already exists/i.test(err.message||"")?
   "Kallenavnet er allerede i bruk.":err.message||"Registreringen feilet");
 }finally{btn.disabled=false;}
});
async function logout(){
 const {error}=await auth.auth.signOut();
 if(error)message(error.message||"Kunne ikke logge ut");
 authStatus=null;showAuthScreen("guest");showMode(false);
}
$("logout").addEventListener("click",logout);
$("access-logout").addEventListener("click",logout);
$("recheck").addEventListener("click",refreshAccess);
// Avoid asynchronous Auth calls inside Supabase Auth's internal lock.
auth.auth.onAuthStateChange(()=>{queueMicrotask(()=>{void refreshAccess();});});
void refreshAccess();

const el=(tag,content,cls)=>{
 const n=document.createElement(tag);
 if(content!==undefined&&content!==null)n.textContent=String(content);
 if(cls)n.className=cls;
 return n;
};
function actionButton(text,cb,cls=""){
 const b=el("button",text,cls);b.type="button";
 b.addEventListener("click",cb);return b;
}
async function adminAction(action,payload={}){
 try{message("");const result=await call({action,...payload});
  await loadAdmin();return result;
 }catch(e){message(e.message||"Adminhandlingen feilet");return null;}
}
function adminRow(parent,title,description){
 const box=el("div",null,"admin-row");
 box.appendChild(el("strong",title));
 if(description)box.appendChild(el("small",description));
 parent.appendChild(box);return box;
}
async function loadAdmin(){
 const panel=$("admin-body");panel.replaceChildren();
 panel.appendChild(el("p","Henter administrasjonsdata …"));
 try{
  const data=await call({action:
   ({testere:"admin_users",rapporter:"admin_reports",bruk:"admin_usage",
    undersokelse:"admin_surveys",innhold:"admin_content"})[adminTab]});
  panel.replaceChildren();
  if(adminTab==="testere"){
   const users=data.users||[];
   const pending=users.filter(u=>u.state==="pending");
   const rest=users.filter(u=>u.state!=="pending");
   panel.appendChild(el("p",pending.length+
    " venter på godkjenning. Testerne lager bruker selv, slik som i original-Glemfri."));
   for(const u of [...pending,...rest]){
    const row=adminRow(panel,u.name||u.username,
     u.username+" · "+({pending:"Venter",active:"Aktiv",admin:"Admin",
      expired:"Utløpt",revoked:"Avsluttet"})[u.state]+
      (u.approvedUntil&&u.state==="active"?" · til "+new Date(u.approvedUntil).toLocaleDateString("nb-NO"):""));
    if(u.isAdmin)continue;
    const actions=el("div",null,"admin-actions");row.appendChild(actions);
    if(u.state==="pending"){
     const pick=el("select");pick.setAttribute("aria-label","Antall dager");
     for(const days of [7,14,21,30,60]){
      const opt=el("option",days+" dager");opt.value=String(days);
      if(days===21)opt.selected=true;pick.appendChild(opt);
     }
     actions.append(pick,actionButton("Godkjenn",()=>adminAction("admin_approve",
      {userId:u.id,days:Number(pick.value)})));
    }else if(u.state==="active"||u.state==="expired"||u.state==="revoked"){
     actions.appendChild(actionButton("Forleng 7 dager",()=>adminAction("admin_extend",{userId:u.id})));
     if(u.state==="active")actions.appendChild(actionButton("Avslutt nå",()=>{
      if(confirm("Vil du avslutte tilgangen til "+u.username+"?"))
       void adminAction("admin_revoke",{userId:u.id});
     },"ghost"));
    }
   }
   if(!users.length)panel.appendChild(el("p","Ingen registrerte testere ennå."));
  }else if(adminTab==="rapporter"){
   const reports=data.reports||[];
   panel.appendChild(el("p",reports.length+" rapporter"));
   for(const r of reports){
    const box=adminRow(panel,(r.type||"Rapport")+" · #"+r.id,r.text_body);
    const actions=el("div",null,"admin-actions");box.appendChild(actions);
    for(const [status,label] of [["ny","Ny"],["skal","Skal fikses"],
     ["lansert","Rettet"],["avvist","Ikke en feil"]]){
     actions.appendChild(actionButton(label,()=>adminAction("admin_report_update",
      {id:r.id,status,reply:r.reply||""}),r.status===status?"selected":"ghost"));
    }
    actions.appendChild(actionButton("Svar testeren",()=>{
     const text=prompt("Svar til testeren:",r.reply||"");
     if(text!==null)void adminAction("admin_report_update",
      {id:r.id,status:r.status,reply:text.slice(0,500)});
    },"ghost"));
   }
  }else if(adminTab==="bruk"){
   panel.appendChild(el("p","Antall besvarelser og gjennomførte kasuser. Ikke innholdet i svarene."));
   for(const r of data.usage||[])adminRow(panel,r.name||r.username,
    r.answers+" svar · "+r.completedCases+" fullførte kasuser");
  }else if(adminTab==="undersokelse"){
   for(const r of data.surveys||[])adminRow(panel,"Vurdering: "+r.score+"/10",
    [r.liked,r.improvements].filter(Boolean).join(" · "));
   if(!(data.surveys||[]).length)panel.appendChild(el("p","Ingen svar ennå."));
  }else{
   const summary=data.content||{};
   for(const [k,label] of [["secure_questions","Flervalg og Drill"],
     ["secure_written","Fritekst"],["secure_cases","Pasientkasuser"]]){
    adminRow(panel,label,String(summary[k]||0)+" oppgaver");
   }
   panel.appendChild(el("p","Innholdet er låst på serveren. Den komplette oppgavebanken kan ikke lastes ned via appen."));
  }
 }catch(e){panel.replaceChildren();panel.appendChild(el("p","Kunne ikke laste adminpanelet: "+e.message));}
}
$("open-admin").addEventListener("click",()=>{
 if(!authStatus?.isAdmin)return;
 $("app-panel").classList.add("hidden");$("admin-panel").classList.remove("hidden");
 adminTab="testere";void loadAdmin();
});
$("admin-close").addEventListener("click",()=>{
 $("admin-panel").classList.add("hidden");$("app-panel").classList.remove("hidden");
});
for(const btn of document.querySelectorAll("[data-admin-tab]")){
 btn.addEventListener("click",()=>{
  if(!authStatus?.isAdmin)return;
  adminTab=btn.dataset.adminTab;
  for(const other of document.querySelectorAll("[data-admin-tab]"))
   other.classList.toggle("selected",other===btn);
  void loadAdmin();
 });
}
$("open-report").addEventListener("click",()=>$("report-panel").classList.remove("hidden"));
$("report-cancel").addEventListener("click",()=>$("report-panel").classList.add("hidden"));
$("report-form").addEventListener("submit",async e=>{
 e.preventDefault();message("");
 try{
  await call({action:"report_submit",type:$("report-type").value,
   text:$("report-text").value,context:{mode:mode||""}});
  $("report-form").reset();$("report-panel").classList.add("hidden");
  message("Rapporten er sendt.");
 }catch(e){message(e.message||"Kunne ikke sende rapport");}
});
$("open-survey").addEventListener("click",()=>$("survey-panel").classList.remove("hidden"));
$("survey-cancel").addEventListener("click",()=>$("survey-panel").classList.add("hidden"));
$("survey-form").addEventListener("submit",async e=>{
 e.preventDefault();message("");
 try{
  await call({action:"survey_submit",score:Number($("survey-score").value),
   liked:$("survey-liked").value,improvements:$("survey-improve").value});
  $("survey-panel").classList.add("hidden");message("Takk for svaret!");
 }catch(e){message(e.message||"Kunne ikke sende svar");}
});

// The ECG image is fully generated on the server. No waveform geometry is delivered.
function plot(imageData) {
 const area=$("ecg-area");area.replaceChildren();area.classList.add("hidden");
 if(!imageData)return;
 if(typeof imageData!=="string"||imageData.length>250000||
    !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(imageData))
   throw Error("Ugyldig EKG-bilde fra server");
 const image=document.createElement("img");
 image.src=imageData;
 image.alt="Simulert EKG-strimmel, 6 sekunder, avledning II";
 image.decoding="async";
 image.draggable=false;
 area.appendChild(image);
 area.classList.remove("hidden");
}
async function next() {
 if(!mode||busy)return;busy=true;message("");$("next").disabled=true;
 $("feedback").classList.add("hidden");
 $("exercise").classList.remove("hidden");
 $("prompt").textContent="Henter oppgave fra serveren …";
 $("options").replaceChildren();
 $("written-input").classList.add("hidden");
 $("case-controls").classList.add("hidden");
 $("written-answer").value="";
 try{
  current=await call({action:"next",mode});
  $("mode-title").textContent=names[mode];
  $("prompt").textContent=current.prompt;
  plot(current.wave);
  if(mode==="written")$("written-input").classList.remove("hidden");
  current.options.forEach((option,index)=>{
   const btn=document.createElement("button");
   btn.type="button";btn.textContent=String.fromCharCode(65+index)+". "+option;
   btn.addEventListener("click",()=>answer(index));$("options").appendChild(btn);
  });
  $("next").classList.add("hidden");
 }catch(err){current=null;$("prompt").textContent="Oppgaven er ikke tilgjengelig";
  message(err.message||"Serverfeil");$("next").textContent="Prøv igjen";$("next").classList.remove("hidden");
 }finally{busy=false;$("next").disabled=false;}
}
async function answer(index) {
 if(!current||busy)return;busy=true;message("");
 for(const btn of $("options").querySelectorAll("button"))btn.disabled=true;
 try{
  const result=await call({action:"answer",session:current.session,answer:index});
  const buttons=[...$("options").querySelectorAll("button")];
  if(buttons[result.correctIndex])buttons[result.correctIndex].classList.add("selected");
  const f=$("feedback");f.textContent=String(result.feedbackText||"");
  f.classList.remove("hidden");current=null;
  $("next").textContent="Neste oppgave";$("next").classList.remove("hidden");
 }catch(err){message(err.message||"Kunne ikke registrere svar");}
 finally{busy=false;}
}

$("written-submit").addEventListener("click",async()=>{
 if(!current||(current.mode!=="written"&&!(mode==="case"&&current.case_mode==="tekst"))||busy)return;
 const typed=$("written-answer").value.trim();
 if(typed.length<3){message("Skriv et svar på minst tre tegn.");return;}
 busy=true;message("");$("written-submit").disabled=true;
 try {
  const isCase=mode==="case";
  const data=await call(isCase?{action:"case_answer",run:caseRun,answer:typed}:
    {action:"answer",session:current.session,text:typed});
  if(isCase){showCaseFeedback(data);return;}
  $("feedback").textContent=String(data.feedbackText||"");
  $("feedback").classList.remove("hidden");
  $("written-input").classList.add("hidden");
  current=null;$("next").textContent="Neste oppgave";$("next").classList.remove("hidden");
 }catch(err){message(err.message||"Kunne ikke levere besvarelsen");}
 finally{busy=false;$("written-submit").disabled=false;}
});

function caseChoice(index){
 if(!current||mode!=="case"||busy)return;
 const type=current.case_mode;
 if(type==="valg"){submitCase(index);return;}
 if(type==="flere"){
   if(caseSelected.includes(index))caseSelected=caseSelected.filter(x=>x!==index);
   else caseSelected.push(index);
 }else if(type==="rekke"){
   if(!caseSelected.includes(index))caseSelected.push(index);
 }else return;
 const controls=$("case-controls");controls.classList.remove("hidden");
 const options=[...$("options").querySelectorAll("button")];
 options.forEach((btn,i)=>{
   const pos=caseSelected.indexOf(i);
   btn.classList.toggle("selected",pos>=0);
   btn.textContent=(type==="rekke"&&pos>=0?"("+String(pos+1)+") ":"")+
     String.fromCharCode(65+i)+". "+current.options[i];
 });
 $("case-submit").disabled=type==="rekke"?caseSelected.length!==options.length:caseSelected.length===0;
 $("case-hint").textContent=type==="rekke"?
   "Valgt rekkefølge: "+caseSelected.length+" av "+options.length:
   caseSelected.length+" alternativ"+(caseSelected.length===1?"":"er")+" valgt";
}
function showCase(stage){
 current=stage;caseRun=stage.run;caseSelected=[];
 $("exercise").classList.remove("hidden");
 $("mode-title").textContent=stage.case_title+" · "+stage.current_step+" av "+stage.total_steps;
 $("prompt").textContent=[stage.intro,stage.event,stage.prompt].filter(Boolean).join("\n\n");
 $("options").replaceChildren();$("feedback").classList.add("hidden");
 $("next").classList.add("hidden");$("case-controls").classList.add("hidden");
 $("written-input").classList.add("hidden");$("written-answer").value="";
 plot(stage.wave);
 if(stage.answered){
   $("prompt").textContent="Dette trinnet er allerede besvart. Fortsett til neste trinn.";
   $("options").replaceChildren();
   $("written-input").classList.add("hidden");
   $("case-controls").classList.add("hidden");
   $("next").textContent="Neste trinn";
   $("next").classList.remove("hidden");
   return;
 }
 if(stage.case_mode==="tekst"){
  $("written-input").classList.remove("hidden");
 }else{
  stage.options.forEach((opt,i)=>{
   const btn=document.createElement("button");btn.type="button";
   btn.textContent=String.fromCharCode(65+i)+". "+opt;
   btn.addEventListener("click",()=>caseChoice(i));
   $("options").appendChild(btn);
  });
  if(stage.case_mode==="rekke"||stage.case_mode==="flere"){
   $("case-controls").classList.remove("hidden");
   $("case-hint").textContent=stage.case_mode==="rekke"?
      "Trykk alternativene i den rekkefølgen du mener er riktig.":
      "Velg alle alternativene du mener er riktige.";
   $("case-submit").disabled=true;
  }
 }
}
function showCaseFeedback(res){
 $("feedback").textContent=String(res.feedbackText||"");
 $("feedback").classList.remove("hidden");
 $("case-controls").classList.add("hidden");
 $("written-input").classList.add("hidden");
 for(const btn of $("options").querySelectorAll("button"))btn.disabled=true;
 current=null;
 $("next").textContent=res.next?"Neste trinn":"Avslutt kasuset";
 $("next").classList.remove("hidden");
}
async function submitCase(selection){
 if(!current||mode!=="case"||busy)return;
 busy=true;message("");$("case-submit").disabled=true;
 try{
  const result=await call({action:"case_answer",run:caseRun,answer:selection});
  showCaseFeedback(result);
 }catch(err){message(err.message||"Kunne ikke levere svar");}
 finally{busy=false;}
}
async function startCase(){
 if(busy)return;busy=true;message("");
 $("exercise").classList.remove("hidden");
 $("mode-title").textContent="Pasientkasuser";
 $("prompt").textContent="Henter kasus fra serveren …";
 $("feedback").classList.add("hidden");$("options").replaceChildren();
 $("written-input").classList.add("hidden");$("case-controls").classList.add("hidden");
 $("next").classList.add("hidden");caseRun=null;current=null;
 try{const stage=await call({action:"case_start"});showCase(stage);}
 catch(err){message(err.message||"Kasus er ikke tilgjengelig");$("prompt").textContent="Ingen kasus tilgjengelig.";}
 finally{busy=false;}
}
async function caseNext(){
 if(!caseRun)return startCase();
 if(busy)return;busy=true;message("");$("next").disabled=true;
 try{
  const result=await call({action:"case_next",run:caseRun});
  if(result.done){
   current=null;caseRun=null;
   $("prompt").textContent="Kasuset er fullført. Du har gjennomført "+result.completed+" trinn.";
   $("options").replaceChildren();$("ecg-area").classList.add("hidden");
   $("feedback").classList.add("hidden");
   $("next").textContent="Start et nytt kasus";$("next").classList.remove("hidden");
  }else showCase(result);
 }catch(err){message(err.message||"Kunne ikke gå videre");}
 finally{busy=false;$("next").disabled=false;}
}
$("case-submit").addEventListener("click",()=>submitCase(caseSelected.slice()));
$("case-reset").addEventListener("click",()=>{
 if(!current||mode!=="case")return;
 caseSelected=[];
 [...$("options").querySelectorAll("button")].forEach((btn,i)=>{
   btn.classList.remove("selected");
   btn.textContent=String.fromCharCode(65+i)+". "+current.options[i];
 });
 $("case-submit").disabled=true;
 $("case-hint").textContent="Alle valg er nullstilt.";
});

for(const button of document.querySelectorAll("[data-mode]")){
 button.addEventListener("click",()=>{
  mode=button.dataset.mode;current=null;caseRun=null;
  $("next").classList.add("hidden");
  if(mode==="case")startCase();else next();
 });
}
$("next").addEventListener("click",()=>mode==="case"?caseNext():next());
