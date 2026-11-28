import {Gamepad2,Gem} from "lucide-react";
export function LevelNameBadges({xp,rev}:{xp?:number|null;rev?:number|null}){return <span className="rg-level-name-badges">{xp!=null&&<span className="rg-level-xp" title={`Niveau XP ${xp}`}><Gamepad2/> XP {xp}</span>}{rev!=null&&<span className="rg-level-rev" title={`Niveau REV ${rev}`}><Gem/> REV {rev}</span>}</span>}
