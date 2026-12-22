"use client";
import {useEffect, useRef, useState, type ReactNode} from "react";
import {CalendarDays, MapPin, Ticket, LayoutGrid, List, X, Clock3, Search, Minus, Plus, Phone, Download, Menu, CalendarRange, Check, RotateCw, ChevronLeft, Clapperboard, FileImage, UserRound, LogOut} from "lucide-react";
import {venues,validCity,type City,type Calendars,availableDays,cinemaDay,shiftDate,weekday,showDate,dayNumber,longDate,rangeText,posterFor,rates,price,notes,format,calculate,categories,seatCount,start,sessionId,type Film,type Mode,type Ticket as Receipt,type Show} from "@/lib/programme";

import SeatPicker from "./SeatPicker";
import Week, {FilmDetails,CityChoice} from "./Week";
import {ProfileForm,Loyalty} from "./CustomerProfile";
import {type Membership,type Profile,fullName,hasReward} from "@/lib/profile";
import CustomerAccess from "./CustomerAccess";
import {currentCustomer,saveCustomer,type Customer} from "@/lib/customer";
import {sealBuyer,purchaseTime} from "@/lib/receipt";
import {mobileNumber} from "@/lib/mobile-money";
import {MobileMoney,PaymentWallet} from "./MobileMoney";
import {Logo,Welcome} from "./Brand";

const showTime=(s:Show)=>s.time.replace(":","h");
const dateTime=(s:Show)=>longDate(showDate(s))+" à "+showTime(s);
const places=(n:number)=>n+" billet"+(n>1?"s":"");
const statusText={demo:"Billet de démonstration",paid:"Paiement confirmé",test:"Billet de test",failed:"Paiement échoué",pending:"En attente de paiement"};
type Panel="espace"|"profil"|"unsubscribe"|"compte"|"fiche"|"tarifs"|"infos"|"choix"|"places"|"coordonnees"|"paiement"|"billets"|"recu"|"affiche";
function Modal({children,close,big=false}:{children:ReactNode,close:()=>void,big?:boolean}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current!;
    el.showModal();
    const old=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{el.close();document.body.style.overflow=old};
  },[]);
  return <dialog ref={ref} className={big?"large":""} onCancel={e=>{e.preventDefault();close()}} aria-labelledby="dialog-title" onClick={e=>{if(e.target===ref.current) close()}}>
    <div className="inner"><button className="close iconbtn" aria-label="Fermer" onClick={close}><X/></button>{children}</div>
  </dialog>
}
function deviceKey(customer:Customer|null){
  if(customer){
    if(currentCustomer()?.key!==customer.key)throw Error("Session expirée. Veuillez vous reconnecter.");
    return customer.key;
  }
  let key=localStorage.getItem("mfoa-key");
  if(!key){key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");localStorage.setItem("mfoa-key",key)}
  return key;
}
class SeatConflict extends Error {}
async function request(key:string,query="",body?:unknown){
  const res=await fetch("/api/billets"+query,{cache:"no-store",method:body?"POST":"GET",headers:{"Content-Type":"application/json","X-Cinema-Key":key},body:body?JSON.stringify(body):undefined});
  const data=await res.json().catch(()=>null) as {existingProfile?:boolean,mode:Mode,member:Membership,ticket:Receipt,tickets:Receipt[],more:boolean,url?:string,code?:string,error?:string}|null;
  if(data?.code==="SEAT_TAKEN")throw new SeatConflict(data.error);
  if(!res.ok||!data) throw new Error(data?.error||"La billetterie est temporairement indisponible.");
  return data;
}
const pendingReceipt="mfoa-receipt-return";
function ReceiptDownload({ticket,customer,automatic}:{ticket:Receipt,customer:Customer|null,automatic:boolean}){
  const [file,setFile]=useState<{url:string,name:string,qr:string}>();
  const [error,setError]=useState(false),[retry,setRetry]=useState(0);
  const link=useRef<HTMLAnchorElement>(null);
  const triggered=useRef(false);
  useEffect(()=>{
    let disposed=false,url="";
    async function prepare(){
      try{
        const {createReceiptFile}=await import("./ticket-pdf");
        if(disposed)return;
        const pdf=await createReceiptFile(ticket,deviceKey(customer));
        if(disposed)return;
        url=URL.createObjectURL(pdf.blob);
        setFile({url,name:pdf.name,qr:pdf.qr});
      }catch{if(!disposed)setError(true)}
    }
    void prepare();
    return ()=>{disposed=true;if(url)URL.revokeObjectURL(url)};
  },[ticket,customer,retry]);
  useEffect(()=>{
    if(!file||triggered.current||!link.current)return;
    let returning=false;
    try{
      returning=sessionStorage.getItem(pendingReceipt)===ticket.id;
      if(returning)sessionStorage.removeItem(pendingReceipt);
    }catch{}
    if(automatic||returning){
      triggered.current=true;
      link.current.click();
    }
  },[file,automatic,ticket.id]);
  return <>
    {file&&<div className="cinema-stub">
      <div>
        <small>Culture Parc · {venues[ticket.booking.city??"bz"].city}</small>
        <strong>{ticket.booking.title}</strong>
        <span>{dateTime(ticket.booking.show)} · {ticket.booking.show.version}</span>
        {!!ticket.booking.seats?.length&&<b>Fauteuils · {ticket.booking.seats.join(", ")}</b>}
        <strong>{format(ticket.total)}</strong>
      </div>
      <div><img src={file.qr} alt="QR code du reçu"/><small>{ticket.status==="paid"?"Payé":"Simulation"}</small></div>
    </div>}
    {file?<a ref={link} className="primary full" href={file.url} download={file.name}><Download/>Télécharger mon reçu PDF</a>
      :error?<><p className="notice" role="alert">Le reçu n’a pas pu être préparé. Votre achat est enregistré.</p>
        <button className="primary full" onClick={()=>{setError(false);setRetry(n=>n+1)}}><RotateCw/>Réessayer</button></>
      :<button className="primary full" disabled>Préparation du PDF…</button>}
    <p className="muted receipt-hint">{customer?"Votre reçu reste disponible dans « Mes billets ».":"Sans compte, retrouvez votre reçu dans « Mes billets » sur ce navigateur."}</p>
  </>;
}

function Summary({film,show,city}:{film:Pick<Film,"id"|"title"|"poster">,show:Show,city:City}){
  return <div className="summary">
    <img alt="" src={posterFor(film)}/>
    <div><strong>{film.title}</strong>
      <p>{dateTime(show)+" · "+show.version}</p>
      <small>{venues[city].name+" · "+venues[city].city}</small>
    </div>
  </div>
}
function useCinemaDay(initialDay:string){
  const [today,setToday]=useState(initialDay);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    function sync(){
      clearTimeout(timer);
      const now=Date.now(),date=cinemaDay(now);
      setToday(date);
      const midnight=Date.parse(shiftDate(date,1)+"T00:00:00+01:00");
      timer=setTimeout(sync,midnight-now);
    }
    sync();
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("pageshow",sync);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",sync);
      window.removeEventListener("pageshow",sync);
    };
  },[]);
  return today;
}

export default function Cinema({programmeActive=false,calendars,initialDay}:{programmeActive?:boolean,calendars:Calendars,initialDay:string}){
  const [city,setCity]=useState<City>("bz");
  const venue=venues[city];
  const calendar=calendars[city];
  const today=useCinemaDay(initialDay);
  const days=availableDays(calendar,today);
  const ended=calendar.to<today;
  const films=calendar.films.filter(f=>f.shows.length);
  const phoneLink="tel:+242"+venue.phone.replaceAll(" ","");
  function changeCity(next:City){
    setCity(next);
    setDay("");
    setTerm("");
    setMenu(false);
    try{localStorage.setItem("mfoa-city",next)}catch{}
  }
  useEffect(()=>{
    try{
      const saved=new URLSearchParams(location.search).get("ville")??localStorage.getItem("mfoa-city");
      if(validCity(saved))setCity(saved);
    }catch{}
  },[]);
  const [chosenDate,setDay]=useState(""),[list,setList]=useState(false),[search,setSearch]=useState(false),[term,setTerm]=useState("");
  const [panel,setPanel]=useState<Panel|null>(null),[menu,setMenu]=useState(false);
  const [film,setFilm]=useState<Film>(films[0]??{id:"",title:"",genre:"",duration:"",tag:"",shows:[]}),[index,setIndex]=useState(0),[qty,setQty]=useState<number[]>([]);
  const [mode,setMode]=useState<Mode>("demo"),[busy,setBusy]=useState(false),[err,setErr]=useState("");
  const [tickets,setTickets]=useState<Receipt[]>([]),[receipt,setReceipt]=useState<Receipt|null>(null);
  const [phone,setPhone]=useState(""),[buyerName,setBuyerName]=useState("");
  const [customer,setCustomer]=useState<Customer|null>(null),[more,setMore]=useState(false);
  const [member,setMember]=useState<Membership|null>(null);
  const [unsubscribe,setUnsubscribe]=useState("");
  const [registration,setRegistration]=useState<Profile>();
  const [welcome,setWelcome]=useState("");
  const profile=member?.profile;
  const [resume,setResume]=useState(false);
  const generation=useRef(0);
  const wallet=mobileNumber(phone);
  const purchaseId=useRef("");
  const [automaticReceipt,setAutomaticReceipt]=useState(false);
  const reward=member&&film.shows[index]&&hasReward(member,sessionId(city,film.id,film.shows[index]));
  const quote=calculate({city,film:film.id,show:index,qty},films,!!reward);
  const [seats,setSeats]=useState<string[]>([]);
  const total=seatCount(qty);
  const selected=film.shows[index];
  const expired=(s:Show)=>mode==="live"&&start(s)<=Date.now();
  const day=days.includes(chosenDate)?chosenDate:"";
  const filtered=(f:Film)=>f.shows.filter(s=>day?showDate(s)===day:showDate(s)>=today);
  const plain=(str:string)=>str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const visible=films.filter(f=>(ended||filtered(f).length)&&plain(f.title).includes(plain(term.trim())));
  const open=(p:Panel|null)=>{if(!busy){setWelcome("");if(!p){setPhone("");setBuyerName("")}setPanel(p);setMenu(false);setErr("")}};
  const failure=(e:unknown)=>setErr(e instanceof Error?e.message:"Connexion impossible. Veuillez réessayer.");
  function choose(f:Film,s?:Show){
    setPhone(profile?.country==="CG"?mobileNumber(profile.phone).formatted:"");setBuyerName(profile?fullName(profile):"");
    setSeats([]);setFilm(f);
    const options=filtered(f);
    setIndex(f.shows.indexOf(s||options.find(x=>!expired(x))||options[0]||f.shows[0]));
    setQty(price.map((_,i)=>i===categories(f)[0]?1:0));
    open("fiche");
  }
  function signIn(fromCheckout=false){
    setResume(fromCheckout);open("compte");
  }
  function logout(){
    generation.current++;setSeats([]);setRegistration(undefined);setWelcome("");
    setMember(null);setResume(false);saveCustomer(null);setCustomer(null);setTickets([]);setReceipt(null);setMore(false);
    setBusy(false);setPanel(null);setPhone("");setBuyerName("");setErr("");setMenu(false);
    purchaseId.current="";
  }
  useEffect(()=>{
    if(!customer)return;
    const timeout=setTimeout(logout,Math.max(0,customer.expires-Date.now()));
    const check=()=>{if(currentCustomer()?.key!==customer.key)logout()};
    const otherTab=(event:StorageEvent)=>{if(event.key==="mfoa-logout")logout()};
    window.addEventListener("pageshow",check);
    window.addEventListener("storage",otherTab);
    return ()=>{clearTimeout(timeout);window.removeEventListener("pageshow",check);window.removeEventListener("storage",otherTab)};
  },[customer]);
  async function loadMember(c:Customer,action:"restore"|"checkout"|"history"|"refresh"|"edit",save?:Profile,createOnly=false){
    const attempt=generation.current;
    if(action!=="refresh")setBusy(true);
    if(action==="edit")setWelcome("");
    setErr("");
    try{
      const data=await request(deviceKey(c),"?profile=1",save?{email:c.email,profile:save,createOnly}:undefined);
      if(attempt!==generation.current)return;
      const info=data.member.profile;
      setMember(data.member);setMode(data.mode);
      if(action==="refresh")return;
      if(action==="edit"){setWelcome("Profil enregistré.");return}
      if(!info){setResume(action==="checkout");setPanel("profil");return}
      if(createOnly){
        setRegistration(undefined);
        setWelcome(data.existingProfile?"Vous avez déjà un compte. Vos informations ont été conservées.":"Votre compte a été créé. Bienvenue, "+info.firstName+" !");
      }
      if(action==="checkout"){
        setBuyerName(fullName(info));
        if(info.country==="CG"&&mobileNumber(info.phone).msisdn)setPhone(mobileNumber(info.phone).formatted);
        setResume(false);setPanel("choix");
      }else if(action==="history")await loadTickets(undefined,c,false,true);
    }catch(e){
      if(attempt===generation.current&&action!=="refresh"){
        failure(e);if(action!=="edit"){setPanel("profil");setResume(action==="checkout")}
      }
    }finally{if(action!=="refresh"&&attempt===generation.current)setBusy(false)}
  }
  async function loadTickets(id?:string,owner=customer,append=false,account=false){
    const attempt=++generation.current;
    setMenu(false);setErr("");setBusy(true);setPanel(account?"espace":"billets");
    if(!append){setTickets([]);setMore(false)}
    try{
      const result=await request(deviceKey(owner),id?"?id="+encodeURIComponent(id):append?"?offset="+tickets.length:"");
      if(attempt!==generation.current)return;
      setMode(result.mode);
      if(owner)void loadMember(owner,"refresh");
      if(id){setAutomaticReceipt(false);setReceipt(result.ticket);setPanel("recu")}
      else{
        setMore(result.more);
        setTickets(append?[...tickets,...result.tickets]:result.tickets);
      }
    }catch(e){if(attempt===generation.current)failure(e)}finally{if(attempt===generation.current)setBusy(false)}
  }
  useEffect(()=>{
    const saved=currentCustomer();
    setCustomer(saved);
    const id=new URLSearchParams(location.search).get("billet");
    const unsubscribeKey=new URLSearchParams(location.hash.slice(1)).get("desabonnement");
    if(unsubscribeKey&&/^[a-f0-9]{64}$/.test(unsubscribeKey)){
      history.replaceState(null,"",location.pathname);setUnsubscribe(unsubscribeKey);setPanel("unsubscribe");
      if(saved)void loadMember(saved,"refresh");
      return;
    }
    if(saved&&!id){void loadMember(saved,"restore");return}
    if(id){history.replaceState(null,"",location.pathname);void loadTickets(id,saved)}
    else fetch("/api/billets",{cache:"no-store"}).then(r=>r.json() as Promise<{mode:Mode}>).then(data=>setMode(data.mode||"demo")).catch(()=>{});
  },[]);
  async function checkout(){
    if(busy||!quote||!wallet.msisdn||(customer&&!profile)) return;
    setBusy(true);setErr("");
    try{
      const key=deviceKey(customer),attempt=generation.current;
      const buyerData=await sealBuyer({name:buyerName.trim().replace(/\s+/g," "),phone:wallet.formatted},key,purchaseId.current);
      const result=await request(key,"",{city,revision:calendar.revision,seats,session:sessionId(city,film.id,selected),buyerData,film:film.id,show:index,qty,mode,id:purchaseId.current,returnOrigin:location.origin,expectedTotal:quote.total,...(mode==="demo"?{network:wallet.network}:{phoneNumber:wallet.msisdn})});
      if(attempt!==generation.current)return;
      if(result.url){
        try{sessionStorage.setItem(pendingReceipt,purchaseId.current)}catch{}
        window.location.assign(result.url);return;
      }
      if(customer)void loadMember(customer,"refresh");
      setPhone("");setBuyerName("");setAutomaticReceipt(true);setReceipt(result.ticket);setPanel("recu");
    }catch(e){
      if(e instanceof SeatConflict)setPanel("places");
      failure(e);
    }finally{setBusy(false)}
  }
  const change=(i:number,n:number)=>{
    const next=qty.map((q,j)=>j===i?q+n:q);
    next[4]=Math.min(next[4],seatCount(next));
    setSeats(old=>old.slice(0,seatCount(next)));
    setQty(next);
  };
  const accountButton=<button className={"account-link"+(customer?" connected":"")} aria-label={customer?"Mon compte":"Se connecter"} onClick={()=>{
    setWelcome("");
    if(customer)void loadTickets(undefined,customer,false,true);else signIn();
  }}>{customer&&profile?.photo?<img className="nav-avatar" src={profile.photo} alt=""/>:<UserRound/>}<span>{customer?"Mon compte":"Se connecter"}</span></button>;
  const nav=<>
    <a href="/" className={!programmeActive?"active":""} aria-current={!programmeActive?"page":undefined} onClick={()=>setMenu(false)}>Accueil</a>
    <a href="/programme" className={programmeActive?"active":""} aria-current={programmeActive?"page":undefined} onClick={()=>setMenu(false)}>Programme</a>
    <button onClick={()=>open("infos")}>Infos</button>
  </>;
  return <>
    <header id="accueil"><div className="wrap top">
      <Logo/><nav>{nav}</nav>
      <div className="actions">{programmeActive?<a className="location" href={phoneLink}><Phone/>{venue.phone}</a>:<div className="header-city"><CityChoice city={city} changeCity={changeCity}/></div>}
        {accountButton}
        <button className="primary wallet" onClick={()=>loadTickets()}><Ticket/>Mes billets</button>
        <button className="mobile iconbtn" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
      </div>
    </div>{menu&&<div className="dropdown">{nav}{accountButton}{!programmeActive&&<CityChoice city={city} changeCity={changeCity}/>}</div>}</header>
    <main>
      {programmeActive?<Week today={today} calendar={calendar} showFilm={choose} expired={expired} city={city} changeCity={changeCity}/>:<>
      <Welcome/>
      <section className="wrap schedule" id="programme">
        <div className="heading">
          <h1>À l’affiche</h1>
          <a className="range" href="/programme"><CalendarDays/>{rangeText(calendar)}</a>
        </div>
        <div className="tools">
          {ended?<p className="schedule-ended" role="status">Programme terminé</p>:<div className="dates" aria-label="Filtrer par jour">
            <button aria-pressed={!day} onClick={()=>setDay("")} aria-label="Toute la semaine"><span className="wide-label">Toute la semaine</span><span className="short-label">Tous</span></button>
            {days.map(d=><button key={d} aria-pressed={day===d} onClick={e=>{setDay(d);e.currentTarget.scrollIntoView({block:"nearest",inline:"nearest"})}}><span>{weekday(d).slice(0,3)}.</span> <b>{dayNumber(d)}</b></button>)}
          </div>}
          <div className="views"><button className="iconbtn searchbtn" aria-expanded={search} aria-label="Rechercher un film" onClick={()=>{setSearch(!search);setTerm("")}}>{search?<X/>:<Search/>}</button>
            <div className="toggle"><button aria-label="Vue grille" aria-pressed={!list} onClick={()=>setList(false)}><LayoutGrid/></button><button aria-label="Vue liste" aria-pressed={list} onClick={()=>setList(true)}><List/></button></div>
          </div>
        </div>
        {search&&<div className="search"><Search/><input autoFocus type="search" value={term} onChange={e=>setTerm(e.target.value)} aria-label="Titre du film" placeholder="Rechercher un film…" onKeyDown={e=>{if(e.key==="Escape"){setSearch(false);setTerm("")}}}/></div>}
        <div className={"films "+(list?"list":"")}>
          {visible.map((f,i)=><article key={f.id}>
            <button className="poster" onClick={()=>choose(f)} aria-label={"Fiche du film "+f.title}>
              <img src={posterFor(f)} loading={i<4?"eager":"lazy"} alt={f.title}/>
              {f.tag&&<span className={f.tag==="Première"?"badge":"badge new"}>{f.tag}</span>}
            </button>
            <div className="detail">
              <h2><button onClick={()=>choose(f)}>{f.title}</button></h2>
              <p className="meta">{f.duration&&<><Clock3/>{f.duration}<b>·</b></>}{f.genre}</p>
              {!ended&&(day||list)?<div className="times">{filtered(f).map(s=><button key={s.day+s.time} disabled={expired(s)} onClick={()=>choose(f,s)}>{!day&&weekday(showDate(s)).slice(0,3)+". "+s.day+" · "}{showTime(s)} <small>{s.version}</small></button>)}</div>:
              <button className="book" onClick={()=>choose(f)}>{ended?<><Clapperboard/>Voir la fiche</>:<><Ticket/>Voir les séances</>}</button>}
            </div>
          </article>)}
        </div>
        {!films.length?<div className="empty"><Clapperboard/><p>Le prochain programme de {venue.city} sera bientôt disponible.</p></div>:!visible.length&&<div className="empty"><Clapperboard/><p>Aucun film ne correspond à cette recherche.</p><button className="outline" onClick={()=>{setTerm("");setDay("")}}>Voir tous les films</button></div>}
      </section>
      </>}
    </main>
    <footer><div className="wrap"><span>{venue.name} · {venue.city}</span><a href="/programme"><CalendarDays/>Programme de la semaine</a><a href={phoneLink}><Phone/>{venue.phone}</a></div></footer>
    {panel&&<Modal key={panel} close={()=>{if(panel==="profil"&&!profile&&!busy)logout();else open(null)}} big={panel==="affiche"}>
      {panel==="tarifs"&&<><h2 id="dialog-title">Tarifs cinéma</h2>{rates.map((r,i)=><div className="row" key={r}><span>{r}<small>{notes[i]}</small></span><strong>{format(price[i])}</strong></div>)}<p className="muted">Le tarif Première s’applique à toutes les places des séances signalées « Première ».</p></>}
      {panel==="infos"&&<><h2 id="dialog-title">Infos pratiques</h2><div className="info"><MapPin/><div><strong>{venue.name}</strong><p>{venue.city}, République du Congo</p></div></div>
        <a className="info" href={phoneLink}><Phone/><div><strong>{venue.phone}</strong><p>Appeler le cinéma de {venue.city}</p></div></a>
        <div className="info"><CalendarRange/><div><strong>{rangeText(calendar)}</strong><p>Horaires de {venue.city} (UTC+1). VF indique une version française et VOSTFR une version originale sous-titrée en français.</p></div></div>
        <button className="outline full" onClick={()=>open("tarifs")}><Ticket/>Tarifs</button>
        {calendar.from==="2026-12-22"&&calendar.to==="2026-12-27"&&<button className="back" onClick={()=>open("affiche")}><FileImage/>Voir le programme original</button>}</>}
      {panel==="affiche"&&<><h2 id="dialog-title">Programme de la semaine</h2><a href={"/posters/programme-"+city+".jpg"} target="_blank" rel="noreferrer"><img className="original" src={"/posters/programme-"+city+".jpg"} alt="Programme complet du 22 au 27 décembre. Ouvrir en pleine taille."/></a></>}
      {panel==="fiche"&&<FilmDetails city={city} film={film} index={index} select={i=>{if(index!==i){setSeats([]);setQty(q=>q.map((n,j)=>j===4?0:n))}setIndex(i)}} expired={expired} book={()=>{if(customer&&!profile){setResume(true);open("profil")}else open("choix")}}/>}
      {panel==="profil"&&customer&&<ProfileForm email={customer.email} initial={profile??registration} busy={busy} save={v=>loadMember(customer,resume?"checkout":"history",v,!!registration)}/>}
      {panel==="unsubscribe"&&<><h2 id="dialog-title">Préférences e-mail</h2>
        {unsubscribe?<><p className="muted">Ne plus recevoir les programmes et les relances de Culture Parc ? Vous continuerez à recevoir vos codes de connexion.</p>
          <button disabled={busy} className="primary full" onClick={async()=>{
            setBusy(true);setErr("");
            try{
              const res=await fetch("/api/compte",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"unsubscribe",token:unsubscribe})});
              if(!res.ok)throw Error("Ce lien n’est plus valide. Modifiez vos préférences dans « Mon compte ».");
              setUnsubscribe("");if(customer)void loadMember(customer,"refresh");
            }catch(e){failure(e)}finally{setBusy(false)}
          }}>Me désinscrire</button></>:<p role="status">Vous êtes désinscrit des programmes et des relances.</p>}
      </>}
      {panel==="compte"&&<CustomerAccess busy={busy} setBusy={setBusy} back={resume?()=>open("choix"):undefined} onSuccess={async(c,draft)=>{
        setTickets([]);setReceipt(null);setCustomer(c);
        setMember(null);setRegistration(draft);await loadMember(c,resume?"checkout":"history",draft,!!draft);
      }}/>}
      {panel==="choix"&&<><h2 id="dialog-title">Mes places</h2>{welcome&&<p role="status" className="account-intro">{welcome}</p>}<Summary film={film} show={selected} city={city}/><button className="film-link" onClick={()=>open("fiche")}>Modifier la séance</button>
        {customer?<p className="signed-as"><UserRound/>{customer.email}</p>:<button className="sign-prompt" onClick={()=>signIn(true)}><UserRound/><span><strong>Se connecter</strong> pour garder ce billet dans mon historique</span></button>}
        {categories(film,selected).map(i=><div key={i} className="row"><span>{rates[i]}<small>{format(price[i])}{i===1?" · 3 à 11 ans":i===2?" · Sur justificatif":i===4?" · Facultatives, par paire":""}</small></span>
          <div className="stepper"><button aria-label={"Retirer "+rates[i]} disabled={!qty[i]} onClick={()=>change(i,-1)}><Minus/></button>{qty[i]}<button aria-label={"Ajouter "+rates[i]} disabled={i===4?qty[4]>=total:total>=10} onClick={()=>change(i,1)}><Plus/></button></div>
        </div>)}
        <div className="sum"><span>Hors frais · {places(total)}</span><strong>{format(quote?.booking.charges.subtotal||0)}</strong></div>
        <button className="primary full" disabled={!quote||expired(selected)} onClick={()=>open("places")}>{total>1?"Choisir mes places":"Choisir ma place"}</button>
      </>}
      {panel==="places"&&quote&&<>
        <h2 className="sr-only" id="dialog-title">{total>1?"Choisir mes places":"Choisir ma place"}</h2>
        <SeatPicker film={film.title} city={venue.city} when={dateTime(selected)+" · "+selected.version} amount={format(quote.booking.charges.subtotal)} count={total} seats={seats} setSeats={setSeats} conflict={err}
          query={new URLSearchParams({city,film:film.id,show:String(index),revision:String(calendar.revision)}).toString()}
          session={sessionId(city,film.id,selected)} back={()=>open("choix")} next={()=>open("coordonnees")}/>
      </>}
      {panel==="coordonnees"&&quote&&<>
        <h2 id="dialog-title">Mes coordonnées</h2>
        <Summary film={film} show={selected} city={city}/>
        <button className="film-link" onClick={()=>open("places")}>Modifier les places · {seats.join(", ")}</button>
        <form onSubmit={e=>{
          e.preventDefault();
          if(!quote||expired(selected)||!wallet.msisdn)return;
          purchaseId.current=crypto.randomUUID();
          open("paiement");
        }}>
        <div className="buyer-field">
          <label htmlFor="buyer-name">Nom de l’acheteur {!profile&&<span>(facultatif)</span>}</label>
          <div className="wallet-input"><input id="buyer-name" autoComplete={mode==="demo"?"off":"name"} maxLength={64} placeholder="Prénom et nom" readOnly={!!profile} value={buyerName} onChange={e=>setBuyerName(e.target.value)}/></div>
        </div>
        <MobileMoney value={phone} change={setPhone} demo={mode==="demo"}/>
        {quote?.booking.discount?<div className="line discount"><span>Fidélité · −50 % sur une place</span><strong>−{format(quote.booking.discount)}</strong></div>:null}
        <div className="sum"><span>Hors frais · {places(total)}</span><strong>{format(quote?.booking.charges.subtotal||0)}</strong></div>
        <button type="submit" className="primary full" disabled={!quote||expired(selected)||!wallet.msisdn}>{expired(selected)?"Séance terminée":"Continuer vers le paiement"}</button>
        </form>
      </>}
      {panel==="paiement"&&quote&&<><h2 id="dialog-title">Récapitulatif</h2><Summary film={film} show={selected} city={city}/>
        <div className="recap">
          {buyerName.trim()&&<div className="line buyer-line"><span>Acheteur</span><strong>{buyerName.trim()}</strong></div>}
          <div className="line"><span>Fauteuils</span><strong>{seats.join(", ")}</strong></div>
          <PaymentWallet value={phone}/>
          {qty.map((n,i)=>n>0&&<div key={i} className="line"><span>{n} × {rates[i]}</span><strong>{format(price[i]*n)}</strong></div>)}
          {quote.booking.discount>0&&<div className="line discount"><span>Fidélité · 6ᵉ séance</span><strong>−{format(quote.booking.discount)}</strong></div>}
          {qty.filter(Boolean).length>1&&<div className="line"><span>Sous-total</span><strong>{format(quote.booking.charges.subtotal)}</strong></div>}
          <div className="line"><span>Frais</span><strong>{format(quote.booking.charges.fees)}</strong></div>
          <div className="sum"><span>Total à payer</span><strong>{format(quote.total)}</strong></div>
        </div>
        <p className="muted">{mode==="demo"?"Simulation sans débit ni accès à la salle. ":mode==="sandbox"?"Paiement de test sans accès à la salle. ":""}Toute personne qui scanne le QR code du reçu pourra lire votre {buyerName.trim()?"nom et votre ":""}numéro.</p>
        <button className="primary full" disabled={busy} onClick={checkout}>{busy?"Traitement…":mode==="demo"?"Simuler le paiement":"Payer "+format(quote.total)}</button>
        <button className="back" disabled={busy} onClick={()=>open("coordonnees")}><ChevronLeft/>Modifier ma sélection</button></>}
      {(panel==="billets"||panel==="espace")&&<>
        <h2 id="dialog-title">{panel==="espace"?"Mon compte":"Mes billets"}</h2>
        {panel==="espace"&&customer&&<>
          {profile?<ProfileForm account onEdit={()=>{setWelcome("");setErr("")}} email={customer.email} initial={profile} busy={busy} save={v=>loadMember(customer,"edit",v)}/>:
            !busy&&<button className="outline full" onClick={()=>{setResume(false);open("profil")}}>Compléter mon profil</button>}
          {welcome&&<p role="status" className="saved-profile"><Check/>{welcome}</p>}
          {member?.profile&&<Loyalty member={member} mode={mode}/>}
        </>}
        {!customer&&<button className="sign-prompt" disabled={busy} onClick={()=>signIn()}><UserRound/><span><strong>Se connecter ou créer un compte</strong><br/>Retrouvez vos prochains achats sur tous vos appareils.</span></button>}
        {panel==="espace"?<h3 className="history-title">Historique de mes achats</h3>:!customer&&<h3 className="history-title">Billets invités sur cet appareil</h3>}
        {tickets.map(t=><button disabled={busy} className="row history" key={t.id} onClick={()=>loadTickets(t.id)}>
          <span>{t.booking.title}<small>{venues[t.booking.city??"bz"].city} · {dateTime(t.booking.show)}</small>{t.booking.seats?.length&&<small>Fauteuils · {t.booking.seats.join(", ")}</small>}
            <small>{statusText[t.status]} · {places(t.booking.count)}</small>
            <small>{t.status==="paid"?"Achat":"Création"} le {purchaseTime(t.created)}</small></span><strong>{format(t.total)}</strong>
        </button>)}
        {busy?<p role="status">Chargement…</p>:!tickets.length&&!err?panel==="espace"?<p className="account-empty">Aucun achat pour le moment. <a href="/programme">Choisir un film</a></p>:<div className="empty"><Ticket/><p>{customer?"Vous n’avez pas encore de billet dans votre compte.":"Aucun billet invité sur cet appareil."}</p><a className="primary" href="/programme" onClick={()=>open(null)}>Choisir un film</a></div>:more&&<button className="back" onClick={()=>loadTickets(undefined,customer,true,panel==="espace")}>Afficher la suite</button>}
        {panel==="espace"&&<button className="outline logout-account" disabled={busy} onClick={()=>{logout();try{localStorage.setItem("mfoa-logout",String(Date.now()))}catch{}}}><LogOut/>Se déconnecter</button>}
      </>}
      {panel==="recu"&&receipt&&<>
        {receipt.status==="pending"||receipt.status==="failed"?<>
          <h2 id="dialog-title">{statusText[receipt.status]}</h2>
          <Summary film={{id:receipt.booking.poster,poster:receipt.booking.posterUrl,title:receipt.booking.title}} show={receipt.booking.show} city={receipt.booking.city??"bz"}/>
          <div className="sum"><span>Montant</span><strong>{format(receipt.total)}</strong></div>
          {receipt.status==="pending"&&<button className="primary full" onClick={()=>loadTickets(receipt.id)}><RotateCw/>Vérifier le paiement</button>}
        </>:<div className="receipt-success">
          <div className="receipt-check"><Check aria-hidden="true"/></div>
          <h2 id="dialog-title">{receipt.status==="paid"?"Paiement réussi":"Paiement simulé avec succès"}</h2>

          <ReceiptDownload key={receipt.id} ticket={receipt} customer={customer} automatic={automaticReceipt}/>
        </div>}
        <button className="back" disabled={busy} onClick={()=>loadTickets()}>Tous mes billets</button>
      </>}
      {err&&panel!=="places"&&<p role="alert" className="notice">{err}</p>}
    </Modal>}
  </>
}
