"use client";
import {useEffect,useRef,useState} from "react";
import {Banknote,ChevronDown,ChevronLeft,ChevronRight,Clapperboard,RefreshCw,ReceiptText,Search,Ticket as TicketIcon,X} from "lucide-react";
import {format,longDate,posterFor,price,rates,showDate,venues,type Ticket} from "@/lib/programme";

type Sale=Omit<Ticket,"booking">&{booking:Omit<Ticket["booking"],"buyerData">};
type Report={simulation:boolean,stats:{count:number,total:number,tickets:number,fees:number},page:number,pageSize:number,rows:Sale[]};

const dateTime=new Intl.DateTimeFormat("fr-FR",{timeZone:"Africa/Brazzaville",dateStyle:"short",timeStyle:"short"});
const initial={city:"",simulation:false,search:"",from:"",to:"",page:1};
const picture=(s:Sale)=>posterFor({id:s.booking.poster,poster:s.booking.posterUrl});
const shortDate=(s:Sale)=>showDate(s.booking.show).split("-").reverse().join("/");
function Status({sale}:{sale:Sale}){
  return <span className={"order-status state-"+sale.status}>{sale.status==="paid"?"Payé":"Simulation"}</span>
}
function SaleDetail({sale,close}:{sale:Sale,close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[]);
  const b=sale.booking,venue=venues[b.city??"bz"];
  const received=sale.status==="paid"&&sale.mode==="live";
  return <dialog ref={dialog} aria-labelledby="detail-heading" className="sale-detail" onCancel={close} onClick={e=>{if(e.target===dialog.current)close()}}>
    <div className="inner">
      <button className="iconbtn close" aria-label="Fermer" onClick={close}><X/></button>
      <h2 id="detail-heading">{received?"Détail de la vente":"Détail de la simulation"}</h2>
      <div className="summary">
        <img src={picture(sale)} alt=""/>
        <div><strong>{b.title}</strong><p>{longDate(showDate(b.show))} à {b.show.time.replace(":","h")} · {b.show.version}</p><small>{venue.name} · {venue.city}</small></div>
      </div>
      <dl>
        <div><dt>Statut</dt><dd><Status sale={sale}/></dd></div>
        <div><dt>{received?"Date de vente":"Date du test"}</dt><dd>{dateTime.format(sale.created)}</dd></div>
        <div><dt>Paiement</dt><dd>{b.operator||"Mobile Money"}</dd></div>
        <div><dt>Référence</dt><dd className="ref">{sale.id}</dd></div>
      </dl>
      <h3>{b.count} billet{b.count>1?"s":""}</h3>
      <dl>
        {b.qty.map((n,i)=>n>0&&<div key={i}><dt>{n} × {rates[i]}</dt><dd>{format(n*(b.unitPrices?.[i]??price[i]))}</dd></div>)}
        <div><dt>Frais</dt><dd>{format(b.charges?.fees??0)}</dd></div>
        <div className="money"><dt>{received?"Total encaissé":"Total simulé"}</dt><dd>{format(sale.total)}</dd></div>
      </dl>
      {!received&&<p className="muted">Aucun débit. Cette simulation est exclue des ventes.</p>}
    </div>
  </dialog>
}

export default function Sales(){
  const [filter,setFilter]=useState(initial),[report,setReport]=useState<Report|null>(null);
  const [selected,setSelected]=useState<Sale|null>(null),[error,setError]=useState(""),[refresh,reload]=useState(0);
  const [loading,setLoading]=useState(true);
  const update=(change:Partial<typeof initial>)=>setFilter(old=>({...old,page:1,...change}));
  useEffect(()=>{
    const controller=new AbortController();
    setError("");setLoading(true);
    if(filter.from&&filter.to&&filter.from>filter.to){
      setError("La date de fin doit suivre la date de début.");setLoading(false);setReport(null);return;
    }
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch("/connexion/api/ventes",{method:"POST",headers:{"Content-Type":"application/json","X-Cinema-Admin":"1"},body:JSON.stringify(filter),signal:controller.signal,cache:"no-store"});
        if(!r.ok)throw Error();
        const data=await r.json() as Report;
        if(!controller.signal.aborted)setReport(data);
      }catch{if(!controller.signal.aborted){setReport(null);setError("Impossible de charger les ventes. Vérifiez votre connexion puis réessayez.")}}
      finally{if(!controller.signal.aborted)setLoading(false)}
    },filter.search?250:0);
    return ()=>{controller.abort();clearTimeout(timer)};
  },[filter,refresh]);
  const simulation=filter.simulation;
  const stats=report?.simulation===simulation?report.stats:undefined;
  function changeView(next:boolean){
    setReport(null);setLoading(true);setFilter({...initial,simulation:next});
  }
  const filtered=!!(filter.search||filter.city||filter.from||filter.to);
  return <main className="wrap dash-main sales">
    <div className="dash-title"><div><h1>{simulation?"Simulations":"Ventes"}</h1><p>{simulation?"Ces essais ne donnent lieu à aucun encaissement.":"Seuls les billets dont le paiement est confirmé sont comptabilisés."}</p></div>
      <button className="outline" onClick={()=>reload(n=>n+1)} disabled={loading}><RefreshCw/>Actualiser</button>
    </div>
    <div className="metrics" aria-live="polite">
      <section><div><Banknote/>{simulation?"Total simulé":"Total encaissé"}</div><strong>{stats?format(stats.total):"—"}</strong><small>Frais inclus</small></section>
      <section><div><TicketIcon/>{simulation?"Billets simulés":"Billets vendus"}</div><strong>{stats?.tickets??"—"}</strong><small>{stats?format(stats.total-stats.fees)+" hors frais":"Hors frais"}</small></section>
      <section><div><ReceiptText/>{simulation?"Frais simulés":"Frais"}</div><strong>{stats?format(stats.fees):"—"}</strong><small>{simulation?"Sur les simulations":"Sur les billets vendus"}</small></section>
    </div>
    <section className="planner">
      <div className="filters">
        <label className="dash-search"><Search/><input aria-label="Film ou référence" placeholder="Film ou référence" type="search" maxLength={120} value={filter.search} onChange={e=>update({search:e.target.value})}/></label>
        <label><select aria-label="Ville" value={filter.city} onChange={e=>update({city:e.target.value})}><option value="">Toutes les villes</option><option value="bz">Brazzaville</option><option value="pn">Pointe-Noire</option></select><ChevronDown/></label>
        <label>Du<input type="date" aria-label="Date de début" value={filter.from} onChange={e=>update({from:e.target.value})}/></label>
        <label>Au<input type="date" aria-label="Date de fin" value={filter.to} onChange={e=>update({to:e.target.value})}/></label>
        {filtered&&<button className="clear" onClick={()=>setFilter({...initial,simulation})}>Réinitialiser</button>}
      </div>
      {error?<div role="alert" className="empty"><p>{error}</p><button className="outline" onClick={()=>reload(n=>n+1)}>Réessayer</button></div>:
        !report?<p className="empty">Chargement…</p>:
        !report.rows.length?<div className="empty"><Clapperboard/><p>{filtered?"Aucun résultat pour ces critères.":simulation?"Aucune simulation enregistrée.":"Aucun billet vendu pour le moment."}</p>{filtered&&<button className="outline" onClick={()=>setFilter({...initial,simulation})}>Réinitialiser les filtres</button>}</div>:
        <div className="sales-list" aria-busy={loading}>
          <div className="sales-columns"><span>Film et séance</span><span>{simulation?"Date du test":"Date de vente"}</span><span>Ville</span><span>Billets</span><span>Paiement</span><span>Montant</span><span/></div>
          {report.rows.map(s=><button className="sales-columns sale-row" key={s.id} onClick={()=>setSelected(s)}>
            <span className="sale-film"><img src={picture(s)} alt=""/><span><strong>{s.booking.title}</strong><small>{shortDate(s)} · {s.booking.show.time.replace(":","h")} · {s.booking.show.version}</small></span></span>
            <span className="sale-reference">{dateTime.format(s.created)}<small>#{s.id.slice(0,8).toUpperCase()}</small></span>
            <span className="sale-city">{venues[s.booking.city??"bz"].city}</span><span className="quantity">{s.booking.count}</span>
            <span className="payment-method">{s.booking.operator||"Mobile Money"}</span><strong className="sale-total">{format(s.total)}</strong><ChevronRight/>
          </button>)}
          <div className="pagination"><span>{(report.page-1)*report.pageSize+1} – {(report.page-1)*report.pageSize+report.rows.length} sur {report.stats.count}</span>
            <button aria-label="Page précédente" disabled={report.page===1||loading} onClick={()=>update({page:report.page-1})}><ChevronLeft/></button>
            <button aria-label="Page suivante" disabled={report.page*report.pageSize>=report.stats.count||loading} onClick={()=>update({page:report.page+1})}><ChevronRight/></button>
          </div>
        </div>}
    </section>
    <button className="back sales-view" onClick={()=>changeView(!simulation)}>{simulation?"Retour aux ventes":"Voir les simulations"}</button>
    {selected&&<SaleDetail sale={selected} close={()=>setSelected(null)}/>}
  </main>
}
