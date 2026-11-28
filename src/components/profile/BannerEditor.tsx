"use client";
import {useRef,useState} from "react";
import {Camera} from "lucide-react";
import {useRouter} from "next/navigation";
import {PROFILE_MEDIA_ENABLED,PROFILE_MEDIA_PAUSED_MESSAGE} from "@/lib/profile-media";
import {MediaCropper} from "./MediaCropper";
export function BannerEditor({initialUrl}:{initialUrl:string|null}){
 const router=useRouter(),input=useRef<HTMLInputElement>(null);
 const [url,setUrl]=useState(initialUrl),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 function choose(next?:File){if(!PROFILE_MEDIA_ENABLED||!next)return;if(!next.type.startsWith("image/")||next.size>10*1024*1024){setError("Choisis une image de moins de 10 Mo.");return}setError("");setFile(next)}
 async function save(blob:Blob){if(!PROFILE_MEDIA_ENABLED||busy)return;setBusy(true);setError("");const form=new FormData();form.append("file",blob,blob.type==="image/jpeg"?"banniere.jpg":"banniere.webp");
 try{const res=await fetch("/api/profile/banner",{method:"POST",body:form});const result=await res.json().catch(()=>null) as {url?:string;error?:string}|null;if(!res.ok||!result?.url)throw Error(result?.error??"Envoi impossible. Réessaie.");setUrl(result.url);setFile(null);router.refresh()}catch(e){setError(e instanceof Error?e.message:"Envoi impossible.")}finally{setBusy(false)}}
 return <><div className="rg-profile-banner" style={PROFILE_MEDIA_ENABLED&&url?{backgroundImage:`linear-gradient(0deg,#0d1420aa,transparent 72%),url(${JSON.stringify(url)})`}:undefined}>
 {PROFILE_MEDIA_ENABLED&&<input ref={input} type="file" accept="image/*" className="sr-only" onChange={e=>{choose(e.target.files?.[0]);e.target.value=""}} aria-label="Choisir une bannière"/>}
 <button type="button" disabled={!PROFILE_MEDIA_ENABLED||busy} title={!PROFILE_MEDIA_ENABLED?PROFILE_MEDIA_PAUSED_MESSAGE:undefined} onClick={()=>input.current?.click()}><Camera size={15}/> {PROFILE_MEDIA_ENABLED?(url?"Changer la couverture":"Ajouter une couverture"):"Bannières en pause"}</button>
 </div>{!file&&error&&<p role="alert" className="rg-media-banner-error">{error}</p>}{PROFILE_MEDIA_ENABLED&&file&&<MediaCropper key={file.name+file.lastModified} kind="banner" file={file} busy={busy} error={error} onCancel={()=>{setFile(null);setError("")}} onCropped={save}/>}</>
}
