// Silhouette variety over wobble: round towers, cones, hips, porches, lean-tos, corner tower.
function warpSoft(seed){const f=warpFn(seed);return p=>{const q=f(p);return[p[0]+(q[0]-p[0])*.22,p[1]+(q[1]-p[1])*.3,p[2]+(q[2]-p[2])*.22];};}
// round tower: textured strips around a cylinder
function cyl(c,W,o){const{cx,cz,r,y0=0,y1,img,seg=14}=o;const pts=[];for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2;pts.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r]);}
  const faces=[];for(let i=0;i<seg;i++){const a=pts[i],b=pts[i+1];const TL=W([a[0],y1,a[1]]),TR=W([b[0],y1,b[1]]),BL=W([a[0],y0,a[1]]),BR=W([b[0],y0,b[1]]);
    // texture faces outward: walk clockwise as seen from outside
    faces.push({q:[TR,TL,BL,BR],i});}
  const tw=img.width/seg;for(const f of faces){const[TR,TL,BL,BR]=f.q;if(vis([TR,TL,BL,BR])){const nx=Math.cos((f.i+.5)/seg*Math.PI*2);
    texQuadNoInk(c,img,[f.i*tw,0,tw,img.height],TR,TL,BR,BL,3,.08+.25*(1-(nx+1)/2));}}
  // silhouette ink: two vertical tangents + top/bottom arcs
  inkCyl(c,W,cx,cz,r,y0,y1);}
function cone(c,W,o){const{cx,cz,r,ye,ya,roof,seg=16}=o;const A=W([cx,ya,cz]);
  for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,p0=W([cx+Math.cos(a0)*r,ye,cz+Math.sin(a0)*r]),p1=W([cx+Math.cos(a1)*r,ye,cz+Math.sin(a1)*r]);
    if(vis([A,p0,p1])){const nx=Math.cos((i+.5)/seg*Math.PI*2);texQuadNoInk(c,roof,[i*32,0,32,256],A,A,p0,p1,3,.05+.25*(1-(nx+1)/2));}}
  const ring=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;ring.push(proj(wp(W([cx+Math.cos(a)*r,ye,cz+Math.sin(a)*r]))));}
  const ap=proj(wp(A));let lo=ring[0],hi=ring[0];for(const q of ring){if(q[0]<lo[0])lo=q;if(q[0]>hi[0])hi=q;}
  c.save();c.strokeStyle=INK;c.lineWidth=3;c.lineJoin='round';c.beginPath();c.moveTo(lo[0],lo[1]);c.lineTo(ap[0],ap[1]);c.lineTo(hi[0],hi[1]);
  // front half of the eave ring
  const front=ring.filter(q=>q[1]>=Math.min(lo[1],hi[1])-2);c.stroke();c.beginPath();let started=false;for(const q of ring){if(q[1]>=(lo[1]+hi[1])/2-1){started?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);started=true;}else started=false;}c.stroke();c.restore();}
function inkCyl(c,W,cx,cz,r,y0,y1){const top=[],bot=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;top.push(proj(wp(W([cx+Math.cos(a)*r,y1,cz+Math.sin(a)*r]))));bot.push(proj(wp(W([cx+Math.cos(a)*r,y0,cz+Math.sin(a)*r]))));}
  let li=0,ri=0;bot.forEach((q,i)=>{if(q[0]<bot[li][0])li=i;if(q[0]>bot[ri][0])ri=i;});
  c.save();c.strokeStyle=INK;c.lineWidth=3;c.lineJoin='round';c.beginPath();c.moveTo(top[li][0],top[li][1]);c.lineTo(bot[li][0],bot[li][1]);c.moveTo(top[ri][0],top[ri][1]);c.lineTo(bot[ri][0],bot[ri][1]);c.stroke();
  const mid=(bot[li][1]+bot[ri][1])/2;c.beginPath();let s=false;for(const q of bot){if(q[1]>=mid-1){s?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);s=true;}else s=false;}c.stroke();c.restore();}
function texQuadNoInk(c,img,r,TL,TR,BL,BR,n,shade){const[sx,sy,sw,sh]=r;const P=(u,v)=>proj(wp(lerp3(lerp3(TL,TR,u),lerp3(BL,BR,u),v)));
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const u0=i/n,u1=(i+1)/n,v0=j/n,v1=(j+1)/n,a=P(u0,v0),b=P(u1,v0),cq=P(u0,v1),d=P(u1,v1);const S=(u,v)=>[sx+u*sw,sy+v*sh];
    tri(c,img,S(u0,v0),S(u1,v0),S(u0,v1),a,b,cq);tri(c,img,S(u1,v0),S(u1,v1),S(u0,v1),b,d,cq);}
  if(shade){c.save();c.beginPath();for(const[k,p]of[[0,TL],[1,TR],[2,BR],[3,BL]].entries()){const q=proj(wp(p[1]));k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);}c.closePath();c.fillStyle=`rgba(30,18,8,${shade})`;c.fill();c.restore();}}
// one-slope roof (lean-to / porch canopy)
function shed(c,W,o){const{x0,x1,zHi,zLo,yHi,yLo,roof,ov=10}=o;const a=W([x0-ov,yHi,zHi]),b=W([x1+ov,yHi,zHi]),d=W([x0-ov,yLo,zLo]),e=W([x1+ov,yLo,zLo]);
  if(vis([a,b,e,d]))texQuad(c,roof,full(roof),a,b,d,e,6,0);else texQuad(c,roof,full(roof),b,a,e,d,6,.35);}
function post(c,W,x,z,y0,y1,w=9){const a=proj(wp(W([x,y1,z]))),b=proj(wp(W([x,y0,z]))),s=pscale(W([x,0,z]));inkLine(c,[a[0],a[1],b[0],b[1]],w*s+5,INK);inkLine(c,[a[0],a[1],b[0],b[1]],w*s,'#6b4429');}
// hipped roof: two trapezoids + two triangles
function hip(c,W,o){const{x0,x1,z0,z1,ye,yr,ov=16,inset,roof}=o;const zm=(z0+z1)/2,k=inset??(z1-z0)/2;
  const A=W([x0-ov,ye,z0-ov]),B=W([x1+ov,ye,z0-ov]),C=W([x1+ov,ye,z1+ov]),D=W([x0-ov,ye,z1+ov]),L=W([x0+k,yr,zm]),R=W([x1-k,yr,zm]);
  const R2=full(roof);const fs=[[[R,L,D,C],.3,'b'],[[L,A,D],.26,'l'],[[R,C,B],.14,'r'],[[L,R,B,A],0,'f']];
  for(const[f,sh,t]of fs){if(!vis(f))continue;if(f.length===4)texQuad(c,roof,R2,f[0],f[1],f[3],f[2],7,sh);else texQuad(c,roof,R2,f[0],f[0],f[1],f[2],5,sh);}}

const TOWER=mk(560,300,c=>{blocks(c,0,0,560,300,{bw:28,bh:15,cols:['#d9c9a5','#cbb994','#e2d3b0'],mortar:'#8a7a60',seed:14});for(const x of[100,380])windowD(c,x,90,36,54,{glow:'#f6d68a'});});
const TOWER_W=mk(560,420,c=>{blocks(c,0,0,560,420,{bw:28,bh:15,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:15});for(const[x,y]of[[120,120],[400,240]])windowD(c,x,y,30,50,{glow:'#bcd6e6'});});
const CONE_R=tiles2('#5a6b8c','#323c54',11,18),CONE_RED=tiles2('#b8603f','#6e3322',13,20);
const LEAN=mk(200,140,c=>{planks(c,0,0,200,140,{pw:26,seed:8,cols:['#8a6a40','#7d5c36','#96744a']});windowD(c,70,30,40,50,{glow:'#f6d68a'});});
const PLAST=sideWall(220,120,{win:[]});

function H(){const c=document.getElementById('out').getContext('2d');c.clearRect(0,0,1280,880);
  setCam({x:620,y:640,z:-460,pitch:.52,F:1250,cx:640,cy:330});WARP=null;
  c.fillStyle='#4f6b3a';c.fillRect(0,0,1280,800);
  texQuad(c,DIRT,[0,0,1024,1024],[-700,0,1400],[1980,0,1400],[-700,0,-400],[1980,0,-400],16);
  texQuad(c,COBBLE,[0,0,1024,1024],[-200,0,1150],[1500,0,1150],[-200,0,-400],[1500,0,-400],18);
  for(const[x,z,r]of[[1420,260,190],[1330,1080,140]]){const pts=[];for(let i=0;i<48;i++){const a=i/48*6.283,k=1+.06*Math.sin(i*.9+x);pts.push([x+Math.cos(a)*r*k,0,z+Math.sin(a)*r*.8*k]);}cel(c,c2=>{pts.forEach((p,i)=>{const q=proj(p);i?c2.lineTo(q[0],q[1]):c2.moveTo(q[0],q[1]);});c2.closePath();},'#6f9a4c',{shade:'#557a38',lw:3});}
  for(const[x,z,s]of[[-80,1250,1],[180,1320,1.1],[1180,1300,1.05],[1440,1200,1],[680,1500,1.2]]){const q=at([x,0,z]);treeD(c,q[0],q[1],380*pscale([x,0,z])/1.1*s,{bark:'#6b4a2e',leaf:'#5f8a42'},x|0);}

  // INN: hipped roof, round corner turret, covered porch on posts
  WARP=warpSoft(2.3);{const W=kit({x:600,z:960,yaw:.05});
    box(c,W,{x0:-190,x1:190,z0:-130,z1:130,y1:240,front:FAC,frontR:[420,280,380,240],side:INN_SIDE});
    hip(c,W,{x0:-190,x1:190,z0:-130,z1:130,ye:240,yr:360,roof:R_GRN,ov:20,inset:90});
    box(c,W,{x0:-120,x1:-50,z0:-130,z1:-70,y0:250,y1:312,front:DORM,side:GABLE_INN});
    gable(c,W,{x0:-120,x1:-50,z0:-130,z1:-40,ye:312,yr:350,axis:'z',roof:R_GRN,end:GABLE_INN,ov:8});
    cyl(c,W,{cx:205,cz:-120,r:58,y1:330,img:TOWER});cone(c,W,{cx:205,cz:-120,r:72,ye:326,ya:470,roof:CONE_R});
    for(const x of[-150,-20,110])post(c,W,x,-200,0,118);
    shed(c,W,{x0:-170,x1:130,zHi:-130,zLo:-210,yHi:150,yLo:112,roof:R_GRN,ov:12});}

  // TEMPLE: nave + square bell tower with tall spire at the corner + buttresses
  WARP=warpSoft(1.1);{const W=kit({x:1010,z:820,yaw:-.62});
    box(c,W,{x0:-120,x1:120,z0:-160,z1:160,y1:250,front:FAC,frontR:[880,270,240,250],side:TEMPLE_SIDE});
    gable(c,W,{x0:-120,x1:120,z0:-160,z1:160,ye:250,yr:340,axis:'z',roof:R_SLATE,end:GABLE_ST});
    for(const z of[-80,20,120]){box(c,W,{x0:120,x1:146,z0:z-14,z1:z+14,y1:150,front:WSTONE,frontR:[0,0,40,150],side:WSTONE,sideR:[0,0,40,150]});shed(c,W,{x0:120,x1:146,zHi:z,zLo:z,yHi:190,yLo:150,roof:R_SLATE,ov:0});}
    box(c,W,{x0:-170,x1:-90,z0:-200,z1:-120,y1:420,front:TOWER_W,frontR:[0,0,140,420],side:TOWER_W,sideR:[140,0,140,420]});
    pyramid(c,W,{x0:-170,x1:-90,z0:-200,z1:-120,ye:420,ya:600,roof:R_SLATE});
    box(c,W,{x0:-70,x1:70,z0:-196,z1:-160,y1:14,front:WSTONE,frontR:[0,0,256,20],side:WSTONE,sideR:[0,0,60,20],top:WSTONE});}

  // HOUSE: jettied upper floor, lean-to shed on the side, round stair tower at the back corner, chimney
  WARP=warpSoft(3.7);{const W=kit({x:150,z:520,yaw:.72});
    cyl(c,W,{cx:150,cz:90,r:46,y1:300,img:TOWER});cone(c,W,{cx:150,cz:90,r:58,ye:296,ya:420,roof:CONE_RED});
    box(c,W,{x0:-130,x1:130,z0:-100,z1:100,y1:118,front:FAC,frontR:[60,402,260,118],side:STONE});
    box(c,W,{x0:-144,x1:144,z0:-116,z1:100,y0:118,y1:212,front:FAC,frontR:[60,320,260,82],side:HOUSE_SIDE,sideR:[0,0,200,110]});
    gable(c,W,{x0:-144,x1:144,z0:-116,z1:100,ye:212,yr:330,roof:R_RED,end:GABLE,ov:20});
    box(c,W,{x0:72,x1:108,z0:-62,z1:-26,y0:230,y1:338,front:BRICK,side:BRICK,top:BRICK});
    box(c,W,{x0:-230,x1:-130,z0:-70,z1:80,y1:120,front:LEAN,side:LEAN});
    shed(c,W,{x0:-230,x1:-130,zHi:0,zLo:0,yHi:0,yLo:0,roof:R_RED,ov:0});}
  WARP=null;

  const things=[
    [[640,0,520],(q,s)=>{cel(c,c=>c.ellipse(q[0],q[1],95*s,38*s,0,0,7),'#9a948a',{shade:'#7a756c',lw:3});cel(c,c=>c.ellipse(q[0],q[1]-26*s,95*s,38*s,0,0,7),'#b3ada2',{lw:3});cel(c,c=>c.ellipse(q[0],q[1]-26*s,72*s,26*s,0,0,7),'#3c5a6a',{lw:3});}],
    [[1080,0,420],(q,s)=>barrel(c,q[0],q[1],1.25*s)],[[1150,0,450],(q,s)=>crate(c,q[0],q[1],1.25*s)],
    [[820,0,700],(q,s)=>drawPerson(c,q[0],q[1],NPCV,.8*s,{face:-1,weapon:null})],
    [[1000,0,600],(q,s)=>drawGoblin(c,q[0],q[1],.85*s,0,{face:-1})],
    [[440,0,200],(q,s)=>drawPerson(c,q[0],q[1],HERO,.8*s,{face:1})],
  ].sort((a,b)=>b[0][2]-a[0][2]);
  for(const[p,fn]of things){const q=at(p);fn(q,pscale(p));}
  header(c,'D3 · Shapes, not boxes','Round turrets, hipped roof, covered porch, lean-to, corner bell tower. Lines stay mostly straight, with a slight sag.');}
