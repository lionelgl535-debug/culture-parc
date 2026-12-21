export const photoLimit=12500;
export type Profile={photo?:string|null,lastName:string,firstName:string,country:string,city:string,phone:string,subscribed:boolean};
export const fullName=(p:Profile)=>p.firstName+" "+p.lastName;
export type Membership={profile:Profile|null,visits:string[],purchases:number,rewards:number,pending:boolean};
export function progress(m:Membership){
  return Math.max(0,m.visits.length-m.rewards*6);
}
export function hasReward(m:Membership,session:string){
  return !!m.profile&&!m.pending&&progress(m)>=5&&!m.visits.includes(session);
}
