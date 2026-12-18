import {useEffect,useState} from "react";
import {preparePoster,type Poster} from "@/lib/poster";

type Preview=Poster & {url:string};

export function useArtwork(){
  const [file,setFile]=useState<File|null>(null);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!file)return;
    const controller=new AbortController();
    let url="";
    preparePoster(file,controller.signal).then(result=>{
      if(controller.signal.aborted)return;
      url=URL.createObjectURL(result.blob);
      setPreview({...result,url});
    }).catch(()=>{
      if(controller.signal.aborted)return;
      setError("Impossible de lire cette image. Essayez une version JPEG ou PNG.");
    });
    return ()=>{controller.abort();if(url)URL.revokeObjectURL(url)};
  },[file]);
  function select(next:File|null){
    setPreview(null);setFile(next);setError("");
  }
  return {select,preview,error,preparing:!!file&&!preview&&!error};
}

export async function uploadArtwork({blob}:Preview):Promise<string>{
  const res=await fetch("/connexion/api/affiches",{method:"POST",headers:{"X-Cinema-Admin":"1"},body:blob})
    .catch(()=>{throw Error("Connexion interrompue. Réessayez l’envoi de l’image.")});
  if(res.redirected||res.status===401||res.status===403)throw Error("Accès refusé. Reconnectez-vous au site de gestion dans un autre onglet, puis réessayez.");
  if(res.status===415)throw Error("Format non reconnu. Essayez une autre image.");
  if(res.status===413)throw Error("L’image reste trop lourde après adaptation. Essayez une autre image.");
  if(!res.ok||!res.headers.get("content-type")?.includes("application/json"))throw Error("Envoi de l’image indisponible. Réessayez dans un instant.");
  return (await res.json() as {url:string}).url;
}
