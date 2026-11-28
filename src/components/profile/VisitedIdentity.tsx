import type {ReactNode} from "react";
import {Crown,CalendarDays,ShieldCheck,Quote} from "lucide-react";
import {LevelNameBadges} from "./LevelNameBadges";
import {Avatar} from "@/components/ui/Avatar";
import {PROFILE_MEDIA_ENABLED} from "@/lib/profile-media";
export function VisitedIdentity({name,avatar,tag,signature,memberSince,level,revLevel,banner,relationship="Ami confirmé",actions,tools,presence}:{name:string;avatar:string|null;tag:string|null;signature:string|null;memberSince?:string;level?:number|null;revLevel?:number|null;banner?:string|null;relationship?:string;actions?:ReactNode;tools?:ReactNode;presence?:ReactNode}){
return <section className="rg-visit-identity">
 <div className="rg-visit-cover" style={PROFILE_MEDIA_ENABLED&&banner?{backgroundImage:`url(${JSON.stringify(banner)})`}:undefined}><div className="rg-visit-cover-glow"/><div className="rg-visit-crest" aria-hidden="true"><Crown/><span>R</span></div><div className="rg-visit-cover-tools">{tools}</div></div>
 <div className="rg-visit-idrow"><span className="rg-visit-avatar"><Avatar username={name} avatarUrl={avatar}/>{level!=null&&<span className="rg-visit-level"><Crown/>{level}</span>}</span><div className="rg-visit-name"><div className="rg-level-username"><h2>{name}</h2><LevelNameBadges xp={level} rev={revLevel}/></div><div className="rg-visit-meta">{tag&&<span>{tag}</span>}</div><div className="rg-visit-relation"><ShieldCheck/>{relationship}{presence}</div></div></div>
 {signature&&<div className="rg-visit-quote"><Quote/><p>{signature}</p></div>}
 {memberSince&&<p className="rg-visit-since"><CalendarDays/> Membre depuis {memberSince}</p>}
 {actions&&<div className="rg-visit-actions">{actions}</div>}
</section>}
