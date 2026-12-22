import {seatRows,seatNumbers} from "@/lib/programme";
export const pitch=1.09, rise=.32, width=.708, aisle=1.56;
export const half=(seatNumbers.length*width+aisle)/2;
export const places=seatRows.flatMap((row,r)=>seatNumbers.map(n=>({
  id:row+n,r,x:half-(n-.5)*width-(n>seatNumbers.length/2?aisle:0),y:r*rise,z:-r*pitch
})));
export type Place=typeof places[number];
export const zones=[
  {title:"Avant de salle",first:0,last:2},
  {title:"Centre de salle",first:3,last:5},
  {title:"Fond de salle",first:6,last:seatRows.length-1}
];
