// Less boxy buildings: (1) composite massing, (2) a shared "hand-built" warp so no edge is ruler-straight.
let WARP=null;
function warpFn(seed){return p=>{const[x,y,z]=p,hy=Math.min(1,Math.max(0,y)/60),up=y/260;
  return[x+7*Math.sin(y*.011+z*.006+seed)*up+2.5*Math.sin(z*.03+seed*2)*hy,
         y+(5*Math.sin(x*.018+z*.011+seed)+3*Math.sin(x*.041-seed))*hy,
         z+7*Math.sin(y*.009+x*.005+seed*1.7)*up+2.5*Math.sin(x*.03+seed)*hy];};}
const wp=p=>WARP?WARP(p):p;
texQuad=function(c,img,r,TL,TR,BL,BR,n=8,shade=0){const[sx,sy,sw,sh]=r;
  const P=(u,v)=>proj(wp(lerp3(lerp3(TL,TR,u),lerp3(BL,BR,u),v)));
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const u0=i/n,u1=(i+1)/n,v0=j/n,v1=(j+1)/n,a=P(u0,v0),b=P(u1,v0),cq=P(u0,v1),d=P(u1,v1);
    const S=(u,v)=>[sx+u*sw,sy+v*sh];tri(c,img,S(u0,v0),S(u1,v0),S(u0,v1),a,b,cq);tri(c,img,S(u1,v0),S(u1,v1),S(u0,v1),b,d,cq);}
  const edge=(A,B)=>{const out=[];for(let k=0;k<=10;k++)out.push(proj(wp(lerp3(A,B,k/10))));return out;};
  const ring=[...edge(TL,TR),...edge(TR,BR),...edge(BR,BL),...edge(BL,TL)];
  if(shade){c.save();c.beginPath();ring.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fillStyle=`rgba(30,18,8,${shade})`;c.fill();c.restore();}
  c.save();c.beginPath();ring.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.lineWidth=3;c.strokeStyle=INK;c.lineJoin='round';c.stroke();c.restore();};

// irregular, weathered roof tiles
function tiles2(col,dark,seed,s=26){return mk(512,512,c=>{c.fillStyle=dark;c.fillRect(0,0,512,512);const r=mulberry(seed);
  const shade=(hex,k)=>{const n=parseInt(hex.slice(1),16);let R=n>>16,G=n>>8&255,B=n&255;return`rgb(${R*k|0},${G*k|0},${B*k|0})`;};
  let row=0;for(let y=-s;y<512+s;y+=s*.6,row++){const off=(row%2?s/2:0)+r()*6;for(let x=-s+off;x<512+s;x+=s*(.9+r()*.2)){
    const yy=y+Math.sin(x*.02+row)*2.5+r()*2,w=s-2+r()*3;c.fillStyle=shade(col,.82+r()*.3);
    c.beginPath();c.moveTo(x,yy);c.lineTo(x+w,yy+r()*2);c.lineTo(x+w,yy+s*.5);c.quadraticCurveTo(x+w/2,yy+s*.85,x,yy+s*.5);c.closePath();c.fill();
    c.strokeStyle='rgba(40,22,14,.55)';c.lineWidth=2;c.stroke();
    if(r()<.04){c.fillStyle='rgba(96,130,60,.55)';c.beginPath();c.ellipse(x+w/2,yy+s*.3,w*.6,s*.35,0,0,7);c.fill();}}}});}
const R_RED=tiles2('#b8603f','#6e3322',3),R_GRN=tiles2('#6d8f4f','#3a5229',5),R_SLATE=tiles2('#5a6b8c','#323c54',7,22);
const BRICK=mk(80,200,c=>blocks(c,0,0,80,200,{bw:17,bh:10,cols:['#9a5a42','#a8664c','#8a4e38'],mortar:'#5e4234',seed:3}));
const STONE=mk(256,256,c=>blocks(c,0,0,256,256,{bw:30,bh:16,cols:['#bdb4a3','#aca392','#c9c0ae'],mortar:'#7d7464',seed:9}));
const WSTONE=mk(256,256,c=>blocks(c,0,0,256,256,{bw:26,bh:14,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:22}));
const DORM=mk(90,80,c=>{c.fillStyle='#efdfbc';c.fillRect(0,0,90,80);beam(c,4,0,4,80,7);beam(c,86,0,86,80,7);windowD(c,22,12,46,56,{glow:'#f6d68a'});});
const BELFRY=mk(80,120,c=>{blocks(c,0,0,80,120,{bw:20,bh:12,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:4});c.fillStyle='#2e2a33';c.beginPath();c.moveTo(22,110);c.lineTo(22,50);c.arc(40,50,18,Math.PI,0);c.lineTo(58,110);c.fill();c.fillStyle='#c9a032';c.beginPath();c.arc(40,72,11,Math.PI,0);c.lineTo(51,86);c.lineTo(29,86);c.fill();});
const WING=mk(200,160,c=>{c.fillStyle='#e6d2aa';c.fillRect(0,0,200,160);beam(c,0,6,200,6,9);for(const f of[.03,.97])beam(c,200*f,0,200*f,160,8);blocks(c,0,110,200,50,{bw:26,bh:13,cols:['#bdb4a3','#aca392'],mortar:'#7d7464',seed:5});windowD(c,40,30,44,58,{glow:'#f6d68a'});doorD(c,120,60,52,100,'#6b4429');});
const full=img=>[0,0,img.width,img.height];

// building kit: parts in a local frame, drawn in order, faces culled
function kit(o){const ca=Math.cos(o.yaw),sa=Math.sin(o.yaw);return p=>[o.x+p[0]*ca-p[2]*sa,p[1],o.z+p[0]*sa+p[2]*ca];}
function vis(pts){return area(pts)>0;}
function box(c,W,b){const{x0,x1,z0,z1,y0=0,y1}=b;const Q=(x,y,z)=>W([x,y,z]);
  const F=(a,bq,img,r,sh)=>{const TL=Q(a[0],y1,a[1]),TR=Q(bq[0],y1,bq[1]),BL=Q(a[0],y0,a[1]),BR=Q(bq[0],y0,bq[1]);if(vis([TL,TR,BR,BL]))texQuad(c,img,r,TL,TR,BL,BR,8,sh);};
  F([x1,z1],[x0,z1],b.back||b.side,b.backR||full(b.back||b.side),.35);F([x0,z1],[x0,z0],b.side,b.sideR||full(b.side),.26);F([x1,z0],[x1,z1],b.side,b.sideR||full(b.side),.16);
  F([x0,z0],[x1,z0],b.front,b.frontR||full(b.front),b.fshade||0);
  if(b.top){const TL=Q(x0,y1,z1),TR=Q(x1,y1,z1),BL=Q(x0,y1,z0),BR=Q(x1,y1,z0);if(vis([TL,TR,BR,BL]))texQuad(c,b.top,full(b.top),TL,TR,BL,BR,4,0);}}
function gable(c,W,g){const{x0,x1,z0,z1,ye,yr,ov=14,axis='x',roof,end,endR}=g;const Q=(x,y,z)=>W([x,y,z]);const R=full(roof);
  if(axis==='x'){const zm=(z0+z1)/2,fl=Q(x0-ov,ye,z0-ov),fr=Q(x1+ov,ye,z0-ov),rl=Q(x0-ov,yr,zm),rr=Q(x1+ov,yr,zm),bl=Q(x0-ov,ye,z1+ov),br=Q(x1+ov,ye,z1+ov);
    for(const sx of[x0,x1]){const a=Q(sx,ye+4,z0),b=Q(sx,ye+4,z1),t=Q(sx,yr-4,zm),pts=sx===x1?[t,b,a]:[t,a,b];if(end&&vis(pts))texQuad(c,end,endR||full(end),t,t,sx===x1?a:b,sx===x1?b:a,5,sx===x1?.16:.26);}
    if(vis([rr,rl,bl,br]))texQuad(c,roof,R,rr,rl,br,bl,7,.25);if(vis([rl,rr,fr,fl]))texQuad(c,roof,R,rl,rr,fl,fr,7,0);}
  else{const xm=(x0+x1)/2,fl=Q(x0-ov,ye,z0-ov),fr=Q(x1+ov,ye,z0-ov),ft=Q(xm,yr,z0-ov),bl=Q(x0-ov,ye,z1+ov),br=Q(x1+ov,ye,z1+ov),bt=Q(xm,yr,z1+ov);
    const ga=Q(x0,ye+4,z0),gb=Q(x1,ye+4,z0),gt=Q(xm,yr-4,z0);if(end&&vis([gt,gb,ga]))texQuad(c,end,endR||full(end),gt,gt,ga,gb,5,0);
    if(vis([fl,bl,bt,ft]))texQuad(c,roof,R,bt,ft,bl,fl,7,.12);if(vis([br,fr,ft,bt]))texQuad(c,roof,R,ft,bt,fr,br,7,.3);}}
function pyramid(c,W,p){const{x0,x1,z0,z1,ye,ya,roof}=p,Q=(x,y,z)=>W([x,y,z]),A=Q((x0+x1)/2,ya,(z0+z1)/2),o=8;
  const cs=[Q(x0-o,ye,z0-o),Q(x1+o,ye,z0-o),Q(x1+o,ye,z1+o),Q(x0-o,ye,z1+o)];
  for(let i=0;i<4;i++){const a=cs[i],b=cs[(i+1)%4];if(vis([A,b,a]))texQuad(c,roof,[0,0,256,256],A,A,a,b,5,[0,.15,.3,.2][i]);}}

function G(){const c=document.getElementById('out').getContext('2d');c.clearRect(0,0,1280,880);
  setCam({x:620,y:640,z:-460,pitch:.52,F:1250,cx:640,cy:330});WARP=null;
  c.fillStyle='#4f6b3a';c.fillRect(0,0,1280,800);
  texQuad(c,DIRT,[0,0,1024,1024],[-700,0,1400],[1980,0,1400],[-700,0,-400],[1980,0,-400],16);
  texQuad(c,COBBLE,[0,0,1024,1024],[-200,0,1150],[1500,0,1150],[-200,0,-400],[1500,0,-400],18);
  for(const[x,z,r]of[[1420,260,190],[1330,1080,140],[-60,1000,150]]){const pts=[];for(let i=0;i<48;i++){const a=i/48*6.283,k=1+.06*Math.sin(i*.9+x);pts.push([x+Math.cos(a)*r*k,0,z+Math.sin(a)*r*.8*k]);}cel(c,c2=>{pts.forEach((p,i)=>{const q=proj(p);i?c2.lineTo(q[0],q[1]):c2.moveTo(q[0],q[1]);});c2.closePath();},'#6f9a4c',{shade:'#557a38',lw:3});}
  for(const[x,z,s]of[[-80,1250,1],[180,1320,1.1],[1180,1300,1.05],[1440,1200,1],[680,1500,1.2]]){const q=at([x,0,z]);treeD(c,q[0],q[1],380*pscale([x,0,z])/1.1*s,{bark:'#6b4a2e',leaf:'#5f8a42'},x|0);}

  // TEMPLE: nave + steps + belfry on the ridge
  WARP=warpFn(1.1);{const W=kit({x:1010,z:820,yaw:-.62});
    box(c,W,{x0:-120,x1:120,z0:-160,z1:160,y1:250,front:FAC,frontR:[880,270,240,250],side:TEMPLE_SIDE});
    gable(c,W,{x0:-120,x1:120,z0:-160,z1:160,ye:250,yr:330,axis:'z',roof:R_SLATE,end:GABLE_ST});
    box(c,W,{x0:-34,x1:34,z0:-130,z1:-62,y0:290,y1:400,front:BELFRY,side:BELFRY});
    pyramid(c,W,{x0:-34,x1:34,z0:-130,z1:-62,ye:400,ya:500,roof:R_SLATE});
    box(c,W,{x0:-70,x1:70,z0:-196,z1:-160,y1:14,front:WSTONE,frontR:[0,0,256,20],side:WSTONE,sideR:[0,0,60,20],top:WSTONE});
    box(c,W,{x0:-56,x1:56,z0:-178,z1:-160,y0:14,y1:28,front:WSTONE,frontR:[0,30,256,20],side:WSTONE,sideR:[0,0,30,20],top:WSTONE});}

  // INN: side wing (lower) + main block + dormer
  WARP=warpFn(2.3);{const W=kit({x:600,z:950,yaw:.05});
    box(c,W,{x0:190,x1:340,z0:-100,z1:110,y1:160,front:WING,side:WING,sideR:[0,0,110,160]});
    gable(c,W,{x0:190,x1:340,z0:-100,z1:110,ye:160,yr:235,axis:'z',roof:R_GRN,end:GABLE_INN,ov:12});
    box(c,W,{x0:-190,x1:190,z0:-130,z1:130,y1:240,front:FAC,frontR:[420,280,380,240],side:INN_SIDE});
    gable(c,W,{x0:-190,x1:190,z0:-130,z1:130,ye:240,yr:380,roof:R_GRN,end:GABLE_INN,ov:18});
    box(c,W,{x0:-120,x1:-50,z0:-118,z1:-60,y0:250,y1:320,front:DORM,side:GABLE_INN});
    gable(c,W,{x0:-120,x1:-50,z0:-118,z1:-30,ye:320,yr:362,axis:'z',roof:R_GRN,end:GABLE_INN,ov:8});
    box(c,W,{x0:110,x1:142,z0:-10,z1:22,y0:300,y1:430,front:BRICK,side:BRICK,top:BRICK});}

  // HOUSE: stone ground floor, jettied (overhanging) upper floor, chimney, porch lamp
  WARP=warpFn(3.7);{const W=kit({x:150,z:520,yaw:.72});
    box(c,W,{x0:-130,x1:130,z0:-100,z1:100,y1:118,front:FAC,frontR:[60,402,260,118],side:STONE});
    box(c,W,{x0:-144,x1:144,z0:-116,z1:100,y0:118,y1:212,front:FAC,frontR:[60,320,260,82],side:HOUSE_SIDE,sideR:[0,0,200,110],fshade:0});
    gable(c,W,{x0:-144,x1:144,z0:-116,z1:100,ye:212,yr:330,roof:R_RED,end:GABLE,ov:20});
    box(c,W,{x0:72,x1:108,z0:-62,z1:-26,y0:230,y1:372,front:BRICK,side:BRICK,top:BRICK});}
  WARP=null;

  const things=[
    [[640,0,520],(q,s)=>{cel(c,c=>c.ellipse(q[0],q[1],95*s,38*s,0,0,7),'#9a948a',{shade:'#7a756c',lw:3});cel(c,c=>c.ellipse(q[0],q[1]-26*s,95*s,38*s,0,0,7),'#b3ada2',{lw:3});cel(c,c=>c.ellipse(q[0],q[1]-26*s,72*s,26*s,0,0,7),'#3c5a6a',{lw:3});}],
    [[1080,0,420],(q,s)=>barrel(c,q[0],q[1],1.25*s)],[[1150,0,450],(q,s)=>crate(c,q[0],q[1],1.25*s)],
    [[300,0,880],(q,s)=>lanternD(c,q[0],q[1],true)],
    [[820,0,760],(q,s)=>drawPerson(c,q[0],q[1],NPCV,.8*s,{face:-1,weapon:null})],
    [[1000,0,620],(q,s)=>drawGoblin(c,q[0],q[1],.85*s,0,{face:-1})],
    [[440,0,200],(q,s)=>drawPerson(c,q[0],q[1],HERO,.8*s,{face:1})],
  ].sort((a,b)=>b[0][2]-a[0][2]);
  for(const[p,fn]of things){const q=at(p);fn(q,pscale(p));}
  header(c,'D2 · Less boxy buildings','Mixed shapes (overhanging upper floor, chimney, dormer, side wing, bell tower) plus a hand-built wobble: no ruler-straight lines.');}
