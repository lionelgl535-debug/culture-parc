import * as T from "three";

type Paint=CanvasRenderingContext2D;
export function canvasMap(w:number,h:number,draw:(c:Paint)=>void){
  const c=document.createElement("canvas");c.width=w;c.height=h;
  draw(c.getContext("2d")!);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function pool(c:Paint,x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,"transparent");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function grain(c:Paint,depth:number){
  const {width:w,height:h}=c.canvas;
  const image=c.getImageData(0,0,w,h),pixels=image.data;
  for(let i=0;i<pixels.length;i+=4){
    const delta=(Math.random()-.5)*depth;
    pixels[i]+=delta;pixels[i+1]+=delta;pixels[i+2]+=delta;
  }
  c.putImageData(image,0,0);
}
export function acousticPanel(){
  return canvasMap(256,1024,c=>{
    c.fillStyle="#16161b";c.fillRect(0,0,256,1024);
    pool(c,128,302,450,"#63616880");
    const g=c.createLinearGradient(0,0,256,0);
    for(const [x,v] of [[0,.76],[.018,.28],[.058,.04],[.87,0],[.98,.21],[1,.78]])
      g.addColorStop(x,"rgba(0,0,0,"+v+")");
    c.fillStyle=g;c.fillRect(0,0,256,1024);
    grain(c,10);
  });
}
export function carpetMap(stair:boolean){
  return canvasMap(384,256,c=>{
    c.fillStyle=stair?"#5d5a59":"#413e42";c.fillRect(0,0,384,256);
    const edge=c.createLinearGradient(0,0,384,0);
    edge.addColorStop(0,"#070509cd");edge.addColorStop(.17,"transparent");
    edge.addColorStop(.83,"transparent");edge.addColorStop(1,"#070509cd");
    c.fillStyle=edge;c.fillRect(0,0,384,256);
    const shadow=c.createLinearGradient(0,0,0,256);
    shadow.addColorStop(0,"#000a");shadow.addColorStop(.18,"#0003");shadow.addColorStop(1,"transparent");
    c.fillStyle=shadow;c.fillRect(0,0,384,256);
    if(!stair)pool(c,192,130,181,"#000000ed");
    grain(c,28);
  });
}
export function diffuser(){
  return canvasMap(256,256,c=>{
    c.fillStyle="#c3b8a3";c.fillRect(0,0,256,256);
    const g=c.createRadialGradient(113,163,12,128,128,104);
    g.addColorStop(0,"#fff4de");g.addColorStop(.62,"#dfd3bd");g.addColorStop(.93,"#a19383");g.addColorStop(1,"#6b635d");
    c.fillStyle=g;c.beginPath();c.arc(128,128,103,0,Math.PI*2);c.fill();grain(c,6);
  });
}
export function halo(){
  return canvasMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [x,v] of [[0,1],[.04,.85],[.18,.3],[.45,.095],[1,0]])g.addColorStop(x,"rgba(255,239,204,"+v+")");
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}

export function welcomeScreen(city:string,refresh:()=>void){
  const map=canvasMap(1536,720,c=>{
    const bg=c.createLinearGradient(0,0,0,720);
    bg.addColorStop(0,"#0a1228");bg.addColorStop(.68,"#292044");bg.addColorStop(1,"#100e22");
    c.fillStyle=bg;c.fillRect(0,0,1536,720);
    pool(c,71,430,800,"#89438d95");pool(c,1350,15,690,"#3459aaac");
    pool(c,1040,742,557,"#ff902f6e");
    c.save();c.globalCompositeOperation="lighter";
    for(let i=0;i<520;i++){
      const x=Math.random()*1536,y=Math.random()*720;
      const r=1+Math.random()**5*5;
      c.globalAlpha=.22+.67*Math.random();
      pool(c,x,y,r*1.8,"#ffcc7a");
    }
    for(let i=0;i<28;i++){
      c.lineWidth=.85;c.strokeStyle="#ffc07c";c.globalAlpha=.05+.14*Math.random();
      c.beginPath();c.moveTo(-10,420+i*5);c.bezierCurveTo(550,825+i*2,1030,695-i*6,1560,400+i*7);c.stroke();
    }
    c.restore();
  });
  let cancelled=false;
  const original=new Image();
  function render(){
    if(cancelled)return;
    const c=(map.image as HTMLCanvasElement).getContext("2d")!;
    c.save();c.fillStyle="#fff";c.textAlign="center";
    const mark=document.querySelector("svg.brand-mark");
    const outline=mark?.querySelector("clipPath path")?.getAttribute("d");
    if(outline&&original.naturalWidth){
      c.save();c.translate(180,-220);c.scale(.56,.56);
      mark!.querySelectorAll("g>path").forEach(p=>c.fill(new Path2D(p.getAttribute("d")!)));
      c.save();c.clip(new Path2D(outline));c.drawImage(original,0,0,2048,2048);c.restore();
      c.font="bold 72px sans-serif";c.fillText("Loisirs et divertissements",692,1150,864);
      c.restore();
    }else{
      c.font="900 118px sans-serif";c.fillText("CULTURE PARC",768,370);
    }
    c.font="700 31px sans-serif";c.letterSpacing="9px";c.fillStyle="#ffdfac";
    c.fillText(city.toLocaleUpperCase("fr"),768,583);c.restore();
    map.needsUpdate=true;refresh();
  }
  original.onload=render;original.onerror=render;original.src="/logo.jpg";
  return {map,stop(){cancelled=true}};
}
