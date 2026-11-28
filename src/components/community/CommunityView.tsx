"use client";

import { useState } from "react";
import Link from "next/link";
import { Gamepad2, Headphones, MessageCircle, Search, Users, ChevronRight, Gift, Radio, Crown, UserPlus, ArrowUpRight } from "lucide-react";
import { GAMES } from "@/data/games";
import { useSocial } from "@/components/social/SocialProvider";
import { Avatar } from "@/components/ui/Avatar";
import { GroupsSection } from "@/components/social/GroupsSection";
import { InviteFriendDialog } from "@/components/social/InviteFriendDialog";
import { DirectMessageDialog } from "@/components/social/DirectMessageDialog";
import type { FriendEntry } from "@/lib/social/types";
import { LiveVoicePreview } from "@/components/home/LiveVoicePreview";
import { CommunityClubPreview } from "./CommunityClubPreview";

type CommunityTab = "friends" | "groups";

function FriendRows({
  people,
  dmUnread,
  onChat,
  onInvite,
}: {
  people: FriendEntry[];
  dmUnread: Map<string, number>;
  onChat: (friend: FriendEntry) => void;
  onInvite: (friend: FriendEntry) => void;
}) {
  if (!people.length) return <p className="rg-community-empty">Aucun ami dans cette liste pour le moment.</p>;
  return <ul className="rg-neon-friend-list">{people.map(friend => <li key={friend.friendshipId} className="rg-neon-friend-row">
    <Link href={`/profile/${friend.id}`} className="rg-neon-friend-avatar"><Avatar username={friend.username} avatarUrl={friend.avatarUrl} size="sm" /><i className={friend.presence === "online" || friend.presence === "in_game" ? "is-online" : ""} /></Link>
    <Link href={`/profile/${friend.id}`} className="rg-neon-friend-copy"><strong>{friend.username}</strong><small>{friend.gameSlug ? `En partie · ${GAMES.find(game => game.id === friend.gameSlug)?.name ?? friend.gameSlug}` : friend.presence === "online" || friend.presence === "in_game" ? "En ligne" : "Hors ligne"}</small></Link>
    <button type="button" className="rg-friend-icon-action" onClick={() => onChat(friend)} aria-label={`Écrire à ${friend.username}`}>{dmUnread.get(friend.id) ? <span className="rg-friend-unread">{dmUnread.get(friend.id)}</span> : null}<MessageCircle /></button>
    <button type="button" className="rg-friend-invite-action" onClick={() => onInvite(friend)}><Gamepad2 /><span>Inviter</span></button>
  </li>)}</ul>;
}

export function CommunityView() {
  const { me, ready, friends, incomingRequests, dmUnread } = useSocial();
  const [tab, setTab] = useState<CommunityTab>("friends");
  const [inviting, setInviting] = useState<FriendEntry | null>(null);
  const [chatting, setChatting] = useState<FriendEntry | null>(null);
  const online = friends.filter(friend => friend.presence === "online" || friend.presence === "in_game");
  const offline = friends.filter(friend => friend.presence !== "online" && friend.presence !== "in_game");

  if(process.env.NEXT_PUBLIC_RG_VISUAL_PREVIEW==="1")return <CommunityClubPreview welcome={<ClubWelcome online={3} requests={2}/>}/>;
  return <div className="rg-club-v13 rg-community-v13">
    <ClubWelcome online={ready&&me?online.length:null} requests={ready&&me?incomingRequests.length:0}/>
    <LiveVoicePreview userId={me?.id}/>
    <div className="rg-club-section-heading"><div><span>TON CERCLE</span><h2>Retrouve tes amis</h2></div><Link href="/friends" className="rg-community-all">Tout voir <ChevronRight size={14}/></Link></div>
    <div className="rg-community-tabs" role="tablist" aria-label="Espaces de la communauté">
      <button type="button" role="tab" aria-selected={tab === "friends"} className={tab === "friends" ? "is-active" : ""} onClick={() => setTab("friends")}><Users />Amis <span>{friends.length}</span></button>
      <button type="button" role="tab" aria-selected={tab === "groups"} className={tab === "groups" ? "is-active" : ""} onClick={() => setTab("groups")}><MessageCircle />Groupes</button>
      <Link href="/voice" aria-label="Ouvrir les salons vocaux"><Headphones />Salons</Link>
    </div>
    {tab === "friends" ? <section className="rg-community-roster" role="tabpanel">
      <div className="rg-roster-heading"><div><p>MES AMIS</p><h2>{ready && me ? `${friends.length} joueur${friends.length === 1 ? "" : "s"}` : "Joue avec tes amis"}</h2></div><Link href="/friends" aria-label="Rechercher et gérer mes amis"><Search /></Link></div>
      {!ready ? <div className="rg-skeleton h-28" /> : !me ? <div className="rg-community-empty"><p>Connecte-toi pour retrouver ta liste d’amis.</p><Link href="/sign-in?next=/community">Se connecter</Link></div> : <>
        {incomingRequests.length > 0 && <Link className="rg-friend-requests" href="/friends?tab=requests">{incomingRequests.length} demande{incomingRequests.length === 1 ? "" : "s"} d’amitié à traiter <span>Voir</span></Link>}
        <div className="rg-roster-group"><h3>En ligne <span>{online.length}</span></h3><FriendRows people={online} dmUnread={dmUnread} onChat={setChatting} onInvite={setInviting} /></div>
        {offline.length > 0 && <details className="rg-offline-list"><summary>Hors ligne <span>{offline.length}</span></summary><FriendRows people={offline} dmUnread={dmUnread} onChat={setChatting} onInvite={setInviting} /></details>}
        <Link className="rg-find-friends" href="/friends"><Users />Trouver des amis</Link>
      </>}
    </section> : <section className="rg-community-roster" role="tabpanel"><div className="rg-roster-heading"><div><p>TES CONVERSATIONS</p><h2>Groupes d’amis</h2></div></div>{me ? <GroupsSection /> : <div className="rg-community-empty"><p>Connecte-toi pour retrouver tes groupes.</p><Link href="/sign-in?next=/community">Se connecter</Link></div>}</section>}
    <Link href="/chat" className="rg-club-social-strip"><img src="/images/club/rooms.svg" alt=""/><div><strong>Le chat général</strong><small>Discute avec la communauté</small></div><ChevronRight size={17}/></Link>
    {inviting && <InviteFriendDialog friend={inviting} onClose={() => setInviting(null)} />}
    {chatting && me && <DirectMessageDialog me={me} friend={chatting} onClose={() => setChatting(null)} />}
  </div>;
}

export function ClubWelcome({online,requests}:{online:number|null;requests:number}){
 return <><header className="rg-club-top"><div><span>REVANCHE GAMES</span><h1>Le Club<span>.</span></h1></div><Link href="/friends" className="rg-club-friends-link"><UserPlus/><span>Amis{requests>0?" · "+requests:""}</span></Link></header>
 <section className="rg-community-hero"><div className="rg-community-hero-photo" aria-hidden="true"/><div className="rg-community-hero-decor" aria-hidden="true"><img src="/gifts/diamant-violet.webp" alt=""/><img src="/gifts/etoile-filante.webp" alt=""/></div><div className="rg-community-hero-copy"><span><Crown/> REVANCHE SOCIAL CLUB</span><h2>Les meilleurs<br/>moments se<br/>partagent.</h2><p>{online===null?"Retrouve ton cercle.":online===0?"Invite tes amis à te rejoindre.":online+" ami"+(online>1?"s connectés":" connecté")}</p><Link href="/voice"><Headphones/> Entrer au lounge <ChevronRight size={13}/></Link></div></section>
 <div className="rg-community-shortcuts"><Link href="/voice"><img src="/images/club-lounge-v13.svg" alt=""/><strong>Vocal</strong><small>Salons en direct</small></Link><Link href="/chat"><img src="/images/club/rooms.svg" alt=""/><strong>Chat</strong><small>Discussion générale</small></Link><Link href="/messages"><img src="/images/club/gift.svg" alt=""/><strong>Messages</strong><small>Ton espace privé</small></Link></div></>
}