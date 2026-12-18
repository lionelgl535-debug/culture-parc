import {useRef,useState,type PointerEvent} from "react";
import {ImagePlus,Monitor,Smartphone,Move,RotateCcw,SlidersHorizontal} from "lucide-react";
import type {Banner} from "@/lib/programme";
import {FilmBanner,defaultBanner} from "@/app/FilmBanner";
import type {useArtwork} from "./useArtwork";

type Props={
  src:string,title:string,genre:string,duration:string,slots:number,
  settings:Banner,onChange:(value:Banner)=>void,art:ReturnType<typeof useArtwork>
};
const clamp=(n:number)=>Math.round(Math.max(0,Math.min(100,n))*100)/100;

export default function BannerEditor({src,title,genre,duration,slots,settings,onChange,art}:Props){
  const [open,setOpen]=useState(false);
  const [mobile,setMobile]=useState(false);
  const drag=useRef<{left:number,top:number,x:number,y:number,dx:number,dy:number}|null>(null);
  const change=(patch:Partial<Banner>)=>onChange({...settings,...patch});
  function start(e:PointerEvent<HTMLDivElement>){
    const image=e.currentTarget.querySelector("img");
    if(settings.fit||!image?.naturalWidth||e.button!==0)return;
    const w=image.clientWidth,h=image.clientHeight;
    const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight)*settings.zoom/100;
    drag.current={left:e.clientX,top:e.clientY,x:settings.x,y:settings.y,
      dx:image.naturalWidth*scale-w,dy:image.naturalHeight*scale-h};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const d=drag.current;
    if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return;
    change({x:d.dx>1?clamp(d.x-(e.clientX-d.left)*100/d.dx):d.x,
      y:d.dy>1?clamp(d.y-(e.clientY-d.top)*100/d.dy):d.y});
  }
  return <fieldset className="banner-editor">
    <div className="banner-toolbar">
      <strong>Bandeau du programme</strong>
      <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}><SlidersHorizontal/>{open?"Terminer":"Ajuster"}</button>
    </div>
    <div className="banner-preview" style={{
        maxWidth:mobile?164:400,aspectRatio:(mobile?"164 / ":"400 / ")+((mobile?70:66)*Math.min(slots,3)),
        cursor:settings.fit?"default":undefined,touchAction:settings.fit?"auto":undefined
      }}
      onPointerDown={start} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null}}>
      <FilmBanner src={src} title={title||"Titre du film"} genre={genre||"Genre"} duration={duration}
        settings={{...settings,image:art.preview?.url??settings.image}}/>
    </div>
    {open&&<div className="banner-controls">
      <div className="banner-toolbar">
        <label><input type="checkbox" checked={!!settings.fit} onChange={e=>change({fit:e.target.checked})}/>Image entière</label>
        <button type="button" onClick={()=>setMobile(!mobile)}>{mobile?<><Monitor/>Voir sur ordinateur</>:<><Smartphone/>Voir sur mobile</>}</button>
      </div>
      {!settings.fit&&<><p><Move/>Faites glisser l’image pour la cadrer.</p>
      <label>Zoom<input type="range" min="100" max="300" value={settings.zoom}
        onChange={e=>change({zoom:Number(e.target.value)})}/><output>{settings.zoom} %</output></label>
      <label>Vertical<input type="range" min="0" max="100" value={Math.round(settings.y)}
        onChange={e=>change({y:Number(e.target.value)})}/><output>{Math.round(settings.y)} %</output></label>
      <label>Horizontal<input type="range" min="0" max="100" value={Math.round(settings.x)}
        onChange={e=>change({x:Number(e.target.value)})}/><output>{Math.round(settings.x)} %</output></label></>}
      <div className="banner-toolbar">
        <label><input type="checkbox" checked={settings.showTitle} onChange={e=>change({showTitle:e.target.checked})}/>Afficher le titre</label>
        <button type="button" onClick={()=>change(defaultBanner)}><RotateCcw/>Réinitialiser</button>
      </div>
      <div className="banner-toolbar">
        <label className="upload-banner"><ImagePlus/>Importer un bandeau
          <input type="file" accept="image/*" onChange={e=>{
            const file=e.target.files?.[0];if(file){art.select(file);e.target.value="";change({...defaultBanner,y:50,showTitle:false,fit:true})}
          }}/>
        </label>
        {(art.preview||settings.image||art.error)&&<button type="button" onClick={()=>{art.select(null);onChange(defaultBanner)}}>Utiliser l’affiche</button>}
      </div>
      {art.preparing&&<p role="status">Adaptation du bandeau…</p>}
    </div>}
    {art.error&&<p role="alert" className="notice">{art.error}</p>}
  </fieldset>
}
