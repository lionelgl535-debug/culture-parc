import {useState} from "react";
import {Check} from "lucide-react";
import {mobileNumber, operators, operatorIds, type Operator} from "@/lib/mobile-money";

function WalletIcon({network}:{network:Operator}){
  // Les deux emblèmes sont issus de la même planche fournie par le cinéma.
  return <svg className="wallet-icon" viewBox={network==="mtn"?"68 54 66 66":"536 54 66 66"} aria-hidden="true">
    <image href="/operateurs.png" width="982" height="164"/>
  </svg>
}

type FieldProps={value:string,change:(value:string)=>void,demo:boolean};
export function MobileMoney({value,change,demo}:FieldProps){
  const [touched,setTouched]=useState(false);
  const {network,msisdn,invalid}=mobileNumber(value);
  const error=invalid||(touched&&!msisdn);
  return <section className="mobile-money">
    <label htmlFor="wallet-phone">Numéro Mobile Money</label>
    <div className="wallet-input" data-error={error}>
      <input type="tel" inputMode="tel" id="wallet-phone" required autoComplete={demo?"off":"tel"}
        value={value} onChange={e=>change(e.currentTarget.value)} onBlur={()=>setTouched(true)}
        placeholder="06 123 45 67" aria-describedby="wallet-hint" aria-invalid={error}/>
      {msisdn&&<Check aria-hidden="true"/>}
    </div>
    <p className="wallet-hint" id="wallet-hint" aria-live="polite">
      {error?"Entrez 9 chiffres commençant par 06, 05 ou 04, avec ou sans +242.":demo?"Mode démo · Utilisez un numéro fictif à 9 chiffres.":"9 chiffres, avec ou sans l’indicatif +242."}
    </p>
    <div className="networks" aria-label="Opérateur détecté automatiquement" role="group">
      {operatorIds.map(id=><label key={id} htmlFor="wallet-phone" className="network-card" data-selected={network===id}>
        <WalletIcon network={id}/>
        <span><strong>{operators[id].label}</strong><small>Numéros {operators[id].prefixes.join(" / ")}</small></span>
        <span className="network-tick" aria-hidden="true">{network===id&&<Check/>}</span>
      </label>)}
    </div>
    <span role="status" className="sr-only">{network?operators[network].label+" sélectionné automatiquement":"Aucun opérateur sélectionné"}</span>
  </section>
}

export function PaymentWallet({value}:{value:string}){
  const {network,formatted}=mobileNumber(value);
  if(!network||!formatted)return null;
  return <div className="payment">
    <span><WalletIcon network={network}/>{operators[network].label}</span>
    <strong>{formatted}</strong>
  </div>
}
