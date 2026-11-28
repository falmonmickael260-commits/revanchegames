import {Headphones,Users,Lock,LayoutGrid,UserPlus,Coins} from "lucide-react";
import type {ReactNode} from "react";
export function VoiceRoomHeader({title,host,count,privateRoom,locked,balance,actions}:{title:string;host:string;count:number;privateRoom:boolean;locked?:boolean;balance:number|null;actions:ReactNode}){
 return <header className="rg-vocal-header"><div className="rg-vocal-heading"><span className="rg-vocal-headphones"><Headphones/></span><div><h1>{title}</h1><p>{host} · {privateRoom?"Amis":"Public"} {locked&&<Lock size={10}/>}</p></div><div className="rg-vocal-balance"><Coins/><span>{balance===null?"—":balance.toLocaleString("fr-FR")}</span></div></div><div className="rg-vocal-headline"><span><i/> EN DIRECT <b>{count}/8</b></span><div>{actions}</div></div></header>
}