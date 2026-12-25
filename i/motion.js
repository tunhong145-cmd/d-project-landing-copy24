(() => {
 'use strict';
 const home=document.querySelector('#calculator');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const image=document.querySelector('#stone'),surface=document.querySelector('#glow');
 const ctx=surface.getContext('2d');
 if(!ctx)return;
 const W=1840,H=856, {PI,sin,cos,exp}=Math;
 const x=1417, tone='255,246,181';
 const tower=new Path2D(
   'M'+(x-43)+' 158 l86 0 36 620 h-160Z');
 let t=0,raf=0,prev=0,energy=0,level=.017,aim=.017,visible=true;
 function drawLight(x,y,width,height,alpha,rgb=tone,angle=0){
   if(alpha<.006)return;
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(width,height);
   const a=ctx.createRadialGradient(0,0,0,0,0,1);
   a.addColorStop(0,'rgba(255,255,252,1)');a.addColorStop(.17,'rgba('+rgb+',.83)');
   a.addColorStop(.58,'rgba('+rgb+',.24)');a.addColorStop(1,'rgba('+rgb+',0)');
   ctx.fillStyle=a;ctx.globalAlpha=Math.min(alpha,1);ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 function glint(x,y,s,opacity){
   drawLight(x,y,s*.65,s*.65,opacity*.6);
   drawLight(x,y,s,s*.04,opacity);
   drawLight(x,y,s*.31,s*.024,opacity*.92,tone,PI/2);
 }
 function sheen(y,strength){
   ctx.save();ctx.clip(tower);
   const b=ctx.createLinearGradient(x-28,y-90,x+25,y+68);
   b.addColorStop(0,'rgba('+tone+',0)');b.addColorStop(.45,'rgba('+tone+',.4)');
   b.addColorStop(.5,'white');b.addColorStop(.52,'rgba('+tone+',.65)');b.addColorStop(1,'rgba('+tone+',0)');
   ctx.fillStyle=b;ctx.globalAlpha=strength;ctx.fillRect(1200,0,470,H);ctx.restore();
 }
 function haze(left,y,w,h,color,strength,velocity){
   for(let i=0;i<10;i++){
     const drift=sin(.36*t+i*.06)*velocity;
     drawLight(left+drift+w*i/12,y+sin(i*8.7+t*.24)*h*.56,w*.25,h*(.7+cos(i*5)*.3),strength*(.7+.3*sin(t*.5+i)),color);
   }
 }
 function render(now){
   raf=requestAnimationFrame(render);
   if(prev && now-prev<32)return;
   const dt=prev?Math.min(.08,(now-prev)/1000):0;
   t+=dt;prev=now;energy*=exp(-dt*1.86);level+=(aim-level)*(1-exp(-dt*6));
   ctx.setTransform(surface.width/W,0,0,surface.height/H,0,0);ctx.clearRect(0,0,W,H);
   ctx.globalCompositeOperation='screen';
   const y=495+292*cos(t*.98);
   const yActive=y*(1-energy)+(711-level*477)*energy;
   sheen(yActive,.29+energy*.32);
    drawLight(1712,78,325,282,.39+.22*sin(t*1.45)+.19*energy);
    for(let i=0;i<5;i++)drawLight(1712,78,473,10,.28+.09*sin(t*2+i),tone,PI*(t*.025+i/5));
    glint(1380,343,135,.44+.3*sin(t*1.5)+.21*energy);
    haze(621+130*level,518,602,164,'255,253,245',.17,117);
 }
 function sync(){
   if(!visible||home.hidden||document.hidden||reduced.matches||!surface.clientWidth||!image.naturalWidth){
     cancelAnimationFrame(raf);prev=raf=0;ctx.resetTransform();ctx.clearRect(0,0,surface.width,surface.height);
     image.style.transform='';return;
   }
   const size=Math.round(Math.min(surface.clientWidth*Math.min(3,devicePixelRatio),1320));
   if(surface.width!==size){surface.width=size;surface.height=Math.round(size*H/W)}
   if(!raf)raf=requestAnimationFrame(render);
 }
 window.addEventListener('city-pulse',e=>{aim=e.detail.level;energy=1});
 image.style.transformOrigin='79% 5%';
 image.addEventListener('load',sync);reduced.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 new ResizeObserver(sync).observe(image);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(image);
 new MutationObserver(sync).observe(home,{attributeFilter:['hidden']});
 sync();
})();
