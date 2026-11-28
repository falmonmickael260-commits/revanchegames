"use client";
import {Gamepad2,Headphones,UserPlus,Sparkles} from "lucide-react";
import Link from "next/link";
export function FriendsClubArt({onFind}:{onFind:()=>void}){
return <section className="rg-friends-club-art" aria-label="Retrouve tes amis">
  <div className="rg-club-art-scene" aria-hidden="true"><div className="rg-club-art-portrait"/><img className="rg-club-art-gem" src="/gifts/diamant-violet.webp" alt=""/><img className="rg-club-art-star" src="/gifts/etoile-filante.webp" alt=""/><Sparkles className="rg-club-art-sparks"/></div>
  <div className="rg-club-art-copy"><span>LE CLUB REVANCHE</span><strong>Joue. Partage.<br/>Retrouve tes amis.</strong><div><button type="button" onClick={onFind}><UserPlus/> Ajouter</button><Link href="/voice"><Headphones/> Vocal</Link></div></div>
</section>
}