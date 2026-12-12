// ---- painted flats: hand-drawn 2D art stood up in the scene by the camera ----
// A plain front, drawn directly (no bitmaps): plaster and timber, stone base, windows, door, sign.
function facadeArt(c,w,h,o={}){const base=o.base??0,r=mulberry(o.seed||4);
  if(o.stone){blocks(c,0,0,w,h,{bw:30,bh:16,cols:o.stoneCols||['#e8e2d3','#dcd5c4','#efe9dc'],mortar:o.mortar||'#b5ad9c',seed:o.seed||3,crack:.06});outline(c,cc=>cc.rect(0,0,w,h),3);}
  else if(o.planks){planks(c,0,0,w,h,{pw:28,seed:o.seed||8,cols:o.planks});outline(c,cc=>cc.rect(0,0,w,h),3);}
  else{cel(c,cc=>cc.rect(0,0,w,h-base),o.plaster||'#efdfbc',{shade:dk(o.plaster||'#efdfbc',.9),k:10,lw:3,tex:cc=>{cc.fillStyle='rgba(120,90,50,.08)';for(let i=0;i<w*h/1800;i++){cc.beginPath();cc.ellipse(r()*w,r()*(h-base),6+r()*14,3+r()*5,0,0,7);cc.fill();}}});
    if(base){blocks(c,0,h-base,w,base,{bw:28,bh:14,cols:['#bdb4a3','#aca392','#c9c0ae','#b3aa98'],mortar:'#7d7464',seed:(o.seed||1)+5,crack:.1,moss:.08});outline(c,cc=>cc.rect(0,h-base,w,base),3);}
    if(o.timber!==false){const tb=o.timberCol||'#6b4429';beam(c,0,6,w,6,10,tb);if(base)beam(c,-4,h-base-4,w+4,h-base-4,12,tb);const nb=o.posts||Math.max(2,Math.round(w/110));
      for(let i=0;i<=nb;i++){const x=i===0?5:i===nb?w-5:i*w/nb;beam(c,x,0,x,h-base,9,tb);}if(o.floor)beam(c,-4,o.floor,w+4,o.floor,11,tb);
      (o.braces||[]).forEach(([x0,y0,x1,y1])=>beam(c,x0,y0,x1,y1,6,tb));}}
  (o.wins||[]).forEach(q=>windowD(c,q[0],q[1],q[2]||46,q[3]||56,{shutters:q[4]??o.shutters,box:q[5],arch:q[6]}));
  if(o.door)doorD(c,o.door[0],h-o.door[2],o.door[1],o.door[2],o.doorCol||'#6b4429',{frame:o.frame||'#b9b0a0'});
  if(o.roof)roofTri(c,0,0,w,o.roof[0],o.roof[1],o.seed||5);
  if(o.sign)signBoard(c,...o.sign);if(o.extra)o.extra(c,w,h);}
// planeCtx: the art draws in its own 2D coordinates and every point lands on a plane in the scene
function planeCtx(R,map,k){let M=[1,0,0,1,0,0],lw=1,cx=0,cy=0,sx0=0,sy0=0,has=false;const st=[];
  const T=(x,y)=>map(M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]);
  const L=(x,y)=>{const q=T(x,y);has?R.lineTo(q[0],q[1]):R.moveTo(q[0],q[1]);has=true;cx=x;cy=y;};
  function ell(x,y,rx,ry,rot,a0,a1,ccw){let sw=a1-a0;if(!ccw&&sw<0)sw=sw%(2*Math.PI)+2*Math.PI;if(ccw&&sw>0)sw=sw%(2*Math.PI)-2*Math.PI;if(Math.abs(a1-a0)>=2*Math.PI)sw=ccw?-2*Math.PI:2*Math.PI;
    const n=Math.max(6,Math.ceil(Math.abs(sw)/(Math.PI/18))),cr=Math.cos(rot),sr=Math.sin(rot);for(let i=0;i<=n;i++){const a=a0+sw*i/n,ex=Math.cos(a)*rx,ey=Math.sin(a)*ry;L(x+ex*cr-ey*sr,y+ex*sr+ey*cr);}}
  const width=()=>{const ink=R.strokeStyle===INK||R.strokeStyle==='#3b2a1e';if(lw<=3.6)return lw*1.1;if(ink&&lw>5)return(lw-5)*k*.8+5.5;return lw*k*.8;};
  const P={beginPath(){R.beginPath();has=false;},closePath(){R.closePath();cx=sx0;cy=sy0;},
    moveTo(x,y){const q=T(x,y);R.moveTo(q[0],q[1]);has=true;cx=sx0=x;cy=sy0=y;},lineTo(x,y){L(x,y);},
    quadraticCurveTo(qx,qy,x,y){const x0=cx,y0=cy;for(let i=1;i<=10;i++){const t=i/10,a=(1-t)*(1-t),b=2*(1-t)*t,c2=t*t;L(a*x0+b*qx+c2*x,a*y0+b*qy+c2*y);}},
    bezierCurveTo(ax,ay,bx,by,x,y){const x0=cx,y0=cy;for(let i=1;i<=14;i++){const t=i/14,u=1-t;L(u*u*u*x0+3*u*u*t*ax+3*u*t*t*bx+t*t*t*x,u*u*u*y0+3*u*u*t*ay+3*u*t*t*by+t*t*t*y);}},
    arc(x,y,r,a0,a1,ccw){ell(x,y,r,r,0,a0,a1,ccw);},ellipse(x,y,rx,ry,rot,a0,a1,ccw){ell(x,y,rx,ry,rot,a0,a1,ccw);},
    arcTo(x1,y1,x2,y2,r){const ax=cx-x1,ay=cy-y1,bx=x2-x1,by=y2-y1,la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);if(!la||!lb||!r){L(x1,y1);return;}
      const ux=ax/la,uy=ay/la,vx=bx/lb,vy=by/lb,th=Math.acos(Math.max(-1,Math.min(1,ux*vx+uy*vy)));if(th<1e-3||Math.abs(th-Math.PI)<1e-3){L(x1,y1);return;}
      const d=r/Math.tan(th/2),hx=ux+vx,hy=uy+vy,hl=Math.hypot(hx,hy),cd=r/Math.sin(th/2),ccx=x1+hx/hl*cd,ccy=y1+hy/hl*cd,t1=[x1+ux*d,y1+uy*d],t2=[x1+vx*d,y1+vy*d];
      L(t1[0],t1[1]);ell(ccx,ccy,r,r,0,Math.atan2(t1[1]-ccy,t1[0]-ccx),Math.atan2(t2[1]-ccy,t2[0]-ccx),ux*vy-uy*vx>0);},
    rect(x,y,w,h){P.moveTo(x,y);L(x+w,y);L(x+w,y+h);L(x,y+h);P.closePath();},
    fill(r){r?R.fill(r):R.fill();},stroke(){R.lineWidth=width();R.stroke();},clip(r){r?R.clip(r):R.clip();},
    save(){R.save();st.push([M.slice(),lw]);},restore(){R.restore();const s=st.pop();if(s){M=s[0];lw=s[1];}},
    translate(x,y){M[4]+=M[0]*x+M[2]*y;M[5]+=M[1]*x+M[3]*y;},scale(a,b){M[0]*=a;M[1]*=a;M[2]*=b;M[3]*=b;},
    rotate(a){const c=Math.cos(a),s=Math.sin(a),[m0,m1,m2,m3]=M;M[0]=m0*c+m2*s;M[1]=m1*c+m3*s;M[2]=-m0*s+m2*c;M[3]=-m1*s+m3*c;},
    fillRect(x,y,w,h){R.save();P.beginPath();P.rect(x,y,w,h);R.fill();R.restore();},strokeRect(x,y,w,h){P.beginPath();P.rect(x,y,w,h);P.stroke();},
    measureText(t){return R.measureText(t);},
    fillText(t,x,y){const a=T(x,y),b=T(x+1,y),d=T(x,y+1);R.save();R.transform(b[0]-a[0],b[1]-a[1],d[0]-a[0],d[1]-a[1],a[0],a[1]);R.fillText(t,0,0);R.restore();},
    createLinearGradient(x0,y0,x1,y1){const a=T(x0,y0),b=T(x1,y1);return R.createLinearGradient(a[0],a[1],b[0],b[1]);},
    createRadialGradient(x0,y0,r0,x1,y1,r1){const a=T(x0,y0),b=T(x1,y1);return R.createRadialGradient(a[0],a[1],r0*k,b[0],b[1],r1*k);},
    drawImage(){},setLineDash(a){R.setLineDash(a.map(v=>v*k));}};
  for(const p of['fillStyle','strokeStyle','globalAlpha','lineJoin','lineCap','font','textAlign','textBaseline','globalCompositeOperation','filter'])Object.defineProperty(P,p,{get:()=>R[p],set:v=>{R[p]=v;}});
  Object.defineProperty(P,'lineWidth',{get:()=>lw,set:v=>{lw=v;}});return P;}
// a plane: origin O, art x along U, art y runs down along -V (world up); 1 art unit = 1 world unit
function onPlane(c,O,U,V,draw){const map=(u,v)=>{const q=v3p([O[0]+U[0]*u-V[0]*v,O[1]+U[1]*u-V[1]*v,O[2]+U[2]*u-V[2]*v]);return[q[0],q[1]];};draw(planeCtx(c,map,v3k(O)));}
// facing the camera at depth z: art point (ax,ay) lands at world x = x+(ax-artX), y = (artBase-ay)*sc
const front=(c,x,z,artX,artBase,draw,sc=1)=>onPlane(c,[x,artBase*sc,z],[sc,0,0],[0,sc,0],p=>{p.translate(-artX,0);draw(p);});
// a wall running back into the scene from z0, at world x (art x runs away from the camera)
const sideZ=(c,x,z0,h,draw)=>onPlane(c,[x,h,z0],[0,0,1],[0,1,0],draw);
// standing billboard props (barrels, benches, carts) at a ground point; art drawn upward from (0,0)
const prop=(c,x,z,draw,sc=1)=>front(c,x,z,0,0,draw,sc);

// ground painted in screen space: stones sized by depth, nothing repeats
function paintGround(c,C,o={}){const r=mulberry(o.seed||5),y0=o.y0??-20,y1=H+20;
  c.fillStyle=o.base||'#8f7a5a';c.fillRect(XL,y0,XW,y1-y0);
  let y=y0;while(y<y1){const k=C.F/groundZ(C,Math.max(y,C.cy-C.F*.3)),s=(o.stone||13)*k,h=s*.55;let x=XL-r()*s;
    while(x<W+EXT+s){const w=s*(.75+r()*.5),col=o.cols[Math.floor(r()*o.cols.length)];
      c.fillStyle=col;c.beginPath();c.ellipse(x+w/2,y,w*.46,h*.42,0,0,7);c.fill();
      c.fillStyle='rgba(255,250,230,.16)';c.beginPath();c.ellipse(x+w/2-w*.08,y-h*.1,w*.26,h*.16,0,0,7);c.fill();
      c.strokeStyle='rgba(70,50,30,.34)';c.lineWidth=Math.max(1,k*.45);c.beginPath();c.ellipse(x+w/2,y,w*.46,h*.42,0,0,7);c.stroke();x+=w;}
    y+=h*.82;}
  for(const p of o.wear||[])groundBlob(c,p[0],p[1],p[2],p[3]||'rgba(150,118,80,.4)',p[4]);}
function groundBlob(c,x,z,r,col,ry){const pts=[];for(let i=0;i<36;i++){const a=i/36*6.283,kk=1+.12*Math.sin(i*1.7+x*.01)+.06*Math.sin(i*3.1+z*.02);pts.push(v3p([x+Math.cos(a)*r*kk,0,z+Math.sin(a)*(ry??r*.6)*kk]));}
  c.fillStyle=col;c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fill();}
function grassBed(c,pts,seed){const q=pts.map(p=>v3p([p[0],0,p[1]]));cel(c,cc=>{q.forEach((p,i)=>i?cc.lineTo(p[0],p[1]):cc.moveTo(p[0],p[1]));cc.closePath();},'#7d9a4e',{shade:'#6b8a40',k:6,lw:2.4,tex:cc=>{const r=mulberry(seed);const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);for(let i=0;i<260;i++){const x=Math.min(...xs)+r()*(Math.max(...xs)-Math.min(...xs)),y=Math.min(...ys)+r()*(Math.max(...ys)-Math.min(...ys));cc.strokeStyle=r()<.5?'rgba(40,70,20,.35)':'rgba(200,230,140,.3)';cc.lineWidth=1.4;cc.beginPath();cc.moveTo(x,y);cc.lineTo(x+(r()-.5)*4,y-5-r()*7);cc.stroke();}}});}
function groundShadow(c,x0,x1,z,d=40,a=.3){const A=v3p([x0,0,z]),B=v3p([x1,0,z]),Cq=v3p([x1,0,z-d]),D=v3p([x0,0,z-d]);
  const g=c.createLinearGradient(0,A[1],0,D[1]);g.addColorStop(0,`rgba(40,26,14,${a})`);g.addColorStop(1,'rgba(40,26,14,0)');c.fillStyle=g;c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.lineTo(Cq[0],Cq[1]);c.lineTo(D[0],D[1]);c.closePath();c.fill();}
function tuftsAlong(c,x0,x1,z,seed){const r=mulberry(seed);for(let x=x0;x<x1;x+=24+r()*60){const q=v3p([x,0,z-2]),k=v3k([x,0,z]);c.save();c.translate(q[0],q[1]);c.scale(k*.55,k*.55);tuft(c,0,0,1,r()<.5?'#7f9a4c':'#8fa85a');c.restore();}}
// side walls, gables, turrets, hoods: plain 2D drawings
function plasterWall(p,w,h,o={}){const base=o.base||0,col=o.col||'#e6d2aa';cel(p,c=>c.rect(0,0,w,h-base),col,{shade:dk(col,.88),k:10,lw:3});
  if(base){blocks(p,0,h-base,w,base,{bw:34,bh:15,cols:['#b9ad98','#a99d88','#c7bba6','#b0a48f'],mortar:'#776c5a',seed:o.seed||14,crack:.1,moss:.06});outline(p,c=>c.rect(0,h-base,w,base),3);}
  beam(p,0,5,w,5,11);if(base)beam(p,-4,h-base-3,w+4,h-base-3,13);for(const x of o.posts||[5,w/2,w-5])beam(p,x,0,x,h-base,10);
  if(o.gable)cel(p,c=>{c.moveTo(-6,2);c.lineTo(w/2,-o.gable);c.lineTo(w+6,2);c.closePath();},col,{shade:dk(col,.85),k:8,lw:3,tex:c=>{beam(c,w/2,-o.gable,w/2,2,8);}});
  if(o.gable&&o.roofCol){for(const s of[0,1])cel(p,c=>{const x0=s?w/2:-14,x1=s?w+14:w/2;c.moveTo(s?w/2:-16,s?-o.gable:4);c.lineTo(s?w+16:w/2,s?4:-o.gable);c.lineTo(s?w+16:w/2,s?14:-o.gable+12);c.lineTo(s?w/2:-16,s?-o.gable+12:14);c.closePath();},o.roofCol,{shade:dk(o.roofCol,.8),k:3,lw:3});}
  for(const q of o.wins||[])windowD(p,q[0],q[1],q[2]||46,q[3]||56,{box:q[4],arch:q[5],shutters:q[6]});
  if(o.door)doorD(p,o.door[0],h-o.door[2],o.door[1],o.door[2],o.doorCol||'#6b4429',{frame:'#b9b0a0'});}
function stoneWall(p,w,h,o={}){blocks(p,0,0,w,h,{bw:o.bw||34,bh:o.bh||17,cols:o.cols||['#b3aa98','#a59c8a','#bfb6a4','#aaa18f'],mortar:o.mortar||'#6f6656',seed:o.seed||31,crack:.1,moss:.12});outline(p,c=>c.rect(0,0,w,h),3);
  if(o.cap)cel(p,c=>c.rect(-6,-10,w+12,12),'#c9c0ae',{shade:'#a9a090',k:3,lw:3});}
function turretCard(p,w,h,roofH,roof='#62774c',seed=21){const curve=w*.18;
  cel(p,c=>{c.moveTo(-w/2,-h);c.lineTo(-w/2,0);c.quadraticCurveTo(0,curve,w/2,0);c.lineTo(w/2,-h);c.closePath();},'#c2b9a6',{lw:3,tex:c=>{blocks(c,-w/2,-h,w,h+curve,{bw:26,bh:14,cols:['#c2b9a6','#b5ac99','#ccc3b0'],mortar:'#7d7464',seed,moss:.08});
    const g=c.createLinearGradient(-w/2,0,w/2,0);g.addColorStop(0,'rgba(30,18,8,.38)');g.addColorStop(.35,'rgba(30,18,8,0)');g.addColorStop(.6,'rgba(255,240,210,.12)');g.addColorStop(1,'rgba(30,18,8,.48)');c.fillStyle=g;c.fillRect(-w/2,-h,w,h+curve);
    windowD(c,-14,-h*.62,28,44,{arch:true});}});
  cel(p,c=>{c.moveTo(-w/2-12,-h+4);c.quadraticCurveTo(0,-h+4+curve*.9,w/2+12,-h+4);c.lineTo(0,-h-roofH);c.closePath();},roof,{shade:dk(roof,.78),hi:lt(roof,.16),k:10,lw:3,tex:c=>shingleTex(c,-w/2-12,-h-roofH,w/2+12,-h+curve+4,14,dk(roof,.9),seed+12)});}
function doorHood(p,x,y,w,col='#62774c'){cel(p,c=>{c.moveTo(x-w/2-10,y);c.lineTo(x,y-34);c.lineTo(x+w/2+10,y);c.lineTo(x+w/2+10,y+10);c.lineTo(x-w/2-10,y+10);c.closePath();},col,{shade:dk(col,.8),hi:lt(col,.15),k:4,lw:3,tex:c=>shingleTex(c,x-w/2-10,y-34,x+w/2+10,y+10,10,dk(col,.9),7)});
  for(const s of[-1,1]){beam(p,x+s*(w/2+4),y+10,x+s*(w/2+4),y+34,6);beam(p,x+s*(w/2+4),y+34,x+s*(w/2-14),y+10,5);}}
function benchArt(p,w=120){cel(p,c=>rr(c,-w/2,-44,w,12,3),'#8a6a40',{shade:'#6e5232',k:2,lw:3});for(const s of[-1,1])cel(p,c=>c.rect(s*(w/2-12)-5,-34,10,34),'#6b4a2e',{lw:2.4});}
function cartArt(p){cel(p,c=>rr(c,-70,-96,140,50,4),'#8a6a40',{shade:'#6e5232',k:4,lw:3,tex:c=>{for(let x=-60;x<70;x+=26)inkLine(c,[x,-96,x,-46],1.6,'rgba(46,32,24,.35)');}});
  for(const[x,y]of[[-30,-104],[0,-110],[28,-102]])cel(p,c=>c.ellipse(x,y,22,14,0,0,7),'#d8b65a',{shade:'#b8963a',k:3,lw:2.4});
  cel(p,c=>c.arc(-36,-34,34,0,7),'#7a5432',{shade:'#5a3c22',k:3,lw:3,tex:c=>{for(let i=0;i<6;i++){const a=i*Math.PI/3;inkLine(c,[-36,-34,-36+Math.cos(a)*30,-34+Math.sin(a)*30],3,'#5a3c22');}}});
  inkLine(p,[70,-60,140,-30],8,'#6b4a2e');}
function wellArt2(p){const rx=54,ry=20,h=34;cel(p,c=>{c.ellipse(0,0,rx,ry,0,0,Math.PI);c.lineTo(-rx,-h);c.ellipse(0,-h,rx,ry,0,Math.PI,0,true);c.closePath();},'#a69f93',{shade:'#857e72',k:8,lw:3,tex:c=>{for(let i=1;i<3;i++){c.strokeStyle='rgba(60,50,40,.5)';c.lineWidth=1.5;c.beginPath();c.ellipse(0,-h*i/3,rx,ry,0,0,Math.PI);c.stroke();}}});
  cel(p,c=>c.ellipse(0,-h,rx,ry,0,0,7),'#bdb6aa',{lw:3});cel(p,c=>c.ellipse(0,-h,rx*.76,ry*.7,0,0,7),'#2f4652',{lw:2.4});
  for(const s of[-1,1])beam(p,s*rx*.82,-h,s*rx*.82,-h-66,8);
  cel(p,c=>{c.moveTo(-rx*1.1,-h-58);c.lineTo(0,-h-90);c.lineTo(rx*1.1,-h-58);c.lineTo(rx*1.1,-h-50);c.lineTo(-rx*1.1,-h-50);c.closePath();},'#8a5a3a',{shade:'#6e4630',k:4,lw:3,tex:c=>shingleTex(c,-rx*1.1,-h-90,rx*1.1,-h-50,9,'#7a4e32',3)});
  beam(p,-rx*.8,-h-44,rx*.8,-h-44,5);inkLine(p,[0,-h-44,0,-h-22],1.4,'#3a3026');cel(p,c=>rr(c,-8,-h-26,16,14,2),'#7a5a3a',{lw:2});}
function lampArt(p){beam(p,0,0,0,-128,7,'#3a3633');beam(p,0,-126,18,-126,4,'#3a3633');p.save();p.translate(18,-112);lanternD(p,0,0,true);p.restore();}
function noticeArt(p){for(const x of[-62,62])beam(p,x,0,x,-150,8);cel(p,c=>c.rect(-76,-146,152,84),'#8a6a40',{shade:'#6e5232',k:4,lw:3,tex:c=>{const r=mulberry(4);for(let i=0;i<6;i++){c.save();c.translate(-66+(i%3)*46,-138+Math.floor(i/3)*38);c.rotate((r()-.5)*.2);c.fillStyle=['#f3ead2','#efe0c0','#f6f0dc'][i%3];c.fillRect(0,0,34,30);c.fillStyle='rgba(60,40,20,.5)';for(let l=0;l<3;l++)c.fillRect(5,7+l*7,24-r()*10,2);c.fillStyle='#b8473a';c.beginPath();c.arc(17,3,3,0,7);c.fill();c.restore();}}});
  cel(p,c=>{c.moveTo(-86,-146);c.lineTo(0,-170);c.lineTo(86,-146);c.lineTo(86,-140);c.lineTo(-86,-140);c.closePath();},'#7a4e32',{lw:3});}
function stallArt(p,w=190){cel(p,c=>c.rect(-w/2,-56,w,56),'#8a6a40',{shade:'#6e5232',k:4,lw:3,tex:c=>{for(let x=-w/2+20;x<w/2;x+=30)inkLine(c,[x,-56,x,0],1.4,'rgba(46,32,24,.3)');}});
  for(let i=0;i<6;i++)cel(p,c=>c.ellipse(-w/2+24+i*28,-62,12,8,0,0,7),['#d9a441','#c0392b','#e3b23c','#7da756','#d9a441','#c0392b'][i],{lw:1.8});
  for(const s of[-1,1])beam(p,s*(w/2-6),0,s*(w/2-6),-156,7);
  cel(p,c=>{c.moveTo(-w/2-14,-150);c.lineTo(w/2+14,-150);c.lineTo(w/2+20,-122);c.lineTo(-w/2-20,-122);c.closePath();},'#f3e6c6',{lw:3,tex:c=>{for(let i=0;i<8;i++){c.fillStyle='#b8473a';c.fillRect(-w/2-20+i*(w+40)/8,-150,(w+40)/16,28);}}});
  for(let i=0;i<8;i++)cel(p,c=>c.arc(-w/2-20+(i+.5)*(w+40)/8,-122,(w+40)/16,0,Math.PI),i%2?'#f3e6c6':'#b8473a',{lw:2});}
// keep-clear aprons in front of doors and exits: props and obstacles must stay out (checked at load)
const APRON={};
function apron(id,x0,x1,z0,z1){(APRON[id]=APRON[id]||[]).push([x0,x1,z0,z1]);}
function propsClear(id,list){for(const[x,z,r]of list)for(const[x0,x1,z0,z1]of APRON[id]||[])if(x+r>x0&&x-r<x1&&z+r>z0&&z-r<z1)console.warn(`[town] ${id}: prop at ${x},${z} blocks a doorway`);}

const SCN={
  square(c){const C=ROOMS.square.C;c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);
    paintGround(c,C,{cols:['#cdb791','#c2ab83','#d6c29d','#b9a17a','#c8b38c'],seed:5,wear:[[640,460,160,'rgba(150,118,80,.32)'],[640,780,70,'rgba(150,118,80,.35)',300],[420,560,90,'rgba(120,140,70,.3)'],[900,520,110,'rgba(150,118,80,.28)']]});
    // the temple at the far end of the lane
    front(c,640,1180,1000,520,p=>templeS(p));
    // the lane's walls: the bakery's side and the cooper's side, running back
    sideZ(c,548,640,250,p=>plasterWall(p,300,250,{col:'#f0e6cc',base:0,posts:[5,150,295],wins:[[60,40,40,50,false,false,'#8a3a2a'],[200,40,40,50,false,false,'#8a3a2a'],[120,150,40,50]],door:[220,52,100,'#5a3a22']}));
    sideZ(c,732,640,250,p=>plasterWall(p,300,250,{col:'#efe3c4',base:70,posts:[5,150,295],wins:[[50,50,40,50,false,false,'#7a4a6a'],[200,50,40,50,false,false,'#7a4a6a']]}));
    groundShadow(c,548,732,900,260,.18);
    // back row, square to the camera
    front(c,120,660,0,250,p=>facadeArt(p,240,250,{stone:true,stoneCols:['#c9c0ae','#bdb4a3','#d4ccbb'],mortar:'#7d7464',wins:[[34,60,40,56,null,false,true],[166,60,40,56,null,false,true]],door:[94,52,108],doorCol:'#5a3a22',seed:15}));
    front(c,433,640,115,250,p=>facadeArt(p,230,250,{plaster:'#f0e6cc',floor:130,wins:[[20,152,70,64],[30,40,46,56,'#8a3a2a',true],[150,40,46,56,'#8a3a2a',true]],door:[130,58,108],doorCol:'#7a3a2a',extra:(cc)=>{cc.save();cc.translate(64,128);cc.scale(.7,.7);signBoard(cc,0,0,'Bakery',{col:'#e8d3a0'});cc.restore();},seed:16}));
    front(c,847,640,115,250,p=>facadeArt(p,230,250,{plaster:'#efe3c4',base:70,floor:140,wins:[[30,40,44,56,'#7a4a6a',true],[156,40,44,56,'#7a4a6a',true],[30,120,44,50],[156,120,44,50]],door:[88,56,100],seed:13}));
    front(c,1160,660,0,250,p=>facadeArt(p,240,250,{plaster:'#d9c7a3',floor:130,wins:[[24,40,46,56,'#4f6b48',true],[166,40,46,56,'#4f6b48',true],[24,160,46,56],[166,160,46,56]],door:[96,56,104],doorCol:'#4a5a3a',seed:14}));
    for(const[x0,x1,z]of[[0,240,660],[318,548,640],[732,962,640],[1040,1280,660]]){groundShadow(c,x0,x1,z,36,.3);tuftsAlong(c,x0,x1,z,x0|0);}
    // stall in front of the bakery's window (its door stays clear); notice board beside the cooper's door
    prop(c,374,612,p=>stallArt(p,170));prop(c,948,616,p=>noticeArt(p));
    prop(c,556,610,p=>lampArt(p));prop(c,724,610,p=>lampArt(p));
    prop(c,1010,612,p=>{barrel(p,0,0,1.6);barrel(p,60,6,1.5);});prop(c,250,630,p=>crate(p,0,0,1.6));},
  lane(c){const C=ROOMS.lane.C;c.fillStyle='#4f6b3a';c.fillRect(XL,0,XW,H);
    paintGround(c,C,{cols:['#cdb791','#c2ab83','#d6c29d','#b9a17a','#c8b38c'],seed:6,wear:[[695,580,90,'rgba(150,118,80,.42)'],[690,470,170,'rgba(150,118,80,.28)'],[300,560,150,'rgba(120,140,70,.32)'],[1030,620,90,'rgba(120,100,70,.3)']]});
    // far right: a narrow house set back, its side wall showing
    front(c,1080,760,190,520,p=>houseS(p));
    sideZ(c,950,760,250,p=>plasterWall(p,220,200,{col:'#efdfbc',base:58,posts:[5,110,215],wins:[[86,40,46,56,false,false,'#4f7480']],gable:84,roofCol:'#a0563b'}));
    groundShadow(c,950,1210,760,36,.28);
    // the inn faces the lane; its side wall shows on the left; a turret on the corner
    sideZ(c,500,640,240,p=>plasterWall(p,260,240,{base:90,posts:[5,130,255],wins:[[60,40],[160,40],[106,170,40,52,false,true]]}));
    groundShadow(c,500,880,640,46,.32);
    front(c,690,640,610,520,p=>{innS(p);doorHood(p,615,388,76);p.save();beam(p,500,300,546,300,6);p.translate(523,312);p.scale(.42,.42);signBoard(p,0,0,'The Tipsy Kettle',{hang:true,col:'#e8d3a0'});p.restore();});
    prop(c,496,632,p=>turretCard(p,118,330,150));
    // a stable at the lane's left end, and a cart
    sideZ(c,420,610,150,p=>{planks(p,0,0,180,150,{pw:28,seed:8,cols:['#8a6a40','#7d5c36','#96744a']});outline(p,cc=>cc.rect(0,0,180,150),3);cel(p,cc=>cc.rect(40,40,96,110),'#2e2016',{lw:3});for(let i=0;i<6;i++)inkLine(p,[52+i*14,150,58+i*14,112],2,'#d8b65a');
      cel(p,cc=>{cc.moveTo(-8,8);cc.lineTo(188,8);cc.lineTo(188,-14);cc.lineTo(-8,-14);cc.closePath();},'#8a6a48',{shade:'#6a4e34',k:3,lw:3,tex:cc=>shingleTex(cc,-8,-14,188,8,8,'#7a5c3e',4)});});
    prop(c,330,640,p=>cartArt(p));
    tuftsAlong(c,500,880,640,3);tuftsAlong(c,240,420,608,4);
    // bench under the right-hand window, barrels further along: the doorway stays clear
    prop(c,820,628,p=>benchArt(p,120));prop(c,975,626,p=>{barrel(p,0,0,1.6);barrel(p,70,6,1.6);crate(p,34,50,1.6);});},
  steps(c){const C=ROOMS.steps.C;c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);
    paintGround(c,C,{cols:['#d6cdb8','#cbc1aa','#ddd5c2','#c2b8a0'],seed:7,wear:[[640,700,120,'rgba(150,130,100,.3)']]});
    grassBed(c,[[-800,600],[470,600],[470,1500],[-800,1500]],11);grassBed(c,[[810,600],[2100,600],[2100,1500],[810,1500]],12);
    for(const[x,z,h]of[[180,960,540],[340,1120,600],[-40,820,480],[1100,940,540],[1260,1120,600],[1440,840,480]])prop(c,x,z,p=>treeD(p,0,0,h*.95,{bark:'#5a3e26',leaf:x%2?'#4f7a3a':'#557f3f'},x|0));
    // the temple, a little larger than life, with its steps
    groundShadow(c,490,790,860,40,.3);
    front(c,640,860,1000,520,p=>templeS(p),1.25);
    for(let i=0;i<3;i++)prop(c,640,860-20*(3-i),p=>{const w=230-i*30;cel(p,cc=>cc.rect(-w/2,-14*(i+1),w,14),'#d6cfbd',{shade:'#bdb5a2',hi:'#ebe5d6',k:3,h:1.5,lw:2.6});});
    // low churchyard walls, a stone bench on the left
    for(const s of[-1,1])front(c,640+s*335,600,170,52,p=>stoneWall(p,340,52,{cap:true,seed:31+s}));
    prop(c,330,580,p=>{cel(p,cc=>rr(cc,-56,-36,112,10,3),'#9a948a',{lw:2.6});for(const s of[-1,1])cel(p,cc=>rr(cc,s*44-6,-28,12,28,2),'#8a847a',{lw:2});});},
  row(c){const C=ROOMS.row.C;c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);
    paintGround(c,C,{cols:['#cdb791','#c2ab83','#d6c29d','#b9a17a','#c8b38c'],seed:8,wear:[[605,560,80,'rgba(150,118,80,.42)'],[470,470,200,'rgba(150,118,80,.25)']]});
    grassBed(c,[[830,580],[2100,580],[2100,1500],[830,1500]],13);
    // neighbour's house set back on the right, its side wall showing
    sideZ(c,880,700,250,p=>plasterWall(p,220,250,{col:'#d9c7a3',posts:[5,110,215],wins:[[60,60,46,56,false,false,'#4f6b48'],[140,150,40,50]],gable:110,roofCol:'#55668a'}));
    front(c,1000,700,120,250,p=>facadeArt(p,240,250,{plaster:'#d9c7a3',floor:130,wins:[[24,40,46,56,'#4f6b48',true],[166,40,46,56,'#4f6b48',true],[24,160,46,56],[166,160,46,56]],door:[96,56,104],doorCol:'#4a5a3a',roof:[110,'#55668a'],seed:14}));
    groundShadow(c,880,1120,700,36,.28);
    // home: the hand-drawn front, a round stair tower peeking out behind, a plank lean-to on the left
    prop(c,770,660,p=>turretCard(p,92,300,120,'#a0563b',27));
    front(c,600,600,190,520,p=>houseS(p));
    front(c,410,612,60,120,p=>{planks(p,0,0,120,120,{pw:24,seed:9,cols:['#8a6a40','#7d5c36','#96744a']});outline(p,cc=>cc.rect(0,0,120,120),3);windowD(p,36,30,44,48,{});
      cel(p,cc=>{cc.moveTo(-10,0);cc.lineTo(130,-30);cc.lineTo(130,-16);cc.lineTo(-10,12);cc.closePath();},'#a0563b',{shade:'#7e432e',k:3,lw:3,tex:cc=>shingleTex(cc,-10,-30,130,12,10,'#8e4a33',6)});});
    groundShadow(c,350,730,600,40,.3);tuftsAlong(c,350,730,600,9);
    // garden fence in front of the neighbour's, bushes kept to the sides
    for(let x=840;x<1500;x+=40)prop(c,x,580,p=>{cel(p,cc=>{cc.moveTo(-5,0);cc.lineTo(-5,-46);cc.lineTo(0,-52);cc.lineTo(5,-46);cc.lineTo(5,0);cc.closePath();},'#d8c9a6',{shade:'#b8a986',k:2,lw:2.2});});
    front(c,840,580,0,34,p=>{cel(p,cc=>rr(cc,0,0,660,6,2),'#c8b996',{lw:2});cel(p,cc=>rr(cc,0,18,660,6,2),'#c8b996',{lw:2});});
    prop(c,330,600,p=>bush(p,0,0,120,64,'#5f8a42',3,{berries:'#d9534f'}));prop(c,1050,640,p=>bush(p,0,0,120,70,'#6b9a4a',5,{berries:'#f0c560'}));},
  gate(c){const C=ROOMS.gate.C;c.fillStyle='#6f8f4a';c.fillRect(XL,0,XW,H);
    // beyond the wall: meadow, the road, trees
    grassBed(c,[[-1000,700],[2300,700],[2300,2600],[-1000,2600]],14);
    {const q=[[598,700],[682,700],[760,1500],[700,2400],[560,2400],[520,1500]].map(p=>v3p([p[0],0,p[1]]));c.fillStyle='#b08c60';c.beginPath();q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fill();}
    for(const[x,z,h]of[[420,1000,620],[860,1050,640],[300,1200,560],[520,1500,620],[760,1300,600],[1050,1600,640],[640,1900,640],[150,1700,600]])prop(c,x,z,p=>treeD(p,0,0,h*.95,{bark:'#5e4128',leaf:x%2?'#5f8a42':'#6c9a4a'},x|0));
    for(const[x,z]of[[480,860],[800,840]])prop(c,x,z,p=>bush(p,0,0,120,70,x%3?'#5f8a42':'#6c9a4a',x,{berries:'#d9534f'}));
    // cobbles this side of the wall
    {const y0=v3p([640,0,700])[1];c.save();c.beginPath();c.rect(XL,y0,XW,H-y0+20);c.clip();paintGround(c,C,{cols:['#cdb791','#c2ab83','#d6c29d','#b9a17a'],seed:9,y0,wear:[[640,640,90,'rgba(150,118,80,.4)']]});c.restore();}
    // the wall with its archway, then the towers
    front(c,640,700,1400,220,p=>{p.save();p.beginPath();p.rect(-20,-10,2840,240);p.moveTo(1330,220);p.lineTo(1330,110);p.arc(1400,110,70,Math.PI,0);p.lineTo(1470,220);p.closePath();p.clip('evenodd');
        stoneWall(p,2800,220,{seed:41});p.restore();
        p.beginPath();p.moveTo(1330,220);p.lineTo(1330,110);p.arc(1400,110,70,Math.PI,0);p.lineTo(1470,220);p.lineWidth=3;p.strokeStyle=INK;p.stroke();
        for(let i=0;i<9;i++){const a=Math.PI+i*Math.PI/8;inkLine(p,[1400+Math.cos(a)*70,110+Math.sin(a)*70,1400+Math.cos(a)*92,110+Math.sin(a)*92],3);}
        p.fillStyle='#3a3026';for(let x=1338;x<1466;x+=16)p.fillRect(x,40,5,40);p.fillRect(1334,76,132,6);});
    groundShadow(c,-800,2000,700,40,.28);
    for(const s of[-1,1]){prop(c,640+s*150,690,p=>turretCard(p,124,320,140,'#55668a',30+s));}
    prop(c,290,640,p=>{planks(p,-70,-130,140,130,{pw:26,seed:8,cols:['#8a6a40','#7d5c36','#96744a']});outline(p,cc=>cc.rect(-70,-130,140,130),3);cel(p,cc=>cc.rect(-30,-96,60,96),'#2e2016',{lw:3});
      cel(p,cc=>{cc.moveTo(-84,-126);cc.lineTo(0,-170);cc.lineTo(84,-126);cc.lineTo(84,-116);cc.lineTo(-84,-116);cc.closePath();},'#8a6a48',{shade:'#6a4e34',k:4,lw:3,tex:cc=>shingleTex(cc,-84,-170,84,-116,10,'#7a5c3e',5)});});
    prop(c,1000,650,p=>{crate(p,0,0,1.6);barrel(p,60,-6,1.5);});},
};
// lamps and torches that flicker, chimney smoke (world points)
const SCN_FX={square:{glows:[[574,116,610],[742,116,610]]},lane:{glows:[[780,92,640],[512,214,612]]},gate:{glows:[[490,250,690],[790,250,690]]},row:{smoke:[[673,292,600]]}};
function scene3d(id){return(c)=>{const R=ROOMS[id];V3.cam=R.C;SIGNQ=null;SCN[id](c);V3.warp=null;};}
