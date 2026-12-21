"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {ReceiptText,ChevronRight,CalendarDays,Check,ChevronDown,Clapperboard,Clock3,MapPin,ImagePlus,Pencil,Plus,Search,Trash2,X} from "lucide-react";
import {useArtwork,uploadArtwork} from "./useArtwork";
import {defaultBanner} from "@/app/FilmBanner";
import BannerEditor from "./BannerEditor";
import {details} from "@/lib/fiches";
import {useSales} from "../ventes/useSales";
import {format,films as originals,calendarDays,dayNumber,longDate,moveCalendar,posterFor,rangeText,shiftDate,showDate,venues,weekday,type Calendar,type Calendars,type City,type Film,type Show} from "@/lib/programme";

type Edit={kind:"film",film?:Film}|{kind:"show",film:Film,show?:Show,date:string}|{kind:"dates"};
const numbers=(count:number)=>Array.from({length:count},(_,i)=>String(i).padStart(2,"0"));
const hours=numbers(24),minutesOfHour=numbers(60);
const adminHeaders={"X-Cinema-Admin":"1"};
const caption=(d:string)=>weekday(d).slice(0,3)+". "+dayNumber(d);
const clock=(t:string)=>t.replace(":","h");
function SessionButton({show,edit}:{show:Show,edit:()=>void}){
  return <button className="slot" title="Modifier la séance" onClick={edit}>
    <span className="mobile-date">{caption(showDate(show))} · </span>{clock(show.time)}<small>{show.version}</small>
  </button>
}

function SalesOverview(){
  const {report,error}=useSales({overview:true});
  const latest=report?.rows[0],stats=report?.stats;
  return <a className="sales-overview" href="/connexion/ventes">
    <ReceiptText/>
    <span><strong>{report?.simulation?"Simulations":"Ventes"}</strong>
      <small>{error?"Synchronisation indisponible":!report?"Chargement…":report.delayed?"Vérification en cours":report.simulation?"Aucun débit réel":"Paiements confirmés"}</small>
    </span>
    {stats&&<span aria-live="polite"><strong>{format(stats.total)}</strong><small>{stats.count} achat{stats.count!==1?"s":""} · {stats.tickets} billet{stats.tickets!==1?"s":""}</small></span>}
    {latest&&<span className="latest-sale"><strong>{latest.booking.title}</strong>
      <small>Dernier achat · {venues[latest.booking.city??"bz"].city} · {format(latest.total)}</small>
    </span>}
    <b>Voir les détails <ChevronRight/></b>
  </a>;
}

export default function Dashboard({initial}:{initial:Calendars}){
  const [saved,setSaved]=useState(initial),[draft,setDraft]=useState(initial);
  const [city,setCity]=useState<City>("bz"),[search,setSearch]=useState("");
  const [edit,setEdit]=useState<Edit|null>(null),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[notice,setNotice]=useState("");
  const cal=draft[city],dates=calendarDays(cal),dirty=cal!==saved[city];
  const films=cal.films.filter(f=>f.title.toLowerCase().includes(search.trim().toLowerCase()));
  const count=cal.films.reduce((n,f)=>n+f.shows.length,0);
  const [today,setToday]=useState("");
  useEffect(()=>{
    setToday(new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Brazzaville"}).format(new Date()));
    if(localStorage.getItem("mfoa-city")==="pn")setCity("pn");
  },[]);
  useEffect(()=>{
    if(!dirty)return;
    const prompt=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    window.addEventListener("beforeunload",prompt);
    return ()=>window.removeEventListener("beforeunload",prompt);
  },[dirty]);
  function changeCity(next:City){
    if(busy)return;
    if(dirty&&!confirm("Abandonner les modifications non publiées de "+venues[city].city+" ?"))return;
    setDraft(saved);setCity(next);setSearch("");setError("");setNotice("");
    localStorage.setItem("mfoa-city",next);
  }
  function update(next:Calendar){
    setDraft({...draft,[city]:next});setEdit(null);setError("");setNotice("");setSearch("");
  }
  async function publish(){
    setBusy(true);setError("");
    try{
      const res=await fetch("/connexion/api/planning",{method:"PUT",headers:{...adminHeaders,"Content-Type":"application/json"},body:JSON.stringify({city,calendar:cal})});
      const result=await res.json() as Calendar & {error?:string};
      if(!res.ok)throw Error(result.error||"Publication impossible. Réessayez.");
      const next={...saved,[city]:result};
      setSaved(next);setDraft(next);setNotice("Programme publié à "+venues[city].city+".");
    }catch(e){setError(e instanceof Error?e.message:"Connexion indisponible. Réessayez.")}
    finally{setBusy(false)}
  }
  const session=(f:Film,date:string,s?:Show)=>setEdit({kind:"show",film:f,date,show:s});
  return <>
    <main className="wrap dash-main">
      <div className="dash-title">
        <div><h1>Programmation</h1><p><Clapperboard/>{cal.films.length} film{cal.films.length!==1?"s":""}<span/><Clock3/>{count} séance{count!==1?"s":""}</p></div>
        <CityChoice city={city} changeCity={changeCity}/>
        <button className="primary" disabled={busy} onClick={()=>setEdit({kind:"film"})}><Plus/>Ajouter un film</button>
      </div>
      <SalesOverview/>
      {notice&&<p role="status" className="published"><Check/>{notice}<button aria-label="Fermer le message" onClick={()=>setNotice("")}><X/></button></p>}
      <div className="planner">
        <div className="planner-tools">
          <button className="period" disabled={busy} onClick={()=>setEdit({kind:"dates"})} title="Modifier les dates du calendrier"><CalendarDays/>{rangeText(cal)}<Pencil/></button>
          <label className="dash-search"><Search/><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un film" aria-label="Rechercher un film"/></label>
          <button className="outline" disabled={busy||!cal.films.length} onClick={()=>session(films[0]??cal.films[0],dates[0])}><Plus/>Ajouter une séance</button>
        </div>
        <div className="planner-scroll" inert={busy}>
          <table className="planner-grid">
            <thead><tr><th scope="col">Film</th>{dates.map(d=><th scope="col" key={d} className={d===today?"today":""}>{weekday(d)} <b>{dayNumber(d)}</b></th>)}</tr></thead>
            <tbody>{films.map(f=><tr key={f.id}>
              <th scope="row"><button className="edit-film" title="Modifier le film" onClick={()=>setEdit({kind:"film",film:f})}>
                <img src={posterFor(f)} alt=""/><span><strong>{f.title}</strong><small>{f.duration}{f.tag&&" · "+f.tag}{!f.shows.length&&" · Hors programme"}</small></span><Pencil/>
              </button></th>
              {dates.map(date=>{
                const slots=f.shows.filter(s=>showDate(s)===date);
                return <td key={date} className={date===today?"today":""}>
                  {slots.map(s=><SessionButton key={s.time} show={s} edit={()=>session(f,date,s)}/>)}
                  {!slots.length&&<button className="empty-slot" title={"Ajouter une séance le "+longDate(date)} aria-label={"Ajouter une séance pour "+f.title+" le "+longDate(date)} onClick={()=>session(f,date)}><Plus/></button>}
                </td>
              })}
              <td className="mobile-sessions">{f.shows.map(s=><SessionButton key={showDate(s)+s.time} show={s} edit={()=>session(f,showDate(s),s)}/>)}<button className="empty-slot" aria-label={"Ajouter une séance pour "+f.title} onClick={()=>session(f,dates[0])}><Plus/></button></td>
            </tr>)}</tbody>
          </table>
          {!films.length&&<div className="empty"><Clapperboard/><p>{search?"Aucun film trouvé.":"Ajoutez votre premier film pour programmer une séance."}</p></div>}
        </div>
      </div>
      <p className="dash-note">Sélectionnez un film ou un horaire pour le modifier. Les films sans séance restent masqués sur le site.</p>
      {dirty&&<div className="publish-bar">
        {error&&<p role="alert">{error}</p>}
        <span>Modifications non publiées · {venues[city].city}</span>
        <button disabled={busy} className="outline" onClick={()=>{if(confirm("Annuler toutes les modifications non publiées ?")){setDraft(saved);setError("")}}}>Annuler</button>
        <button disabled={busy} className="primary" onClick={publish}><Check/>{busy?"Publication…":"Publier le programme"}</button>
      </div>}
    </main>
    {edit&&<Editor edit={edit} cal={cal} save={update} close={()=>setEdit(null)}/>}
  </>
}

function Editor({edit,cal,save,close}:{edit:Edit,cal:Calendar,save:(c:Calendar)=>void,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const film=edit.kind!=="dates"?edit.film:undefined;
  const show=edit.kind==="show"?edit.show:undefined;
  const [target,setTarget]=useState(film?.id??"");
  const [from,setFrom]=useState(cal.from),[to,setTo]=useState(cal.to);
  const posterArt=useArtwork(),bannerArt=useArtwork();
  const {preview}=posterArt;
  const preparing=posterArt.preparing||bannerArt.preparing;
  const [banner,setBanner]=useState(film?.banner??defaultBanner);
  const [name,setName]=useState(film?.title??"");
  const [genre,setGenre]=useState(film?.genre??"");
  const duration=film?.duration.split("h").map(Number);
  const [length,setLength]=useState(duration?String(duration[0]*60+duration[1]):"");
  const custom=!!(preview||film?.poster||film?.banner||!originals.some(f=>f.id===film?.id&&f.title===name.trim()));
  const slots=Math.max(1,...calendarDays(cal).map(d=>film?.shows.filter(s=>showDate(s)===d).length??0));
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const dates=calendarDays(cal);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  const title=edit.kind==="dates"?"Modifier le calendrier":edit.kind==="film"?film?"Modifier le film":"Ajouter un film":show?"Modifier la séance":"Ajouter une séance";
  function remove(){
    if(!film||!confirm(show?"Supprimer cette séance ?":"Retirer ce film et ses séances du calendrier ?"))return;
    save({...cal,films:show?cal.films.map(f=>f===film?{...f,shows:f.shows.filter(s=>s!==show)}:f):cal.films.filter(f=>f!==film)});
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy||preparing||bannerArt.error||posterArt.error)return;
    const data=new FormData(e.currentTarget),value=(key:string)=>String(data.get(key)??"").trim();
    setError("");
    try{
      if(edit.kind==="dates"){
        save(moveCalendar(cal,from,to));return;
      }
      if(edit.kind==="show"){
        const date=value("date"),time=value("hour")+":"+value("minute"),version=value("version");
        const current=cal.films.find(f=>f.id===target);
        if(!current||!dates.includes(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error("Vérifiez la date et l’heure.");
        if(current.shows.some(s=>s!==show&&showDate(s)===date&&s.time===time))throw Error("Cette séance existe déjà.");
        const next={date,day:dayNumber(date),time,version};
        save({...cal,films:cal.films.map(f=>{
          const shows=f.shows.filter(s=>s!==show);
          if(f===current)shows.push(next);
          shows.sort((a,b)=>(showDate(a)+a.time).localeCompare(showDate(b)+b.time));
          return {...f,shows};
        })});return;
      }
      const minutes=Number(value("minutes"));
      if(!value("title")||!value("genre"))throw Error("Indiquez un titre et un genre.");
      setBusy(true);
      const poster=preview?await uploadArtwork(preview):film?.poster;
      const image=bannerArt.preview?await uploadArtwork(bannerArt.preview):banner.image;
      const next:Film={id:film?.id??crypto.randomUUID(),title:value("title"),genre:value("genre"),tag:value("tag"),poster,
        banner:custom?{...banner,image}:undefined,
        duration:Math.floor(minutes/60)+"h"+String(minutes%60).padStart(2,"0"),summary:value("summary"),shows:film?.shows??[]};
      save({...cal,films:film?cal.films.map(f=>f===film?next:f):[next,...cal.films]});
    }catch(ex){setError(ex instanceof Error?ex.message:"Modification impossible.");setBusy(false)}
  }
  return <dialog className="editor" ref={ref} aria-labelledby="editor-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <form className="inner" onSubmit={submit}>
      <button className="close iconbtn" type="button" disabled={busy} aria-label="Fermer" onClick={close}><X/></button>
      <h2 id="editor-title">{title}</h2>
      {edit.kind==="dates"?<>
        <div className="pair">
          <label>Début<input type="date" required min="2000-01-01" max="2099-12-25" value={from} onChange={e=>{
            const d=e.target.value;setFrom(d);if(d&&d.length===10)setTo(shiftDate(d,dates.length-1));
          }}/></label>
          <label>Fin<input type="date" required value={to} min={from} max={from?shiftDate(from,6):undefined} onChange={e=>setTo(e.target.value)}/></label>
        </div>
        <p className="muted">Choisissez de 1 à 7 jours. Les séances se décalent avec la date de début et gardent leurs horaires.</p>
      </>:edit.kind==="film"?<>
        <div className="poster-input">
          <img alt="" src={preview?.url||(film?posterFor(film):"/cinema-placeholder.svg")}/>
          <div><label className="outline"><ImagePlus/>{film?"Changer l’affiche":"Choisir une affiche"}<input type="file" accept="image/*" disabled={busy} onChange={e=>{
              const f=e.target.files?.[0];
              if(f){posterArt.select(f);setError("");e.target.value="";
                if(!banner.image&&!bannerArt.preview)setBanner(defaultBanner);
              }
            }}/></label>
            <small aria-live="polite">{posterArt.preparing?"Adaptation de l’affiche…":preview?
              preview.width+" × "+preview.height+" px · "+Math.ceil(preview.blob.size/1024)+" Ko":"Toutes dimensions · Ajustement automatique"}</small></div>
        </div>
        {posterArt.error&&<p className="notice" role="alert">{posterArt.error} <button type="button" onClick={()=>posterArt.select(null)}>Annuler</button></p>}
        {custom&&(preview||film)&&<BannerEditor src={preview?.url||(film?posterFor(film):"")} title={name} genre={genre}
          slots={slots} duration={length?Math.floor(Number(length)/60)+"h"+String(Number(length)%60).padStart(2,"0"):"–"}
          settings={banner} onChange={setBanner} art={bannerArt}/>}
        <label>Titre du film<input name="title" required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label>Genre<input name="genre" required maxLength={80} placeholder="Comédie, aventure…" value={genre} onChange={e=>setGenre(e.target.value)}/></label>
        <div className="pair">
          <label>Durée (minutes)<input name="minutes" type="number" min="1" max="599" required value={length} onChange={e=>setLength(e.target.value)}/></label>
          <label>Catégorie<div className="admin-select"><select name="tag" defaultValue={film?.tag}><option value="">Standard</option><option>Nouveauté</option><option>Première</option></select><ChevronDown/></div></label>
        </div>
        <label>Synopsis<textarea rows={3} name="summary" maxLength={2500} defaultValue={film?.summary??details[film?.id??""]?.summary}/></label>
        {!film&&<p className="muted">Après l’ajout, choisissez un jour dans le calendrier pour créer la première séance.</p>}
      </>:<>
        <label>Film<div className="admin-select"><select value={target} onChange={e=>setTarget(e.target.value)}>{cal.films.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select><ChevronDown/></div></label>
        <label>Jour<div className="admin-select"><select name="date" defaultValue={edit.date}>{dates.map(d=><option key={d} value={d}>{longDate(d)}</option>)}</select><ChevronDown/></div></label>
        <div className="pair">
          <div className="show-time" role="group" aria-labelledby="time-label">
            <span id="time-label">Heure (24 h)</span>
            <div className="time-fields">
              <div className="admin-select">
                <select aria-label="Heure" name="hour" required defaultValue={show?.time.slice(0,2)??""}>
                  <option value="" disabled>HH</option>
                  {hours.map(h=><option key={h}>{h}</option>)}
                </select><ChevronDown aria-hidden="true"/>
              </div>
              <span aria-hidden="true">:</span>
              <div className="admin-select">
                <select aria-label="Minutes" name="minute" defaultValue={show?.time.slice(3)??"00"}>
                  {minutesOfHour.map(m=><option key={m}>{m}</option>)}
                </select><ChevronDown aria-hidden="true"/>
              </div>
            </div>
          </div>
          <label>Version<div className="admin-select"><select name="version" defaultValue={show?.version}><option>VF</option><option>VOSTFR</option></select><ChevronDown/></div></label>
        </div>
      </>}
      {error&&<p className="notice" role="alert">{error}</p>}
      <div className="editor-actions">
        {(show||edit.kind==="film"&&film)&&<button type="button" disabled={busy} className="delete" onClick={remove}><Trash2/>Supprimer</button>}
        <button disabled={busy||preparing||!!posterArt.error||!!bannerArt.error} type="submit" className="primary">{preparing?"Adaptation…":busy?"Envoi…":edit.kind==="film"&&!film?"Ajouter le film":edit.kind==="show"&&!show?"Ajouter la séance":"Enregistrer"}</button>
      </div>
    </form>
  </dialog>
}

export function CityChoice({city,changeCity}:{city:City,changeCity:(city:City)=>void}){
  return <label className="city-choice">
    <MapPin aria-hidden="true"/>
    <select value={city} aria-label="Choisir sa ville" onChange={e=>changeCity(e.target.value as City)}>
      {Object.entries(venues).map(([code,v])=><option key={code} value={code}>{v.city}</option>)}
    </select>
    <ChevronDown aria-hidden="true"/>
  </label>
}
