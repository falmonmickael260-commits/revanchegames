"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Headphones, Lock } from "lucide-react";
import { useSocial } from "@/components/social/SocialProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { PlayerProfileLink } from "@/components/social/PlayerProfileLink";
import { Avatar } from "@/components/ui/Avatar";
import { requestPushDelivery } from "@/lib/push-client";
import { useVoice } from "./VoiceProvider";
import { ClubPreview } from "./ClubPreview";
import { ClubDirectory } from "./ClubDirectory";
import { ClubCreateDialog } from "./ClubCreateDialog";
import { useRouter } from "next/navigation";
import { ActiveVoiceRoom } from "./ActiveVoiceRoom";
import { VOICE_CAPACITY, type VoiceRoom } from "@/lib/voice-shared";

export function VoiceRooms() {
  const { me, ready } = useSocial();
  const router=useRouter();
  const [creating,setCreating]=useState(false);
  const voice = useVoice();
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [title, setTitle] = useState("");
  const [passcode, setPasscode] = useState("");
  const [joiningRoom, setJoiningRoom] = useState<VoiceRoom | null>(null);
  const [joinPasscode, setJoinPasscode] = useState("");
  const passcodeDialog = useRef<HTMLDialogElement>(null);
  const passcodeInput = useRef<HTMLInputElement>(null);
  const [visibility, setVisibility] = useState<"public" | "friends">("public");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState<string | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [inviteError, setInviteError] = useState("");
  useEffect(()=>{if(voice.current){setCreating(false);setJoiningRoom(null)}},[voice.current]);
  useEffect(() => {
    const dialog = passcodeDialog.current;
    if (joiningRoom && dialog && !dialog.open) { dialog.showModal(); passcodeInput.current?.focus(); }
    if (!joiningRoom && dialog?.open) dialog.close();
  }, [joiningRoom]);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/voice", { cache: "no-store", signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Chargement impossible.");
      if (signal?.aborted) return;
      setRooms(data.rooms); setError("");
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Chargement impossible.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    if (!me) return;
    const controller = new AbortController();
    const initial = setTimeout(() => void refresh(controller.signal), 0);
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(controller.signal); }, 5000);
    return () => { controller.abort(); clearTimeout(initial); clearInterval(timer); };
  }, [me, refresh, voice.current?.id]);

  const invite = async (friendId: string) => {
    if (!voice.current || inviting) return;
    setInviting(friendId); setInviteError("");
    try {
      const response = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "invite", roomId: voice.current.id, friendId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Invitation impossible.");
      const key = `${voice.current.id}:${voice.current.instanceId}:${friendId}`;
      setSent(previous => new Set([...previous, key]));
      void requestPushDelivery({ type: "direct_message", messageId: data.messageId });
    } catch (cause) { setInviteError(cause instanceof Error ? cause.message : "Invitation impossible."); }
    finally { setInviting(null); }
  };

  if(process.env.NEXT_PUBLIC_RG_VISUAL_PREVIEW==="1")return <ClubPreview/>;
  if (voice.current && me) return <ActiveVoiceRoom key={voice.current.instanceId || voice.current.id} rooms={rooms} invite={invite} inviting={inviting} sent={sent} inviteError={inviteError} />;
  return <ClubDirectory rooms={rooms} loading={loading&&Boolean(me)} error={error||(!creating&&!joiningRoom?voice.error:"")} busy={voice.busy} ready={ready} authenticated={Boolean(me)} onCreate={()=>me?setCreating(true):router.push("/sign-in?next=/voice")} onJoin={room=>room.locked?(setJoinPasscode(""),setJoiningRoom(room)):void voice.join("join",room.id)} onRefresh={()=>void refresh()}>
    <ClubCreateDialog open={creating} busy={voice.busy} onClose={()=>setCreating(false)}>
    <form className="rg-club-create-form" onSubmit={event=>{event.preventDefault();void voice.join("create",title,visibility,passcode)}}>
      <label>Nom du salon<input required maxLength={60} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex. Le salon des amis"/></label>
      <fieldset><legend>Qui peut rejoindre ?</legend><div className="rg-club-create-options"><button type="button" aria-pressed={visibility==="public"} onClick={()=>setVisibility("public")}>Public<small>Tous les joueurs</small></button><button type="button" aria-pressed={visibility==="friends"} onClick={()=>setVisibility("friends")}>Amis<small>Ton cercle uniquement</small></button></div></fieldset>
      <label>Code d’accès <small>(facultatif)</small><input type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} value={passcode} onChange={event=>setPasscode(event.target.value.replace(/\D/g,"").slice(0,4))} placeholder="4 chiffres"/></label>
      <p className="rg-club-create-help">8 places · micro coupé à l’entrée · fermeture après une minute vide. Tes invités directs n’ont pas besoin du code.</p>
      {voice.error&&<p role="alert" className="rg-club-error">{voice.error}</p>}
      <button type="submit" className="rg-club-create-submit" disabled={voice.busy||!title.trim()||Boolean(passcode&&passcode.length!==4)}><Headphones size={18}/>{voice.busy?"Connexion…":"Ouvrir mon salon"}</button>
    </form></ClubCreateDialog>
    <dialog ref={passcodeDialog} className="rg-passcode-dialog" onCancel={event => { event.preventDefault(); setJoiningRoom(null); }} onClick={event => { if (event.target === event.currentTarget) setJoiningRoom(null); }}>
        <form className="rg-passcode-card" onSubmit={event => { event.preventDefault(); if (joiningRoom) void voice.join("join", joiningRoom.id, "public", joinPasscode); }}>
          <span className="rg-passcode-icon"><Lock /></span><p className="rg-eyebrow">Salon protégé</p><h2>Code d’accès</h2><p className="rg-passcode-room">{joiningRoom?.title}</p>
          <label className="sr-only" htmlFor="voice-join-passcode">Code d’accès à quatre chiffres</label><input ref={passcodeInput} id="voice-join-passcode" type="password" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4}" maxLength={4} required value={joinPasscode} onChange={event => setJoinPasscode(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" aria-describedby={voice.error ? "voice-join-error" : undefined} />
          {voice.error && <p id="voice-join-error" className="rg-passcode-error" role="alert">{voice.error}</p>}
          <button type="submit" disabled={voice.busy || joinPasscode.length !== 4}>{voice.busy ? "Connexion…" : "Rejoindre le salon"}</button><button type="button" className="rg-passcode-cancel" onClick={() => setJoiningRoom(null)}>Annuler</button>
        </form>
      </dialog>
  </ClubDirectory>;
}
