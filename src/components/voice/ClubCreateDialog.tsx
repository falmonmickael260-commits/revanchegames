"use client";
import {useEffect,useRef,useId,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {Headphones,X} from "lucide-react";
export function ClubCreateDialog({open,busy,onClose,children}:{open:boolean;busy:boolean;onClose:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null),id=useId();
 useEffect(()=>{const d=ref.current;if(!open||!d)return;const previous=document.activeElement as HTMLElement|null;d.showModal();return()=>{d.close();previous?.focus({preventScroll:true})}},[open]);
 if(!open||typeof document==="undefined")return null;
 return createPortal(<dialog ref={ref} className="rg-club-create-dialog" aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)onClose()}} onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><div className="rg-club-create-panel"><header><span><Headphones/></span><div><small>TON ESPACE VOCAL</small><h2 id={id}>Créer mon salon</h2></div><button type="button" aria-label="Fermer" disabled={busy} onClick={onClose}><X/></button></header>{children}</div></dialog>,document.body)
}