(()=>{
'use strict';
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=t=>t*t*(3-2*t);
function printPoster(el){
 const w=el.offsetWidth,h=el.offsetHeight,canvas=document.createElement('canvas');
 canvas.width=2*w;canvas.height=2*h;
 const g=canvas.getContext('2d');g.scale(2,2);
 g.fillStyle=getComputedStyle(el).backgroundColor;g.fillRect(0,0,w,h);
 const box=el.querySelector('.poster-image'),img=box.firstChild,style=getComputedStyle(img);
 if(img.naturalWidth){
  const a=box.offsetWidth,b=box.offsetHeight,s=Math.max(a/img.naturalWidth,b/img.naturalHeight);
  g.save();g.translate(box.offsetLeft+a/2,box.offsetTop+b/2);
  const m=new DOMMatrix(getComputedStyle(box).transform);g.transform(m.a,m.b,m.c,m.d,0,0);
  if(el.classList.contains('cat-0'))g.ellipse(0,0,a*.41,b*.44,0,0,2*Math.PI);
  else if(el.classList.contains('cat-1'))g.roundRect(-a/2,-b/2,a,b,[a/2,a/2,0,0]);
  else g.rect(-a/2,-b/2,a,b);
  g.clip();g.filter=style.filter;g.globalCompositeOperation=getComputedStyle(box).mixBlendMode==='multiply'?'multiply':'source-over';
  g.drawImage(img,-s*img.naturalWidth/2,-b/2+(b-s*img.naturalHeight)*parseFloat(style.objectPosition.split(' ')[1])/100,s*img.naturalWidth,s*img.naturalHeight);g.restore();
 }
 g.fillStyle='#090909';g.textBaseline='middle';
 for(const node of el.querySelectorAll('.poster-top span,b,.poster-tag')){
  const css=getComputedStyle(node),r=node.getBoundingClientRect(),b=el.getBoundingClientRect();
  g.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;g.letterSpacing=css.letterSpacing;
  g.textAlign='center';g.fillText(node.textContent.toUpperCase(),r.left-b.left+r.width/2,r.top-b.top+r.height*.52,r.width);
 }
 const top=el.querySelector('.poster-top');g.fillRect(top.offsetLeft,top.offsetTop+top.offsetHeight-1,top.offsetWidth,1);
 return canvas;
}
// Texture each moving triangle from the original print. Fold depth controls paint order and light.
function mesh(el,ctx){
 const ink=printPoster(el),w=ink.width/2,h=ink.height/2,points=[],faces=[],nx=10,ny=14;
 let seed=137;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647-.5);
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const x=((i+(i&&i<nx?rand()*.64:0))/nx-.5)*w,y=((j+(j&&j<ny?rand()*.64:0))/ny-.5)*h;
  const angle=Math.atan2(y,x)+rand()*.62,r=Math.hypot(x,y)/w,phi=r*3.95+rand()*.78;
  const R=w*(.17+rand()*.05),k=points.length;
  points.push({x,y,u:2*x+w,v:2*y+h,dx:Math.sin(phi)*Math.cos(angle)*R,dy:Math.sin(phi)*Math.sin(angle)*R,dz:Math.cos(phi)*R,crease:rand(),r});
  if(i&&j){const a=k-nx-2,b=a+1,c=k-1;faces.push(...(rand()>0?[[a,b,k],[a,k,c]]:[[a,b,c],[b,k,c]]))}
 }
 return t=>{
  const tilt=t*1.05,ct=Math.cos(tilt),st=Math.sin(tilt);
  for(const p of points){
   const f=smooth(clamp(t+(p.r-.38+p.crease*.45)*t*(1-t)*1.65)),fold=Math.sin(f*Math.PI)*p.crease*w;
   p.X=p.x*(1-f)+f*(p.dx*ct-p.dz*st)+fold*.21;
   p.Y=p.y*(1-f)+f*p.dy-fold*.16;
   p.Z=fold*.43+f*(p.dz*ct+p.dx*st);
  }
  const z=f=>points[f[0]].Z+points[f[1]].Z+points[f[2]].Z;
  faces.sort((a,b)=>z(a)-z(b));
  for(const face of faces){
   const [a,b,c]=face.map(i=>points[i]);
   const x=b.X-a.X,y=b.Y-a.Y,z=b.Z-a.Z,X=c.X-a.X,Y=c.Y-a.Y,Z=c.Z-a.Z;
   const u=b.u-a.u,v=b.v-a.v,U=c.u-a.u,V=c.v-a.v,det=u*V-v*U;
   const A=(x*V-X*v)/det,B=(y*V-Y*v)/det,C=(X*u-x*U)/det,D=(Y*u-y*U)/det;
   const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X;
   if(Math.abs(nz)<.01)continue;
   const light=(.78*Math.abs(nz)-Math.sign(nz)*(.36*nx+.52*ny))/Math.hypot(nx,ny,nz);
   ctx.save();ctx.beginPath();
   const mx=(a.X+b.X+c.X)/3,my=(a.Y+b.Y+c.Y)/3;
   for(const p of [a,b,c]){const bleed=.85/Math.max(1,Math.hypot(p.X-mx,p.Y-my));ctx.lineTo(p.X+(p.X-mx)*bleed,p.Y+(p.Y-my)*bleed)}
   ctx.closePath();ctx.clip();ctx.transform(A,B,C,D,a.X-A*a.u-C*a.v,a.Y-B*a.u-D*a.v);
   ctx.drawImage(ink,0,0);
   const shade=(light-.78)*Math.min(1,t*5);
   ctx.fillStyle=shade>0?'rgba(255,255,255,'+shade*1.65+')':'rgba(0,0,0,'+Math.max(0,-shade*.53)+')';
   ctx.fill();ctx.restore();
  }
 };
}
window.throwPoster=async(el,reel,target)=>{
 const r=el.getBoundingClientRect(),size=Math.ceil(r.height*1.45),dpr=Math.min(devicePixelRatio,2),canvas=document.createElement('canvas');
 canvas.width=canvas.height=Math.ceil(size*dpr);
 canvas.style.cssText=`position:fixed;inset:0 auto auto 0;width:${size}px;height:${size}px;pointer-events:none;z-index:1250;filter:drop-shadow(0 10px 10px #0004)`;
 const ctx=canvas.getContext('2d'),draw=mesh(el,ctx);
 ctx.scale(dpr,dpr);ctx.translate(size/2,size/2);
 const startY=scrollY,endY=startY+target.getBoundingClientRect().top,from=r.top+r.height/2;
 document.body.append(canvas);reel.classList.add('tossing');
 try{await new Promise(resolve=>{
  const start=performance.now();let folded=false;
  function frame(now){
   const elapsed=now-start,t=clamp(elapsed/615),drop=clamp((elapsed-615)/690);
   const lift=-r.width*.19*Math.sin(drop*Math.PI),down=(innerHeight-from+r.width*.3)*drop*drop;
   const X=r.left+r.width/2-size/2+Math.sin(drop*Math.PI)*r.width*.15,Y=from-size/2+lift+down;
   canvas.style.transform=`translate3d(${X}px,${Y}px,0) rotate(${t*t*46+drop*390}deg)`;
   if(!folded){folded=t===1;ctx.clearRect(-size/2,-size/2,size,size);draw(t)}
   if(drop)window.scrollTo({top:startY+(endY-startY)*smooth(drop),behavior:'instant'});
   if(drop===1)resolve();else requestAnimationFrame(frame);
  }
  frame(start);
 })}finally{canvas.remove()}
};
})();

