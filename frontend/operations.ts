import type { Place } from "../backend/weather.js";
import type { Role } from "./workflow.js";
type Translate = (bn:string,en:string)=>string;
type Kind = "bulletin"|"shelter"|"relief"|"volunteer"|"message";
type Item = { id:string;kind:Kind;place:string;title:string;detail:string;qty:number;until:string;created:number;role:Role;hazard:string };
const storeKey="wave-drill-operations-v1";
export const escapeText=(value:string)=>value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const labels:Record<Kind,[string,string]>={
  bulletin:["বুলেটিন","Bulletin"],shelter:["আশ্রয়কেন্দ্র","Shelter"],relief:["ত্রাণ","Relief"],volunteer:["স্বেচ্ছাসেবক","Volunteer"],message:["দলীয় বার্তা","Team message"]
};
const allowed:Record<Role,Kind[]>={
  VOLUNTEER:["volunteer","message"],RESCUE_COORDINATOR:["volunteer","shelter","message"],
  NGO:["relief","shelter","message"],GOVERNMENT_AUTHORITY:["bulletin","shelter","message"],
  SUPER_ADMIN:["bulletin","shelter","relief","volunteer","message"]
};
const hNames=[["বন্যা","Flood"],["খরা","Drought"],["শৈত্যপ্রবাহ","Cold wave"]];
export let places:Place[]=[];
export async function loadPlaces(){
  const response=await fetch("/api/locations",{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("locations");
  places=await response.json();
}
function items():Item[]{return JSON.parse(localStorage.getItem(storeKey)??"[]");}
const districts=()=>places.filter(p=>p.parent && p.id.length===6);
const language=(t:Translate)=>t("bn","en") as "bn"|"en";
function placeOptions(t:Translate,selected:string,all=false){
  const lang=language(t);
  return (all?`<option value="">${t("সব জেলা","All districts")}</option>`:"")+districts().sort((a,b)=>a[lang].localeCompare(b[lang],lang)).map(p=>`<option value="${p.id}" ${p.id===selected?"selected":""}>${escapeText(p[lang])}</option>`).join("");
}
export function districtField(t:Translate,selected:string){return `<label>${t("জেলা","District")}<select required name="place">${placeOptions(t,selected)}</select></label>`;}
export function placeName(id:string,t:Translate){return places.find(p=>p.id===id)?.[language(t)]??id;}
const format=(time:number,t:Translate)=>new Intl.DateTimeFormat(language(t),{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Dhaka"}).format(time);
const active=(i:Item)=>!i.until||Date.parse(i.until)>Date.now();
let kindFilter:Kind="message", district="", hazard="",mapPlace="",mapOpen=false;
function rows(list:Item[],t:Translate,role?:Role){
  return list.length?list.map(i=>{
    const canEdit=role && allowed[role].includes(i.kind);
    return `<article class="record"><small>${t(...labels[i.kind])} · ${escapeText(placeName(i.place,t))}</small><h3>${escapeText(i.title)}</h3><p>${escapeText(i.detail)}</p>
    ${["relief","shelter"].includes(i.kind)?`<p>${i.kind==="shelter"?t("খালি আসন","Available places"):t("অবশিষ্ট ইউনিট","Available units")} <b>${i.qty}</b></p>`:""}
    ${i.kind==="bulletin"?`<p>${t(...hNames[Number(i.hazard)] as [string,string])} · ${t("মেয়াদ শেষ","Expires")} ${format(Date.parse(i.until),t)}</p>`:""}
    <small>${format(i.created,t)} · ${t("মহড়া","Drill")}</small>
    ${i.kind==="bulletin" ? `<details><summary>${t("শেয়ার করার বার্তা","Shareable message")}</summary><textarea readonly rows="4" aria-label="${t("শেয়ার করার বার্তা","Shareable message")}">${escapeText([t("মহড়ার বুলেটিন","Drill bulletin"),placeName(i.place,t),i.title,i.detail,t("মেয়াদ শেষ","Expires")+" "+format(Date.parse(i.until),t)].join(" · "))}</textarea></details>`:""}
    ${canEdit && ["shelter","relief"].includes(i.kind)?`<form class="inventory" data-id="${i.id}"><label>${t("নতুন পরিমাণ","Updated quantity")}<input name="qty" type="number" min="0" max="99999" value="${i.qty}" required></label><button>${t("সংরক্ষণ","Save")}</button></form>`:""}</article>`;
  }).join(""):`<p class="panel">${t("এই নির্বাচনে কোনো রেকর্ড নেই।","No records match this selection.")}</p>`;
}
export function publicDirectory(t:Translate,kind:"shelter"|"bulletin"){
  const list=items().filter(i=>i.kind===kind&&active(i)&&(!district||i.place===district)&&(kind!=="bulletin"||hazard===""||i.hazard===hazard));
  return `<div class="filters"><label>${t("জেলা","District")}<select id="directory-district">${placeOptions(t,district,true)}</select></label>
  ${kind==="bulletin"?`<label>${t("দুর্যোগ","Hazard")}<select id="hazard-filter"><option value="">${t("সব","All")}</option>${hNames.map((p,i)=>`<option value="${i}" ${hazard===String(i)?"selected":""}>${t(p[0],p[1])}</option>`).join("")}</select></label>`:""}</div>`+rows(list.reverse(),t);
}
export function mapPage(t:Translate){
  const p=places.find(p=>p.id===mapPlace)??places.find(p=>p.en==="Dhaka"&&p.parent);
  if(!p)return `<p>${t("এলাকার তালিকা পাওয়া যাচ্ছে না।","Location directory unavailable.")}</p>`;
  const url=new URL("https://www.openstreetmap.org/export/embed.html");
  url.search=new URLSearchParams({bbox:[p.lon-.36,p.lat-.25,p.lon+.36,p.lat+.25].join(","),layer:"mapnik",marker:p.lat+","+p.lon}).toString();
  return `<label>${t("মানচিত্রে জেলা","Map district")}<select id="map-district">${placeOptions(t,p.id)}</select></label>
  <section class="panel"><h2>${escapeText(p[language(t)])}</h2><p>${t("জেলার প্রতিনিধিত্বকারী অবস্থান","District reference point")} · ${p.lat}°, ${p.lon}°</p>
  ${mapOpen?`<iframe class="map-frame" src="${escapeText(url.href)}" title="${t("জেলার মানচিত্র","District map")}" referrerpolicy="no-referrer"></iframe>`:`<button id="show-map">${t("ইন্টার‍্যাকটিভ মানচিত্র খুলুন","Load interactive map")}</button>`}
  <p><a href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=10/${p.lat}/${p.lon}">OpenStreetMap ↗</a></p></section>`+rows(items().filter(i=>i.place===p.id&&active(i)&&["shelter","bulletin"].includes(i.kind)),t);
}
export function operations(t:Translate,role:Role){
  if(!allowed[role].includes(kindFilter))kindFilter=allowed[role][0];
  const kind=kindFilter, list=items().filter(i=>i.kind===kind);
  return `<section><h2>${t("দলীয় কার্যক্রম","Team operations")}</h2><label>${t("কাজ নির্বাচন","Choose activity")}<select id="activity">${allowed[role].map(k=>`<option value="${k}" ${k===kind?"selected":""}>${t(...labels[k])}</option>`).join("")}</select></label>
  <form id="operation"><h3>${t("নতুন রেকর্ড","New record")} · ${t(...labels[kind])}</h3>${districtField(t,"")}
  <label>${kind==="volunteer"?t("স্বেচ্ছাসেবকের ছদ্মনাম","Volunteer alias"):t("শিরোনাম","Title")}<input name="title" maxlength="80" required></label>
  <label>${t("বিবরণ","Details")}<textarea name="detail" rows="2" required maxlength="400"></textarea></label>
  ${["relief","shelter"].includes(kind)?`<label>${kind==="shelter"?t("খালি আসন","Available places"):t("ইউনিট","Units")}<input name="qty" type="number" required min="0" max="99999"></label>`:""}
  ${kind==="bulletin"?`<label>${t("দুর্যোগ","Hazard")}<select name="hazard">${hNames.map((x,i)=>`<option value="${i}">${t(x[0],x[1])}</option>`).join("")}</select></label><label>${t("মেয়াদ (ঘণ্টা)","Valid for (hours)")}<input name="hours" type="number" min="1" max="168" required value="24"></label>`:""}
  <button>${t("সংরক্ষণ","Save record")}</button></form>${rows(list.reverse(),t,role)}</section>`;
}
export function handleOperation(form:HTMLFormElement,role:Role){
  const data=new FormData(form),list=items();
  if(form.id==="operation"){
    if(!allowed[role].includes(kindFilter))return false;
    const title=String(data.get("title")??"").trim(),detail=String(data.get("detail")??"").trim();
    if(!title||!detail)return false;
    list.push({id:crypto.randomUUID(),kind:kindFilter,place:String(data.get("place")),title,detail,qty:Number(data.get("qty")),created:Date.now(),until:kindFilter==="bulletin"?new Date(Date.now()+Number(data.get("hours"))*3600000).toISOString():"",role,hazard:String(data.get("hazard")??0)});
  }else if(form.classList.contains("inventory")){
    const row=list.find(i=>i.id===form.dataset.id);
    if(!row||!allowed[role].includes(row.kind))return false;
    row.qty=Number(data.get("qty"));
  }else return false;
  localStorage.setItem(storeKey,JSON.stringify(list));return true;
}
export function bindOps(render:()=>void){
  for(const [id,change] of Object.entries({
    "directory-district":(v:string)=>district=v,"hazard-filter":(v:string)=>hazard=v,
    "activity":(v:string)=>kindFilter=v as Kind,"map-district":(v:string)=>{mapPlace=v;mapOpen=true;}
  }))document.getElementById(id)?.addEventListener("change",e=>{change((e.target as HTMLSelectElement).value);render();document.getElementById(id)?.focus();});
  document.getElementById("show-map")?.addEventListener("click",()=>{mapOpen=true;render();});
}
export function localBulletins(t:Translate){
  let p=places.find(p=>p.id===localStorage.getItem("wave-weather-place"));
  if(!p)return "";
  while(p && p.id.length>6)p=places.find(row=>row.id===p?.parent);
  if(!p)return "";
  const list=items().filter(i=>i.kind==="bulletin"&&active(i)&&(i.place===p.id || places.find(d=>d.id===i.place)?.parent===p.id));
  return `<section><h2>${t("নির্বাচিত এলাকার মহড়ার সতর্কতা","Drill alerts for your selected area")}</h2><p>${escapeText(p[language(t)])} · <a href="/alerts">${t("সব সতর্কতা","All alerts")}</a></p>${rows(list.reverse(),t)}</section>`;
}
