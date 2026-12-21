"use client";
import {useRef,useState} from "react";
import {Camera,ImagePlus,Trash2} from "lucide-react";
import {fullName,photoLimit,type Profile} from "@/lib/profile";

async function thumbnail(file:File){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)
    throw Error("Choisissez une photo JPG, PNG ou WebP de 5 Mo maximum.");
  const image=await createImageBitmap(file).catch(()=>{throw Error("Impossible de lire cette photo. Choisissez une autre image.")});
  try{
    const size=Math.min(image.width,image.height);
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");
    if(!ctx)throw Error("Votre navigateur ne peut pas préparer cette image.");
    // Limit the thumbnail so the encrypted profile fits the public gateway.
    for(const side of [192,160,128,96]){
      canvas.width=canvas.height=side;
      ctx.imageSmoothingQuality="high";
      ctx.fillStyle="#222226";
      ctx.fillRect(0,0,side,side);
      ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,side,side);
      for(const quality of [.88,.76,.62]){
        const data=canvas.toDataURL("image/jpeg",quality);
        if(data.startsWith("data:image/jpeg;base64,")&&data.length<=photoLimit)return data;
      }
    }
    throw Error("Choisissez une autre image.");
  }finally{image.close()}
}

export function ProfilePhoto({profile,email,photo,change,processing,prepare}:{
  profile:Profile,email:string,photo?:string|null,change:(value:string|null)=>void,processing:boolean,prepare:(value:boolean)=>void
}){
  const input=useRef<HTMLInputElement>(null);
  const [error,setError]=useState("");
  const choose=()=>input.current?.click();
  return <>
    <div className="account-card">
      <button className="portrait" type="button" onClick={choose} disabled={processing} aria-label="Changer la photo de profil">
        {photo?<img src={photo} alt="Photo de profil"/>:<span>{(Array.from(profile.firstName)[0]+Array.from(profile.lastName)[0]).toUpperCase()}</span>}
        <i><Camera/></i>
      </button>
      <div><strong>{fullName(profile)}</strong><small>{email}</small></div>
    </div>
    <input hidden ref={input} type="file" aria-label="Photo de profil" accept="image/jpeg,image/png,image/webp" onChange={async e=>{
      const file=e.target.files?.[0];
      e.target.value="";
      if(!file)return;
      prepare(true);setError("");
      try{change(await thumbnail(file))}
      catch(err){setError(err instanceof Error?err.message:"Impossible de lire cette image.")}
      finally{prepare(false)}
    }}/>
    <div className="photo-actions">
      <button type="button" onClick={choose} disabled={processing}><ImagePlus/>{processing?"Préparation…":photo?"Changer la photo":"Ajouter une photo"}</button>
      {photo&&<button type="button" disabled={processing} onClick={()=>{change(null);setError("")}}><Trash2/>Retirer</button>}
    </div>
    {error?<p className="notice" role="alert">{error}</p>:<small className="photo-hint">JPG, PNG ou WebP · 5 Mo maximum</small>}
  </>;
}
