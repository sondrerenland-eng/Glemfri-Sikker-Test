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
function renderAuth(user) {
 $("login-panel").classList.toggle("hidden",!!user);
 $("app-panel").classList.toggle("hidden",!user);
 $("status").textContent=user?"Innlogget":"Ikke innlogget";
 if(!user){current=null;$("exercise").classList.add("hidden");}
}
async function call(body) {
 const {data,error}=await auth.functions.invoke("glemfri-training",{body});
 if(error) {
   const details=typeof error.context?.json==="function"
     ? await error.context.json().catch(()=>null):null;
   throw Error(details?.error||error.message||"Kunne ikke hente innhold");
 }
 if(data?.error)throw Error(data.error);
 return data;
}
$("login").addEventListener("submit",async ev=>{
 ev.preventDefault();message("");const btn=ev.target.querySelector("button");btn.disabled=true;
 try{
  const {data,error}=await auth.auth.signInWithPassword({
   email:$("email").value.trim(),password:$("password").value,
  });
  if(error)throw error;
  if(!data.user)throw Error("Ingen gyldig bruker");
  $("password").value="";
  renderAuth(data.user);
 }catch(err){message(err.message||"Innlogging feilet");}
 finally{btn.disabled=false;}
});
$("logout").addEventListener("click",async()=>{
 const {error}=await auth.auth.signOut();if(error)message(error.message);
 renderAuth(null);current=null;
});
auth.auth.onAuthStateChange((_event,session)=>renderAuth(session?.user||null));
auth.auth.getUser().then(({data})=>renderAuth(data?.user||null)).catch(()=>renderAuth(null));
function plot(svgPath) {
 const area=$("ecg-area");area.replaceChildren();area.classList.add("hidden");
 if(!svgPath)return;
 // Strictly allow commands emitted by the server's waveform generator.
 if(typeof svgPath!=="string"||!/^[ML0-9.\s]+$/.test(svgPath))throw Error("Ugyldig EKG-data");
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 150 26");svg.setAttribute("role","img");
 svg.setAttribute("aria-label","Simulert EKG-strimmel, 6 sekunder, avledning II");
 const background=document.createElementNS(ns,"rect");
 background.setAttribute("width","150");background.setAttribute("height","26");
 background.setAttribute("fill","#fff7f3");svg.appendChild(background);
 for(let x=0;x<=150;x+=5){const line=document.createElementNS(ns,"line");
  for(const [k,v] of Object.entries({x1:String(x),y1:"0",x2:String(x),y2:"26",stroke:"#efc6be","stroke-width":"0.12"}))
   line.setAttribute(k,v);svg.appendChild(line);}
 for(let y=0;y<=26;y+=5){const line=document.createElementNS(ns,"line");
  for(const [k,v] of Object.entries({x1:"0",y1:String(y),x2:"150",y2:String(y),stroke:"#efc6be","stroke-width":"0.12"}))
   line.setAttribute(k,v);svg.appendChild(line);}
 const path=document.createElementNS(ns,"path");path.setAttribute("d",svgPath);
 path.setAttribute("stroke","#111");path.setAttribute("stroke-width",".32");
 path.setAttribute("fill","none");path.setAttribute("stroke-linejoin","round");
 svg.appendChild(path);area.appendChild(svg);area.classList.remove("hidden");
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
  const f=$("feedback");f.textContent=(result.correct?"Riktig. ":"Ikke riktig. ")+result.explanation;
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
  const parts=["Sensorveiledning",...((data.review?.rubric)||[]).map((point,i)=>(i+1)+". "+point)];
  if(Array.isArray(data.review?.common_errors)&&data.review.common_errors.length)
   parts.push("Vanlige feil:",...data.review.common_errors.map(x=>"- "+x));
  $("feedback").textContent=parts.join("\n");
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
 const label=res.correct===null?"Sammenlign med sensorpunktene":
   res.correct?"Riktig":"Ikke riktig";
 const right=res.correct===false&&res.correctOptions?.length?
   "\nRiktige alternativer: "+
    res.correctOptions.map(i=>String.fromCharCode(65+i)).join(", "):"";
 const points=(res.modelPoints||[]).length?
   "\n\nSensorpunkter:\n"+res.modelPoints.map((x,i)=>(i+1)+". "+x).join("\n"):"";
 $("feedback").textContent=label+". "+(res.explanation||"")+right+points;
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
