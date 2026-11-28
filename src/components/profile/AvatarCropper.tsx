"use client";
import {MediaCropper} from "./MediaCropper";
export function AvatarCropper(props:{file:File;onCancel:()=>void;onCropped:(blob:Blob)=>void|Promise<void>;busy?:boolean;error?:string}){
 return <MediaCropper key={props.file.name+props.file.lastModified} kind="avatar" {...props}/>;
}
