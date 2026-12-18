// Keep the original aspect ratio and leave headroom below the 5 MiB storage limit.
const maxEdge=2400;
const targetBytes=2*1024*1024;
export type Poster={blob:Blob,width:number,height:number};

export async function preparePoster(file:File,signal:AbortSignal):Promise<Poster>{
  const image=new Image();
  const url=URL.createObjectURL(file);
  try{
    image.src=url;
    await image.decode();
    signal.throwIfAborted();
    const w=image.naturalWidth,h=image.naturalHeight;
    if(!w||!h)throw Error();
    let scale=Math.min(1,maxEdge/Math.max(w,h));
    if(scale===1&&file.size<=targetBytes&&["image/jpeg","image/png","image/webp"].includes(file.type)){
      return {blob:file,width:w,height:h};
    }
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");
    if(!ctx)throw Error();
    try{
      for(;;){
        signal.throwIfAborted();
        const width=canvas.width=Math.max(1,Math.round(w*scale));
        const height=canvas.height=Math.max(1,Math.round(h*scale));
        ctx.imageSmoothingQuality="high";
        ctx.drawImage(image,0,0,width,height);
        // Browsers without WebP encoding fall back to PNG.
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",0.92));
        if(!blob||!blob.size)throw Error();
        if(blob.size<=targetBytes)return {blob,width,height};
        if(width===1&&height===1)throw Error();
        scale*=Math.min(0.85,Math.sqrt(targetBytes/blob.size)*0.96);
      }
    }finally{canvas.width=canvas.height=0}
  }finally{URL.revokeObjectURL(url)}
}
