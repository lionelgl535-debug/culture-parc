import {useEffect,useEffectEvent,useRef,useState,type Dispatch,type SetStateAction} from "react";
import {ArrowLeft,ArrowRight,Lightbulb,RotateCcw,Grid2X2,Armchair,View} from "lucide-react";
import {seatBlocks,seatRows,seatNumbers} from "@/lib/programme";
import {places,zones} from "./room-layout";
import type {createRoom,RoomState} from "./auditorium";
import "./seats.css";

type Props={film:string,city:string,when:string,amount:string,count:number,seats:string[],setSeats:Dispatch<SetStateAction<string[]>>,query:string,session:string,
  back:()=>void,next:()=>void,conflict:string};
export default function SeatPicker({film,city,when,amount,count,seats,setSeats,query,session,back,next,conflict}:Props){
  const [taken,setTaken]=useState<string[]|null>(null);
  const [failure,setFailure]=useState(""),[notice,message]=useState(conflict);
  const [preview,view]=useState(""),[zone,focusZone]=useState(-1);
  const [aisleView,setAisleView]=useState<RoomState["aisleView"]>(0);
  const [lit,lights]=useState(true),[flat,simple]=useState(false),[unsupported,fallback]=useState(false);
  const [ready,loaded]=useState(false),[attempt,retry]=useState(0);
  const mapScroll=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null),layer=useRef<HTMLDivElement>(null);
  const room=useRef<ReturnType<typeof createRoom>|null>(null);
  const current=seats.includes(preview)?preview:"";
  const full=seats.length===count;
  const band=zones[zone];
  const initial=useEffectEvent(():RoomState=>({aisleView,zone,seat:current,taken:taken||[],selection:seats,lit}));
  useEffect(()=>{
    let disposed=false;
    function fail(){if(!disposed){setAisleView(0);fallback(true);simple(true);lights(true);view("")}}
    import("./auditorium").then(({createRoom})=>{
      if(disposed)return;
      room.current=createRoom(canvas.current!,layer.current!,city,fail);
      room.current.set(initial());loaded(true);
    }).catch(fail);
    return ()=>{disposed=true;room.current?.dispose();room.current=null};
  },[city]);
  useEffect(()=>{
    room.current?.set({aisleView,zone,seat:current,taken:taken||[],selection:seats,lit});
  },[aisleView,zone,current,taken,seats,lit,flat]);
  const update=useEffectEvent((occupied:string[])=>{
    setTaken(occupied);setFailure("");
    if(seats.some(id=>occupied.includes(id))){
      message("Un fauteuil vient d’être pris. Complétez votre sélection.");
      setSeats(old=>old.filter(id=>!occupied.includes(id)));view("");lights(true);
    }
  });
  useEffect(()=>{
    const controller=new AbortController();
    let timer:number;
    async function check(){
      try{
        const res=await fetch("/api/billets?seats=1&"+query,{cache:"no-store",signal:controller.signal});
        const data=await res.json() as {session:string,taken:string[]};
        if(controller.signal.aborted)return;
        if(!res.ok||data.session!==session||!Array.isArray(data.taken)){
          setFailure("Séance indisponible. Rechargez le programme.");return;
        }
        update(data.taken);
      }catch{if(!controller.signal.aborted)setFailure("Impossible de vérifier les places.")}
      if(!controller.signal.aborted)timer=window.setTimeout(check,10000);
    }
    void check();
    return ()=>{controller.abort();clearTimeout(timer)};
  },[query,session,attempt]);
  function changeZone(n:number){
    setAisleView(0);focusZone(n);view("");lights(true);message("");
  }
  function look(id:string){
    const seat=places.find(p=>p.id===id)!;
    changeZone(zones.findIndex(z=>z.first<=seat.r&&seat.r<=z.last));
    if(!unsupported){simple(false);view(id)}
  }
  function pick(id:string){
    if(!taken||taken.includes(id))return;
    message("");
    if(seats.includes(id)){setSeats(seats.filter(s=>s!==id));view("");lights(true);return}
    if(full&&count>1){message("Retirez une place de votre sélection pour en changer.");return}
    setSeats(count===1?[id]:[...seats,id]);
    if(!flat)look(id);
  }
  function target(key:string,label:string,hint:string,action:()=>void,blocked=false){
    const active=seats.includes(key);
    return <div className="room-target" key={key} data-pick={key}>
      <button disabled={!taken||blocked} aria-label={label} aria-pressed={key.startsWith("zone")?undefined:active}
        onPointerEnter={()=>room.current?.highlight(key)} onPointerLeave={()=>room.current?.highlight("")}
        onFocus={()=>room.current?.highlight(key)} onBlur={()=>room.current?.highlight("")}
        onClick={action}/>
      <svg aria-hidden="true"><polygon/></svg>
      <span>{label}<small>{hint}</small></span>
    </div>
  }
  const available=(a:number,b:number)=>places.filter(p=>p.r>=a&&p.r<=b&&!taken?.includes(p.id)).length;
  const heading=flat?"Plan numéroté":aisleView?(aisleView<0?"Allée gauche":"Allée droite"):current?"Rang "+current[0]+" · Place "+current.slice(1):band?.title??"Salle 1";
  const canContinue=!!taken&&!failure&&full&&!seats.some(s=>taken.includes(s));
  const goBack=()=>{if(flat&&!unsupported)simple(false);else if(aisleView)setAisleView(0);else if(current)changeZone(zone);else if(band&&!flat)changeZone(-1);else back()};
  return <section className={"seat-picker"+(flat?" flat":"")+(current||aisleView?" inside":"")}>
    <div className="room-stage">
      <canvas ref={canvas} tabIndex={flat?-1:0} aria-label={aisleView?heading:current?"Vue depuis "+current:"Plan de la salle en 3D"}/>
      <div ref={layer} className="room-targets">
        {!aisleView&&!flat&&!current&&(band?places.filter(p=>p.r>=band.first&&p.r<=band.last).map(({id,r})=>
          target(id,"Rang "+seatRows[r]+" · Place "+id.slice(1),seats.includes(id)?"Retirer":"Fauteuil libre",()=>pick(id),taken?.includes(id))
        ):zones.map((z,i)=>{
          const n=available(z.first,z.last);
          return target("zone"+i,z.title,"Rangs "+seatRows[z.first]+" – "+seatRows[z.last]+" · "+n+" libres",()=>changeZone(i),!n);
        }))}
      </div>
    </div>
    <div className="room-bar">
      <strong>Culture Parc <i/> <span>{city}</span></strong>
      <div>{film}<small>{when}</small></div>
      {!unsupported&&<button className="room-tool" onClick={()=>{
        changeZone(-1);simple(!flat);
      }}><Grid2X2/>{flat?"Salle 3D":"Plan 2D"}</button>}
      {current&&<button className="room-tool" aria-pressed={lit} onClick={()=>lights(!lit)}><Lightbulb/>Lumières</button>}
    </div>
    {flat&&<div className="room-flat">
      {unsupported&&<p>3D indisponible sur cet appareil. Sélectionnez votre fauteuil sur le plan.</p>}
      <div className="room-scroll" ref={mapScroll}><div><strong>ÉCRAN</strong>
      {seatRows.map(r=><div key={r}><b>{r}</b>{seatNumbers.map(n=><button key={n}
        style={{gridColumn:1+n+Number(n>seatBlocks[0])+Number(n>seatBlocks[0]+seatBlocks[1])}} disabled={!taken||taken.includes(r+n)} aria-label={"Rang "+r+" · Place "+n}
        aria-pressed={seats.includes(r+n)} onClick={()=>pick(r+n)}>{n}</button>)}</div>)}</div></div>
    </div>}
    <div className="room-bottom">
      {(failure||notice)&&<p className="room-alert" role="alert">{failure||notice} {failure&&<button onClick={()=>retry(attempt+1)}>Réessayer</button>}</p>}
      <div className="room-info">
        <h3 aria-live="polite">{heading}</h3>
        <p>{!taken||(!ready&&!flat)?"Préparation de la salle…":aisleView?"Faites glisser pour regarder autour de vous":current?"Fauteuil sélectionné · Tarif hors frais":flat?"Choisissez vos fauteuils":band?"Rangs "+seatRows[band.first]+" à "+seatRows[band.last]+" · Choisissez un fauteuil":seatRows.length+" rangées · "+places.length+" fauteuils · Choisissez une zone"}</p>
        <button onClick={goBack}><ArrowLeft/>{flat&&!unsupported?"Salle 3D":aisleView?"Retour au plan":current?"Retour aux rangées":band&&!flat?"Plan de la salle":"Modifier les billets"}</button>
      </div>
      <div className="room-middle">
        {seats.length>0&&<div className="room-chips">{seats.map(id=><div key={id}>
          <button aria-label={"Vue depuis "+id} onClick={()=>look(id)} disabled={unsupported}><Armchair/>{id}</button>
          <button aria-label={"Retirer "+id} onClick={()=>pick(id)}>×</button>
        </div>)}</div>}
        {(flat||(band&&!current))&&<div className="block-tools" aria-label="Blocs de fauteuils" role="group">
          {["Gauche","Centre","Droite"].map((name,i)=><button key={name} onClick={()=>{
            const map=mapScroll.current;
            if(flat&&map)map.scrollLeft=(map.scrollWidth-map.clientWidth)*i/2;
            else room.current?.showBlock(i-1);
          }}>{name}</button>)}
        </div>}
        {!flat&&!band&&!aisleView&&ready&&<div className="aisle-views">
          <button onClick={()=>setAisleView(-1)}><View/>Allée gauche</button>
          <button onClick={()=>setAisleView(1)}><View/>Allée droite</button>
        </div>}
        {(current||!!aisleView)&&<button onClick={()=>room.current?.center()}><RotateCcw/>Recentrer</button>}
        {current&&!lit&&<small>Tears of Steel · Blender Foundation</small>}
      </div>
      <div className="room-next">
        {full?<button disabled={!canContinue} onClick={next}>Continuer · {amount}<ArrowRight/></button>:
          current?<button onClick={()=>changeZone(zone)}>Choisir la place suivante<ArrowRight/></button>:aisleView?null:
          <p><i/> Places libres en rouge{count>1?" · "+seats.length+"/"+count:""}</p>}
        {current&&<small>Faites glisser pour regarder autour de vous</small>}
      </div>
    </div>
  </section>
}
