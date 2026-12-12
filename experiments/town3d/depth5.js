// Realm scale: person ~95 units, door ~115. Telephoto camera, big characters, buildings cropped by the frame.
function mkHi(w,h,k,fn){return mk(w*k,h*k,c=>{c.scale(k,k);fn(c);});}
const FAC3=mkHi(1280,560,3,c=>{houseS(c);innS(c);templeS(c);});
const r3=r=>r.map(v=>v*3);
function sideHi(w,h,o){return mkHi(w,h,3,c=>{c.fillStyle=o.plaster||'#efdfbc';c.fillRect(0,0,w,h);const r=mulberry(4);c.fillStyle='rgba(120,90,50,.08)';for(let i=0;i<30;i++){c.beginPath();c.ellipse(r()*w,r()*h,6+r()*14,3+r()*5,0,0,7);c.fill();}
  if(o.base)blocks(c,0,h-o.base,w,o.base,{bw:28,bh:14,cols:['#bdb4a3','#aca392','#c9c0ae'],mortar:'#7d7464',seed:9});
  beam(c,0,6,w,6,10);beam(c,0,h-(o.base||0)-4,w,h-(o.base||0)-4,10);for(const f of[.02,.5,.98])beam(c,w*f,0,w*f,h-(o.base||0),9);
  for(const wx of o.win||[])windowD(c,wx-24,h*.28,48,62,{glow:'#f6d68a'});if(o.door)doorD(c,o.door-28,h-(o.base?0:0)-112,56,112,'#6b4429');});}
const STONE3=mkHi(256,256,3,c=>blocks(c,0,0,256,256,{bw:30,bh:16,cols:['#bdb4a3','#aca392','#c9c0ae'],mortar:'#7d7464',seed:9}));
const COB_FINE=cobTex(['#cdb791','#c2ab83','#d6c29d','#b9a17a'],'#8f7a5a',2048,2048,30,5);
const BARK=mkHi(200,300,2,c=>{c.fillStyle='#6b4a2e';c.fillRect(0,0,200,300);const r=mulberry(2);c.strokeStyle='rgba(30,18,10,.5)';c.lineWidth=3;for(let i=0;i<26;i++){const x=r()*200;c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+8,100,x-8,200,x+4,300);c.stroke();}});

function RS(){const c=document.getElementById('out').getContext('2d');c.clearRect(0,0,1280,880);
  // aim the camera at a target point on the ground from a distance (telephoto)
  const p=.5,D=1500,T=[600,40,230];setCam({x:T[0],y:T[1]+Math.sin(p)*D,z:T[2]-Math.cos(p)*D,pitch:p,F:4300,cx:640,cy:400});WARP=null;
  c.fillStyle='#5a7a40';c.fillRect(0,0,1280,800);
  texQuad(c,COB_FINE,[0,0,2048,2048],[-200,0,1100],[1400,0,1100],[-200,0,-500],[1400,0,-500],20);
  const PS=95/270; // person world height / drawn height at scale 1
  // back: a tree trunk and the inn front, mostly cropped
  WARP=warpSoft(2.3);
  {const W=kit({x:700,z:640,yaw:-.12});
    box(c,W,{x0:-190,x1:190,z0:-130,z1:130,y1:240,front:FAC3,frontR:r3([420,280,380,240]),side:sideHi(260,240,{win:[70,190],base:92,plaster:'#e6d2aa'})});
    for(const x of[-70,60])post(c,W,x,-190,0,128,12);shed(c,W,{x0:-80,x1:70,zHi:-130,zLo:-198,yHi:150,yLo:126,roof:R_GRN,ov:10});}
  // left: home, angled, ground floor + roof edge
  {const W=kit({x:240,z:440,yaw:.62});
    box(c,W,{x0:-130,x1:130,z0:-100,z1:100,y1:118,front:FAC3,frontR:r3([60,402,260,118]),side:STONE3});
    box(c,W,{x0:-144,x1:144,z0:-116,z1:100,y0:118,y1:212,front:FAC3,frontR:r3([60,320,260,82]),side:sideHi(200,110,{win:[100]})});
    gable(c,W,{x0:-144,x1:144,z0:-116,z1:100,ye:212,yr:330,roof:R_RED,end:GABLE,ov:20});}
  // right: temple corner with its door and steps
  {const W=kit({x:1120,z:470,yaw:-.7});
    box(c,W,{x0:-120,x1:120,z0:-160,z1:160,y1:250,front:FAC3,frontR:r3([880,270,240,250]),side:TEMPLE_SIDE});
    box(c,W,{x0:-70,x1:70,z0:-196,z1:-160,y1:14,front:WSTONE,frontR:[0,0,256,20],side:WSTONE,sideR:[0,0,60,20],top:WSTONE});}
  WARP=null;
  const things=[
    [[430,0,330],(q,s)=>{lanternD(c,q[0],q[1]-150*s*.35,true);}],
    [[960,0,330],(q,s)=>{barrel(c,q[0],q[1],1.0*s*.9);}],[[1000,0,300],(q,s)=>crate(c,q[0],q[1],1.0*s*.9)],
    [[780,0,380],(q,s)=>drawPerson(c,q[0],q[1],NPCV,PS*s,{face:-1,weapon:null})],
    [[880,0,200],(q,s)=>drawGoblin(c,q[0],q[1],PS*1.05*s,0,{face:-1})],
    [[560,0,170],(q,s)=>drawPerson(c,q[0],q[1],HERO,PS*s,{face:1})],
    [[380,0,90],(q,s)=>drawPerson(c,q[0],q[1],{...NPCV,tunic:'#8a3a2a',hair:'#2a1a10',beard:false,hairStyle:'braid',figure:'slim'},PS*s,{face:1,weapon:null})],
  ].sort((a,b)=>b[0][2]-a[0][2]);
  for(const[pt,fn]of things){const q=at(pt);fn(q,pscale(pt));}
  header(c,'D4 · Realm scale','Doors sized for people. Close, flat camera: you see doorways and walls; roofs and upper floors run off the frame.');}
