import {useEffect,useEffectEvent,useRef,useState,type Dispatch,type SetStateAction} from "react";
import {ChevronLeft,Eye,Lightbulb,Armchair,ZoomIn,ZoomOut} from "lucide-react";
import {seatRows,seatNumbers} from "@/lib/programme";
import {drawRoom} from "./auditorium";
import "./seats.css";

function View({seat,taken}:{seat:string,taken:string[]}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [angle,turn]=useState(0),[lit,lights]=useState(true);
  const drag=useRef(0);
  const pan=(n:number)=>turn(Math.max(-.65,Math.min(.65,n)));
  useEffect(()=>{
    const ctx=canvas.current?.getContext("2d");
    if(ctx)drawRoom(ctx,seat,angle,lit,taken);
  },[seat,angle,lit,taken]);
  return <div className="view-room">
    <canvas ref={canvas} width="1200" height="640" aria-label={"Vue simulée depuis "+seat} tabIndex={0}
      onKeyDown={e=>{if(e.key==="ArrowLeft")pan(angle-.1);if(e.key==="ArrowRight")pan(angle+.1)}}
      onPointerDown={e=>{drag.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){
        pan(angle+(drag.current-e.clientX)/e.currentTarget.clientWidth*1.5);drag.current=e.clientX;
      }}}/>
    <div><button onClick={()=>lights(!lit)} aria-pressed={lit}><Lightbulb/> Lumières</button>
      <button onClick={()=>turn(0)}>Recentrer</button></div>
    <p>Faites glisser la vue pour regarder autour de vous.</p>
  </div>
}

type Props={count:number,seats:string[],setSeats:Dispatch<SetStateAction<string[]>>,query:string,session:string,
  back:()=>void,next:()=>void,conflict:string};
export default function SeatPicker({count,seats,setSeats,query,session,back,next,conflict}:Props){
  const [taken,setTaken]=useState<string[]|null>(null);
  const [failure,setFailure]=useState(""),[notice,message]=useState(conflict);
  const [preview,view]=useState(""),[zoom,toggle]=useState(false);
  const [attempt,retry]=useState(0);
  const frame=useRef<HTMLDivElement>(null);
  const update=useEffectEvent((occupied:string[])=>{
    setTaken(occupied);setFailure("");
    if(seats.some(id=>occupied.includes(id))){
      message("Un fauteuil vient d’être pris. Complétez votre sélection.");
      setSeats(old=>old.filter(id=>!occupied.includes(id)));view("");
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
  useEffect(()=>{
    const el=frame.current;
    if(el)el.scrollLeft=(el.scrollWidth-el.clientWidth)/2;
  },[zoom,preview]);
  const full=seats.length===count;
  const current=seats.includes(preview)?preview:"";
  function pick(id:string){
    message("");
    if(seats.includes(id))setSeats(seats.filter(s=>s!==id));
    else if(count===1)setSeats([id]);
    else if(full)message("Désélectionnez un fauteuil pour en changer.");
    else setSeats([...seats,id]);
  }
  return <section className="seat-picker">
    <div className="map-actions">
      <span>Plan simulé · {seatRows.length} rangées de {seatNumbers.length}</span>
      {current?<button onClick={()=>view("")}><Armchair/>Plan de salle</button>:
        <button onClick={()=>toggle(!zoom)}>{zoom?<><ZoomOut/>Réduire</>:<><ZoomIn/>Agrandir</>}</button>}
    </div>
    {current?<View seat={current} taken={taken||[]}/>:<>
      <div className="seat-frame" ref={frame}>
        <div className={"auditorium"+(zoom?" zoomed":"")}>
          <div className="cinema-screen">ÉCRAN</div>
          {seatRows.map(row=><div className="seat-row" key={row}>
            <span>{row}</span>
            {seatNumbers.map(n=>{
              const id=row+n,blocked=taken?.includes(id);
              return <button key={n} className="chair" disabled={!taken||blocked}
                aria-label={"Rang "+row+", place "+n+(blocked?", occupée":"")} title={id}
                aria-pressed={seats.includes(id)} onClick={()=>pick(id)}>{n}</button>
            })}
            <span>{row}</span>
          </div>)}
        </div>
      </div>
      <div className="seat-legend"><span>Libre</span><span>Sélection</span><span>Occupée</span></div>
    </>}
    {failure?<p role="alert" className="notice">{failure} <button onClick={()=>retry(attempt+1)}>Réessayer</button></p>:
      !taken?<p role="status">Vérification des places…</p>:notice&&<p role="alert" className="notice">{notice}</p>}
    <div className="seat-summary">
      <strong aria-live="polite">{seats.length} / {count} {count>1?"places":"place"}</strong>
      {seats.map(id=><button key={id} aria-label={"Vue depuis "+id} aria-pressed={current===id} onClick={()=>view(current===id?"":id)}><Eye/>{id}</button>)}
    </div>
    <p className="seat-note">{seats.length&&!current?"Touchez le numéro à côté de l’œil pour voir l’écran depuis ce fauteuil. ":""}Les places sont attribuées à la validation du paiement.</p>
    <button className="primary full" onClick={next} disabled={!taken||!!failure||!full||seats.some(s=>taken.includes(s))}>Continuer</button>
    <button className="back" onClick={back}><ChevronLeft/>Modifier les billets</button>
  </section>
}
