import type {PlayerProgress} from "@/components/stats/LevelBadge";
import {RevProgress,type RevProgressRow} from "@/components/gifts/RevProgress";
import {Gamepad2,Star} from "lucide-react";
export function PlayerProgressStrip({userId,progress,rev}:{userId:string;progress:PlayerProgress|null;rev:RevProgressRow|null}){
const percent=progress&&progress.xpForLevel>0?Math.max(0,Math.min(100,Math.round(progress.xpIntoLevel/progress.xpForLevel*100))):0;
return <div className="rg-player-progress-strip">{progress&&<div className="rg-player-xp"><span className="rg-player-medal"><Gamepad2/><b>{progress.level}</b></span><div><header><strong>Niveau {progress.level}</strong><small>{progress.xp.toLocaleString("fr-FR")} XP</small></header><div className="rg-player-track" role="progressbar" aria-label="Progression XP" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{width:percent+"%"}}/></div><small>{progress.xpIntoLevel} / {progress.xpForLevel} XP</small></div></div>}<div className="rg-player-rev"><Star className="rg-player-rev-star"/><RevProgress userId={userId} initial={rev}/></div></div>
}