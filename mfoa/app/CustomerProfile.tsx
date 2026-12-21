"use client";
import {useEffect,useState} from "react";
import {Check,ChevronDown,Gift,MapPin,Mail} from "lucide-react";
import {ProfilePhoto} from "./ProfilePhoto";
import countries from "@/lib/countries.json";
import {progress,type Membership,type Profile} from "@/lib/profile";
import type {Mode} from "@/lib/programme";

const flag=(iso:string)=>String.fromCodePoint(...Array.from(iso,c=>127397+c.charCodeAt(0)));
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[-’']/g," ");

function CityCredit(){return <small className="source">Villes adaptées de <a target="_blank" rel="noopener" href="https://www.geonames.org/">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small>}

type Registration={changeEmail:(email:string)=>void,error:string,back:()=>void};
export function ProfileForm({email,initial,busy,save,registration,account=false,onEdit}:{account?:boolean,onEdit?:()=>void,email:string,initial?:Profile|null,busy:boolean,save:(p:Profile)=>void,registration?:Registration}){
  const [photo,setPhoto]=useState(initial?.photo);
  const [processing,setProcessing]=useState(false),[expandedContact,setExpandedContact]=useState(false);
  const [country,setCountry]=useState(initial?.country??"CG"),[city,setCity]=useState(initial?.city??"");
  const [cities,setCities]=useState<string[]|null>(null),[expanded,setExpanded]=useState(false);
  const [limit,setLimit]=useState(60),[error,setError]=useState("");
  const location=countries.find(c=>c.iso===country)!;
  const dial=location.dial;
  const [phone,setPhone]=useState(initial?.phone.slice(dial.length)??"");
  useEffect(()=>{
    const ac=new AbortController();
    setCities(null);
    fetch("/villes/"+country+".json",{signal:ac.signal}).then(r=>r.json() as Promise<string[]>).then(list=>{
      if(!ac.signal.aborted)setCities(Array.isArray(list)?list:[]);
    }).catch(()=>{if(!ac.signal.aborted)setCities([])});
    return ()=>ac.abort();
  },[country]);
  const query=norm(city.trim());
  const results=expanded&&cities?(query?cities.filter(c=>norm(c).includes(query)):cities):[];
  function select(value:string){setCity(value);setExpanded(false)}
  return <>
    {!account&&<><h2 id="dialog-title">{registration?"Créer mon compte":initial?"Mon profil":"Compléter mon profil"}</h2>
    <p className="account-intro">{registration?"Un code de confirmation sera envoyé à votre adresse Gmail.":<>Vos reçus porteront ce nom. Vos achats seront associés à <strong>{email}</strong>.</>}</p></>}
    <form className={"profile-form access-form"+(account?" account-editor":"")} onInput={onEdit} onInvalid={()=>setExpandedContact(true)} onSubmit={e=>{
      e.preventDefault();
      if(busy||processing)return;
      const fields=new FormData(e.currentTarget);
      if(registration&&!/^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$/i.test(email.trim()))return setError("Utilisez une adresse Gmail valide.");
      const firstName=String(fields.get("firstName")).trim(),lastName=String(fields.get("lastName")).trim();
      const local=phone.replace(/\D/g,"");
      const invalidPhone=local.length+dial.length<7||local.length<4||local.length+dial.length>16||(country==="CG"&&local.length!==9);
      if(!city.trim()||invalidPhone)setExpandedContact(true);
      if(!firstName||!lastName||!city.trim())return setError("Renseignez votre nom, votre prénom et votre ville.");
      if(invalidPhone)
        return setError(country==="CG"?"Entrez les 9 chiffres de votre numéro, zéro initial inclus.":"Vérifiez votre numéro de téléphone.");
      setError("");save({firstName,lastName,country,city:city.trim(),phone:dial+local,subscribed:fields.has("subscribed"),...(account?{photo}:{})});
    }}>
      <fieldset disabled={busy}>
      {account&&initial&&<ProfilePhoto profile={initial} email={email} photo={photo} change={next=>{setPhoto(next);onEdit?.()}} processing={processing} prepare={setProcessing}/>}
      <div className="names">
        <label>Prénom<input name="firstName" autoComplete="given-name" defaultValue={initial?.firstName} maxLength={60} required/></label>
        <label>Nom<input name="lastName" autoComplete="family-name" defaultValue={initial?.lastName} maxLength={60} required/></label>
      </div>
      {registration&&<><label htmlFor="client-email">Adresse Gmail</label>
        <input id="client-email" type="email" autoComplete="email" placeholder="vous@gmail.com" required maxLength={254}
          value={email} onChange={e=>{registration.changeEmail(e.target.value);setError("")}}/></>}
      {account&&<button className="contact-toggle" type="button" aria-expanded={expandedContact} aria-controls="account-contact" onClick={()=>setExpandedContact(v=>!v)}>
        <span>Coordonnées et abonnement<small>{flag(country)} {city||location.name} · {dial} {phone}</small></span><ChevronDown/>
      </button>}
      <div id="account-contact" hidden={account&&!expandedContact}>
      <label htmlFor="country">Pays</label>
      <select id="country" value={country} autoComplete="country" onChange={e=>{setCountry(e.target.value);select("");setPhone("");setError("")}}>
        {countries.map(c=><option key={c.iso} value={c.iso}>{flag(c.iso)}  {c.name}</option>)}
      </select>
      <label htmlFor="city-name">Ville</label>
      <div className="city-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setExpanded(false)}}>
        <input role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls="city-list" autoComplete="off" id="city-name" required maxLength={60} placeholder="Rechercher ou saisir ma ville" value={city}
          onFocus={()=>{setLimit(60);setExpanded(true)}} onKeyDown={e=>{
            if(e.key==="Escape"&&expanded){e.preventDefault();e.stopPropagation();setExpanded(false)}
            if(e.key==="ArrowDown"){e.preventDefault();setExpanded(true);document.querySelector<HTMLButtonElement>("#city-list button")?.focus()}
            if(e.key==="Enter"&&expanded){e.preventDefault();select(results.length===1?results[0]:city)}
          }} onChange={e=>{setCity(e.target.value);setExpanded(true);setLimit(60)}}/>
        <button className="iconbtn" type="button" aria-label="Afficher les villes" onClick={()=>setExpanded(!expanded)}><ChevronDown/></button>
        {expanded&&<div id="city-list" role="listbox" aria-label="Villes" onScroll={e=>{const el=e.currentTarget;if(el.scrollHeight-el.scrollTop-el.clientHeight<60)setLimit(l=>l+60)}}>
          {cities===null?<p>Chargement…</p>:results.slice(0,limit).map(c=><button type="button" role="option" aria-selected={city===c} key={c}
            onMouseDown={e=>e.preventDefault()} onClick={()=>select(c)} onKeyDown={e=>{
              if(["ArrowUp","ArrowDown"].includes(e.key)){
                e.preventDefault();
                const next=e.key==="ArrowUp"?e.currentTarget.previousElementSibling:e.currentTarget.nextElementSibling;
                if(next instanceof HTMLButtonElement)next.focus();else document.getElementById("city-name")?.focus();
              }
              if(e.key==="Escape"){e.preventDefault();document.getElementById("city-name")?.focus();setExpanded(false)}
            }}><MapPin/>{c}</button>)}
          {city.trim()&&!results.includes(city)&&<button type="button" role="option" aria-selected="false" onMouseDown={e=>e.preventDefault()} onClick={()=>select(city)}>Utiliser « {city} »</button>}
          {!city&&!results.length&&cities!==null&&<p>Saisissez votre localité.</p>}
        </div>}
      </div>
      <label htmlFor="profile-phone">Téléphone</label>
      <div className="dial-field"><span>{flag(country)} {dial}</span>
        <input id="profile-phone" type="tel" inputMode="tel" autoComplete="tel-national" value={phone} placeholder={country==="CG"?"06 123 45 67":"Numéro local"} required maxLength={23}
          onChange={e=>{const v=e.target.value.trimStart().replace(/[^\d+\s.-]/g,"");setPhone(v.startsWith(dial)?v.slice(dial.length).trim():v)}}/>
      </div>
      <label className="subscription"><input type="checkbox" name="subscribed" defaultChecked={initial?.subscribed??false}/><span>Je souhaite recevoir le programme chaque semaine et une relance après 14 jours sans achat. Je peux me désinscrire à tout moment.</span></label>
      {account&&<CityCredit/>}
      </div>
      </fieldset>
      {(error||registration?.error)&&<p role="alert" className="notice">{error||registration?.error}</p>}
      <button className="primary full" disabled={busy||processing}>{busy?"Veuillez patienter…":registration?<><Mail/>Recevoir mon code</>:<><Check/>Enregistrer mon profil</>}</button>
      {registration&&<button type="button" className="back" disabled={busy} onClick={registration.back}>Retour</button>}
      {!account&&<CityCredit/>}
    </form>
  </>
}

export function Loyalty({member,mode}:{member:Membership,mode:Mode}){
  const n=Math.min(5,progress(member));
  return <section className="loyalty">
    <div><strong><Gift/> Fidélité{mode!=="live"?" · Démo":""}</strong><span>{member.purchases} achat{member.purchases!==1?"s":""}</span></div>
    <div className="stamps" aria-label={n+" séances sur 5"}>{[1,2,3,4,5].map(i=><span key={i} data-on={i<=n}>{i<=n?<Check/>:i}</span>)}<b>−50 %</b></div>
    <p>{member.pending?"Réduction réservée à un paiement en cours.":n===5?"Vous avez droit à −50 % sur une place à la prochaine séance différente.":"Après 5 séances différentes, profitez de −50 % sur une place à la 6ᵉ."}</p>
  </section>
}
