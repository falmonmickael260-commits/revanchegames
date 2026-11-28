"use client";
import {useState,type ReactNode} from "react";
import {PlayerCardDialog} from "./PlayerCardDialog";
export function PlayerProfileLink({userId,name,children,className=""}:{userId:string;name:string;children:ReactNode;className?:string}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className={`rg-profile-trigger ${className}`} aria-label={`Voir le profil de ${name}`} onClick={()=>setOpen(true)}>{children}</button>{open&&<PlayerCardDialog userId={userId} onClose={()=>setOpen(false)}/>}</>
}