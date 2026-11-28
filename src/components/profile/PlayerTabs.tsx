"use client";
import {useEffect,useId,useState,type ReactNode} from "react";
import {Gift,UserRound,Gamepad2,History,Users} from "lucide-react";
const icons={overview:UserRound,gifts:Gift,games:Gamepad2,history:History,friends:Users};
export type PlayerTab={id:keyof typeof icons;label:string;content:ReactNode};
export function PlayerTabs({tabs,initial="overview"}:{tabs:PlayerTab[];initial?:PlayerTab["id"]}){
 const [active,setActive]=useState(initial);const prefix=useId();
 useEffect(()=>{const sync=()=>{const h=window.location.hash;const id=h==="#mes-cadeaux"?"gifts":h==="#profil-jeux"?"games":h==="#profil-historique"?"history":h==="#profil-apercu"?"overview":null;if(id&&tabs.some(tab=>tab.id===id))setActive(id)};sync();window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync)},[tabs]);
 return <div className="rg-player-tabs"><div role="tablist" aria-label="Sections du joueur" className="rg-player-tabbar">{tabs.map((tab,i)=>{const Icon=icons[tab.id];return <button key={tab.id} id={prefix+tab.id} type="button" role="tab" aria-selected={active===tab.id} aria-controls={prefix+"panel"+tab.id} tabIndex={active===tab.id?0:-1} onClick={()=>setActive(tab.id)} onKeyDown={e=>{let n=i;if(e.key==="ArrowRight")n=(i+1)%tabs.length;else if(e.key==="ArrowLeft")n=(i+tabs.length-1)%tabs.length;else if(e.key==="Home")n=0;else if(e.key==="End")n=tabs.length-1;else return;e.preventDefault();setActive(tabs[n].id);document.getElementById(prefix+tabs[n].id)?.focus()}}><Icon/><span>{tab.label}</span></button>})}</div>{tabs.map(tab=><section className="rg-player-tabcontent" key={tab.id} role="tabpanel" hidden={active!==tab.id} id={prefix+"panel"+tab.id} aria-labelledby={prefix+tab.id}>{tab.content}</section>)}</div>
}