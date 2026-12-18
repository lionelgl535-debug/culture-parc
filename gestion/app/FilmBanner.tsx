import type {Banner} from "@/lib/programme";

export const defaultBanner:Banner={x:50,y:25,zoom:100,showTitle:true,fit:false};

type Props={src:string,title:string,genre:string,duration:string,settings?:Banner};

export function FilmBanner({src,title,genre,duration,settings=defaultBanner}:Props){
  const position=settings.x+"% "+settings.y+"%";
  const source=settings.image||src;
  return <div className="film-banner">
    <div className="banner-art">
      {settings.fit?<><img className="banner-backdrop" alt="" draggable={false} src={source}/>
        <img className="banner-whole" alt="" draggable={false} src={source}/></>:
      <img alt="" draggable={false} src={source}
        style={{objectPosition:position,transformOrigin:position,transform:"scale("+settings.zoom/100+")"}}/>}
      {settings.showTitle&&<b className="banner-name">{title}</b>}
    </div>
    <div className="banner-details"><b>{duration}</b><div>{genre}</div></div>
  </div>
}
