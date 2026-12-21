"use client";
import {useEffect,useState} from "react";
import type {Ticket} from "@/lib/programme";

export type Sale=Omit<Ticket,"booking">&{booking:Omit<Ticket["booking"],"buyerData">};
type Report={simulation:boolean,delayed:boolean,stats:{count:number,total:number,tickets:number,fees:number},page:number,pageSize:number,rows:Sale[]};
type Filters={simulation?:boolean,city?:string,from?:string,to?:string,search?:string,page?:number,overview?:boolean};

export function useSales(filter:Filters){
  const [report,setReport]=useState<Report|null>(null);
  const [loading,setLoading]=useState(true),[error,setError]=useState("");
  const [refresh,reload]=useState(0);
  const invalid=!!(filter.from&&filter.to&&filter.from>filter.to);
  const body=JSON.stringify(filter),debounce=!!filter.search;
  useEffect(()=>{
    if(invalid){
      setError("La date de fin doit suivre la date de début.");setLoading(false);setReport(null);return;
    }
    const controller=new AbortController();
    let running=false,timer:ReturnType<typeof setTimeout>;
    setError("");setLoading(true);
    async function load(){
      clearTimeout(timer);
      if(document.hidden||running||controller.signal.aborted)return;
      running=true;
      try{
        const r=await fetch("/connexion/api/ventes",{method:"POST",headers:{"Content-Type":"application/json","X-Cinema-Admin":"1"},body,signal:controller.signal,cache:"no-store"});
        if(!r.ok)throw Error();
        const data=await r.json() as Report;
        if(!controller.signal.aborted){setReport(data);setError("")}
      }catch{
        if(!controller.signal.aborted){setReport(null);setError("Impossible de charger les ventes. Vérifiez votre connexion puis réessayez.")}
      }finally{
        running=false;
        if(!controller.signal.aborted){
          setLoading(false);
          timer=setTimeout(load,10000);
        }
      }
    }
    timer=setTimeout(load,debounce?250:0);
    document.addEventListener("visibilitychange",load);
    return ()=>{controller.abort();clearTimeout(timer);document.removeEventListener("visibilitychange",load)};
  },[body,refresh,debounce,invalid]);
  return {report,loading,error,refresh:()=>reload(n=>n+1)};
}
