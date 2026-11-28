"use client";
import {GiftArt} from "@/components/gifts/GiftArt";
import {PlayerProfileLink} from "@/components/social/PlayerProfileLink";
import {ArrowRight,Coins,Sparkles} from "lucide-react";
import type {GiftEvent} from "@/lib/gifts/types";
export function VoiceGiftCard({event,demo=false}:{event:GiftEvent;demo?:boolean}){
 const cost=event.gift.price_coins==null?null:event.gift.price_coins*event.quantity;
 const percent=cost&&event.totalReward!=null?Math.round(event.totalReward/cost*1000)/10:null;
 const fmt=(n:number)=>n.toLocaleString("fr-FR");
 return <div className="rg-vocal-gift-card" data-tier={event.animationTier}>
 <GiftArt src={event.gift.image_url} name={event.gift.name} animation={event.gift.animation_type} size={49}/>
 <div className="rg-vocal-gift-copy"><div className="rg-vocal-gift-names">{demo?<b>{event.senderName}</b>:<PlayerProfileLink userId={event.senderId} name={event.senderName}>{event.senderName}</PlayerProfileLink>}<ArrowRight size={12}/>{demo?<b>{event.recipientName}</b>:<PlayerProfileLink userId={event.recipientId} name={event.recipientName}>{event.recipientName}</PlayerProfileLink>}</div><strong>{event.gift.name} ×{event.quantity}</strong>{cost!==null&&<small>Envoyé : {fmt(cost)} pièces</small>}<div className="rg-vocal-gift-rewards">{event.totalRev!==null&&<span><Sparkles/> +{fmt(event.totalRev)} REV</span>}{event.totalReward!==null&&<span><Coins/> +{fmt(event.totalReward)} pièces</span>}{percent!==null&&<span>Renta {fmt(percent)} %</span>}</div></div></div>
}