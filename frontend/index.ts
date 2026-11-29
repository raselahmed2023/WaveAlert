import { localBulletins, bindOps, districtField, handleOperation, loadPlaces, mapPage, operations, placeName, publicDirectory, places } from "./operations.js";
import { mountWeather, unmountWeather } from "./weather.js";
import { messages, DEFAULT_LOCALE } from "./messages.js";
import { stages, roles, nextStage } from "./workflow.js";
import type { Stage, Role } from "./workflow.js";
let locale: "bn" | "en" = localStorage.getItem("wave-language") === "en" ? "en" : DEFAULT_LOCALE;
const t = (bn:string,en:string) => locale === "bn" ? bn : en;
const app = document.querySelector<HTMLElement>("#app")!;
const routes = [["/","হোম","Home"],["/alerts","সতর্কতা","Alerts"],["/disasters","দুর্যোগ","Hazards"],["/map","মানচিত্র","Map"],["/shelters","আশ্রয়","Shelters"],["/emergency","সাহায্য","Assistance"],["/resources","তথ্যসূত্র","Resources"],["/workspace","কর্মক্ষেত্র","Workspace"]];
const areas = [["কুড়িগ্রাম","Kurigram"],["রাজশাহী","Rajshahi"],["পঞ্চগড়","Panchagarh"]];
const hazards = [["বন্যা","Flood"],["খরা","Drought"],["শৈত্যপ্রবাহ","Cold wave"]];
const notes = [["নদীর পানি বৃদ্ধির নমুনা প্রতিবেদন।","Sample report of rising river levels."],["কম বৃষ্টির নমুনা পর্যবেক্ষণ।","Sample observation of low rainfall."],["তাপমাত্রা কমার নমুনা পর্যবেক্ষণ।","Sample observation of falling temperatures."]];
const stateLabels = [["জমা হয়েছে","Submitted"],["যাচাই হয়েছে","Verified"],["দায়িত্ব দেওয়া হয়েছে","Assigned"],["সহায়তা চলছে","In progress"],["সহায়তা দেওয়া হয়েছে","Assisted"],["সম্পন্ন","Closed"]];
const roleNames = [["স্বেচ্ছাসেবক","Volunteer"],["উদ্ধার সমন্বয়কারী","Rescue Coordinator"],["এনজিও","NGO"],["সরকারি কর্তৃপক্ষ","Government Authority"],["সুপার অ্যাডমিন","Super Admin"]];
const tr=(pair:string[])=>pair[locale==="bn"?0:1];
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
type Entry={id:string,area:number,place?:string,hazard:number,detail:string,kind:string,stage:Stage,assignee?:string,history?:{stage:Stage;time:number}[]};
const key="wave-drill-cases-v1";
function entries(): Entry[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(stored) ? stored.filter(entry =>
      entry && typeof entry.id === "string" && typeof entry.detail === "string" &&
      areas[entry.area] && hazards[entry.hazard] && stages.includes(entry.stage)
    ) : [];
  } catch {
    return [];
  }
}
const opts=(items:string[][],selected:number)=>items.map((p,i)=>`<option value="${i}" ${i===selected?"selected":""}>${tr(p)}</option>`).join("");
let district=-1, role:Role=(roles.find(r=>r===sessionStorage.getItem("wave-role"))??"VOLUNTEER"), receipt="", tracking=new URLSearchParams(location.search).get("case")?.trim().toUpperCase()??"",section="cases",caseStage="";
const isSignedIn=()=>roles.some(r=>r===sessionStorage.getItem("wave-role"));
const entryPlace=(e:Entry)=>e.place?placeName(e.place,t):tr(areas[e.area]);
const statusText=(stage:Stage)=>tr(stateLabels[stages.indexOf(stage)]);
function track(){
  const record=entries().find(e=>e.id===tracking);
  return `<section><h2>${t("অনুরোধের অগ্রগতি","Track a request")}</h2><form id="track"><label>${t("রেফারেন্স নম্বর","Reference number")}<input name="reference" value="${esc(tracking)}" required maxlength="12"></label><button>${t("খুঁজুন","Find request")}</button></form>${tracking?`<div class="panel" role="status">${record?`<b>${statusText(record.stage)}</b> · ${esc(entryPlace(record))}<ol>${(record.history??[]).map(h=>`<li>${statusText(h.stage)} · ${new Date(h.time).toLocaleString(locale,{timeZone:"Asia/Dhaka"})}</li>`).join("")}</ol>`:t("এই ডিভাইসে অনুরোধ পাওয়া যায়নি।","No matching request on this device.")}</div>`:""}</section>`;
}
function signIn(){return `<h1>${t("মহড়ায় প্রবেশ","Enter the response drill")}</h1><p>${t("এই ডিভাইসে মহড়া চালাতে একটি ভূমিকা বেছে নিন।","Choose a practice role for this browser session.")}</p><form id="signin"><label>${t("ভূমিকা","Role")}<select name="role">${opts(roleNames,roles.indexOf(role))}</select></label><button>${t("কর্মক্ষেত্রে প্রবেশ","Enter workspace")}</button></form>`;}
function summary(){const all=entries();return `<section><h2>${t("কেসের পরিসংখ্যান","Case analytics")}</h2><div class="cards">${stages.map(s=>`<article><small>${statusText(s)}</small><h2>${all.filter(e=>e.stage===s).length.toLocaleString(locale)}</h2></article>`).join("")}</div></section>`;}

const filter=()=>`<label>${t("জেলা","District")}<select id="district"><option value="-1">${t("সব জেলা","All districts")}</option>${opts(areas,district)}</select></label>`;
function cards(){return '<div class="cards">'+areas.map((a,i)=>district!==-1&&district!==i?"":`<article><small>${tr(a)}</small><h2>${tr(hazards[i])}</h2><div class="badge">${t("মহড়ার বুলেটিন","Drill bulletin")}</div><p>${tr(notes[i])}</p><a href="/emergency?area=${i}">${t("নমুনা প্রতিবেদন দিন","File a drill report")} →</a></article>`).join("")+'</div>';}
const guidance = [
  ["নদীর পানি ও সতর্কতা দেখুন", "Check river levels and flood bulletins", "https://ffwc.gov.bd/"],
  ["কৃষি আবহাওয়ার তথ্য দেখুন", "Check agricultural weather advisories", "https://www.bamis.gov.bd/"],
  ["আবহাওয়ার পূর্বাভাস দেখুন", "Check the weather forecast", "https://bmd.gov.bd/"],
];
function areaIndex() {
  const value = new URLSearchParams(location.search).get("area");
  return value !== null && /^[0-2]$/.test(value) ? Number(value) : -1;
}
district = areaIndex();
function monitoring(){
 const records=entries();
 return `<h1>${t("দুর্যোগ পর্যবেক্ষণ","Hazard monitoring")}</h1><p>${t("এই ডিভাইসে জমা পড়া প্রতিবেদন থেকে মহড়ার হিসাব।","Drill totals from reports recorded on this device.")}</p><div class="cards">${hazards.map((h,i)=>{
 const related=records.filter(e=>e.hazard===i);
 const open=related.filter(e=>e.stage!=="closed");
 const affected=[...new Set(open.map(entryPlace))];
 return `<article><small>${t("চলমান অনুরোধ","Open requests")}</small><h2>${tr(h)} · ${open.length.toLocaleString(locale)}</h2><p>${affected.map(esc).join(", ")||t("কোনো সক্রিয় এলাকা নেই","No active districts")}</p><p><a href="${guidance[i][2]}">${t(guidance[i][0],guidance[i][1])}</a></p><p>${t("মোট প্রতিবেদন","Total records")} · ${related.length.toLocaleString(locale)}</p><a href="/emergency?hazard=${i}">${t("প্রতিবেদন দিন","File a report")} →</a></article>`;
 }).join("")}</div><h2>${t("তথ্যসূত্র","Sources")}</h2><a href="/resources">${t("সরকারি তথ্যসূত্র দেখুন","View official sources")}</a>`;
}
function emergency(){const i=Math.max(0,areaIndex());return `<h1>${t("সহায়তা ও প্রতিবেদন","Assistance and reports")}</h1><p>${t("শুধু কাল্পনিক তথ্য দিন। অনুরোধ এই ব্রাউজারেই থাকবে।","Use fictional details. Requests stay in this browser.")}</p><form id="report"><label>${t("ধরন","Type")}<select name="kind"><option value="sos">SOS</option><option value="report">${t("স্থানীয় প্রতিবেদন","Community report")}</option></select></label>${districtField(t,places.find(p=>p.en===areas[i]?.[1]&&p.id.length===6)?.id??"")}<label>${t("দুর্যোগ","Hazard")}<select name="hazard">${opts(hazards,Number(new URLSearchParams(location.search).get("hazard")??i))}</select></label><label>${t("কী ঘটেছে?","What happened?")}<textarea name="detail" required maxlength="500" rows="3"></textarea></label><button>${t("মহড়ার অনুরোধ জমা দিন","Submit drill request")}</button></form><output aria-live="polite">${receipt?t("জমা হয়েছে","Received")+" · "+esc(receipt):""}</output>${track()}`;}
function workspace(){
 if(!isSignedIn())return signIn();
 const tabs=[["cases","অনুরোধ","Cases"],["team","দলীয় কার্যক্রম","Team operations"],["analytics","পরিসংখ্যান","Analytics"]];
 const heading=`<div class="pagehead"><div><small>${tr(roleNames[roles.indexOf(role)])}</small><h1>${t("মহড়ার কর্মক্ষেত্র","Response workspace")}</h1></div><button id="logout">${t("বের হোন","Exit drill")}</button></div><div class="tabs">${tabs.map(([id,bn,en])=>`<button data-section="${id}" aria-pressed="${id===section}">${t(bn,en)}</button>`).join("")}</div>`;
 if(section==="team")return heading+operations(t,role);
 if(section==="analytics")return heading+summary();
 const all=entries();
 const cases=all.filter(e=>(!tracking||e.id===tracking)&&(!caseStage||e.stage===caseStage)).reverse();
 const stageFilter=`<label>${t("কেসের অবস্থা","Case status")}<select id="case-filter"><option value="">${t("সব অবস্থা","All statuses")}</option>${stages.map(s=>`<option value="${s}" ${caseStage===s?"selected":""}>${statusText(s)}</option>`).join("")}</select></label>`;
 return heading+track()+'<a href="/workspace">'+t("সব অনুরোধ","All requests")+'</a>'+stageFilter+(cases.length?cases.map(e=>{
 const next=nextStage(e.stage,role);
 const match=all.find(other=>other.id!==e.id&&other.stage!=="closed"&&other.kind===e.kind&&other.hazard===e.hazard&&entryPlace(other)===entryPlace(e)&&other.detail.trim().toLowerCase()===e.detail.trim().toLowerCase());

 return `<article><small>${esc(e.id)} · ${e.kind==="sos"?"SOS":t("প্রতিবেদন","Report")}</small><h2>${esc(entryPlace(e))} · ${tr(hazards[e.hazard])}</h2><p class="case-detail">${esc(e.detail)}</p><ol class="case-timeline">${stages.map(stage=>`<li ${stage===e.stage?'aria-current="step"':""}>${statusText(stage)}</li>`).join("")}</ol>${match?`<p class="notice">${t("একই বিবরণের আরেকটি অনুরোধ যাচাই করুন","Review another request with the same details")} · ${esc(match.id)}</p>`:""}<p>${statusText(e.stage)}${e.assignee?" · "+esc(e.assignee):""}</p>${next?`<form class="advance" data-id="${esc(e.id)}">${next==="assigned"?`<label>${t("স্বেচ্ছাসেবকের ছদ্মনাম","Volunteer alias")}<input name="alias" maxlength="40" required></label>`:""}<button>${t("পরবর্তী ধাপ","Move to")} · ${statusText(next)}</button></form>`:""}</article>`;}).join(""):`<p class="panel">${t("এই নির্বাচনে কোনো অনুরোধ নেই।","No matching drill requests.")} <a href="/emergency">${t("অনুরোধ তৈরি করুন","Create a request")}</a></p>`);}
function render(){
const path=location.pathname.replace(/\/$/,"")||"/";
unmountWeather();
document.documentElement.lang=locale;
const lang=document.querySelector<HTMLButtonElement>("#lang")!;lang.textContent=t("English","বাংলা");lang.lang=t("en","bn");
document.querySelector("nav")!.setAttribute("aria-label",t("প্রধান মেনু","Main navigation"));
document.querySelector<HTMLAnchorElement>(".skip")!.textContent=t("মূল অংশে যান","Skip to content");
document.querySelector("nav")!.innerHTML=routes.map(([url,bn,en])=>`<a href="${url}" ${path===url?'aria-current="page"':""}>${t(bn,en)}</a>`).join("");
let body="";
if(path==="/") body=`<div id="weather"></div><div id="local-alerts"></div><div class="notice">${messages[locale].demo} · ${t("বাস্তব সাহায্য পাঠানো হয় না","No emergency dispatch")}</div><a class="cta drill-link" href="/emergency">${t("মহড়ার সাহায্যের অনুরোধ","Request assistance in the drill")} →</a><h2>${t("মহড়ার জেলা বুলেটিন","District drill bulletins")}</h2>`+filter()+cards();
else if(path==="/alerts")body=`<h1>${t("এলাকার সতর্কবার্তা","Area alerts")}</h1><p>${t("কর্তৃপক্ষের ভূমিকায় প্রকাশ করা সক্রিয় মহড়ার বুলেটিন।","Active drill bulletins published from the authority workspace.")}</p>`+publicDirectory(t,"bulletin")+(areaIndex()>=0?cards():"");
else if(path==="/map")body=`<div id="weather"></div><h1>${t("জেলার মানচিত্র","District map")}</h1>`+mapPage(t);
else if(path==="/disasters")body=monitoring();
else if(path==="/emergency")body=emergency();
else if(path==="/workspace")body=workspace();
else if(path==="/login")body=signIn();
else if(path==="/shelters")body=`<h1>${t("আশ্রয়কেন্দ্র","Shelter directory")}</h1><p>${t("মহড়ার কেন্দ্র ও খালি আসন।","Practice shelters and their available places.")}</p>`+publicDirectory(t,"shelter");
else if(path==="/resources")body=`<h1>${t("তথ্যসূত্র","Information sources")}</h1><article><a href="https://ffwc.gov.bd/">${t("বন্যা পূর্বাভাস ও সতর্কীকরণ কেন্দ্র","Flood Forecasting and Warning Centre")}</a></article><article><a href="https://bmd.gov.bd/">${t("বাংলাদেশ আবহাওয়া অধিদপ্তর","Bangladesh Meteorological Department")}</a></article>`;
else body='<h1>404</h1><a href="/">WaveAlert</a>';
app.innerHTML=path==="/"?body:`<div class="notice">${messages[locale].demo} · ${t("বাস্তব সাহায্য পাঠানো হয় না","No emergency dispatch")}</div>`+body;
bindOps(render);
 document.querySelector("#case-filter")?.addEventListener("change",e=>{caseStage=(e.target as HTMLSelectElement).value;render();document.querySelector<HTMLElement>("#case-filter")?.focus();});
 document.title=(routes.find(r=>r[0]===path)?.[locale==="bn"?1:2]??t("প্রবেশ","Sign in"))+" · WaveAlert";
 document.querySelectorAll<HTMLButtonElement>("[data-section]").forEach(b=>b.onclick=()=>{section=b.dataset.section!;render();document.querySelector<HTMLElement>('[data-section="'+section+'"]')?.focus();});
 document.querySelector("#logout")?.addEventListener("click",()=>{sessionStorage.removeItem("wave-role");location.assign("/login");});
 const local=document.querySelector("#local-alerts");if(local)local.innerHTML=localBulletins(t);
 const weather=document.querySelector<HTMLElement>("#weather");if(weather)mountWeather(weather,locale,path==="/map");
document.querySelector("footer")!.textContent=t("WaveAlert · বাংলাদেশ","WaveAlert · Bangladesh");
document.querySelector("#district")?.addEventListener("change",e=>{district=Number((e.target as HTMLSelectElement).value);render();document.querySelector<HTMLElement>("#district")?.focus();});

}
document.querySelector("#lang")!.addEventListener("click",()=>{
 const fields=Array.from(app.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>("form [name]"));
 const values=fields.map(field=>field.value);
 locale=locale==="bn"?"en":"bn";localStorage.setItem("wave-language",locale);render();
 app.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>("form [name]").forEach((field,i)=>{if(values[i]!==undefined)field.value=values[i];});
});
app.addEventListener("input",event=>{
 const field=event.target;
 if(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement)field.setCustomValidity("");
});
app.addEventListener("submit",event=>{
event.preventDefault();const form=event.target as HTMLFormElement,data=new FormData(form),all=entries();
for(const field of form.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("input[required],textarea[required]")){
 if(!field.value.trim()){field.setCustomValidity(t("তথ্য লিখুন","Enter a value"));field.reportValidity();return;}
}
if(form.id==="signin"){role=roles[Number(data.get("role"))];sessionStorage.setItem("wave-role",role);location.assign("/workspace"+(tracking?"?case="+encodeURIComponent(tracking):""));return;}
if(form.id==="track"){tracking=String(data.get("reference")).trim().toUpperCase();history.replaceState(null,"",location.pathname+"?case="+encodeURIComponent(tracking));render();return;}
if(isSignedIn()&&handleOperation(form,role)){render();return;}
if(form.id==="report"){const detail=String(data.get("detail")).trim();if(!detail)return;
receipt=crypto.randomUUID().slice(0,8).toUpperCase();all.push({id:receipt,kind:String(data.get("kind")),area:0,place:String(data.get("place")),history:[{stage:"submitted",time:Date.now()}],hazard:Number(data.get("hazard")),detail,stage:"submitted"});tracking=receipt;}
else {if(!isSignedIn())return;const entry=all.find(e=>e.id===form.dataset.id);if(!entry)return;const next=nextStage(entry.stage,role);if(!next)return;if(next==="assigned"){const alias=String(data.get("alias")??"").trim();if(!alias)return;entry.assignee=alias;}entry.stage=next;(entry.history??=[]).push({stage:next,time:Date.now()});}
localStorage.setItem(key,JSON.stringify(all));render();
});
window.addEventListener("wave:place",()=>{const local=document.querySelector("#local-alerts");if(local)local.innerHTML=localBulletins(t);});
window.addEventListener("storage",event=>{if(location.pathname==="/workspace" && !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement))render();});
loadPlaces().catch(()=>{}).finally(render);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{ /* Online use remains available. */ });
