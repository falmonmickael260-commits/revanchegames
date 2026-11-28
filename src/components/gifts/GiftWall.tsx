"use client";

import { useCallback, useEffect, useId, useMemo, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Crown, Gift, Gem, History, Sparkles, Play, X, ChevronRight, RefreshCw } from "lucide-react";
import { GiftArt } from "./GiftArt";
import { celebrateGift, type GiftEvent } from "@/lib/gifts/types";

export type WallGift = {
  id: string; name: string; image_url: string; price_coins: number; animation_type: string; rarity: string;
  animation_tier: "small" | "medium" | "prestige"; celebration_message: string;
};
export type Entry = { gift_id: string; quantity: number; last_received_at: string; gift: WallGift | null };
export type Recent = { id: string; gift_id: string; quantity: number; created_at: string; senderName: string | null; gift: WallGift | null };

export function GiftWall({ userId }: { userId: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const channelId = useId().replace(/[^a-zA-Z0-9]/g, "");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/gifts/wall?userId=${encodeURIComponent(userId)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Collection indisponible.");
      setEntries((result.collection ?? []) as Entry[]);
      setRecent((result.history ?? []) as Recent[]);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Collection momentanément indisponible.");
    } finally { setLoading(false); }
  }, [userId]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    const db = createClient();
    const channel = db.channel(`rg-gift-wall-${userId}-${channelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "gift_received_events", filter: `recipient_id=eq.${userId}` }, () => { void load(); })
      .subscribe();
    const resume = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", resume);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", resume); void db.removeChannel(channel); };
  }, [userId, channelId, load]);

  const preview = (entry: Entry & { gift: WallGift }) => {
    const { gift } = entry;
    const event: GiftEvent = {
      id: `profile-preview-${gift.id}-${crypto.randomUUID()}`,
      gift: { id: gift.id, name: gift.name, image_url: gift.image_url, price_coins: gift.price_coins, animation_type: gift.animation_type,
        rarity: gift.rarity as GiftEvent["gift"]["rarity"], animation_tier: gift.animation_tier, celebration_message: gift.celebration_message },
      quantity: Number(entry.quantity), senderId: userId, senderName: "", senderAvatarUrl: null,
      recipientId: userId, recipientName: "", recipientAvatarUrl: null, totalRev: null, totalReward: null,
      createdAt: new Date().toISOString(), context: "dm", animationTier: gift.animation_tier,
      celebrationMessage: gift.celebration_message, preview: true,
    };
    celebrateGift(event);
  };

  return <GiftCollectionView entries={entries} recent={recent} loading={loading} error={error} onRetry={load} onPreview={preview}/>;
}

type ValidEntry=Entry&{gift:WallGift};
const labels:Record<string,string>={common:"Commun",uncommon:"Inhabituel",rare:"Rare",epic:"Épique",legendary:"Légendaire"};
const rank:Record<string,number>={common:0,uncommon:1,rare:2,epic:3,legendary:4};
type Filter="all"|"prestige"|"rare";
type Sort="recent"|"rarity"|"quantity";
export function GiftCollectionView({entries,recent,loading=false,error="",onRetry,onPreview}:{entries:Entry[];recent:Recent[];loading?:boolean;error?:string;onRetry?:()=>void;onPreview:(entry:ValidEntry)=>void}){
 const [view,setView]=useState<"collection"|"history">("collection"),[filter,setFilter]=useState<Filter>("all"),[sort,setSort]=useState<Sort>("recent"),[selected,setSelected]=useState<string|null>(null);
 const valid=useMemo(()=>entries.filter((e):e is ValidEntry=>Boolean(e.gift)),[entries]);
 const total=valid.reduce((sum,e)=>sum+Number(e.quantity),0);
 const prestige=valid.filter(e=>e.gift.animation_tier==="prestige");
 const showcase=[...prestige].sort((a,b)=>(rank[b.gift.rarity]??0)-(rank[a.gift.rarity]??0)||(b.gift.price_coins??0)-(a.gift.price_coins??0)||b.quantity-a.quantity).slice(0,3);
 const visible=valid.filter(e=>filter==="all"||(filter==="prestige"?e.gift.animation_tier==="prestige":(rank[e.gift.rarity]??0)>=2)).sort((a,b)=>sort==="quantity"?b.quantity-a.quantity:sort==="rarity"?(rank[b.gift.rarity]??0)-(rank[a.gift.rarity]??0)||(b.gift.price_coins??0)-(a.gift.price_coins??0):b.last_received_at.localeCompare(a.last_received_at));
 const detail=valid.find(e=>e.gift_id===selected);
 const latest=detail?recent.find(e=>e.gift_id===detail.gift_id):null;
 const date=(v:string)=>new Date(v).toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"});
 return <section id="mes-cadeaux" className="rg-gift-wall rg-player-collection">
  <header className="rg-collection-title"><span><Gift/></span><div><h2>Mur à cadeaux</h2><small>La collection du joueur</small></div><span className="rg-collection-total">{loading||error?"—":total}<small>reçus</small></span></header>
  <div className="rg-collection-counts"><div><Gem/><strong>{loading||error?"—":valid.length}</strong><span>Modèles</span></div><div><Crown/><strong>{loading||error?"—":prestige.length}</strong><span>Prestige</span></div><div><Sparkles/><strong>{loading||error?"—":valid.filter(e=>(rank[e.gift.rarity]??0)>=2).length}</strong><span>Rares +</span></div></div>
  {!loading&&!error&&<div className="rg-collection-showcase"><div className="rg-collection-showcase-title"><Crown/><strong>Vitrine prestige</strong><small>{prestige.length} modèle{prestige.length>1?"s":""}</small></div><div className="rg-collection-podium">{Array.from({length:3},(_,i)=>{const entry=showcase[i];return entry?<button key={entry.gift_id} type="button" className="rg-collection-pedestal" onClick={()=>setSelected(entry.gift_id)} aria-label={`Voir ${entry.gift.name}`}><span className="rg-pedestal-light"/><GiftArt src={entry.gift.image_url} name={entry.gift.name} animation={entry.gift.animation_type} size={86}/><span className="rg-pedestal-base"/><strong>{entry.gift.name}</strong><small>×{entry.quantity}</small></button>:<div key={i} className="rg-collection-pedestal is-empty"><Gem/><span className="rg-pedestal-base"/><small>Place libre</small></div>})}</div></div>}
  <div className="rg-collection-tabs" role="group" aria-label="Mur à cadeaux"><button aria-pressed={view==="collection"} onClick={()=>setView("collection")} type="button"><Gift/> Collection</button><button aria-pressed={view==="history"} onClick={()=>setView("history")} type="button"><History/> Reçus récemment</button></div>
  {loading?<p className="rg-collection-empty">Chargement de la collection…</p>:error?<div className="rg-collection-empty" role="status">{error}{onRetry&&<button type="button" onClick={onRetry}><RefreshCw size={14}/> Réessayer</button>}</div>:view==="collection"?<>
    <div className="rg-collection-tools"><div className="rg-collection-filters">{([{id:"all",label:"Tous"},{id:"prestige",label:"Prestige"},{id:"rare",label:"Rares +"}] as const).map(item=><button type="button" key={item.id} aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)}>{item.label}</button>)}</div><select aria-label="Trier la collection" value={sort} onChange={e=>setSort(e.target.value as Sort)}><option value="recent">Récents</option><option value="rarity">Rareté</option><option value="quantity">Quantité</option></select></div>
    {visible.length?<div className="rg-collection-grid">{visible.map(entry=><button className="rg-collection-item" data-rarity={entry.gift.rarity} data-tier={entry.gift.animation_tier} key={entry.gift_id} type="button" onClick={()=>setSelected(entry.gift_id)} aria-label={`${entry.gift.name}, ${entry.quantity} reçus`}><span className="rg-collection-item-rarity">{labels[entry.gift.rarity]??"Cadeau"}</span><span className="rg-collection-item-count">×{entry.quantity}</span><GiftArt src={entry.gift.image_url} name={entry.gift.name} animation={entry.gift.animation_type} size={74}/><strong>{entry.gift.name}</strong><span className="rg-collection-item-line"/></button>)}</div>:<p className="rg-collection-empty">{valid.length?"Aucun cadeau dans ce filtre.":"Aucun cadeau reçu pour le moment."}</p>}
   </>:recent.length?<div className="rg-collection-history">{recent.map(item=>item.gift&&<article key={item.id}><button type="button" onClick={()=>onPreview({gift_id:item.gift_id,quantity:item.quantity,last_received_at:item.created_at,gift:item.gift!})} aria-label={`Rejouer ${item.gift.name}`}><GiftArt src={item.gift.image_url} name={item.gift.name} animation={item.gift.animation_type} size={48}/></button><div><strong>{item.gift.name} <b>×{item.quantity}</b></strong><small>{item.senderName?`Offert par ${item.senderName}`:"Expéditeur non affiché"} · {date(item.created_at)}</small></div><ChevronRight size={14}/></article>)}</div>:<p className="rg-collection-empty">Aucun cadeau dans l’historique.</p>}
  {detail&&<GiftDetail entry={detail} latest={latest??null} onClose={()=>setSelected(null)} onPlay={()=>{setSelected(null);onPreview(detail)}}/>}
 </section>
}
function GiftDetail({entry,latest,onClose,onPlay}:{entry:ValidEntry;latest:Recent|null;onClose:()=>void;onPlay:()=>void}){
 const id=useId();
 return <GiftDetailDialog id={id} onClose={onClose}><header><span>{labels[entry.gift.rarity]??"Cadeau"}</span><button type="button" aria-label="Fermer" onClick={onClose}><X/></button></header><div className="rg-collection-detail-art"><GiftArt src={entry.gift.image_url} name={entry.gift.name} animation={entry.gift.animation_type} size={130}/></div><h3 id={id}>{entry.gift.name}</h3><p>×{entry.quantity} reçu{entry.quantity>1?"s":""}{Number.isFinite(entry.gift.price_coins)?` · ${entry.gift.price_coins.toLocaleString("fr-FR")} pièces / cadeau`:""}</p>{latest?.senderName&&<p>Dernier envoi affiché : {latest.senderName}</p>}<button type="button" className="rg-collection-play" onClick={onPlay}><Play fill="currentColor"/> Rejouer l’animation</button></GiftDetailDialog>
}
function GiftDetailDialog({id,onClose,children}:{id:string;onClose:()=>void;children:React.ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;const previous=document.activeElement as HTMLElement|null;dialog?.showModal();return()=>{dialog?.close();previous?.focus({preventScroll:true})}},[]);
 return <dialog ref={ref} aria-labelledby={id} className="rg-collection-dialog" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div>{children}</div></dialog>
}
