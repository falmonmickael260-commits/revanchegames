"use client";
import { FriendsClubArt } from "./FriendsClubArt";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Bell, ChevronRight, Ellipsis, Gift, Headphones,
  Gamepad2,
  MessageCircle,
  Radio,
  Search,
  ShieldOff,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { PlayerProfileLink } from "./PlayerProfileLink";
import { FriendsDesignPreview } from "./FriendsDesignPreview";
import { EmptyState } from "@/components/library/EmptyState";
import { GAMES } from "@/data/games";
import { useSocial } from "./SocialProvider";
import { PresenceDot, presenceLabel } from "./PresenceDot";
import { InviteFriendDialog } from "./InviteFriendDialog";
import { GroupsSection } from "./GroupsSection";
import { DirectMessageDialog } from "./DirectMessageDialog";
import {
  blockPlayer,
  inviteToPlatform,
  removeFriend,
  respondToFriendRequest,
  searchPlayers,
  sendFriendRequest,
  unblockPlayer,
} from "@/lib/social/api";
import { requestPushDelivery } from "@/lib/push-client";
import type { FriendEntry, SearchResult } from "@/lib/social/types";

const SEARCH_DEBOUNCE_MS = 280;

function gameName(slug: string | null): string | null {
  if (!slug) return null;
  return GAMES.find((game) => game.id === slug)?.name ?? slug;
}

/**
 * La page Amis : rechercher, demander, accepter, inviter, retirer, bloquer.
 *
 * Une seule liste d'amis pour toute la plateforme — pas une par jeu. Les
 * actions passent toutes par les fonctions SQL `security definer` : ce
 * composant ne fait qu'afficher et appeler.
 */
export function FriendsView() {
  const {
    me,
    ready,
    friends,
    incomingRequests,
    outgoingRequests,
    blocked,
    dmUnread,
    refresh,
  } = useSocial();

  const [query, setQuery] = useState("");
  const [tab,setTab]=useState<"friends"|"requests"|"groups"|"blocked">("friends");
  const [filter,setFilter]=useState<"all"|"online"|"playing">("all");
  useEffect(()=>{const readTab=()=>{const t=new URLSearchParams(window.location.search).get("tab");if(t==="requests"||t==="blocked"||t==="groups"||t==="friends")setTab(t)};readTab();window.addEventListener("popstate",readTab);return()=>window.removeEventListener("popstate",readTab)},[]);
  const [friendQuery,setFriendQuery]=useState("");
  const [menu,setMenu]=useState<string|null>(null);
  const [confirm,setConfirm]=useState<{id:string;name:string;action:"block"|"remove"|"unblock"}|null>(null);
  // Dernier jeu de résultats reçu, avec la requête qui l'a produit : afficher
  // les deux ensemble évite de montrer des résultats périmés quand on efface,
  // et dispense de remettre l'état à zéro depuis un effet.
  const [found, setFound] = useState<{ needle: string; items: SearchResult[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [inviting, setInviting] = useState<FriendEntry | null>(null);
  const [chatting, setChatting] = useState<FriendEntry | null>(null);
  // Amis à qui on vient de faire signe : désactive le bouton localement, pour
  // ne pas attendre une erreur serveur avant de refléter la limite de
  // fréquence (deux heures, voir invite_to_platform).
  const [pinged, setPinged] = useState<Set<string>>(new Set());

  const needle = query.trim();
  const longEnough = needle.length >= 2;
  const results = longEnough && found?.needle === needle ? found.items : [];

  // Recherche différée : on n'interroge pas la base à chaque frappe. Tout le
  // `setState` vit dans le `setTimeout`, donc hors du corps de l'effet.
  useEffect(() => {
    if (needle.length < 2) return;

    const timer = setTimeout(async () => {
      setSearching(true);
      const result = await searchPlayers(needle);
      setSearching(false);
      if (!result.ok) {
        setError(result.error);
        setFound({ needle, items: [] });
        return;
      }
      setFound({ needle, items: result.data });
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [needle]);

  async function run(id: string, action: () => Promise<{ ok: boolean; error?: string }>) {
    setBusyId(id);
    setError("");
    const result = await action();
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? "Action impossible.");
      return false;
    }
    await refresh();
    // La recherche affiche l'état de la relation : il vient de changer.
    if (longEnough) {
      const again = await searchPlayers(needle);
      if (again.ok) setFound({ needle, items: again.data });
    }
    return true;
  }

  if(process.env.NEXT_PUBLIC_RG_VISUAL_PREVIEW==="1")return <FriendsDesignPreview/>;
  if (!ready) {
    return (
      <Shell>
        <div className="h-32 animate-pulse rounded-2xl border border-border-soft bg-surface" />
      </Shell>
    );
  }

  if (!me) {
    return (
      <Shell>
        <EmptyState
          icon={Users}
          title="Connecte-toi pour retrouver tes amis"
          message="La liste d'amis, la présence en ligne et les invitations sont liées à ton compte Revanche Games — le même sur les cinq jeux."
          action={
            <div className="flex gap-2">
              <Link
                href="/sign-up"
                className="rounded-lg bg-gradient-to-r from-cyan to-violet px-4 py-2 font-display text-sm font-semibold text-void"
              >
                Créer un compte
              </Link>
              <Link
                href="/sign-in"
                className="rounded-lg border border-border-soft px-4 py-2 font-display text-sm font-semibold text-text-dim"
              >
                Se connecter
              </Link>
            </div>
          }
        />
      </Shell>
    );
  }

  const activeFriends=friends.filter(friend=>friend.presence!=="offline");
  const visibleFriends=[...friends].filter(friend=>(filter==="all"||(filter==="online"?friend.presence!=="offline":friend.presence==="in_game"))&&friend.username.toLocaleLowerCase().includes(friendQuery.trim().toLocaleLowerCase())).sort((a,b)=>Number(b.presence!=="offline")-Number(a.presence!=="offline")||Number(b.presence==="in_game")-Number(a.presence==="in_game")||a.username.localeCompare(b.username));
  return (
    <Shell>
      <FriendsClubArt onFind={()=>setTab("requests")}/><div className="rg-friends-hud rg-directory-hud"><div><span>MON CERCLE</span><strong>{friends.length} amis</strong><small>{activeFriends.length} connectés</small></div><Link href="/voice"><Headphones/><span>Vocal</span></Link><button type="button" onClick={()=>setTab("requests")}><Bell/><span>Demandes {incomingRequests.length>0&&<b>{incomingRequests.length}</b>}</span></button></div>
      <div className="rg-friend-tabs" role="group" aria-label="Espaces amis">{([{id:"friends",label:"Confirmés",Icon:Users},{id:"requests",label:"Demandes",Icon:UserPlus},{id:"blocked",label:"Bloqués",Icon:ShieldOff},{id:"groups",label:"Groupes",Icon:MessageCircle}] as const).map(({id,label,Icon})=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);setMenu(null)}}><Icon/>{label}{id==="requests"&&incomingRequests.length>0&&<b>{incomingRequests.length}</b>}</button>)}</div>
      {error && (
        <p className="rounded-lg border border-violet/30 bg-violet/10 px-3 py-2 font-body text-sm text-violet-soft">
          {error}
        </p>
      )}

      {/* ---- Recherche ---- */}
      <section hidden={tab!=="requests"} className="rg-friend-subsection flex flex-col gap-3">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-text-faint">
          Ajouter un ami
        </h2>
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-text-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pseudonyme ou identifiant RG-…"
            aria-label="Chercher un joueur par pseudonyme ou par son identifiant fixe"
            className="w-full rounded-full border border-border-soft bg-surface py-2.5 pl-10 pr-4 font-body text-base text-text placeholder:text-text-faint focus:border-cyan/50 focus:outline-none focus:ring-2 focus:ring-cyan/20 sm:text-sm"
          />
        </div>

        {needle.length === 1 && (
          <p className="font-body text-xs text-text-faint">Deux caractères minimum.</p>
        )}
        {longEnough && searching && (
          <p className="font-body text-xs text-text-faint">Recherche…</p>
        )}
        {longEnough && !searching && found?.needle === needle && results.length === 0 && (
          <p className="font-body text-xs text-text-faint">Aucun joueur à ce pseudonyme.</p>
        )}

        {results.length > 0 && (
          <ul className="flex flex-col gap-2">
            {results.map((result) => (
              <li
                key={result.id}
                className="flex items-center gap-3 rounded-xl border border-border-soft bg-surface px-3 py-2.5"
              >
                <PlayerProfileLink userId={result.id} name={result.username} className="rg-directory-person"><Avatar username={result.username} avatarUrl={result.avatarUrl}/><span>
                  {result.username}
                </span></PlayerProfileLink>

                {result.relationship === "friend" && (
                  <span className="shrink-0 font-body text-xs text-text-faint">Déjà ami</span>
                )}
                {result.relationship === "request_sent" && (
                  <span className="shrink-0 font-body text-xs text-text-faint">Demande envoyée</span>
                )}
                {result.relationship === "request_received" && (
                  <span className="shrink-0 font-body text-xs text-cyan">T&apos;a demandé</span>
                )}
                {result.relationship === "none" &&
                  (result.acceptsRequests ? (
                    <button
                      type="button"
                      disabled={busyId === result.id}
                      onClick={() =>
                        run(result.id, async () => {
                          const sent = await sendFriendRequest(result.id);
                          // Le push est un supplement : la notification dans
                          // la plateforme est deja enregistree par la fonction
                          // SQL, donc on n'attend pas son resultat.
                          if (sent.ok && sent.data) {
                            void requestPushDelivery({
                              type: "friend_request",
                              friendshipId: sent.data,
                            });
                          }
                          return sent;
                        })
                      }
                      className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan to-violet px-3 py-1.5 font-display text-xs font-semibold text-void disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Ajouter
                    </button>
                  ) : (
                    <span className="shrink-0 font-body text-xs text-text-faint">
                      N&apos;accepte pas les demandes
                    </span>
                  ))}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---- Demandes reçues ---- */}
      {tab==="requests" && incomingRequests.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-text-faint">
            Demandes reçues ({incomingRequests.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {incomingRequests.map((request) => (
              <li
                key={request.friendshipId}
                className="flex items-center gap-3 rounded-xl border border-cyan/25 bg-surface px-3 py-2.5"
              >
                <PlayerProfileLink userId={request.id} name={request.username} className="rg-directory-person"><Avatar username={request.username} avatarUrl={request.avatarUrl}/><span>
                  {request.username}
                </span></PlayerProfileLink>
                <button
                  type="button"
                  disabled={busyId === request.friendshipId}
                  onClick={() =>
                    run(request.friendshipId, async () => {
                      const answered = await respondToFriendRequest(request.friendshipId, true);
                      if (answered.ok) {
                        void requestPushDelivery({
                          type: "friend_accepted",
                          friendshipId: request.friendshipId,
                        });
                      }
                      return answered;
                    })
                  }
                  aria-label={`Accepter la demande de ${request.username}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-cyan to-violet text-void disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={busyId === request.friendshipId}
                  onClick={() =>
                    run(request.friendshipId, () =>
                      respondToFriendRequest(request.friendshipId, false),
                    )
                  }
                  aria-label={`Refuser la demande de ${request.username}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-soft text-text-dim disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- Demandes envoyées ---- */}
      {tab==="requests" && outgoingRequests.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-text-faint">
            Demandes envoyées ({outgoingRequests.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {outgoingRequests.map((request) => (
              <li
                key={request.friendshipId}
                className="flex items-center gap-3 rounded-xl border border-border-soft bg-surface px-3 py-2.5"
              >
                <PlayerProfileLink userId={request.id} name={request.username} className="rg-directory-person"><Avatar username={request.username} avatarUrl={request.avatarUrl}/><span>
                  {request.username} — en attente
                </span></PlayerProfileLink>
                <button
                  type="button"
                  disabled={busyId === request.id}
                  onClick={() => run(request.id, () => removeFriend(request.id))}
                  className="shrink-0 rounded-lg border border-border-soft px-2.5 py-1 font-display text-xs font-semibold text-text-dim disabled:opacity-50"
                >
                  Annuler
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- Groupes ---- */}
      {tab==="requests"&&incomingRequests.length===0&&outgoingRequests.length===0&&<p className="rg-friend-empty">Aucune demande en attente.</p>}
      {tab==="groups"&&<GroupsSection />}

      {/* ---- Liste d'amis ---- */}
      {tab==="friends"&&<section className="rg-friend-subsection flex flex-col gap-3">
        <div className="rg-directory-controls"><div className="rg-friend-search"><Search/><input placeholder="Chercher un ami…" aria-label="Rechercher dans mes amis" value={friendQuery} onChange={e=>setFriendQuery(e.target.value)}/><button type="button" aria-label="Ajouter un ami" onClick={()=>setTab("requests")}><UserPlus/></button></div><div className="rg-friend-filters">{([{id:"all",label:`Tous · ${friends.length}`},{id:"online",label:`En ligne · ${activeFriends.length}`},{id:"playing",label:"En partie"}] as const).map(item=><button type="button" key={item.id} aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)}>{item.label}</button>)}</div></div>
        {friends.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Pas encore d'amis"
            message="Utilise l’onglet Demandes pour chercher un pseudonyme pour envoyer ta première demande. Tes amis seront les mêmes sur tous les jeux de la plateforme."
          />
        ) : (
          <ul className="rg-directory-grid">
          {visibleFriends.length===0&&<li className="rg-friend-empty">Aucun ami ne correspond à ce filtre.</li>}
          {visibleFriends.map(friend=>{const playing=gameName(friend.gameSlug);return <li key={friend.friendshipId} className="rg-directory-card" data-presence={friend.presence}>
            <Link href={`/profile/${friend.id}`} className="rg-directory-cover" aria-label={`Profil de ${friend.username}`}><Avatar username={friend.username} avatarUrl={friend.avatarUrl}/><span className="rg-directory-status"><PresenceDot status={friend.presence}/>{presenceLabel(friend.presence)}</span><div className="rg-directory-name"><strong>{friend.username}</strong>{playing&&<small>{playing}</small>}</div></Link>
            <div className="rg-directory-actions"><button type="button" onClick={()=>setChatting(friend)} aria-label={`Message à ${friend.username}`}><MessageCircle/>{Boolean(dmUnread.get(friend.id))&&<b>{dmUnread.get(friend.id)}</b>}</button><button type="button" onClick={()=>setInviting(friend)} aria-label={`Inviter ${friend.username} à jouer`}><Gamepad2/></button><Link href={`/messages?with=${friend.id}&gift=1`} aria-label={`Offrir à ${friend.username}`}><Gift/></Link><button type="button" aria-label={`Plus d’actions pour ${friend.username}`} aria-expanded={menu===friend.id} onClick={()=>setMenu(menu===friend.id?null:friend.id)}><Ellipsis/></button></div>
            {menu===friend.id&&<div className="rg-directory-extra">{friend.presence==="offline"&&<button type="button" disabled={pinged.has(friend.id)} onClick={async()=>{setPinged(s=>new Set(s).add(friend.id));const result=await inviteToPlatform(friend.id);if(result.ok)void requestPushDelivery({type:"platform_invite",toUserId:friend.id});else{setPinged(s=>{const n=new Set(s);n.delete(friend.id);return n});setError(result.error)}}}><Radio/> Faire signe</button>}<button type="button" onClick={()=>setConfirm({id:friend.id,name:friend.username,action:"remove"})}><UserMinus/> Retirer</button><button type="button" onClick={()=>setConfirm({id:friend.id,name:friend.username,action:"block"})}><ShieldOff/> Bloquer</button></div>}
          </li>})}
          </ul>
        )}
      </section>}

      {/* ---- Bloqués ---- */}
      {tab==="blocked"&&blocked.length===0&&<p className="rg-friend-empty">Aucun joueur bloqué.</p>}
      {tab==="blocked" && blocked.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-text-faint">
            Joueurs bloqués ({blocked.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {blocked.map((player) => (
              <li
                key={player.id}
                className="flex items-center gap-3 rounded-xl border border-border-soft bg-surface px-3 py-2.5"
              >
                <PlayerProfileLink userId={player.id} name={player.username} className="rg-directory-person"><Avatar username={player.username} avatarUrl={player.avatarUrl}/><span>
                  {player.username}
                </span></PlayerProfileLink>
                <button
                  type="button"
                  disabled={busyId === player.id}
                  onClick={() => setConfirm({id:player.id,name:player.username,action:"unblock"})}
                  className="shrink-0 rounded-lg border border-border-soft px-2.5 py-1 font-display text-xs font-semibold text-text-dim disabled:opacity-50"
                >
                  Débloquer
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {confirm&&<div className="rg-directory-confirm-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busyId)setConfirm(null)}}><section role="dialog" aria-modal="true" aria-label="Confirmer l’action" className="rg-directory-confirm"><ShieldOff/><h2>{confirm.action==="block"?"Bloquer":confirm.action==="remove"?"Retirer":"Débloquer"} {confirm.name} ?</h2>{error&&<p role="alert">{error}</p>}<p>{confirm.action==="block"?"Vous ne pourrez plus interagir tant que le blocage est actif.":confirm.action==="remove"?"Ce joueur sera retiré de ta liste d’amis.":"Ce joueur ne sera plus bloqué."}</p><div><button type="button" disabled={!!busyId} onClick={()=>setConfirm(null)}>Annuler</button><button type="button" disabled={!!busyId} onClick={async()=>{const {id,action}=confirm;if(await run(id,()=>action==="block"?blockPlayer(id):action==="remove"?removeFriend(id):unblockPlayer(id))){setConfirm(null);setMenu(null)}}}>Confirmer</button></div></section></div>}
      {inviting && (
        <InviteFriendDialog friend={inviting} onClose={() => setInviting(null)} />
      )}

      {chatting && me && (
        <DirectMessageDialog me={me} friend={chatting} onClose={() => setChatting(null)} />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="rg-page rg-friends-page rg-friends-mobile flex flex-col gap-6">
      <div className="rg-friends-title"><h1>Mes amis</h1><Link href="/messages" aria-label="Messages"><MessageCircle/></Link></div>
      {children}
    </div>
  );
}
