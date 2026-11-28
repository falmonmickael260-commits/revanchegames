export type CropPoint={x:number;y:number};
export function cropGeometry(width:number,height:number,frameWidth:number,frameHeight:number,quarters:number,zoom:number,offset:CropPoint){
 const swapped=quarters%2!==0;
 const scale=Math.max(frameWidth/(swapped?height:width),frameHeight/(swapped?width:height))*zoom;
 const drawWidth=width*scale,drawHeight=height*scale;
 const maxX=Math.max(0,((swapped?drawHeight:drawWidth)-frameWidth)/2/frameWidth);
 const maxY=Math.max(0,((swapped?drawWidth:drawHeight)-frameHeight)/2/frameHeight);
 return {drawWidth,drawHeight,maxX,maxY,x:Math.max(-maxX,Math.min(maxX,offset.x)),y:Math.max(-maxY,Math.min(maxY,offset.y))};
}
