"use client";
import {useEffect,useRef,useState} from "react";
import {useSocial} from "@/components/social/SocialProvider";
import {Coins,Trophy,X} from "lucide-react";
import Link from "next/link";
import {useRouter} from "next/navigation";
export function LevelRewardWatcher(){
 const router=useRouter();const {me}=useSocial();const [notice,setNotice]=useState<{xpCoins:number;revCoins:number;xpLevel:number;revLevel:number}|null>(null);const running=useRef(false);
 useEffect(()=>{if(!me?.id||process.env.NEXT_PUBLIC_RG_VISUAL_PREVIEW==="1")return;let active=true;
 const poll=async()=>{if(running.current||document.hidden)return;running.current=true;try{const res=await fetch("/api/progression/rewards",{method:"POST",cache:"no-store"});if(!res.ok)return;const data=await res.json();if(!active)return;if(Number(data.xpCoins)+Number(data.revCoins)>0){setNotice(data);window.dispatchEvent(new Event("rg:wallet-updated"));window.dispatchEvent(new Event("rg:progress-updated"));if(location.pathname==="/profile")router.refresh()}}catch{}finally{running.current=false}};
 void poll();const timer=setInterval(poll,30000);document.addEventListener("visibilitychange",poll);window.addEventListener("rg:wallet-updated",poll);return()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",poll);window.removeEventListener("rg:wallet-updated",poll)}},[me?.id,router]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(null),10000);return()=>clearTimeout(timer)},[notice]);
 if(!notice||!me)return null;return <aside className="rg-level-toast" role="status"><Trophy/><div><strong>Niveau supérieur !</strong><small>{notice.xpCoins>0?`XP ${notice.xpLevel} · +${notice.xpCoins} pièces`:""}{notice.xpCoins>0&&notice.revCoins>0?" / ":""}{notice.revCoins>0?`REV ${notice.revLevel} · +${notice.revCoins} pièces`:""}</small><Link href="/profile"><Coins size={13}/> Récompense créditée</Link></div><button onClick={()=>setNotice(null)} aria-label="Fermer"><X size={17}/></button></aside>
}