"use client";
import {useState} from "react";
import Link from "next/link";
import {MessageCircle,Gift,Gamepad2} from "lucide-react";
import {useSocial} from "@/components/social/SocialProvider";
import {InviteFriendDialog} from "@/components/social/InviteFriendDialog";
import {PresenceDot,presenceLabel} from "@/components/social/PresenceDot";
export function VisitedPresence({id}:{id:string}){const {friends}=useSocial();const friend=friends.find(f=>f.id===id);return friend?<span className="rg-visit-presence"><PresenceDot status={friend.presence}/>{presenceLabel(friend.presence)}</span>:null}
export function VisitedActions({id}:{id:string}){const {friends}=useSocial();const friend=friends.find(f=>f.id===id);const [invite,setInvite]=useState(false);return <><Link href={`/messages?with=${id}`}><MessageCircle/> Message</Link><button type="button" disabled={!friend} onClick={()=>setInvite(true)}><Gamepad2/> Inviter</button><Link href={`/messages?with=${id}&gift=1`} className="rg-visit-gold"><Gift/> Cadeau</Link>{invite&&friend&&<InviteFriendDialog friend={friend} onClose={()=>setInvite(false)}/>}</>}
