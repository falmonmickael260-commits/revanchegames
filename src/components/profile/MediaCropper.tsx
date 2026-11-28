"use client";
import {useEffect,useLayoutEffect,useRef,useState,useId,type PointerEvent} from "react";
import {createPortal} from "react-dom";
import {Check,RotateCw,X,ZoomIn,Move,RefreshCw} from "lucide-react";
import {cropGeometry,type CropPoint} from "@/lib/profile-crop";

type Props={file:File;kind:"avatar"|"banner";busy?:boolean;error?:string;onCancel:()=>void;onCropped:(blob:Blob)=>void|Promise<void>};
export function MediaCropper({file,kind,busy=false,error="",onCancel,onCropped}:Props){
 const avatar=kind==="avatar",width=avatar?512:1400,height=avatar?512:525;
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),frame=useRef<HTMLDivElement>(null);
 const [image,setImage]=useState<HTMLImageElement|null>(null),[loadError,setLoadError]=useState(""),[exportError,setExportError]=useState(""),[encoding,setEncoding]=useState(false);
 const [zoom,setZoom]=useState(1),[quarters,setQuarters]=useState(0),[offset,setOffset]=useState<CropPoint>({x:0,y:0});
 const pointers=useRef(new Map<number,CropPoint>()),gesture=useRef<{point:CropPoint;offset:CropPoint;distance:number;zoom:number}|null>(null),locked=useRef(false);
 const titleId=useId(),disabled=busy||encoding;
 const geometry=image?cropGeometry(image.naturalWidth,image.naturalHeight,width,height,quarters,zoom,offset):null;
 useLayoutEffect(()=>{const el=dialog.current;if(!el)return;const previous=document.activeElement as HTMLElement|null;el.showModal();return()=>{if(el.open)el.close();previous?.focus({preventScroll:true})}},[]);
 useEffect(()=>{let active=true;const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>{if(active)setImage(img)};img.onerror=()=>{if(active)setLoadError("Impossible de lire ce format. Essaie une photo JPEG, PNG ou WebP.")};img.src=url;return()=>{active=false;img.onload=null;img.onerror=null;URL.revokeObjectURL(url)}},[file]);
 function draw(target:HTMLCanvasElement){
  if(!image||!geometry)return false;
  const ctx=target.getContext("2d");if(!ctx)return false;
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#15101e";ctx.fillRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  ctx.translate(width/2+geometry.x*width,height/2+geometry.y*height);ctx.rotate(quarters*Math.PI/2);
  ctx.drawImage(image,-geometry.drawWidth/2,-geometry.drawHeight/2,geometry.drawWidth,geometry.drawHeight);ctx.setTransform(1,0,0,1,0,0);return true;
 }
 useLayoutEffect(()=>{if(canvas.current&&image){try{draw(canvas.current)}catch{setExportError("Aperçu impossible. Choisis une autre image.")}}},[image,zoom,quarters,offset]);
 function update(nextZoom:number,nextOffset:CropPoint){
  if(!image)return;const z=Math.max(1,Math.min(4,nextZoom));const g=cropGeometry(image.naturalWidth,image.naturalHeight,width,height,quarters,z,nextOffset);setZoom(z);setOffset({x:g.x,y:g.y});
 }
 function startGesture(){const pts=[...pointers.current.values()];if(!pts.length){gesture.current=null;return}const a=pts[0],b=pts[1];gesture.current={point:b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a,offset:{x:geometry?.x??0,y:geometry?.y??0},distance:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):0,zoom}}
 function down(e:PointerEvent<HTMLDivElement>){if(disabled||!image||pointers.current.size>=2)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});startGesture()}
 function move(e:PointerEvent<HTMLDivElement>){if(disabled||!pointers.current.has(e.pointerId)||!gesture.current||!frame.current)return;const g=gesture.current;pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const [a,b]=[...pointers.current.values()];const center=b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a;const rect=frame.current.getBoundingClientRect();const z=b&&g.distance?g.zoom*Math.hypot(a.x-b.x,a.y-b.y)/g.distance:g.zoom;update(z,{x:g.offset.x+(center.x-g.point.x)/Math.max(1,rect.width),y:g.offset.y+(center.y-g.point.y)/Math.max(1,rect.height)})}
 function up(e:PointerEvent<HTMLDivElement>){pointers.current.delete(e.pointerId);startGesture()}
 function reset(rotate=false){if(disabled)return;setOffset({x:0,y:0});setZoom(1);setQuarters(q=>rotate?(q+1)%4:0);setExportError("")}
 async function save(){
  if(!image||disabled||locked.current)return;locked.current=true;setEncoding(true);setExportError("");
  try{const output=document.createElement("canvas");output.width=width;output.height=height;if(!draw(output))throw Error("Recadrage impossible.");
   const encode=(mime:string)=>new Promise<Blob|null>(resolve=>output.toBlob(resolve,mime,.9));
   let blob=await encode("image/webp");if(!blob||blob.type!=="image/webp")blob=await encode("image/jpeg");
   if(!blob)throw Error("Impossible d’enregistrer le recadrage.");await onCropped(blob);
  }catch(e){setExportError(e instanceof Error?e.message:"Recadrage impossible. Réessaie.")}finally{locked.current=false;setEncoding(false)}
 }
 return createPortal(<dialog ref={dialog} className="rg-media-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();if(!disabled)onCancel()}}><div className="rg-media-panel">
  <header><div><h2 id={titleId}>{avatar?"Recadrer la photo":"Recadrer la bannière"}</h2><p>Choisis ce que tes amis verront.</p></div><button type="button" aria-label="Fermer" disabled={disabled} onClick={onCancel}><X/></button></header>
  <div className="rg-media-body">
  {loadError?<p role="alert" className="rg-media-error">{loadError}</p>:<><div ref={frame} className={`rg-media-frame ${avatar?"is-avatar":"is-banner"}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} aria-label="Glisser pour déplacer l’image"><canvas ref={canvas} width={width} height={height} aria-label="Aperçu du recadrage"/>{!image&&<span className="rg-media-loading">Chargement…</span>}</div><p className="rg-media-help"><Move/> Glisse la photo avec le doigt, ou pince pour zoomer.</p>
  <fieldset disabled={disabled||!image} className="rg-media-controls"><label><span><ZoomIn/> Zoom <b>{Math.round(zoom*100)} %</b></span><input type="range" min={1} max={4} step={.01} value={zoom} onChange={e=>update(Number(e.target.value),offset)}/></label>
  {geometry&&geometry.maxX>.001&&<label><span>Horizontal</span><input type="range" min={-geometry.maxX} max={geometry.maxX} step="any" value={geometry.x} onChange={e=>update(zoom,{x:Number(e.target.value),y:offset.y})}/></label>}
  {geometry&&geometry.maxY>.001&&<label><span>Vertical</span><input type="range" min={-geometry.maxY} max={geometry.maxY} step="any" value={geometry.y} onChange={e=>update(zoom,{x:offset.x,y:Number(e.target.value)})}/></label>}
  <div className="rg-media-tools"><button type="button" onClick={()=>reset(true)}><RotateCw/> Pivoter</button><button type="button" onClick={()=>reset()}><RefreshCw/> Réinitialiser</button></div></fieldset></>}
  {(exportError||error)&&<p role="alert" className="rg-media-error">{exportError||error}</p>}</div>
  <footer><button type="button" disabled={disabled} onClick={onCancel}>Annuler</button><button type="button" disabled={!image||!!loadError||disabled} onClick={()=>void save()}><Check/> {busy?"Envoi…":encoding?"Préparation…":avatar?"Valider la photo":"Valider la bannière"}</button></footer>
 </div></dialog>,document.body)
}
