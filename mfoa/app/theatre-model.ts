import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {seatRows} from "@/lib/programme";
import {screen,places,aisleOffset,aisle,width,pitch,rise} from "./room-layout";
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
  const rearEdge=-(seatRows.length-.5)*pitch,landing=1.2;
  const rearWall=rearEdge-landing,frontWall=screen.z+.3;
  const roomDepth=frontWall-rearWall,midpoint=(frontWall+rearWall)/2;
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
  plane(0,0,4.17,18.8,7.26,stage,0,-pi/2);
  box(0,-.12,midpoint,18.8,.22,roomDepth,dark);
  box(0,top-.21,rearEdge-landing/2,18.8,.42,landing,grey);
  const inner=aisleOffset-aisle/2,outer=aisleOffset+aisle/2;
  places.forEach(p=>plane(p.x,p.y+.002,p.z,width,pitch,rug,0,-pi/2));
  for(let i=0;i<seatRows.length;i++){
    const y=i*rise,z=-pitch*i;
    box(0,y-1.35,z,2*inner,2.7,pitch,dark);
    for(const sign of [-1,1]){
      box(sign*(outer+9.36)/2,y-1.35,z,9.36-outer,2.7,pitch,dark);
      const x=sign*aisleOffset;
      for(const f of [0,1]){
        const sy=y-(i?f*rise/2:0),sz=z+(f-.5)*pitch/2,edge=sz+pitch/4;
        box(x,sy-.19,sz,aisle,.38,pitch/2,dark);
        plane(x,sy+.002,sz,aisle,pitch/2,tread,0,-pi/2);
        if(!i)continue;
        box(x,sy-.008,edge-.014,aisle,.021,.032,grey);
        add(new T.CylinderGeometry(.026,.028,.009,12),steel,x,sy-.08,edge+.004,pi/2);
        add(new T.CircleGeometry(.016,12),marker,x,sy-.08,edge+.01);
        glow(scene,x,sy-.08,edge+.022,.27,glint);
      }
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
    panel(0,2.45,.015,2.85,Math.min(5.75,2*(8-y-2.45)),wash);
    panel(0,1.16,.025,1.46,2.32,black);panel(0,1.1,.038,1.27,2.2,doorPanel);
    panel(0,.93,.045,1.17,.117,dark);panel(0,.964,.051,1.08,.067,steel);
    panel(0,2.56,.04,.45,.14,sign);
    panel(.94,1.23,.035,.15,.23,red);panel(.94,1.22,.044,.054,.112,steel);
    panel(.94,.64,.048,.18,.48,red);panel(.94,.65,.05,.16,.14,steel);
  }
  for(let j=-6;j<=6;j++)plane(j*1.5,4,rearWall,1.5,8,wall);
  door(-aisleOffset,top,rearWall,0);
  const glass=cloth(canvasMap(128,128,c=>{
    const g=c.createLinearGradient(0,0,128,128);
    ["#161924","#474b5f","#171922","#252636"].forEach((v,i)=>g.addColorStop(i/3,v));
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }));
  for(const x of [-.61,.61]){
    box(x,top+2.67,rearWall+.08,.95,.81,.19,black);
    plane(x,top+2.67,rearWall+.19,.78,.65,glass);
  }
  for(const s of [-1,1]){
    const angle=-s*pi/2;
    const panels=Math.ceil(roomDepth/1.58),panelWidth=roomDepth/panels;
    for(let i=0;i<panels;i++)plane(s*9.35,4,frontWall-(i+.5)*panelWidth,panelWidth,8,wall,angle);
    door(s*9.35,0,4.45,angle);
    for(let j=0;1.58-2.91*j>rearEdge;j++){
      const z=1.58-2.91*j,y=2.04+.66*j;
      plane(s*9.3,y,z,1.03,1.03,tile,angle);
      box(s*9.16,y+1.43,z-.95,.36,.84,.55,dark);
      plane(s*8.97,y+1.43,z-.95,.5,.77,black,angle);
    }
  }
  batch(scene);
  const bulbs=flat(0xfff2cf);
  box(0,7.88,midpoint,18.9,.1,roomDepth,black);
  for(let j=0;6.94-j*1.11>rearWall-.55;j++){
    const z=6.94-j*1.11;
    box(0,7.67,z,18.72,.26,1.015,dark);
    if(j%2===0)for(const x of [-7.52,-4.7,-1.65,1.65,4.7,7.52]){
      add(new T.CylinderGeometry(.142,.142,.025,16),grey,x,7.533,z);
      add(new T.CircleGeometry(.093,16),bulbs,x,7.516,z,pi/2);
      glow(ceiling,x,7.46,z,1.86,bloom);
    }
  }
  batch(ceiling);
  box(0,3.9,screen.z+.24,18.9,8,.15,black);
  box(0,screen.y,screen.z+.08,screen.w+.22,screen.h+.2,.1,dark);
  for(let i=-5;i<=5;i++){
    const x=i*1.44;
    add(new T.CylinderGeometry(.034,.04,.775,12),black,x,.387,6.82);
    add(new T.CylinderGeometry(.14,.16,.04,16),black,x,.021,6.82);
  }
  box(0,.733,6.82,14.4,.054,.031,red);
  const intro=welcomeScreen(city,refresh),lightbox=cloth(intro.map);
  plane(0,screen.y,screen.z,screen.w,screen.h,lightbox,pi);
  batch(proscenium);
  const video=document.createElement("video");
  video.muted=true;video.loop=true;video.playsInline=true;video.preload="none";video.src="/bandeaux/projection.mp4";
  const clip=new T.VideoTexture(video);clip.colorSpace=T.SRGBColorSpace;
  const projection=new T.Mesh(new T.PlaneGeometry(screen.w,screen.w/2.4),cloth(clip));
  projection.rotation.y=pi;projection.position.set(0,screen.y,screen.z-.02);proscenium.add(projection);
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
