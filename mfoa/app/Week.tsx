import {FilmBanner} from "./FilmBanner";
import {useRef,useState} from "react";
import {CalendarDays, Maximize2, Minimize2, ChevronLeft, ChevronRight, ChevronDown, MapPin, Clock3, Ticket} from "lucide-react";
import {calendarDays,dayNumber,weekday,rangeText,showDate,longDate,posterFor,films as originals,type Calendar,venues, type City, format, price, rates, type Film, type Show} from "@/lib/programme";
import {details} from "@/lib/fiches";

type Props={
  calendar:Calendar;
  today:string;
  showFilm:(film:Film,show?:Show)=>void;
  expired:(s:Show)=>boolean;
  city:City;
  changeCity:(city:City)=>void;
};

export function CityChoice({city,changeCity}:Pick<Props,"city"|"changeCity">){
  return <label className="city-choice">
    <MapPin aria-hidden="true"/>
    <select value={city} aria-label="Choisir sa ville" onChange={e=>changeCity(e.target.value as City)}>
      {Object.entries(venues).map(([code,v])=><option key={code} value={code}>{v.city}</option>)}
    </select>
    <ChevronDown aria-hidden="true"/>
  </label>
}

function FilmBand({film,onClick}:{film:Film,onClick:()=>void}){
  const original=originals.find(f=>f.id===film.id);
  if(!original||film.banner||film.poster||original.title!==film.title)return <button className="film-band custom-band" onClick={onClick} aria-label={"Fiche du film "+film.title}>
    <FilmBanner src={posterFor(film)} title={film.title} genre={film.genre} duration={film.duration} settings={film.banner}/>
  </button>;
  const [genres,age]=film.genre.split(" • ");
  return <button className="film-band" data-film={film.id} aria-label={"Fiche du film "+film.title} title={film.title+" · Voir les détails"} onClick={onClick}>
    {["angry","jumanji","billie","orchestre"].includes(film.id)?
      <svg className="band-art flyer-art" viewBox={"0 0 274 99"} preserveAspectRatio="none" aria-hidden="true">
        <image href={"/posters/programme-"+(film.id==="orchestre"?"bz":"pn")+".jpg"} x={film.id==="orchestre"?-121:-124}
          y={-({angry:815,jumanji:921,billie:1345,orchestre:1399}[film.id]??0)} width="1440" height="1800"/>
      </svg>:<img className="band-art" alt={film.title} src={"/bandeaux/"+film.id+".webp"}/>}
    <span className="band-info">
      <strong>{age&&<span className="age-limit">{age}</span>}{film.duration||film.genre}</strong>
      {film.duration&&<span className="band-genres">{genres.replaceAll("-","‑")}</span>}
    </span>
  </button>
}

export default function Week({today,showFilm,expired,city,changeCity,calendar}:Props){
  const films=calendar.films.filter(f=>f.shows.length);
  const days=calendarDays(calendar);
  const venue=venues[city];
  const [expanded,setExpanded]=useState(false);
  const scroll=useRef<HTMLDivElement>(null);
  function slide(dir:number){
    const el=scroll.current;
    if(el) el.scrollBy({left:dir*(el.querySelector("td")?.clientWidth||100)*2,behavior:"smooth"});
  }
  return <section className={"wrap week"+(expanded?" expanded":" compact")} id="programme">
    <div className="week-title">
      <h1>Programme de la semaine</h1>
      <CityChoice city={city} changeCity={changeCity}/>
    </div>
    <div className="week-guide">
      <p aria-live="polite"><strong>{venue.name}</strong> <span>·</span> Séances à {venue.city}</p>
      {films.length>0&&<button type="button" className="week-zoom" aria-controls="weekly-calendar" onClick={()=>{
        if(scroll.current)scroll.current.scrollLeft=0;
        setExpanded(!expanded);
      }}>{expanded?<><Minimize2/>Réduire</>:<><Maximize2/>Agrandir</>}</button>}
      <div className="week-scroll">
        <button aria-label="Jours précédents" onClick={()=>slide(-1)}><ChevronLeft/></button>
        <button aria-label="Jours suivants" onClick={()=>slide(1)}><ChevronRight/></button>
      </div>
    </div>
    {!films.length?<p className="empty">Le prochain programme sera bientôt disponible.</p>:<div id="weekly-calendar" key={city} className="week-frame" ref={scroll} role="region" aria-label="Séances par film et par jour" tabIndex={0}>
      <table className="week-table" data-days={days.length}>
        <caption className="sr-only">{venue.name}, {venue.city}. {rangeText(calendar)}.</caption>
        <colgroup><col className="title-column"/>{days.map(day=><col key={day}/>)}</colgroup>
        <thead><tr>
          <th scope="col"><span><CalendarDays/>{rangeText(calendar,true)}</span></th>
          {days.map(day=><th key={day} scope="col" className={day<today?"past":undefined} aria-label={longDate(day)+(day<today?", date passée":"")}><span className="day-name">{weekday(day)}</span><span className="day-short">{weekday(day).slice(0,3)}</span> <strong>{dayNumber(day)}</strong></th>)}
        </tr></thead>
        <tbody>{films.map(film=>{
          const slots=days.map(date=>film.shows.filter(s=>showDate(s)===date));
          const rows=Math.max(...slots.map(s=>s.length));
          return <tr key={film.id} style={{"--slots":rows} as React.CSSProperties}>
            <th scope="row"><FilmBand film={film} onClick={()=>showFilm(film)}/></th>
            {slots.map((shows,i)=><td key={i} className={days[i]<today?"past":undefined}>
              {shows.map(show=><button key={show.time} className="week-time" onClick={()=>showFilm(film,show)} disabled={expired(show)}
                aria-label={film.title+", "+longDate(showDate(show))+" à "+show.time.replace(":","h")+", "+show.version+(film.tag?", "+film.tag:"")}>
                <strong>{show.time.slice(0,2)}<i className="hour-divider">h</i>{show.time.slice(3)}</strong>
                <span className={show.version==="VF 3D"?"vost three-d":show.version==="VOSTFR"?"vost":"vf"}>{show.version==="VF"?<><span className="vf-long">Version française</span><span className="vf-short">VF</span></>:show.version==="Spectacle"?"":show.version}</span>
                {film.tag&&<span className={film.tag==="Première"?"premiere":"nouveau"}><i className="tag-full">{film.tag}</i><i className="tag-short">{film.tag==="Première"?"Prem.":"Nouv."}</i></span>}
              </button>)}
            </td>)}
          </tr>
        })}</tbody>
      </table>
    </div>}
    <section className="week-prices" aria-label="Tarifs cinéma">
      <h2><Ticket/>Tarifs</h2>
      {rates.map((rate,i)=><div key={rate}><span>{rate}{i===1?" (3 à 11 ans)":""}</span><strong>{format(price[i])}</strong></div>)}
    </section>
  </section>
}

export function FilmDetails({film,index,select,expired,book,city}:{city:City,film:Film,index:number,select:(i:number)=>void,expired:Props["expired"],book:()=>void}){
  const show=film.shows[index];
  return <>
    <div className="film-intro">
      <img src={posterFor(film)} alt={""}/>
      <div>
        {film.tag&&<span className="feature-tag">{film.tag}</span>}
        <h2 id="dialog-title">{film.title}</h2>
        <p>{film.genre}</p>
        <div className="film-length">{film.duration&&<><Clock3/>{film.duration} · </>}{[...new Set(film.shows.map(s=>s.version))].join(" / ")}</div>
      </div>
    </div>
    {(film.summary??details[film.id]?.summary)&&<><h3>Synopsis</h3><p className="synopsis">{film.summary??details[film.id]?.summary}</p></>}
    <h3 className="session-heading">Choisir une séance <span><MapPin/>{venues[city].city}</span></h3>
    <div className="times options">{film.shows.map((s,i)=><button key={i} aria-pressed={index===i} disabled={expired(s)} onClick={()=>select(i)}>{weekday(showDate(s)).slice(0,3)}. {s.day} · {s.time.replace(":","h")} <small>{s.version}</small></button>)}</div>
    <p className="feature-price">{show.version==="VF"?"Version française":show.version==="VF 3D"?"Version française en 3D":show.version==="Spectacle"?"Spectacle":"Version originale sous-titrée en français"} · {film.tag==="Première"?"Première "+format(price[3]):"Standard "+format(price[0])}</p>
    <button className="primary full" disabled={expired(show)} onClick={book}><Ticket/>{expired(show)?"Séance terminée":"Acheter mon ticket"}</button>
  </>
}
