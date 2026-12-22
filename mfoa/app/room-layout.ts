import {seatBlocks,seatRows,seatNumbers} from "@/lib/programme";
export const pitch=1.09, rise=.32, width=.708, aisle=1.20;
// Same seat numbers in the map, the 3D model and the checkout.
export const flank=seatBlocks[0];
export const screen={z:7.5,y:4.12,w:13.44,h:6.3};
export const half=seatNumbers.length*width/2+aisle;
export const aisleOffset=half-flank*width-aisle/2;
export const places=seatRows.flatMap((row,r)=>seatNumbers.map(n=>({
  id:row+n,r,x:half-(n-.5)*width-aisle*Number(n>flank)-aisle*Number(n>seatNumbers.length-flank),y:r*rise,z:-r*pitch
})));
export type Place=typeof places[number];
const outerRows=Math.floor(seatRows.length/3);
export const zones=[
  {title:"Avant de salle",first:0,last:outerRows-1},
  {title:"Centre de salle",first:outerRows,last:seatRows.length-outerRows-1},
  {title:"Fond de salle",first:seatRows.length-outerRows,last:seatRows.length-1}
];
