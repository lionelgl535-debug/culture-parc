import {PDFDocument, StandardFonts, rgb} from "pdf-lib";
import QRCode from "qrcode";
import {purchaseTime,readBuyer} from "@/lib/receipt";
import {longDate,showDate,format,price,rates,venues,type Ticket} from "@/lib/programme";

export async function createReceiptFile(ticket:Ticket,device:string){
  if(!["paid","demo","test"].includes(ticket.status))throw Error("Billet indisponible");
  const {booking,id,created,total}=ticket;
  const {show,charges,count,qty}=booking;
  const buyer=booking.buyerData?await readBuyer(booking.buyerData,device,id):undefined;
  const venue=venues[booking.city??"bz"];
  const paid=ticket.mode==="live"&&ticket.status==="paid";
  const doc=await PDFDocument.create();
  doc.setTitle("Reçu · "+booking.title);
  doc.setAuthor(venue.name);
  const regular=await doc.embedFont(StandardFonts.Helvetica);
  const bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const w=480,h=690,left=28,right=w-left;
  const page=doc.addPage([w,h]);
  const ink=rgb(.09,.09,.11),muted=rgb(.32,.33,.37),gold=rgb(1,.70,.14);
  const grey=rgb(.95,.95,.96),white=rgb(1,1,1);
  function box(x:number,top:number,width:number,height:number,color=ink){
    page.drawRectangle({x,y:h-top-height,width,height,color});
  }
  function text(value:string,x:number,top:number,size=11,weight=false,color=ink,alignRight=false,maxWidth=w-left*2){
    const font=weight?bold:regular;
    const str=Array.from(value.replace(/[\u00a0\u202f]/g," ")).map(c=>font.getCharacterSet().includes(c.codePointAt(0)!)?c:"?").join("");
    size=Math.min(size,maxWidth/font.widthOfTextAtSize(str,1));
    page.drawText(str,{x:alignRight?x-font.widthOfTextAtSize(str,size):x,y:h-top,font,size,color});
  }
  const label=(value:string,x:number,y:number)=>text(value,x,y,9,true,muted);
  const amount=(value:number,y:number)=>text(format(value),right-10,y,11,true,ink,true);
  const stamp=purchaseTime(created);
  // The logo file has a square white margin. Fit its printed area to the header.
  try{
    const response=await fetch("/logo.jpg");
    if(!response.ok)throw Error();
    const logo=await doc.embedJpg(await response.arrayBuffer());
    const side=150;
    page.drawImage(logo,{x:right-side*1842/2048,y:h-20-side*(1-621/2048),width:side,height:side});
  }catch{
    text("CULTURE PARC",right,52,15,true,ink,true);
  }
  box(0,0,w,6,gold);
  text("Reçu",left,50,27,true);
  text("N° "+id.toUpperCase(),left,74,9,false,muted);
  box(left,91,w-2*left,1);
  text(paid?"PAIEMENT CONFIRMÉ":"SIMULATION · NON VALABLE À L’ENTRÉE",left,113,10,true);
  text(stamp,right,113,10,false,muted,true);
  box(left,132,w-left*2,108);
  box(left,132,5,108,gold);
  text(booking.title,left+16,162,19,true,white,false,w-left*2-32);
  text(longDate(showDate(show))+"  ·  "+show.time.replace(":","h")+"  ·  "+show.version,left+16,189,13,true,gold);
  text(venue.name+"  ·  "+venue.city,left+16,217,12,false,white);
  text(count+" place"+(count>1?"s":""),right-16,217,12,true,white,true);
  if(booking.seats?.length)text("Fauteuils : "+booking.seats.join(", "),left+10,255,11,true,ink,false,w-2*left-20);
  box(left,262,w-left*2,28,grey);
  label("TARIF",left+10,280);
  text("PRIX UNITAIRE",280,280,9,true,muted,true);
  text("QTÉ",330,280,9,true,muted,true);
  text("MONTANT",right-10,280,9,true,muted,true);
  let row=290;
  qty.forEach((n,i)=>{
    if(!n)return;
    const unit=booking.unitPrices?.[i]??price[i];
    text(rates[i],left+10,row+20);
    text(format(unit),280,row+20,11,false,ink,true);
    text(String(n),330,row+20,11,false,ink,true);
    amount(unit*n,row+20);
    row+=qty.filter(Boolean).length>3?26:32;
    box(left,row,right-left,1,grey);
  });
  if(booking.discount){
    text("Fidélité · 6e séance (–50 % sur une place)",left+10,row+16,10,true);
    text("–"+format(booking.discount),right-10,row+16,11,true,ink,true);
    row+=20;
  }
  const top=row+24;
  label(paid?"RÈGLEMENT":"RÈGLEMENT SIMULÉ",left,top);
  text(booking.operator??"Mobile Money",left,top+23,13,true);
  if(buyer)text(buyer.phone,left,top+43,11);
  if(!paid)text("Aucun débit effectué",left,top+(buyer?65:43),10,false,muted);
  text("Billets",232,top);
  amount(charges?.subtotal??total,top);
  text("Frais",232,top+23);
  amount(charges?.fees??0,top+23);
  const band=top+40;
  box(222,band,right-222,37,gold);
  text("Total payé",232,band+24,13,true);
  text(format(total),right-10,band+24,14,true,ink,true);
  for(let x=left;x<right;x+=8)box(x,527,4,1,muted);
  if(buyer?.name)text("Acheteur : "+buyer.name,left,550,12,true,ink,false,265);
  label("CONTACT CINÉMA",left,571);
  text("+242 "+venue.phone,left,595,17,true);
  text(paid?"Présentez ce reçu à l’entrée de la salle.":"Ce reçu de simulation ne donne pas accès à la salle.",left,622,10);
  text(buyer?"Le QR code contient vos coordonnées et l’heure d’achat.":"Le QR code contient les détails de la commande.",left,642,9,false,muted);
  const details=[
    venue.name+" · "+venue.city,
    paid?"Paiement confirmé":"SIMULATION - Aucun débit",
    buyer?.name&&"Acheteur : "+buyer.name,
    buyer&&"Téléphone : "+buyer.phone,
    booking.operator&&"Opérateur : "+booking.operator,
    "Achat : "+stamp,
    "Film : "+booking.title,
    "Séance : "+showDate(show).split("-").reverse().join("/")+" à "+show.time+" "+show.version,
    "Places : "+count,
    booking.seats?.length&&"Fauteuils : "+booking.seats.join(", "),
    booking.discount&&"Réduction fidélité : "+format(booking.discount),
    "Total payé : "+format(total).replace(/\s/g," "),
    "Réf. : "+id
  ].filter(Boolean).join("\n");
  const qr=await QRCode.toDataURL(details,{errorCorrectionLevel:"M",margin:4,scale:8});
  page.drawImage(await doc.embedPng(qr),{x:right-133,y:h-675,width:140,height:140});
  const bytes=await doc.save();
  return {
    qr,
    blob:new Blob([new Uint8Array(bytes)],{type:"application/pdf"}),
    name:"Recu-Culture-Parc-"+(paid?"":"DEMO-")+id+".pdf"
  };
}
