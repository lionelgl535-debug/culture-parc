import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {seatRows} from "@/lib/programme";
import {places,half,aisle,width,pitch,rise} from "./room-layout";
import {installSeats} from "./cinema-chair";
import {acousticPanel,canvasMap,carpetMap,diffuser,halo,welcomeScreen} from "./cinema-surfaces";

export function theatre(city:string,refresh:()=>void){
  const scene=new T.Scene(),ceiling=new T.Group(),proscenium=new T.Group();
  scene.background=new T.Color(0x09090d);scene.add(ceiling,proscenium);
  const chairs=installSeats(scene);
  const fill=new T.HemisphereLight(0xfff4ef,0x53474d,1);
  const key=new T.DirectionalLight(0xffeee3,1.8);key.position.set(-4,9,6);
  const rim=new T.DirectionalLight(0xffeadd,1);rim.position.set(3,5,-8);
  const beam=new T.DirectionalLight(0xd2deff,.32);beam.position.set(0,2,10);
  scene.add(fill,key,rim,beam);

  // Batch the static architecture by surface. Only furniture and lighting change at runtime.
  const parts=new Map<T.Material,T.BufferGeometry[]>();
  const flat=(color:number)=>new T.MeshBasicMaterial({color});
  const lit=(color:number)=>new T.MeshLambertMaterial({color});
  const cloth=(map:T.Texture)=>new T.MeshBasicMaterial({map});
  function add(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,rx=0,ry=0){
    g.rotateX(rx).rotateY(ry).translate(x,y,z);
    if(!parts.has(m))parts.set(m,[]);
    parts.get(m)!.push(g);
  }
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material)=>
    add(new T.BoxGeometry(w,h,d),m,x,y,z);
  const plane=(x:number,y:number,z:number,w:number,h:number,m:T.Material,ry=0,rx=0)=>
    add(new T.PlaneGeometry(w,h),m,x,y,z,rx,ry);
  function batch(group:T.Object3D){
    for(const [surface,shapes] of parts){
      group.add(new T.Mesh(mergeGeometries(shapes),surface));
      shapes.forEach(g=>g.dispose());
    }
    parts.clear();
  }
  const pi=Math.PI,top=(seatRows.length-1)*rise;
  const dark=lit(0x17171b),black=lit(0x08080a),grey=lit(0x504e50),steel=lit(0xa4a1a2),red=lit(0xb71922);
  const wall=cloth(acousticPanel()),tile=cloth(diffuser()),rug=cloth(carpetMap(false)),tread=cloth(carpetMap(true));
  const flare=halo(),marker=flat(0xfff5da);
  const glint=new T.SpriteMaterial({map:flare,depthWrite:false,blending:T.AdditiveBlending});
  const bloom=glint.clone();
  function glow(parent:T.Object3D,x:number,y:number,z:number,size:number,mat:T.SpriteMaterial){
    const s=new T.Sprite(mat);s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s);
  }
  const stage=cloth(canvasMap(1024,512,c=>{
    const g=c.createRadialGradient(512,210,0,512,210,556);
    g.addColorStop(0,"#625f60");g.addColorStop(1,"#1b191d");c.fillStyle=g;c.fillRect(0,0,1024,512);
  }));
  plane(0,0,3.44,13.3,5.81,stage,0,-pi/2);
  box(0,-.12,-1.52,13.32,.22,16,dark);
  box(0,top-.21,-8.85,13.3,.42,1.36,grey);
  const bank=half-aisle/2;
  places.forEach(p=>plane(p.x,p.y+.002,p.z,width,pitch,rug,0,-pi/2));
  for(let i=0;i<seatRows.length;i++){
    const y=i*rise,z=-pitch*i;
    for(const sign of [-1,1]){
      box(sign*(aisle+bank)/2,y-1.35,z,bank,2.7,pitch,dark);
      box(sign*(half+6.63)/2,y-1.35,z,6.63-half,2.7,pitch,dark);
    }
    for(const f of [0,1]){
      const sy=y-(i?f*rise/2:0),sz=z+(f-.5)*pitch/2,edge=sz+pitch/4;
      box(0,sy-.19,sz,aisle,.38,pitch/2,dark);
      plane(0,sy+.002,sz,aisle,pitch/2,tread,0,-pi/2);
      if(!i)continue;
      box(0,sy-.008,edge-.014,aisle,.021,.032,grey);
      add(new T.CylinderGeometry(.026,.028,.009,12),steel,0,sy-.08,edge+.004,pi/2);
      add(new T.CircleGeometry(.016,12),marker,0,sy-.08,edge+.01);
      glow(scene,0,sy-.08,edge+.022,.27,glint);
    }
  }
  const sign=cloth(canvasMap(256,80,c=>{
    c.fillStyle="#0a926d";c.fillRect(0,0,256,80);c.fillStyle="#fff";c.font="bold 46px sans-serif";c.fillText("SORTIE ↓",19,57);
  }));
  const doorPanel=cloth(canvasMap(256,512,c=>{
    const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,"#645e5c");g.addColorStop(.13,"#c9c6bc");g.addColorStop(1,"#77767a");
    c.fillStyle=g;c.fillRect(0,0,256,512);
  }));
  const wash=cloth(canvasMap(256,512,c=>{
    c.scale(1,2);
    const g=c.createRadialGradient(128,128,0,128,128,126);
    g.addColorStop(0,"#ffe8ca55");g.addColorStop(1,"#fff1dc00");
    c.fillStyle=g;c.fillRect(0,0,256,256);
  }));
  wash.transparent=true;wash.depthWrite=false;wash.blending=T.AdditiveBlending;
  function door(x:number,y:number,z:number,angle:number){
    const panel=(u:number,v:number,d:number,w:number,h:number,m:T.Material)=>
      plane(x+Math.cos(angle)*u+Math.sin(angle)*d,y+v,z-Math.sin(angle)*u+Math.cos(angle)*d,w,h,m,angle);
    panel(0,2.45,.015,2.85,5.75,wash);
    panel(0,1.16,.025,1.46,2.32,black);panel(0,1.1,.038,1.27,2.2,doorPanel);
    panel(0,.93,.045,1.17,.117,dark);panel(0,.964,.051,1.08,.067,steel);
    panel(0,2.56,.04,.45,.14,sign);
    panel(.94,1.23,.035,.15,.23,red);panel(.94,1.22,.044,.054,.112,steel);
    panel(.94,.64,.048,.18,.48,red);panel(.94,.65,.05,.16,.14,steel);
  }
  for(let j=-4;j<=4;j++)plane(j*1.5,4,-9.36,1.5,8,wall);
  door(0,top,-9.36,0);
  const glass=cloth(canvasMap(128,128,c=>{
    const g=c.createLinearGradient(0,0,128,128);
    ["#161924","#474b5f","#171922","#252636"].forEach((v,i)=>g.addColorStop(i/3,v));
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }));
  for(const x of [-3.7,-2.54]){
    box(x,4.91,-9.28,.95,.81,.19,black);
    plane(x,4.91,-9.17,.78,.65,glass);
  }
  for(const s of [-1,1]){
    const angle=-s*pi/2;
    for(let i=0;i<10;i++)plane(s*6.62,4,5.6-i*1.58,1.58,8,wall,angle);
    door(s*6.62,0,3.49,angle);
    for(let j=0;j<4;j++){
      const z=1.58-2.91*j,y=2.04+.66*j;
      plane(s*6.57,y,z,1.03,1.03,tile,angle);
      box(s*6.43,y+1.43,z-.95,.36,.84,.55,dark);
      plane(s*6.24,y+1.43,z-.95,.5,.77,black,angle);
    }
  }
  batch(scene);
  const bulbs=flat(0xfff2cf);
  box(0,7.88,-1.56,13.4,.1,15.83,black);
  for(let j=0;j<14;j++){
    const z=5.72-j*1.11;
    box(0,7.67,z,13.245,.26,1.015,dark);
    if(j%2===0)for(const x of [-4.7,-1.65,1.65,4.7]){
      add(new T.CylinderGeometry(.142,.142,.025,16),grey,x,7.533,z);
      add(new T.CircleGeometry(.093,16),bulbs,x,7.516,z,pi/2);
      glow(ceiling,x,7.46,z,1.86,bloom);
    }
  }
  batch(ceiling);
  box(0,3.9,6.33,13.38,8,.15,black);
  box(0,3.85,6.17,11.58,5.52,.1,dark);
  for(let i=-4;i<=4;i++){
    const x=i*1.44;
    add(new T.CylinderGeometry(.034,.04,.775,12),black,x,.387,5.32);
    add(new T.CylinderGeometry(.14,.16,.04,16),black,x,.021,5.32);
  }
  box(0,.733,5.32,11.52,.054,.031,red);
  const intro=welcomeScreen(city,refresh),lightbox=cloth(intro.map);
  plane(0,3.85,6.09,11.36,5.325,lightbox,pi);
  batch(proscenium);
  const video=document.createElement("video");
  video.muted=true;video.loop=true;video.playsInline=true;video.preload="none";video.src="/bandeaux/projection.mp4";
  const clip=new T.VideoTexture(video);clip.colorSpace=T.SRGBColorSpace;
  const projection=new T.Mesh(new T.PlaneGeometry(11.36,4.72),cloth(clip));
  projection.rotation.y=pi;projection.position.set(0,3.85,6.07);proscenium.add(projection);
  function lights(value:number){
    for(const m of [wall,tile,rug,tread,stage,doorPanel,glass])m.color.setScalar(.042+.958*value);
    key.intensity=2.17*value;fill.intensity=.052+1.08*value;
    rim.intensity=.047+1.51*value;beam.intensity=.3+(1-value)*.78;
    bulbs.color.set(0xfff0c9).multiplyScalar(.005+value);
    wash.opacity=value;bloom.opacity=value*.76;glint.opacity=.49;
    projection.visible=value<.4&&video.readyState>=2;
    lightbox.color.setScalar(projection.visible?0:1);
  }
  function dispose(){
    intro.stop();video.pause();video.removeAttribute("src");video.load();
    chairs.dispose();
    const resources=new Set<T.Material|T.BufferGeometry|T.Texture>();
    scene.traverse(obj=>{
      if(obj instanceof T.Mesh||obj instanceof T.Sprite){
        if(obj instanceof T.Mesh)resources.add(obj.geometry);
        resources.add(obj.material);
        if(obj.material.map)resources.add(obj.material.map);
      }
    });
    resources.forEach(item=>item.dispose());
  }
  return {scene,paint:chairs.paint,lights,video,dispose,proscenium,ceiling};
}
