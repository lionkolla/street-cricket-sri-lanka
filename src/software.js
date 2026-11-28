// Project the same Three.js meshes for browsers without a GPU context.
// The camera is fixed, so the neighborhood only needs rasterizing on resize.
import {Vector3,Color} from 'three';
export function softwareRenderer(canvas){
 const ctx=canvas.getContext('2d'),back=document.createElement('canvas');let cached=false;
 const light=new Vector3(-.55,.7,-.55).normalize();
 function drawMeshes(context,meshes,camera){
 const tris=[],w=canvas.width,h=canvas.height,f=h/(2*Math.tan(camera.fov*Math.PI/360));const v=new Vector3(),ab=new Vector3(),ac=new Vector3();
 for(const mesh of meshes){const g=mesh.geometry,pos=g.attributes.position,index=g.index,color=mesh.material.color??new Color('#c9b184');
 const world=[],cam=[];for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);world.push(v.clone());cam.push(v.clone().applyMatrix4(camera.matrixWorldInverse))}
 for(let i=0;i<(index?.count??pos.count);i+=3){const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
 let poly=[cam[a],cam[b],cam[c]];if(poly.every(p=>p.z>-.12))continue;
 if(poly.some(p=>p.z>-.12)){const clipped=[];for(let j=0;j<3;j++){const p=poly[j],q=poly[(j+1)%3];if(p.z<=-.12)clipped.push(p);if((p.z<=-.12)!==(q.z<=-.12))clipped.push(p.clone().lerp(q,(-.12-p.z)/(q.z-p.z)))}poly=clipped}
 const pts=poly.map(p=>[w/2-f*p.x/p.z,h/2+f*p.y/p.z]);if(pts.every(p=>p[0]<0)||pts.every(p=>p[0]>w)||pts.every(p=>p[1]<0)||pts.every(p=>p[1]>h))continue;
 const n=ab.subVectors(world[b],world[a]).cross(ac.subVectors(world[c],world[a])).normalize();
 const depth=-poly.reduce((s,p)=>s+p.z,0)/poly.length;const col=color.clone().multiplyScalar(.79+Math.max(0,n.dot(light))*.62).lerp(new Color('#f3d0a9'),Math.min(.67,(world[a].y<.02&&world[b].y<.02&&world[c].y<.02?0:depth)*.007));
 // Large ground planes sit below all buildings and people.
 const floor=world[a].y<.02&&world[b].y<.02&&world[c].y<.02;
 tris.push({pts,depth:floor?1000-world[a].y*5:depth,fill:'#'+col.getHexString()})}}
 tris.sort((a,b)=>b.depth-a.depth);for(const {pts,fill} of tris){context.beginPath();pts.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.closePath();context.fillStyle=context.strokeStyle=fill;context.fill();context.lineWidth=.55;context.stroke()}
 }
 return {shadowMap:{},setPixelRatio(){},getPixelRatio:()=>1,setSize(w,h){canvas.width=back.width=w;canvas.height=back.height=h;cached=false},render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld();
 if(!cached){const b=back.getContext('2d');b.clearRect(0,0,back.width,back.height);
 drawMeshes(b,scene.children.filter(m=>m.isMesh&&!m.material.isShaderMaterial&&!m.userData.dynamic),camera);cached=true}
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(back,0,0);
 for(const actor of scene.children.filter(o=>o.isGroup)){const foot=actor.position.clone().project(camera),tip=actor.position.clone().add(new Vector3(1.6,0,1.1)).project(camera);
 const x=(foot.x+1)*canvas.width/2,y=(1-foot.y)*canvas.height/2,dx=(tip.x-foot.x)*canvas.width/2,dy=(foot.y-tip.y)*canvas.height/2;
 ctx.save();ctx.fillStyle='rgba(35,27,31,.34)';ctx.translate(x+dx/2,y+dy/2);ctx.rotate(Math.atan2(dy,dx));ctx.beginPath();ctx.ellipse(0,0,Math.hypot(dx,dy)*.57,Math.max(2,Math.hypot(dx,dy)*.12),0,0,Math.PI*2);ctx.fill();ctx.restore()}
 const actors=[];scene.traverseVisible(m=>{if(m.isMesh&&(m.parent!==scene||m.userData.dynamic))actors.push(m)});drawMeshes(ctx,actors,camera)}}
}
