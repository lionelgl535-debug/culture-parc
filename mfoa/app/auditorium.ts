import {seatRows,seatNumbers} from "@/lib/programme";

// Project the room from eye level. A is closest to the screen, each step rises 18 cm.
export function drawRoom(c:CanvasRenderingContext2D,seat:string,turn:number,lit:boolean,taken:string[]){
  const row=seatRows.indexOf(seat[0]),pos=(Number(seat.slice(1))-7.5)*.68;
  const distance=5+row*1.15,eye=1.22+row*.18,yaw=Math.atan2(-pos,distance)+turn;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  function project(x:number,y:number,z:number){
    const dx=x-pos,dz=distance-z,scale=740/Math.max(.08,dz*cos+dx*sin);
    return {x:600+(dx*cos-dz*sin)*scale,y:355+(eye-y)*scale,scale};
  }
  function quad(a:number,b:number,z:number,d:number,base:number,top:number,fill:string|CanvasGradient){
    c.beginPath();
    for(const pt of [project(a,base,z),project(b,base,d),project(b,top,d),project(a,top,z)])c.lineTo(pt.x,pt.y);
    c.closePath();c.fillStyle=fill;c.fill();
  }
  const glow=(x:number,y:number,r:number,color:string)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,"transparent");
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  };
  c.fillStyle="#06060b";c.fillRect(0,0,1200,640);
  quad(-6,6,0,0,0,7,"#171720");
  for(const side of [-6,6])for(let z=0;z<distance;z+=1.4){
    quad(side,side,z,z+1.36,0,7,lit?"#381c22":"#15121d");
    const light=project(side,3.5+z*.08,z+.75);
    if(lit){
      glow(light.x,light.y,light.scale*1.5,"#ff993db0");
      c.fillStyle="#ffe7b4";c.fillRect(light.x-3,light.y-9,6,18);
    }
    const step=project(side*.9,Math.max(0,z-5)*.155,z);
    glow(step.x,step.y,step.scale*.09,"#ffce74");
  }
  const screen=project(0,3,0);
  glow(screen.x,screen.y,screen.scale*7,"#9cbdec88");
  quad(-5,5,0,0,.85,5.4,"#050508");
  const film=c.createLinearGradient(0,0,0,480);
  film.addColorStop(0,"#96abd0");film.addColorStop(.63,"#fffef4");film.addColorStop(1,"#b1c4d6");
  quad(-4.88,4.88,0,0,.98,5.28,film);
  for(let r=0;r<row;r++)for(const n of seatNumbers){
    const pt=project((n-7.5)*.68,1.15+r*.18,5+1.15*r);
    const w=pt.scale*.65;
    if(pt.x < -w||pt.x>1200+w||pt.y>640)continue;
    const dark=taken.includes(seatRows[r]+n);
    const velvet=c.createLinearGradient(0,pt.y,0,pt.y+w);
    velvet.addColorStop(0,dark?"#414250":lit?"#f95e55":"#9a3544");
    velvet.addColorStop(.12,dark?"#232432":lit?"#922026":"#53101b");
    velvet.addColorStop(.7,"#170910");
    c.beginPath();c.roundRect(pt.x-w/2,pt.y,w,w*1.5,w*.13);
    c.fillStyle=velvet;c.fill();c.strokeStyle="#160710";c.lineWidth=1;c.stroke();
    c.beginPath();c.roundRect(pt.x-w*.44,pt.y+w*.05,w*.88,w*.28,w*.08);
    c.strokeStyle="#14030977";c.stroke();
  }
  const vignette=c.createRadialGradient(600,315,170,600,315,700);
  vignette.addColorStop(0,"transparent");vignette.addColorStop(1,"#000a");
  c.fillStyle=vignette;c.fillRect(0,0,1200,640);
}
