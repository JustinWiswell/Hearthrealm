// "Painted flats": hand-drawn 2D art placed by the camera. No bitmaps are stretched; every line is drawn crisp at screen size.
// planeCtx wraps the real canvas: the art draws in its own 2D coordinates, and each point is mapped onto the screen.
function planeCtx(R,map,k){let M=[1,0,0,1,0,0],lw=1,cx=0,cy=0,sx0=0,sy0=0,has=false;const st=[];
  const T=(x,y)=>map(M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]);
  const L=(x,y)=>{const q=T(x,y);has?R.lineTo(q[0],q[1]):R.moveTo(q[0],q[1]);has=true;cx=x;cy=y;};
  function ell(x,y,rx,ry,rot,a0,a1,ccw){let sw=a1-a0;if(!ccw&&sw<0)sw=sw%(2*Math.PI)+2*Math.PI;if(ccw&&sw>0)sw=sw%(2*Math.PI)-2*Math.PI;if(Math.abs(a1-a0)>=2*Math.PI)sw=ccw?-2*Math.PI:2*Math.PI;
    const n=Math.max(6,Math.ceil(Math.abs(sw)/(Math.PI/18))),cr=Math.cos(rot),sr=Math.sin(rot);
    for(let i=0;i<=n;i++){const a=a0+sw*i/n,ex=Math.cos(a)*rx,ey=Math.sin(a)*ry;L(x+ex*cr-ey*sr,y+ex*sr+ey*cr);}}
  const width=()=>{const ink=R.strokeStyle===INK||R.strokeStyle==='#3b2a1e';if(lw<=3.6)return lw*1.15;if(ink&&lw>5)return(lw-5)*k*.8+6;return lw*k*.8;};
  const P={beginPath(){R.beginPath();has=false;},closePath(){R.closePath();cx=sx0;cy=sy0;},
    moveTo(x,y){const q=T(x,y);R.moveTo(q[0],q[1]);has=true;cx=sx0=x;cy=sy0=y;},lineTo(x,y){L(x,y);},
    quadraticCurveTo(qx,qy,x,y){const x0=cx,y0=cy;for(let i=1;i<=10;i++){const t=i/10,a=(1-t)*(1-t),b=2*(1-t)*t,c2=t*t;L(a*x0+b*qx+c2*x,a*y0+b*qy+c2*y);}},
    bezierCurveTo(ax,ay,bx,by,x,y){const x0=cx,y0=cy;for(let i=1;i<=14;i++){const t=i/14,u=1-t;L(u*u*u*x0+3*u*u*t*ax+3*u*t*t*bx+t*t*t*x,u*u*u*y0+3*u*u*t*ay+3*u*t*t*by+t*t*t*y);}},
    arc(x,y,r,a0,a1,ccw){ell(x,y,r,r,0,a0,a1,ccw);},ellipse(x,y,rx,ry,rot,a0,a1,ccw){ell(x,y,rx,ry,rot,a0,a1,ccw);},
    arcTo(x1,y1,x2,y2,r){const ax=cx-x1,ay=cy-y1,bx=x2-x1,by=y2-y1,la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);if(!la||!lb||!r){L(x1,y1);return;}
      const ux=ax/la,uy=ay/la,vx=bx/lb,vy=by/lb,th=Math.acos(Math.max(-1,Math.min(1,ux*vx+uy*vy)));if(th<1e-3||Math.abs(th-Math.PI)<1e-3){L(x1,y1);return;}
      const d=r/Math.tan(th/2),hx=ux+vx,hy=uy+vy,hl=Math.hypot(hx,hy),cd=r/Math.sin(th/2),ccx=x1+hx/hl*cd,ccy=y1+hy/hl*cd,t1=[x1+ux*d,y1+uy*d],t2=[x1+vx*d,y1+vy*d];
      L(t1[0],t1[1]);const a0=Math.atan2(t1[1]-ccy,t1[0]-ccx),a1=Math.atan2(t2[1]-ccy,t2[0]-ccx),cross=ux*vy-uy*vx;ell(ccx,ccy,r,r,0,a0,a1,cross>0);},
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
// a plane in the world: origin O, art x runs along U, art y runs down along -V (world up). 1 art unit = 1 world unit.
function onPlane(c,O,U,V,draw){const map=(u,v)=>{const p=[O[0]+U[0]*u-V[0]*v,O[1]+U[1]*u-V[1]*v,O[2]+U[2]*u-V[2]*v];const q=v3p(p);return[q[0],q[1]];};
  const k=v3k(O);draw(planeCtx(c,map,k));}
// facing the camera at depth z; art drawn with its ground line at artBase
const front=(c,x,z,artX0,artBase,draw)=>onPlane(c,[x,artBase,z],[1,0,0],[0,1,0],p=>{p.translate(-artX0,0);draw(p);});
// a wall receding into the scene along +z, at world x
const sideZ=(c,x,z0,artBase,draw)=>onPlane(c,[x,artBase,z0],[0,0,1],[0,1,0],draw);

// ---- painted ground: stones sized by depth, no repeating tiles ----
function paintGround(c,C,o={}){const r=mulberry(o.seed||5),y0=o.y0??0,y1=H;
  c.fillStyle=o.base||'#a9916b';c.fillRect(XL,y0,XW,y1-y0);
  let y=y0;while(y<y1+20){const k=C.F/groundZ(C,y),s=(o.stone||13)*k,h=s*.55;let x=XL-r()*s;
    while(x<W+EXT+s){const w=s*(.75+r()*.5),col=o.cols[Math.floor(r()*o.cols.length)];
      c.fillStyle=col;c.beginPath();c.ellipse(x+w/2,y,w*.46,h*.42,0,0,7);c.fill();
      c.fillStyle='rgba(255,250,230,.16)';c.beginPath();c.ellipse(x+w/2-w*.08,y-h*.1,w*.26,h*.16,0,0,7);c.fill();
      c.strokeStyle='rgba(70,50,30,.38)';c.lineWidth=Math.max(1,k*.5);c.beginPath();c.ellipse(x+w/2,y,w*.46,h*.42,0,0,7);c.stroke();x+=w;}
    y+=h*.82;}
  // worn patches and dirt, soft
  for(const p of o.wear||[]){const q=v3p([p[0],0,p[1]]),k=v3k([p[0],0,p[1]]);c.fillStyle=p[3]||'rgba(150,118,80,.55)';c.beginPath();c.ellipse(q[0],q[1],p[2]*k,p[2]*k*.32,0,0,7);c.fill();}}
function groundShadow(c,x0,x1,z,d=40,a=.28){const A=v3p([x0,0,z]),B=v3p([x1,0,z]),Cq=v3p([x1,0,z-d]),D=v3p([x0,0,z-d]);
  const g=c.createLinearGradient(0,A[1],0,D[1]);g.addColorStop(0,`rgba(40,26,14,${a})`);g.addColorStop(1,'rgba(40,26,14,0)');c.fillStyle=g;c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.lineTo(Cq[0],Cq[1]);c.lineTo(D[0],D[1]);c.closePath();c.fill();}
function tuftsAlong(c,x0,x1,z,seed,col='#7f9a4c'){const r=mulberry(seed);for(let x=x0;x<x1;x+=20+r()*50){const q=v3p([x,0,z-2]),k=v3k([x,0,z]);c.save();c.translate(q[0],q[1]);c.scale(k*.6,k*.6);tuft(c,0,0,1,r()<.5?col:'#8fa85a');c.restore();}}

// ---- art for the sides and roofs, drawn in plain 2D like the fronts ----
function plasterWall(p,w,h,o={}){const base=o.base||0;cel(p,c=>c.rect(0,0,w,h-base),o.col||'#e6d2aa',{shade:dk(o.col||'#e6d2aa',.9),k:10,lw:3});
  if(base){blocks(p,0,h-base,w,base,{bw:34,bh:15,cols:['#b9ad98','#a99d88','#c7bba6','#b0a48f'],mortar:'#776c5a',seed:o.seed||14,crack:.1,moss:.06});outline(p,c=>c.rect(0,h-base,w,base),3);}
  beam(p,0,5,w,5,11);if(base)beam(p,-4,h-base-3,w+4,h-base-3,13);for(const x of o.posts||[5,w/2,w-5])beam(p,x,0,x,h-base,10);
  for(const q of o.wins||[])windowD(p,q[0],q[1],q[2]||46,q[3]||56,{box:q[4],arch:q[5],shutters:q[6]});}
function roofFace(p,w,h,col,seed,poly){cel(p,c=>{poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();},col,{shade:dk(col,.8),hi:lt(col,.15),k:8,lw:3,tex:c=>shingleTex(c,0,0,w,h,16,dk(col,.92),seed)});}
// a round tower as a painted card: shaded stone with a curved base, cone roof
function turretCard(p,w,h,roofH,col='#c2b9a6',roof='#62774c'){const curve=w*.18;
  cel(p,c=>{c.moveTo(-w/2,-h);c.lineTo(-w/2,0);c.quadraticCurveTo(0,curve,w/2,0);c.lineTo(w/2,-h);c.closePath();},col,{lw:3,tex:c=>{blocks(c,-w/2,-h,w,h+curve,{bw:26,bh:14,cols:['#c2b9a6','#b5ac99','#ccc3b0'],mortar:'#7d7464',seed:21,moss:.08});
    const g=c.createLinearGradient(-w/2,0,w/2,0);g.addColorStop(0,'rgba(30,18,8,.35)');g.addColorStop(.35,'rgba(30,18,8,0)');g.addColorStop(.6,'rgba(255,240,210,.12)');g.addColorStop(1,'rgba(30,18,8,.45)');c.fillStyle=g;c.fillRect(-w/2,-h,w,h+curve);
    windowD(c,-14,-h*.62,28,44,{arch:true});}});
  cel(p,c=>{c.moveTo(-w/2-12,-h+4);c.quadraticCurveTo(0,-h+4+curve*.9,w/2+12,-h+4);c.lineTo(0,-h-roofH);c.closePath();},roof,{shade:dk(roof,.78),hi:lt(roof,.16),k:10,lw:3,tex:c=>shingleTex(c,-w/2-12,-h-roofH,w/2+12,-h+curve+4,14,dk(roof,.9),33)});}
// a hood over a door on brackets: no posts in front of the doorway
function doorHood(p,x,y,w){cel(p,c=>{c.moveTo(x-w/2-10,y);c.lineTo(x,y-34);c.lineTo(x+w/2+10,y);c.lineTo(x+w/2+10,y+10);c.lineTo(x-w/2-10,y+10);c.closePath();},'#62774c',{shade:'#4c5f3a',hi:'#7a9060',k:4,lw:3,tex:c=>shingleTex(c,x-w/2-10,y-34,x+w/2+10,y+10,10,'#556b42',7)});
  for(const s of[-1,1]){beam(p,x+s*(w/2+4),y+10,x+s*(w/2+4),y+34,6);beam(p,x+s*(w/2+4),y+34,x+s*(w/2-14),y+10,5);}}

function laneFlats(c){const C=ROOMS.lane.C;V3.cam=C;
  c.fillStyle='#4f6b3a';c.fillRect(XL,0,XW,H);
  paintGround(c,C,{cols:['#cdb791','#c2ab83','#d6c29d','#b9a17a','#c8b38c'],base:'#8f7a5a',seed:5,
    wear:[[705,560,120,'rgba(150,118,80,.45)'],[690,470,160,'rgba(150,118,80,.3)'],[300,520,140,'rgba(120,140,70,.35)'],[1020,600,90,'rgba(120,100,70,.35)']]});
  // far right: a narrow house set further back, its side wall showing
  front(c,1080,760,60,520,p=>{houseS(p);});
  sideZ(c,950,760,250,p=>plasterWall(p,220,250,{col:'#efdfbc',base:58,posts:[5,110,215],wins:[[86,60,46,56,false,false,'#4f7480']]}));
  // the inn, square to the camera; side wall visible on the left; a turret on its corner
  groundShadow(c,500,880,640,46,.32);
  sideZ(c,500,640,240,p=>plasterWall(p,260,240,{base:90,posts:[5,130,255],wins:[[60,40],[160,40],[106,170,40,52,false,true]]}));
  front(c,690,640,420,520,p=>{innS(p);doorHood(p,615,388,76);
    // hanging sign low enough to read, on a bracket left of the door
    p.save();beam(p,520,330,568,330,6);signBoard(p,544,342,'Tipsy Kettle',{hang:true,col:'#e8d3a0'});p.restore();});
  front(c,496,632,0,0,p=>turretCard(p,118,330,150));
  // stable on the left, its open side facing the lane
  groundShadow(c,240,420,700,40,.25);
  sideZ(c,420,610,150,p=>{planks(p,0,0,180,150,{pw:28,seed:8,cols:['#8a6a40','#7d5c36','#96744a']});outline(p,c=>c.rect(0,0,180,150),3);cel(p,c=>c.rect(40,40,96,110),'#2e2016',{lw:3});for(let i=0;i<6;i++)inkLine(p,[52+i*14,150,58+i*14,112],2,'#d8b65a');});
  tuftsAlong(c,500,880,640,3);tuftsAlong(c,240,420,608,4);
  // props kept clear of the doorway: bench under the right window, barrels further right
  front(c,800,598,0,0,p=>{cel(p,c=>rr(c,-60,-44,120,12,3),'#8a6a40',{lw:3});for(const s of[-1,1])cel(p,c=>c.rect(s*48-5,-34,10,34),'#6b4a2e',{lw:2.4});});
  front(c,960,600,0,0,p=>{barrel(p,0,0,1);barrel(p,48,4,1);crate(p,22,34,1);});
  // keep-clear apron in front of the door (shown here for review)
  const D=[[655,560],[755,560],[755,640],[655,640]].map(([x,z])=>v3p([x,0,z]));c.save();c.setLineDash([10,8]);c.strokeStyle='rgba(255,246,220,.9)';c.lineWidth=2.5;c.beginPath();D.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.stroke();c.restore();
  V3.cam=null;}
