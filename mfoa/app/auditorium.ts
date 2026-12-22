import * as T from "three";
import {screen,aisleOffset,half,pitch,rise,width,places,zones} from "./room-layout";
import {theatre} from "./theatre-model";

export type RoomState={aisleView:-1|0|1,zone:number,seat:string,taken:string[],selection:string[],lit:boolean};
type Pose={x:number,y:number,z:number,yaw:number,tilt:number,span:number};
const clamp=T.MathUtils.clamp;
const blend=T.MathUtils.lerp;
const blockOffset=half-3*width;
const ease=(v:number)=>v*v*(3-2*v);

export function createRoom(canvas:HTMLCanvasElement,layer:HTMLDivElement,city:string,notify:(id:string)=>void){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});
  const room=theatre(city,invalidate);
  const camera=new T.PerspectiveCamera(55,1,.035,55);
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  let state:RoomState={aisleView:0,zone:-1,seat:"",taken:[],selection:[],lit:true};
  let spanX=1,spanY=1,frame=0,hover="",light=1,dragYaw=0,dragTilt=0,slide=0;
  let motion:{from:Pose,start:number,duration:number,fly:boolean}|null=null;
  function destination():Pose{
    const aspect=camera.aspect;
    if(state.aisleView)return {x:state.aisleView*aisleOffset,y:1.83,z:1.54,yaw:dragYaw,tilt:.066+dragTilt,span:Math.max(.398,.55/aspect)};
    const chair=places.find(p=>p.id===state.seat);
    if(chair){
      const distance=screen.z-chair.z;
      const y=chair.y+1.32;
      // The near screen corner sits much higher in the field of view at A1 / A21.
      const bearing=Math.atan2(chair.x,distance);
      const depth=distance*Math.cos(bearing)-(screen.w/2-Math.abs(chair.x))*Math.abs(Math.sin(bearing));
      const upper=Math.atan2(screen.y+screen.h/2-y,depth),lower=Math.atan2(screen.y-screen.h/2-y,depth);
      const tilt=Math.max(Math.atan2(screen.y-.96-y,Math.hypot(distance,chair.x)),(upper+lower)*.5-.052);
      return {x:chair.x,y,z:chair.z-.059,
        yaw:-Math.PI-bearing+dragYaw,
        tilt:tilt+dragTilt,
        span:Math.max(.37,Math.tan(upper-tilt)*1.28,Math.tan(tilt-lower)*1.46,.68/aspect,Math.min(1.16,(screen.w*.6)/distance)/aspect)};
    }
    const zone=zones[state.zone];
    if(!zone)return {x:0,y:8.75,z:8.95,yaw:0,tilt:-.464,span:Math.max(.472,.849/aspect)};
    const center=(zone.first+zone.last)/2;
    const narrow=aspect<1.2;
    return narrow?
      {x:-.95+slide,y:6.7+rise*center,z:5.65-center*pitch,yaw:-.16,tilt:-.793,span:.50/aspect}:
      {x:-3.35,y:8.4+rise*center,z:10.85-center*pitch,yaw:-.28,tilt:-.575,span:Math.max(.47,.846/aspect)};
  }
  let pose=destination();
  function move(fly:boolean,previousSeat=""){
    dragYaw=dragTilt=slide=0;hover="";
    if(previousSeat&&state.zone>=0&&!state.seat&&camera.aspect<1.2){
      slide=clamp(places.find(p=>p.id===previousSeat)?.x??0,-blockOffset,blockOffset);
    }
    const dest=destination();
    const from={...pose};
    from.yaw=dest.yaw+Math.atan2(Math.sin(from.yaw-dest.yaw),Math.cos(from.yaw-dest.yaw));
    motion=reduce.matches?null:{from,start:performance.now(),duration:fly?1880:950,fly};
    layer.style.pointerEvents="none";
    repaint();
  }
  function repaint(){
    const band=hover.startsWith("zone")?Number(hover.slice(4)):state.seat?-1:state.zone;
    room.paint(state.taken,state.selection,band,hover);
    invalidate();
  }
  function set(next:RoomState){
    const changed=state.aisleView!==next.aisleView||state.seat!==next.seat||state.zone!==next.zone;
    const flight=!!next.seat||!!state.seat;
    if(next.lit!==state.lit){
      if(!next.lit)void room.video.play().catch(()=>{});
      else room.video.pause();
    }
    const previousSeat=state.seat;
    state=next;
    if(!layer.querySelector("[data-pick]"))hover="";
    if(changed)move(flight,previousSeat);
    else repaint();
  }
  function highlight(id:string){
    if(id===hover||motion)return;
    hover=id;repaint();
  }
  function point(x:number,y:number,z:number){
    const v=new T.Vector3(x,y,z).project(camera);
    return {x:(1+v.x)*spanX/2,y:(1-v.y)*spanY/2};
  }
  // Keep the keyboard/touch targets projected onto the same planes as the visible seats.
  function align(){
    if(state.aisleView||state.seat||motion){layer.style.visibility="hidden";return}
    layer.style.visibility="visible";layer.style.pointerEvents="auto";
    for(const el of layer.querySelectorAll<HTMLElement>("[data-pick]")){
      const id=el.dataset.pick!;
      const seat=places.find(p=>p.id===id);
      const zone=zones[Number(id.slice(4))];
      if(!seat&&!zone)continue;
      const x=seat?.x??0,w=seat?width*.499:half+.08;
      const a=seat?.r??zone.first,b=seat?.r??zone.last;
      const front=(v:number)=>point(v,rise*a+.72,-pitch*a+pitch/2);
      const rear=(v:number)=>point(v,rise*b+.72+rise,-pitch*b-pitch/2);
      const corners=[rear(x-w),rear(x+w),front(x+w),front(x-w)];
      const l=Math.min(...corners.map(p=>p.x)),t=Math.min(...corners.map(p=>p.y));
      const r=Math.max(...corners.map(p=>p.x)),bottom=Math.max(...corners.map(p=>p.y));
      const points=corners.map(p=>(p.x-l)+","+(p.y-t)).join(" ");
      Object.assign(el.style,{left:l+"px",top:t+"px",width:(r-l)+"px",height:(bottom-t)+"px"});
      el.querySelector("polygon")?.setAttribute("points",points);
      const hit=el.querySelector("button")!;
      hit.style.clipPath="polygon("+corners.map(p=>(p.x-l)+"px "+(p.y-t)+"px").join(",")+")";
      const label=el.querySelector("span");
      if(label)label.style.left=clamp((l+r)/2,85,spanX-85)-l+"px";
    }
  }
  let previous=performance.now(),lastFrame=-1;
  function render(time:number){
    frame=0;
    const dt=clamp((time-previous)/1000,0,.07);previous=time;
    const dest=destination();
    if(motion){
      const {from,start,duration,fly}=motion;
      const f=clamp((time-start)/duration,0,1),u=ease(f);
      const turn=fly?ease(clamp((f-.12)/.64,0,1)):u;
      const descend=fly&&state.seat?ease(clamp((f-.16)/.84,0,1)):u;
      pose={x:blend(from.x,dest.x,u),y:blend(from.y,dest.y,descend)+(fly?Math.sin(Math.PI*u)*1.1:0),
        z:blend(from.z,dest.z,u),yaw:blend(from.yaw,dest.yaw,turn),
        tilt:blend(from.tilt,dest.tilt,descend),span:blend(from.span,dest.span,u)};
      if(f===1)motion=null;
    }else pose=dest;
    const target=state.lit?1:0;
    light=reduce.matches?target:light+clamp(target-light,-dt*1.5,dt*1.5);
    room.lights(light);
    camera.position.set(pose.x,pose.y,pose.z);
    camera.rotation.set(pose.tilt,pose.yaw,0,"YXZ");
    camera.fov=2*Math.atan(pose.span)*180/Math.PI;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    room.proscenium.visible=pose.z<screen.z-.04;
    room.ceiling.visible=pose.y<6.65&&pose.z<screen.z-.04;
    renderer.render(room.scene,camera);
    align();
    if(motion||light!==target)invalidate();
  }
  function invalidate(){if(!frame)frame=requestAnimationFrame(render)}
  // The room rests between interactions. Only active projection frames redraw the screen.
  function filmFrame(){
    if(!room.video.paused)invalidate();
    lastFrame=room.video.requestVideoFrameCallback(filmFrame);
  }
  if(typeof room.video.requestVideoFrameCallback==="function")filmFrame();
  else room.video.ontimeupdate=invalidate;
  const observer=new ResizeObserver(()=>{
    spanX=canvas.clientWidth;spanY=canvas.clientHeight;
    if(!spanX||!spanY)return;
    camera.aspect=spanX/spanY;
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,2000/spanX));
    renderer.setSize(spanX,spanY,false);
    invalidate();
  });
  observer.observe(canvas);
  let gesture:{x:number,y:number,angle:number,pitch:number,slide:number,dragged:boolean}|undefined;
  function start(e:PointerEvent){
    if(motion||(!state.aisleView&&state.zone<0)||!e.isPrimary)return;
    gesture={x:e.clientX,y:e.clientY,angle:dragYaw,pitch:dragTilt,slide,dragged:false};
  }
  function drag(e:PointerEvent){
    if(!gesture||!e.isPrimary)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.dragged&&Math.hypot(dx,dy)<6)return;
    if(!state.aisleView&&!state.seat&&camera.aspect>=1.2)return;
    gesture.dragged=true;
    const parent=canvas.parentElement!;
    if(!parent.hasPointerCapture(e.pointerId))parent.setPointerCapture(e.pointerId);
    if(state.aisleView||state.seat){
      dragYaw=gesture.angle+dx/spanX*3.35;
      dragTilt=clamp(gesture.pitch+dy/spanY*1.65,-.86,.72);
    }else slide=clamp(gesture.slide-dx/spanX*6.6,-blockOffset,blockOffset);
    invalidate();
  }
  function end(){gesture=undefined}
  function key(e:KeyboardEvent){
    if(e.key==="Home"){slide=dragTilt=dragYaw=0}
    else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      const dir=e.key==="ArrowRight"?1:-1;
      if(state.aisleView||state.seat)dragYaw-=dir*.15;
      else slide=clamp(slide+dir*.6,-blockOffset,blockOffset);
    }else return;
    e.preventDefault();invalidate();
  }
  function lost(){notify("fallback")}
  const host=canvas.parentElement!;
  host.addEventListener("pointerdown",start);
  host.addEventListener("pointermove",drag);
  host.addEventListener("pointerup",end);
  host.addEventListener("pointercancel",end);
  host.addEventListener("keydown",key);
  canvas.addEventListener("webglcontextlost",lost);
  return {set,highlight,
    showBlock(direction:number){
      if(state.seat||state.zone<0)return;
      slide=direction*blockOffset;
      motion=reduce.matches?null:{from:{...pose},start:performance.now(),duration:420,fly:false};
      invalidate();
    },
    center(){move(false)},dispose(){
    observer.disconnect();cancelAnimationFrame(frame);
    host.removeEventListener("pointerdown",start);host.removeEventListener("pointermove",drag);
    host.removeEventListener("pointerup",end);host.removeEventListener("pointercancel",end);
    host.removeEventListener("keydown",key);
    canvas.removeEventListener("webglcontextlost",lost);
    if(lastFrame!==-1)room.video.cancelVideoFrameCallback(lastFrame);
    room.dispose();renderer.dispose();
  }};
}
