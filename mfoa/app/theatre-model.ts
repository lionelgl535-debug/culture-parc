import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {seatRows} from "@/lib/programme";

import {places,half,rise,pitch,zones} from "./room-layout";

// All the padding and the frame share a single instanced draw call.
function recliner(){
  const pieces:T.BufferGeometry[]=[];
  function cushion(w:number,h:number,d:number,x:number,y:number,z:number,radius:number,tone:string,tilt=0){
    const g=new RoundedBoxGeometry(w,h,d,1,radius);
    const {position:p,normal:n}=g.attributes;
    const rgb=new T.Color(tone),colors=[];
    for(let i=0;i<p.count;i++){
      const contact=1-.3*Math.abs(2*p.getX(i)/w)**4;
      const ao=(.74+.19*n.getY(i)+.19*p.getY(i)/h)*contact*(h===.167 ? .71+.65*p.getZ(i)/d : 1);
      colors.push(rgb.r*ao,rgb.g*ao,rgb.b*ao);
    }
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    pieces.push(g.rotateX(tilt).translate(x,y,z));
  }
  cushion(.61,.37,.63,0,.22,.005,.048,"#484044");
  cushion(.643,.97,.155,0,.668,-.323,.072,"#bcafb2",-.106);
  cushion(.586,.167,.571,0,.451,.093,.073,"#fff9f3",.03);
  for(let i=0;i<4;i++){
    cushion(.605,.16,.177,0,.602+i*.15,-.238-i*.016,.061,i===3?"#fffafa":"#eee4e3",-.106);
  }
  for(const side of [-1,1]){
    cushion(.094,.51,.63,side*.319,.34,.02,.032,"#3a3438");
    cushion(.112,.092,.678,side*.319,.638,.033,.039,"#625c5e",.026);
    cushion(.054,.017,.49,side*.319,.681,.04,.008,"#928787",.026);
  }
  const joined=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  return joined;
}

// A wall bay has two opposing light cones, acoustic panels and an unlit central sconce.
function wallTexture(){
  const c=document.createElement("canvas");c.width=384;c.height=1024;
  const ctx=c.getContext("2d")!,pixels=ctx.createImageData(c.width,c.height);
  for(let i=0;i<pixels.data.length;i+=4){
    const x=Math.abs((i/4%384)/192-1),y=Math.abs(Math.floor(i/4/384)/512-1);
    const edge=(y-.105-x*x*.09-x*.81);
    const light=1/(1+Math.exp(-edge*78))*Math.exp(-y*1.92)*Math.max(0,1-x*x);
    const glow=Math.exp(-x*x*2-y*y*7);
    const noise=3*Math.random();
    const base=(x>.991?4:23)+noise;
    pixels.data.set([base+245*light+36*glow,base*.74+168*light+21*glow,base*.76+102*light+14*glow,255],i);
  }
  ctx.putImageData(pixels,0,0);
  ctx.shadowColor="#000";ctx.shadowBlur=23;ctx.fillStyle="#100c0e";ctx.fillRect(173,470,38,84);
  ctx.shadowBlur=0;ctx.fillStyle="#614334";ctx.fillRect(174,476,3,72);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

export function theatre(){
  const scene=new T.Scene();
  scene.background=new T.Color(0x070609);
  const velvet=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x644e4a});
  const chairs=new T.InstancedMesh(recliner(),velvet,places.length);
  const red=new T.Color("#b50922"),black=new T.Color("#322b2b"),orange=new T.Color("#ff7142").multiplyScalar(2.2);
  places.forEach(({x,y,z},i)=>{
    chairs.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z));
    chairs.setColorAt(i,red);
  });
  scene.add(chairs);
  function paint(taken:string[],selected:string[],zone:number,hover:string){
    const band=zones[zone];
    places.forEach(({id,r},i)=>{
      const color=(taken.includes(id)?black:selected.includes(id)?orange:red).clone();
      if(!selected.includes(id))color.multiplyScalar(1-.35*(r/seatRows.length)**3);
      if(band&&(r<band.first||r>band.last))color.multiplyScalar(.065);
      if(id===hover)color.multiplyScalar(1.6);
      chairs.setColorAt(i,color);
    });
    chairs.instanceColor!.needsUpdate=true;
  }
  const fill=new T.HemisphereLight(0xffece5,0x61494d,.94);
  const key=new T.DirectionalLight(0xffede6,1.85);key.position.set(-4,9,6);
  const rim=new T.DirectionalLight(0xffceac,1.16);rim.position.set(3,5,-8);
  const beam=new T.DirectionalLight(0xd2deff,.32);beam.position.set(0,2,10);
  scene.add(fill,key,rim,beam);
  const unit=new T.BoxGeometry();
  const flat=(color:number)=>new T.MeshBasicMaterial({color});
  const carpet=flat(0x160f14),floor=flat(0x0a080b),strip=flat(0xffddb1),trim=flat(0x573e32);
  function box(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material){
    const m=new T.Mesh(unit,mat);m.position.set(x,y,z);m.scale.set(w,h,d);scene.add(m);return m;
  }
  box(0,-.09,-2,14,.15,18,floor);
  box(0,3.2,-10.33,14,12,.32,floor);
  const wallMap=wallTexture(),wall=new T.MeshBasicMaterial({map:wallMap,side:T.DoubleSide});
  const panel=new T.PlaneGeometry(1.62,7);
  for(const side of [-1,1]){
    box(side*6.63,3.5,-2,.1,11,18,floor);
    for(let j=0;j<11;j++){
      const m=new T.Mesh(panel,wall);
      m.rotation.y=side*Math.PI/2;
      m.position.set(side*6.55,3.18+Math.max(0,j-3)*.264,5.8-j*1.62);
      scene.add(m);
    }
  }
  for(let i=0;i<seatRows.length;i++){
    const y=rise*i,z=-pitch*i;
    box(0,y-.22,z,2*half,.44,pitch,carpet);
    for(const s of [-1,1])for(const j of [0,1]){
      const x=s*(half+.7),sy=y-j*rise*.5,sz=z+pitch*(j*.5-.25);
      box(x,sy-.22,sz,1.4,.44,pitch*.5,floor);
      box(x,sy-.032,sz+.254,1.394,.064,.022,trim);
      box(x,sy,sz+.254,1.11,.024,.024,strip);
    }
  }
  const proscenium=new T.Group();scene.add(proscenium);
  const lightbox=new T.MeshBasicMaterial({color:0xfffcff});
  function screen(w:number,h:number,z:number,mat:T.Material){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.rotation.y=Math.PI;
    mesh.position.set(0,4.02,z);proscenium.add(mesh);return mesh;
  }
  screen(13.25,10,6.28,flat(0x0d0b11));
  const halo=document.createElement("canvas");halo.width=768;halo.height=512;
  const ctx=halo.getContext("2d")!;
  ctx.fillStyle="#e2dfff";ctx.shadowBlur=48;ctx.shadowColor="#e2dfff99";ctx.fillRect(92,117,584,278);
  const haze=new T.CanvasTexture(halo);haze.colorSpace=T.SRGBColorSpace;
  screen(13.5,8.9,6.19,new T.MeshBasicMaterial({map:haze,transparent:true,opacity:.52,depthWrite:false}));
  screen(10.54,5.04,6.12,flat(0x070608));
  screen(10.4,4.91,6.09,lightbox);
  box(0,.54,6,12.8,.034,.044,strip);
  const video=document.createElement("video");
  video.muted=true;video.loop=true;video.playsInline=true;video.preload="none";video.src="/bandeaux/projection.mp4";
  const clip=new T.VideoTexture(video);clip.colorSpace=T.SRGBColorSpace;
  const projection=screen(10.4,4.32,6.07,new T.MeshBasicMaterial({map:clip}));projection.visible=false;
  function lights(value:number){
    wall.color.setScalar(.14+1.08*value);
    key.intensity=1.85*value;fill.intensity=.065+.875*value;
    rim.intensity=.07+1.09*value;beam.intensity=.3+(1-value)*1.2;
    strip.color.set(0xffddb1).multiplyScalar(.28+.72*value);
    projection.visible=value<.4&&video.readyState>=2;
    lightbox.color.setScalar(projection.visible ? .006 : 1);
  }
  function dispose(){
    video.pause();video.removeAttribute("src");video.load();
    clip.dispose();wallMap.dispose();haze.dispose();chairs.dispose();
    const resources=new Set<T.Material|T.BufferGeometry>();
    scene.traverse(obj=>{if(obj instanceof T.Mesh){resources.add(obj.geometry);resources.add(obj.material)}});
    resources.forEach(item=>item.dispose());
  }
  return {scene,paint,lights,video,dispose,proscenium};
}
