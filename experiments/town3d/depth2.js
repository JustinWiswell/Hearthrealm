// Oblique "Realm-style" camera: a tiny 3D projector that wraps our 2D art onto angled planes.
const CAM={x:640,y:520,z:-620,pitch:.52,F:900,cx:640,cy:330};
function setCam(o){Object.assign(CAM,o);}
function proj(p){const dx=p[0]-CAM.x,dy=p[1]-CAM.y,dz=p[2]-CAM.z,s=Math.sin(CAM.pitch),co=Math.cos(CAM.pitch);
  const Y=dy*co+dz*s,Z=-dy*s+dz*co;return[CAM.cx+CAM.F*dx/Z,CAM.cy-CAM.F*Y/Z,Z];}
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function tri(c,img,s0,s1,s2,d0,d1,d2){// affine map source triangle -> dest triangle
  const[x0,y0]=s0,[x1,y1]=s1,[x2,y2]=s2,[u0,v0]=d0,[u1,v1]=d1,[u2,v2]=d2;
  const den=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(den)<1e-6)return;
  const a=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/den,b=((v1-v0)*(y2-y0)-(v2-v0)*(y1-y0))/den,
        cc=((u2-u0)*(x1-x0)-(u1-u0)*(x2-x0))/den,d=((v2-v0)*(x1-x0)-(v1-v0)*(x2-x0))/den;
  const e=u0-a*x0-cc*y0,f=v0-b*x0-d*y0;
  // grow the clip triangle slightly to hide seams
  const mx=(u0+u1+u2)/3,my=(v0+v1+v2)/3,g=(u,v)=>{const l=Math.hypot(u-mx,v-my)||1;return[u+(u-mx)/l*.7,v+(v-my)/l*.7];};
  c.save();c.beginPath();const A=g(u0,v0),B=g(u1,v1),C=g(u2,v2);c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.lineTo(C[0],C[1]);c.closePath();c.clip();
  c.transform(a,b,cc,d,e,f);c.drawImage(img,0,0);c.restore();}
// map a source rect onto a 3D quad (TL,TR,BL,BR) with grid subdivision ~ perspective correct
function texQuad(c,img,r,TL,TR,BL,BR,n=8,shade=0){const[sx,sy,sw,sh]=r;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const P=(u,v)=>proj(lerp3(lerp3(TL,TR,u),lerp3(BL,BR,u),v));
    const u0=i/n,u1=(i+1)/n,v0=j/n,v1=(j+1)/n,a=P(u0,v0),b=P(u1,v0),cq=P(u0,v1),d=P(u1,v1);
    const S=(u,v)=>[sx+u*sw,sy+v*sh];
    tri(c,img,S(u0,v0),S(u1,v0),S(u0,v1),a,b,cq);tri(c,img,S(u1,v0),S(u1,v1),S(u0,v1),b,d,cq);}
  if(shade){c.save();c.fillStyle=`rgba(30,18,8,${shade})`;poly(c,[TL,TR,BR,BL]);c.fill();c.restore();}
  c.save();poly(c,[TL,TR,BR,BL]);c.lineWidth=3;c.strokeStyle=INK;c.lineJoin='round';c.stroke();c.restore();}
function poly(c,pts){c.beginPath();pts.forEach((p,i)=>{const q=proj(p);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);});c.closePath();}
function area(pts){const q=pts.map(proj);let s=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];s+=a[0]*b[1]-b[0]*a[1];}return s/2;}
function mk(w,h,fn){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');fn(c);return cv;}

// ---------- textures ----------
const FAC=mk(1280,560,c=>{houseS(c);innS(c);templeS(c);});
function tiles(col,dark,w=512,h=512,s=26){return mk(w,h,c=>{c.fillStyle=dark;c.fillRect(0,0,w,h);const r=mulberry(7);
  for(let y=-s;y<h+s;y+=s*.62)for(let x=-s+((y/(s*.62))%2?s/2:0);x<w+s;x+=s){c.fillStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(x+s-2,y);c.lineTo(x+s-2,y+s*.5);c.quadraticCurveTo(x+s/2,y+s*.85,x,y+s*.5);c.closePath();
    c.globalAlpha=.85+r()*.15;c.fill();c.globalAlpha=1;c.strokeStyle='rgba(40,22,14,.55)';c.lineWidth=2;c.stroke();}});}
const ROOF_RED=tiles('#b8603f','#7c3a28'),ROOF_GRN=tiles('#6d8f4f','#3f5a2f'),ROOF_SLATE=tiles('#5a6b8c','#36415a',512,512,22);
function sideWall(w,h,o){return mk(w,h,c=>{
  if(o.stone){blocks(c,0,0,w,h,{bw:30,bh:16,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:5});}
  else{c.fillStyle=o.plaster||'#efdfbc';c.fillRect(0,0,w,h);const r=mulberry(4);c.fillStyle='rgba(120,90,50,.08)';for(let i=0;i<30;i++){c.beginPath();c.ellipse(r()*w,r()*h,6+r()*14,3+r()*5,0,0,7);c.fill();}
    if(o.base){blocks(c,0,h-o.base,w,o.base,{bw:28,bh:14,cols:['#bdb4a3','#aca392','#c9c0ae'],mortar:'#7d7464',seed:9});}
    beam(c,0,6,w,6,10);beam(c,0,h-(o.base||0)-4,w,h-(o.base||0)-4,10);for(const f of[.02,.5,.98])beam(c,w*f,0,w*f,h-(o.base||0),9);}
  for(const wx of o.win||[])windowD(c,wx-24,h*.28,48,62,{glow:'#f6d68a'});});}
const HOUSE_SIDE=sideWall(200,200,{win:[100]}),INN_SIDE=sideWall(260,240,{win:[70,190],base:92,plaster:'#e6d2aa'}),TEMPLE_SIDE=sideWall(320,190,{stone:1,win:[80,240]});
const GABLE=mk(200,120,c=>{c.fillStyle='#efdfbc';c.fillRect(0,0,200,120);beam(c,100,0,100,120,8);});
const GABLE_INN=mk(200,120,c=>{c.fillStyle='#e6d2aa';c.fillRect(0,0,200,120);beam(c,100,0,100,120,8);});
function cobTex(cols,bg,w=1024,h=1024,s=26,seed=3){return mk(w,h,c=>{c.fillStyle=bg;c.fillRect(0,0,w,h);const r=mulberry(seed);
  for(let y=0;y<h;y+=s*.62)for(let x=(y/(s*.62))%2?s/2:0;x<w;x+=s){c.fillStyle=cols[Math.floor(r()*cols.length)];c.beginPath();c.ellipse(x+r()*3,y+r()*3,s*.45,s*.28,0,0,7);c.fill();c.strokeStyle='rgba(70,50,30,.45)';c.lineWidth=1.6;c.stroke();}});}
const COBBLE=cobTex(['#cdb791','#c2ab83','#d6c29d','#b9a17a'],'#8f7a5a');
const DIRT=mk(1024,1024,c=>{c.fillStyle='#b38e62';c.fillRect(0,0,1024,1024);const r=mulberry(11);for(let i=0;i<900;i++){c.fillStyle=['rgba(90,60,30,.18)','rgba(230,200,150,.2)','rgba(120,90,50,.15)'][i%3];c.beginPath();c.ellipse(r()*1024,r()*1024,3+r()*16,2+r()*6,0,0,7);c.fill();}});
const PLANKS=mk(1024,1024,c=>planks(c,0,0,1024,1024,{pw:52,seed:4,cols:['#8a5a36','#7d5030','#956340']}));

// ---------- building as a 3D box ----------
// local: x across facade, z depth (facade at z=-d/2 facing camera), y up
function building(c,o){const{x,z,yaw,w,d,h,rh,ov=14}=o,ca=Math.cos(yaw),sa=Math.sin(yaw);
  const W=p=>[x+p[0]*ca-p[2]*sa,p[1],z+p[0]*sa+p[2]*ca];
  const hw=w/2,hd=d/2;const faces=[];
  const wall=(a,b,img,r,shade)=>{const TL=W([a[0],h,a[1]]),TR=W([b[0],h,b[1]]),BL=W([a[0],0,a[1]]),BR=W([b[0],0,b[1]]);faces.push({pts:[TL,TR,BR,BL],draw:()=>texQuad(c,img,r,TL,TR,BL,BR,8,shade),z:0});};
  wall([-hw,-hd],[hw,-hd],FAC,o.front,0);                         // front
  wall([hw,-hd],[hw,hd],o.side,[0,0,o.side.width,o.side.height],.18); // right
  wall([-hw,hd],[-hw,-hd],o.side,[0,0,o.side.width,o.side.height],.28);// left
  wall([hw,hd],[-hw,hd],o.side,[0,0,o.side.width,o.side.height],.35); // back
  const roof=[];
  if(o.ridge==='x'){const R=h+rh,e=h-6;
    const fl=W([-hw-ov,e,-hd-ov]),fr=W([hw+ov,e,-hd-ov]),rl=W([-hw-ov,R,0]),rr2=W([hw+ov,R,0]),bl=W([-hw-ov,e,hd+ov]),br=W([hw+ov,e,hd+ov]);
    roof.push({pts:[rl,rr2,fr,fl],draw:()=>texQuad(c,o.roof,[0,0,512,512],rl,rr2,fl,fr,6,0)});
    roof.push({pts:[rr2,rl,bl,br],draw:()=>texQuad(c,o.roof,[0,0,512,512],rr2,rl,br,bl,6,.25)});
    for(const sx of[-1,1]){const a=W([sx*hw,h,-hd]),b=W([sx*hw,h,hd]),t=W([sx*hw,R-4,0]);
      roof.push({pts:sx>0?[t,b,a]:[t,a,b],draw:()=>{texQuad(c,o.gable,[0,0,200,120],t,t,sx>0?a:b,sx>0?b:a,4,sx>0?.18:.28);}});}}
  else{const R=h+rh,e=h-6;// ridge along depth: gable at front (front art carries the gable)
    const fl=W([-hw-ov,e,-hd-6]),fr=W([hw+ov,e,-hd-6]),ft=W([0,R,-hd-6]),bl=W([-hw-ov,e,hd+ov]),br=W([hw+ov,e,hd+ov]),bt=W([0,R,hd+ov]);
    roof.push({pts:[ft,bt,bl,fl],draw:()=>texQuad(c,o.roof,[0,0,512,512],bt,ft,bl,fl,6,.12)});
    roof.push({pts:[bt,ft,fr,br],draw:()=>texQuad(c,o.roof,[0,0,512,512],ft,bt,fr,br,6,.3)});}
  for(const f of faces)if(area(f.pts)<0)f.draw();
  for(const f of roof)if(area(f.pts)<0)f.draw();
  if(o.after)o.after(W);}
// billboard sprite at a ground point: scale from depth
function pscale(p){return CAM.F/proj(p)[2];}
function at(p){return proj(p);}

// ---------- D: exterior, Realm-style oblique ----------
function D(){const c=document.getElementById('out').getContext('2d');c.clearRect(0,0,1280,880);
  setCam({x:640,y:560,z:-560,pitch:.6,F:820,cx:640,cy:300});
  c.fillStyle='#4f6b3a';c.fillRect(0,0,1280,800);
  // back hedge/tree line
  texQuad(c,DIRT,[0,0,1024,1024],[-700,0,1400],[1980,0,1400],[-700,0,-400],[1980,0,-400],16);
  // a cobbled lane winding through
  texQuad(c,COBBLE,[0,0,1024,1024],[380,0,1400],[880,0,1400],[200,0,-400],[1060,0,-400],14);
  for(const[x,z,s]of[[-80,1250,1],[180,1320,1.1],[1180,1300,1.05],[1440,1200,1],[680,1500,1.2]]){const q=at([x,0,z]);treeD(c,q[0],q[1],380*pscale([x,0,z])/1.1*s,{bark:'#6b4a2e',leaf:'#5f8a42'},x|0);}
  // buildings, back to front
  building(c,{x:1010,z:820,yaw:-.62,w:240,d:320,h:250,rh:80,front:[880,270,240,250],side:TEMPLE_SIDE,roof:ROOF_SLATE,ridge:'z'});
  building(c,{x:600,z:950,yaw:.0,w:380,d:260,h:240,rh:120,front:[420,280,380,240],side:INN_SIDE,roof:ROOF_GRN,gable:GABLE_INN,ridge:'x'});
  building(c,{x:150,z:520,yaw:.72,w:260,d:200,h:200,rh:110,front:[60,320,260,200],side:HOUSE_SIDE,roof:ROOF_RED,gable:GABLE,ridge:'x'});
  // props and people, depth-sorted
  const things=[
    [[1080,0,420],(q,s)=>{barrel(c,q[0],q[1],1.25*s);}],
    [[1150,0,450],(q,s)=>{crate(c,q[0],q[1],1.25*s);}],
    [[300,0,880],(q,s)=>lanternD(c,q[0],q[1],true)],
    [[760,0,760],(q,s)=>drawPerson(c,q[0],q[1],NPCV,.62*s,{face:-1,weapon:null})],
    [[930,0,560],(q,s)=>drawGoblin(c,q[0],q[1],.66*s,0,{face:-1})],
    [[560,0,240],(q,s)=>drawPerson(c,q[0],q[1],HERO,.62*s,{face:1})],
  ].sort((a,b)=>b[0][2]-a[0][2]);
  for(const[p,fn]of things){const q=at(p);fn(q,pscale(p));}
  label(c,640,24,'Camera looks down at the ground: no sky, the street fills the screen',{size:18});
  label(c,250,360,'Angled house: side wall and roof top visible',{size:17});
  label(c,1050,250,'Temple turned to face the square',{size:17});
  label(c,560,780,'Same art, wrapped onto 3D walls; people shrink by distance',{size:17});
  header(c,'D · Realm-style oblique camera (outdoor)','Buildings are boxes at any angle, viewed from above. Doors face the player instead of the screen edge.');}

// ---------- E: interior cutaway ----------
function E(){const c=document.getElementById('out').getContext('2d');c.clearRect(0,0,1280,880);
  setCam({x:640,y:560,z:-420,pitch:.55,F:760,cx:640,cy:260});
  c.fillStyle='#1d140d';c.fillRect(0,0,1280,800);
  const L=-40,R=1320,B=760,Fz=-60,H=330;
  const BACK=sideWall(1360,330,{plaster:'#d9c39a',win:[]}), SIDE=sideWall(820,330,{plaster:'#cdb48a',win:[]});
  // floor
  texQuad(c,PLANKS,[0,0,1024,1024],[L,0,B],[R,0,B],[L,0,Fz],[R,0,Fz],16);
  // walls
  texQuad(c,BACK,[0,0,1360,330],[L,H,B],[R,H,B],[L,0,B],[R,0,B],8,.05);
  texQuad(c,SIDE,[0,0,820,330],[L,H,Fz],[L,H,B],[L,0,Fz],[L,0,B],8,.25);
  texQuad(c,SIDE,[0,0,820,330],[R,H,B],[R,H,Fz],[R,0,B],[R,0,Fz],8,.32);
  // fireplace on the left wall
  const FP=mk(260,240,c2=>{blocks(c2,0,0,260,240,{bw:34,bh:18,cols:['#9a8f80','#8a8072','#a69b8b'],mortar:'#5e564c',seed:12});c2.fillStyle='#1a120c';c2.beginPath();c2.moveTo(50,240);c2.lineTo(50,120);c2.arc(130,120,80,Math.PI,0);c2.lineTo(210,240);c2.fill();
    const g=c2.createRadialGradient(130,210,5,130,200,90);g.addColorStop(0,'#ffe9a0');g.addColorStop(.35,'#f28a2e');g.addColorStop(1,'rgba(160,40,10,0)');c2.fillStyle=g;c2.beginPath();c2.ellipse(130,200,80,60,0,0,7);c2.fill();});
  texQuad(c,FP,[0,0,260,240],[L+2,240,180],[L+2,240,440],[L+2,0,180],[L+2,0,440],8,0);
  // windows and door on back wall (cropped from the inn facade)
  texQuad(c,FAC,[555,360,110,160],[560,170,B-2],[690,170,B-2],[560,0,B-2],[690,0,B-2],6);
  const WIN=mk(80,100,c2=>windowD(c2,8,8,64,84,{glow:'#bcd6e6'}));
  for(const wx of[200,960])texQuad(c,WIN,[0,0,80,100],[wx,250,B-2],[wx+110,250,B-2],[wx,110,B-2],[wx+110,110,B-2],4);
  // table as a box
  const tb=(x0,z0,x1,z1,y)=>{const T=[[x0,y,z1],[x1,y,z1],[x0,y,z0],[x1,y,z0]];texQuad(c,PLANKS,[0,0,300,200],T[0],T[1],T[2],T[3],6,0);
    texQuad(c,PLANKS,[0,0,300,40],[x0,y,z0],[x1,y,z0],[x0,y-14,z0],[x1,y-14,z0],4,.35);
    for(const[lx,lz]of[[x0+12,z0+8],[x1-12,z0+8]]){const a=at([lx,y-14,lz]),b=at([lx,0,lz]);inkLine(c,[a[0],a[1],b[0],b[1]],10*pscale([lx,0,lz]),'#5a3a22');}};
  const things=[
    [[860,0,420],()=>tb(760,360,1000,520,90)],
    [[1200,0,640],(q,s)=>barrel(c,q[0],q[1],1.3*s)],
    [[1150,0,690],(q,s)=>barrel(c,q[0],q[1],1.3*s)],
    [[240,0,300],(q,s)=>drawPerson(c,q[0],q[1],NPCV,.6*s,{face:1,weapon:null})],
    [[960,0,300],(q,s)=>drawGoblin(c,q[0],q[1],.62*s,0,{face:-1})],
    [[620,0,60],(q,s)=>drawPerson(c,q[0],q[1],HERO,.6*s,{face:1})],
  ].sort((a,b)=>b[0][2]-a[0][2]);
  for(const[p,fn]of things){const q=at(p);fn(q,pscale(p));}
  label(c,640,24,'Room as an open box: back wall plus both side walls angled in',{size:18});
  label(c,230,560,'Fireplace on the side wall',{size:17});label(c,625,215,'Door at the back = exit',{size:17});
  header(c,'E · Realm-style oblique camera (indoor)','Same camera for rooms: floor in perspective, walls lean in, furniture is real boxes you walk around.');}
