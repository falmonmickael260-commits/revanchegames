"use client";
import {useState} from "react";
import {GAMES} from "@/data/games";
import {GameLoadingScreen} from "./GameLoadingScreen";
import {GameArt} from "@/components/library/GameArt";
import {Play,ChevronLeft,Gamepad2} from "lucide-react";
export function ExperiencePreview(){
 const [slug,setSlug]=useState<string|null>(null);
 const games=GAMES.filter(g=>g.image||g.id==="bacrush");
 const selected=games.find(g=>g.id===slug);
 return <div className="rg-experience-preview">{selected?<><header className="rg-experience-demo-bar"><button type="button" onClick={()=>setSlug(null)} aria-label="Retour au choix"><ChevronLeft/></button><strong>{selected.name}</strong><small>SIMULATION</small></header><div className="rg-experience-demo-stage"><GameLoadingScreen key={slug} slug={slug??undefined} name={selected.name} onBack={()=>setSlug(null)} demo/></div></>:<><div className="rg-experience-demo-intro"><Gamepad2/><small>V15 · EXPÉRIENCE MOBILE</small><h1>Entre dans l’arène.</h1><p>Choisis un univers pour découvrir son nouvel écran de lancement. Aucun jeu réel n'est chargé dans cet aperçu.</p></div><div className="rg-experience-demo-grid">{games.map(game=><button type="button" key={game.id} onClick={()=>setSlug(game.id)}><GameArt game={game} className="w-full aspect-[16/10]"/><span><b>{game.name}</b><Play size={15}/></span></button>)}</div></>}</div>
}
