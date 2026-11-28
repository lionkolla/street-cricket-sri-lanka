// Coordinates are in the half-resolution reference plate. Each patch ends
// at the shoreline or a palm trunk so solid scenery stays registered.
const patches=[
 [[0,218],[20,218],[16,273],[0,281]],
 [[43,218],[111,218],[111,256],[44,272]],
 [[128,218],[216,218],[216,236],[129,255]],
 [[240,218],[276,218],[276,225],[240,232]],
 [[287,218],[304,218],[304,221],[287,224]]
];
export function createOcean(field){
 const layer=document.createElement('canvas');
 layer.id='ocean';layer.setAttribute('aria-hidden','true');field.before(layer);
 const area={x:0,y:216,w:308,h:68},scale=2;
 layer.width=area.w*scale;layer.height=area.h*scale;
 const ctx=layer.getContext('2d'),plate=new Image();let ready=false,last=-1;
 const mask=document.createElement('canvas');mask.width=layer.width;mask.height=layer.height;
 const stencil=mask.getContext('2d');for(const poly of patches){stencil.beginPath();poly.forEach(([x,y],i)=>stencil[i?'lineTo':'moveTo']((x-area.x)*scale,(y-area.y)*scale));stencil.closePath();stencil.fill()}
 plate.onload=()=>{ready=true};plate.src='/galle-sunset.webp';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 return function update(time,w,h){
 const fit=Math.max(w/1536,h/1024);
 const rect=[(w-1536*fit)/2,(h-1024*fit)/2+area.y*scale*fit,layer.width*fit,layer.height*fit];
 if(layer.dataset.size!==w+'x'+h){layer.dataset.size=w+'x'+h;['left','top','width','height'].forEach((k,i)=>layer.style[k]=rect[i]+'px')}
 if(!ready||reduced.matches){layer.hidden=true;return}
 layer.hidden=false;if(time-last<1/24)return;last=time;
 ctx.clearRect(0,0,layer.width,layer.height);
 for(let row=0;row<layer.height;row+=2){
 const depth=row/layer.height;
 const wave=Math.sin(row*.095-time*2.4)+.45*Math.sin(row*.23-time*3.6);
 const dx=wave*(.9+3.4*depth),dy=(.42+1.9*depth)*Math.sin(row*.12-time*2.5);
 ctx.drawImage(plate,0,area.y*scale+row+dy,layer.width+12,2,dx-4,row,layer.width+12,2);
 }
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.globalCompositeOperation='source-over';
 }
}
