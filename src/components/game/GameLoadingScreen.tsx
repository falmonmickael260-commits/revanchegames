"use client";
import {useEffect,useState,type CSSProperties} from "react";
import Link from "next/link";
import {Crown,Gamepad2,ShieldCheck,ChevronLeft,Users} from "lucide-react";
import {GAMES} from "@/data/games";
import {GameArt} from "@/components/library/GameArt";

export function GameLoadingScreen({slug,name,onBack,demo=false}:{slug?:string;name?:string;onBack?:()=>void;demo?:boolean}){
 const game=GAMES.find(g=>g.id===slug);
 const [slow,setSlow]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setSlow(true),12000);return()=>clearTimeout(timer)},[]);
 const title=name??game?.name??"Revanche Games";
 const accent=game?.theme.accent??"#b76df3";
 return <section className="rg-launch-cinematic" style={{"--rg-launch-accent":accent} as CSSProperties} aria-label={`Chargement de ${title}`}>
  <div className="rg-launch-backdrop" aria-hidden="true">{game&&<GameArt game={game} className="h-full w-full" eager/>}</div>
  <div className="rg-launch-orbit" aria-hidden="true"><i/><i/><i/></div>
  <div className="rg-launch-brand"><Crown/><span>REVANCHE <b>GAMES</b></span></div>
  <div className="rg-launch-center">
   <div className="rg-launch-card">
    <div className="rg-launch-card-art">{game?<GameArt game={game} className="h-full w-full" eager/>:<div className="rg-launch-fallback"><Crown/><b>R</b></div>}</div>
    <div className="rg-launch-card-gloss" aria-hidden="true"/>
    <div className="rg-launch-card-caption"><Gamepad2/> UNIVERS DE JEU</div>
   </div>
   <div className="rg-launch-title"><small>PRÉPARE-TOI</small><h1>{title}</h1>{game&&<p>{game.tagline}</p>}</div>
   {game&&<div className="rg-launch-meta"><Users/>{game.players}<span><ShieldCheck/> Revanche Games</span></div>}
   <div className="rg-launch-progress" aria-hidden="true"><i/></div>
   <div role="status" aria-live="polite" className="rg-launch-state">{demo?"Aperçu de l’écran de chargement":slow?"Le jeu met plus de temps à répondre…":"Ouverture du jeu…"}<span aria-hidden="true">···</span></div>
   <p className="rg-launch-subtitle">{demo?"Aucun salon réel n’est ouvert.":slow?"Tu peux retourner à l’accueil sans fermer la session.":"L’écran disparaît dès que la page du jeu est chargée."}</p>
   {onBack?<button type="button" className="rg-launch-back" onClick={onBack}><ChevronLeft/> Retour</button>:<Link href="/" className="rg-launch-back"><ChevronLeft/> Accueil</Link>}
  </div>
  <div className="rg-launch-footer"><span/> Joue. Partage. Prends ta revanche. <span/></div>
 </section>
}
