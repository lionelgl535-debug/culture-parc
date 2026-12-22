import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {mergeGeometries,mergeVertices} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {places,zones} from "./room-layout";

// The upholstery, metal base and moulded shell use different finishes.
// All copies share the same geometry, including the curved seams in the backrest.
function buildChair(){
  const red:T.BufferGeometry[]=[],black:T.BufferGeometry[]=[];
  function finish(g:T.BufferGeometry,tone:number,leather:boolean,shade:(x:number,y:number,z:number)=>number){
    const p=g.getAttribute("position"),colors:number[]=[],c=new T.Color(tone);
    for(let i=0;i<p.count;i++){
      const a=shade(p.getX(i),p.getY(i),p.getZ(i));
      colors.push(a*c.r,a*c.g,a*c.b);
    }
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.deleteAttribute("uv");
    (leather?red:black).push(g);
  }
  function pad(w:number,h:number,d:number,x:number,y:number,z:number,radius:number,leather:boolean,tilt=0,tone=0xffffff){
    const g=new RoundedBoxGeometry(w,h,d,2,radius);
    const base=y<.55&&leather;
    const normal=g.getAttribute("normal"),p=g.getAttribute("position");
    if(base)for(let i=0;i<p.count;i++){
      const u=p.getX(i)/w,v=p.getZ(i)/d;
      p.setY(i,p.getY(i)+(.115*u*u+.065*v*v-.024)*Math.max(0,normal.getY(i)));
    }
    finish(g,tone,leather,(a,b,c)=>{
      const shadow=base?(.67+.55*c/d)*(1-.48*Math.pow(2*a/w,6)):1;
      return shadow*(.86+.25*b/h);
    });
    g.rotateX(tilt).translate(x,y,z);
  }
  // Sweep rounded horizontal sections around the seat. The front is concave with
  // shallow bolsters running up to the shoulders. The rear has a recessed panel.
  function backrest(front:boolean){
    const xyz:number[]=[],colors:number[]=[],indices:number[]=[];
    const cols=48,rows=32;
    const ring=[0,.045,.14,.26,.346,.399,.45,.545,.72,.98,1.25,1.49,Math.PI/2];
    for(let j=0;j<=rows;j++){
      const t=.5-.5*Math.cos(Math.PI*j/rows);
      const y=(front ? .402:.345)+t*(front ? .815:.851);
      const round=Math.min(1,t*6,(1-t)*5);
      const taper=Math.sqrt(Math.max(0,1-(1-round)**2));
      const w=(front ? .305:.319)*(.936+.064*Math.sin(t*2.1))-(1-taper)*(t>.5 ? .112:.058);
      for(let i=0;i<cols;i++){
        // Extra samples around the shoulder piping keep the seam smooth up close.
        const quarter=Math.floor(i/12),step=i%12;
        const a=quarter*Math.PI/2+(quarter%2?Math.PI/2-ring[12-step]:ring[step]);
        const power=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.54);
        const u=power(Math.sin(a)),v=power(Math.cos(a));
        const edge=Math.abs(u),face=Math.max(0,v);
        const shoulder=.607+.26*Math.pow(Math.max(0,(t-.47)/.36),2);
        const seam=Math.exp(-(((edge-shoulder)*13)**2))*Math.min(1,t*8)*Math.min(1,(1-t)*5);
        const side=Math.max(0,edge-shoulder);
        const lumbar=.013*Math.sin(t*Math.PI*1.9);
        let z=-.19-.145*t+.043*u*u;
        let color:number;
        if(front){
          z+=.049+v*(.049+.029*taper)+face*(lumbar-.007*seam+.089*side);
          color=(.66+.38*t)*(.68+.32*taper)*(.78+.22*face)*(1-.34*seam*face);
        }else{
          const recessed=(1-Math.pow(edge,10))*Math.min(1,t*9,(1-t)*9);
          z+=-.044+v*(.023+.042*taper)+Math.max(0,-v)*.014*recessed;
          color=.36+.45*t+.18*taper;
        }
        xyz.push(w*u,y,z);
        colors.push(color,color,color);
        if(j<rows){
          const k=j*cols+i,l=j*cols+(i+1)%cols;
          indices.push(k,l,k+cols,l,l+cols,k+cols);
        }
      }
    }
    for(let i=1;i<cols-1;i++){
      const top=rows*cols;
      indices.push(0,i+1,i,top,top+i,top+i+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    (front?red:black).push(g.toNonIndexed());g.dispose();
  }
  backrest(false);backrest(true);
  pad(.53,.075,.51,0,.337,.066,.035,false);
  pad(.577,.155,.563,0,.436,.078,.071,true,.018);
  for(const sign of [-1,1]){
    const x=sign*.308;
    pad(.048,.47,.208,x,.254,-.084,.022,false,-.1);
    pad(.077,.052,.43,x,.026,-.027,.022,false);
    pad(.059,.084,.539,x,.562,.008,.026,false);
    pad(.089,.108,.537,x,.621,.014,.044,true,.035);
    pad(.066,.246,.13,x,.434,.088,.029,false,-.36);
  }
  function batch(list:T.BufferGeometry[],shine:number,reflect:number){
    const combined=mergeGeometries(list);
    const g=mergeVertices(combined);combined.dispose();list.forEach(part=>part.dispose());
    const material=new T.MeshPhongMaterial({vertexColors:true,shininess:shine,specular:reflect});
    const mesh=new T.InstancedMesh(g,material,places.length);
    places.forEach(({x,y,z},i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)));
    return mesh;
  }
  return {fabric:batch(red,32,0x624c48),shell:batch(black,23,0x48474c)};
}

export function installSeats(scene:T.Scene){
  const {fabric,shell}=buildChair();
  scene.add(fabric,shell);
  const red=new T.Color("#df3037"),black=new T.Color("#29272b"),orange=new T.Color("#ffae20").multiplyScalar(1.6);
  function paint(taken:string[],selected:string[],zone:number,hover:string){
    const band=zones[zone];
    places.forEach(({id,r,x},i)=>{
      const color=(taken.includes(id)?black:selected.includes(id)?orange:red).clone();
      const pool=.83+.125*Math.cos(1.75*r)+.08*Math.cos(x*1.76);
      if(!selected.includes(id))color.multiplyScalar(pool);
      if(band&&(r<band.first||r>band.last))color.multiplyScalar(.105);
      if(id===hover)color.multiplyScalar(1.75);
      fabric.setColorAt(i,color);
      shell.setColorAt(i,new T.Color(0x333236).multiplyScalar(pool));
    });
    fabric.instanceColor!.needsUpdate=true;shell.instanceColor!.needsUpdate=true;
  }
  return {paint,dispose(){fabric.dispose();shell.dispose()}};
}
