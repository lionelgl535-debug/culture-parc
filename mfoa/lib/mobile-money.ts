export const operators = {
  mtn: {label:"MTN MoMo",prefixes:["06"]},
  airtel: {label:"Airtel Money",prefixes:["05","04"]},
} as const;

export type Operator=keyof typeof operators;
export const operatorIds=Object.keys(operators) as Operator[];

// Un numéro congolais conserve son zéro initial après l’indicatif international.
export function mobileNumber(value:unknown){
  const compact=typeof value==="string"?value.replace(/[\s.()\-]/g,""):"";
  const local=compact.replace(/^(?:\+242|00242|242)/,"");
  const prefix=local.slice(0,2);
  const digits=/^\d*$/.test(local);
  const network=digits&&local.length<=9
    ?operatorIds.find(id=>operators[id].prefixes.some(p=>p===prefix))
    :undefined;
  const complete=Boolean(network&&local.length===9);
  const inProgress=["+242","00242","242"].some(code=>code.startsWith(compact));
  const invalid=!inProgress&&(!digits||local.length>9||(local.length>=2&&!network));
  return {
    network,
    invalid,
    msisdn:complete?"242"+local:null,
    formatted:complete?"+242 "+prefix+" "+local.slice(2,5)+" "+local.slice(5,7)+" "+local.slice(7):"",
  };
}
