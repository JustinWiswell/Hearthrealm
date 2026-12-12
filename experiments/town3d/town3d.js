/* ================= 3D town rooms: oblique Realm-style camera ================= */
// World units: a person is ~95 tall, a door ~120. Rooms are laid out in 3D, then baked once into the room background.
const V3={cam:null,warp:null};
function mkCv(w,h,fn){const o=document.createElement('canvas');o.width=Math.max(1,Math.round(w));o.height=Math.max(1,Math.round(h));fn(o.getContext('2d'));return o;}
function mkHi(w,h,k,fn){return mkCv(w*k,h*k,c=>{c.scale(k,k);fn(c);});}
const SUBC=new WeakMap();
function sub(img,r){let m=SUBC.get(img);if(!m){m=new Map();SUBC.set(img,m);}const k=r.join(',');if(!m.has(k))m.set(k,mkCv(r[2],r[3],c=>c.drawImage(img,r[0],r[1],r[2],r[3],0,0,r[2],r[3])));return m.get(k);}
function camOf(o){const p=o.pitch??.5,D=o.dist??1500,T=o.target??[640,40,330];return{F:o.F??4200,cx:640,cy:o.cy??560,x:T[0],y:T[1]+Math.sin(p)*D,z:T[2]-Math.cos(p)*D,s:Math.sin(p),co:Math.cos(p)};}
function v3p(P){const C=V3.cam,dx=P[0]-C.x,dy=P[1]-C.y,dz=P[2]-C.z,Y=dy*C.co+dz*C.s,Z=-dy*C.s+dz*C.co;return[C.cx+C.F*dx/Z,C.cy-C.F*Y/Z,Z];}
const v3w=P=>V3.warp?V3.warp(P):P;
const PSC=95/270; // world height of a person / drawn height at scale 1
const v3k=P=>V3.cam.F/v3p(P)[2]; // screen px per world unit at P
function groundZ(C,sy){const t=(C.cy-sy)/C.F,dz=C.y*(C.co+t*C.s)/(C.s-t*C.co);return C.y*C.s+dz*C.co;}
function personScale(C,sy){return C.F/groundZ(C,sy)*PSC;}
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function triMap(c,img,s0,s1,s2,d0,d1,d2){const[x0,y0]=s0,[x1,y1]=s1,[x2,y2]=s2,[u0,v0]=d0,[u1,v1]=d1,[u2,v2]=d2;
  const den=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(den)<1e-6)return;
  const a=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/den,b=((v1-v0)*(y2-y0)-(v2-v0)*(y1-y0))/den,cc=((u2-u0)*(x1-x0)-(u1-u0)*(x2-x0))/den,d=((v2-v0)*(x1-x0)-(v1-v0)*(x2-x0))/den;
  const mx=(u0+u1+u2)/3,my=(v0+v1+v2)/3,g=(u,v)=>{const l=Math.hypot(u-mx,v-my)||1;return[u+(u-mx)/l*.7,v+(v-my)/l*.7];};
  const A=g(u0,v0),B=g(u1,v1),C=g(u2,v2);if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))<.5)return;
  c.save();c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.lineTo(C[0],C[1]);c.closePath();c.clip();
  c.transform(a,b,cc,d,u0-a*x0-cc*y0,v0-b*x0-d*y0);c.drawImage(img,0,0);c.restore();}
function v3area(pts){const q=pts.map(v3p);let s=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];s+=a[0]*b[1]-b[0]*a[1];}return s/2;}
const v3vis=pts=>v3area(pts)>0;
// map a whole canvas onto a 3D quad (TL,TR,BL,BR); grid-subdivided so it reads as perspective
function texQ(c,img,TL,TR,BL,BR,n=8,shade=0,ink=true){const iw=img.width,ih=img.height,G=[];
  for(let j=0;j<=n;j++){const row=[];for(let i=0;i<=n;i++)row.push(v3p(v3w(lerp3(lerp3(TL,TR,i/n),lerp3(BL,BR,i/n),j/n))));G.push(row);}
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const S=(u,v)=>[u/n*iw,v/n*ih];
    triMap(c,img,S(i,j),S(i+1,j),S(i,j+1),G[j][i],G[j][i+1],G[j+1][i]);triMap(c,img,S(i+1,j),S(i+1,j+1),S(i,j+1),G[j][i+1],G[j+1][i+1],G[j+1][i]);}
  if(!shade&&!ink)return;const ring=[];const E=(A,B)=>{for(let k=0;k<10;k++)ring.push(v3p(v3w(lerp3(A,B,k/10))));};E(TL,TR);E(TR,BR);E(BR,BL);E(BL,TL);
  const path=()=>{c.beginPath();ring.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();};
  if(shade){c.save();path();c.fillStyle=`rgba(30,18,8,${shade})`;c.fill();c.restore();}
  if(ink){c.save();path();c.lineWidth=3;c.strokeStyle=INK;c.lineJoin='round';c.stroke();c.restore();}}
// a gentle hand-built sag: nothing ruler straight, nothing wavy
function warpOf(seed){return p=>{const[x,y,z]=p,hy=Math.min(1,Math.max(0,y)/60),up=y/260;
  return[x+.22*(7*Math.sin(y*.011+z*.006+seed)*up+2.5*Math.sin(z*.03+seed*2)*hy),y+.3*(5*Math.sin(x*.018+z*.011+seed)+3*Math.sin(x*.041-seed))*hy,z+.22*(7*Math.sin(y*.009+x*.005+seed*1.7)*up+2.5*Math.sin(x*.03+seed)*hy)];};}

/* ---- textures ---- */
function tilesTex(col,dark,seed,s=26){return mkCv(512,512,c=>{c.fillStyle=dark;c.fillRect(0,0,512,512);const r=mulberry(seed);
  const sh=(hex,k)=>{const n=parseInt(hex.slice(1),16);return`rgb(${(n>>16)*k|0},${(n>>8&255)*k|0},${(n&255)*k|0})`;};
  let row=0;for(let y=-s;y<512+s;y+=s*.6,row++){const off=(row%2?s/2:0)+r()*6;for(let x=-s+off;x<512+s;x+=s*(.9+r()*.2)){
    const yy=y+Math.sin(x*.02+row)*2.5+r()*2,w=s-2+r()*3;c.fillStyle=sh(col,.82+r()*.3);
    c.beginPath();c.moveTo(x,yy);c.lineTo(x+w,yy+r()*2);c.lineTo(x+w,yy+s*.5);c.quadraticCurveTo(x+w/2,yy+s*.85,x,yy+s*.5);c.closePath();c.fill();
    c.strokeStyle='rgba(40,22,14,.55)';c.lineWidth=2;c.stroke();if(r()<.04){c.fillStyle='rgba(96,130,60,.55)';c.beginPath();c.ellipse(x+w/2,yy+s*.3,w*.6,s*.35,0,0,7);c.fill();}}}});}
// seamless cobble tile
function cobTile(cols,bg,seed,n=512,s=24){return mkCv(n,n,c=>{c.fillStyle=bg;c.fillRect(0,0,n,n);const r=mulberry(seed),R=Math.round(n/(s*.62)),Cn=Math.round(n/s),dy=n/R,dx=n/Cn;
  for(let j=0;j<R;j++)for(let i=0;i<Cn;i++){const x=i*dx+(j%2?dx/2:0)+r()*3,y=j*dy+r()*3,col=cols[Math.floor(r()*cols.length)],rx=dx*.44*(.85+r()*.3),ry=dy*.44*(.85+r()*.3);
    for(const ox of[-n,0,n])for(const oy of[-n,0,n]){if(x+ox<-dx||x+ox>n+dx||y+oy<-dy||y+oy>n+dy)continue;c.fillStyle=col;c.beginPath();c.ellipse(x+ox,y+oy,rx,ry,0,0,7);c.fill();c.strokeStyle='rgba(70,50,30,.45)';c.lineWidth=1.6;c.stroke();
      c.fillStyle='rgba(255,250,230,.18)';c.beginPath();c.ellipse(x+ox-rx*.2,y+oy-ry*.3,rx*.5,ry*.35,0,0,7);c.fill();}}});}
function grassTile(seed,n=512){return mkCv(n,n,c=>{c.fillStyle='#7d9a4e';c.fillRect(0,0,n,n);const r=mulberry(seed);
  for(let i=0;i<2600;i++){const x=r()*n,y=r()*n,h=4+r()*8;c.strokeStyle=r()<.5?'rgba(40,70,20,.35)':'rgba(200,230,140,.3)';c.lineWidth=1.4;for(const ox of[-n,0,n])for(const oy of[-n,0,n]){c.beginPath();c.moveTo(x+ox,y+oy);c.lineTo(x+ox+(r()-.5)*4,y+oy-h);c.stroke();}}});}
function dirtTile(seed,n=512){return mkCv(n,n,c=>{c.fillStyle='#b08c60';c.fillRect(0,0,n,n);const r=mulberry(seed);for(let i=0;i<500;i++){const x=r()*n,y=r()*n,w=3+r()*14,h=2+r()*6,col=['rgba(90,60,30,.18)','rgba(230,200,150,.2)','rgba(120,90,50,.15)'][i%3];for(const ox of[-n,0,n])for(const oy of[-n,0,n]){c.fillStyle=col;c.beginPath();c.ellipse(x+ox,y+oy,w,h,0,0,7);c.fill();}}});}
const blockTex=(w,h,o,k=2)=>mkHi(w,h,k,c=>blocks(c,0,0,w,h,o));
// generic building front: plaster and timber, stone base, windows, door, sign
function facadeGen(w,h,o={}){return mkHi(w,h,3,c=>{const base=o.base??0,r=mulberry(o.seed||4);
  if(o.stone){blocks(c,0,0,w,h,{bw:30,bh:16,cols:o.stoneCols||['#e8e2d3','#dcd5c4','#efe9dc'],mortar:o.mortar||'#b5ad9c',seed:o.seed||3,crack:.06});}
  else if(o.planks){planks(c,0,0,w,h,{pw:28,seed:o.seed||8,cols:o.planks});}
  else{c.fillStyle=o.plaster||'#efdfbc';c.fillRect(0,0,w,h-base);c.fillStyle='rgba(120,90,50,.08)';for(let i=0;i<w*h/1800;i++){c.beginPath();c.ellipse(r()*w,r()*(h-base),6+r()*14,3+r()*5,0,0,7);c.fill();}
    if(base)blocks(c,0,h-base,w,base,{bw:28,bh:14,cols:['#bdb4a3','#aca392','#c9c0ae','#b3aa98'],mortar:'#7d7464',seed:(o.seed||1)+5,crack:.1,moss:.08});
    if(o.timber!==false){const tb=o.timberCol||'#6b4429',top=o.top??6;beam(c,0,top,w,top,10,tb);if(base)beam(c,0,h-base-4,w,h-base-4,11,tb);const nb=o.posts||Math.max(2,Math.round(w/110));
      for(let i=0;i<=nb;i++){const x=i===0?5:i===nb?w-5:i*w/nb;beam(c,x,0,x,h-base,9,tb);}if(o.floor)beam(c,0,o.floor,w,o.floor,10,tb);
      (o.braces||[]).forEach(([x0,y0,x1,y1])=>beam(c,x0,y0,x1,y1,6,tb));}}
  (o.wins||[]).forEach(q=>windowD(c,q[0],q[1],q[2]||46,q[3]||56,{shutters:q[4]??o.shutters,box:q[5],arch:q[6],glow:o.glow}));
  if(o.door)doorD(c,o.door[0],h-o.door[2],o.door[1],o.door[2],o.doorCol||'#6b4429',{frame:o.frame||'#b9b0a0'});
  if(o.sign)signBoard(c,...o.sign);if(o.extra)o.extra(c,w,h);});}
let TX=null;
function townTex(){if(TX)return TX;const F3=(fn,r)=>mkHi(r[2],r[3],3,c=>{c.translate(-r[0],-r[1]);fn(c);});
  TX={
  cob:cobTile(['#cdb791','#c2ab83','#d6c29d','#b9a17a','#c8b38c'],'#8f7a5a',5),grass:grassTile(6),dirt:dirtTile(7),
  rRed:tilesTex('#b8603f','#6e3322',3),rGrn:tilesTex('#6d8f4f','#3a5229',5),rSlate:tilesTex('#5a6b8c','#323c54',7,22),rBrown:tilesTex('#8a6a48','#4f3a26',9),
  stone:blockTex(256,256,{bw:30,bh:16,cols:['#bdb4a3','#aca392','#c9c0ae'],mortar:'#7d7464',seed:9,moss:.06}),
  wstone:blockTex(256,256,{bw:26,bh:14,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:22}),
  wall:blockTex(512,256,{bw:36,bh:18,cols:['#b3aa98','#a59c8a','#bfb6a4','#aaa18f'],mortar:'#6f6656',seed:31,crack:.1,moss:.12}),
  brick:blockTex(80,200,{bw:17,bh:10,cols:['#9a5a42','#a8664c','#8a4e38'],mortar:'#5e4234',seed:3}),
  wood:mkHi(200,140,2,c=>planks(c,0,0,200,140,{pw:26,seed:8,cols:['#8a6a40','#7d5c36','#96744a']})),
  // the hand-drawn fronts from the original square, sliced into floors
  homeLow:F3(houseS,[60,402,260,118]),homeUp:F3(houseS,[60,320,260,82]),
  innFront:F3(innS,[420,280,380,240]),templeFront:F3(templeS,[880,270,240,250]),
  plaster:facadeGen(220,240,{wins:[[86,70,48,58,'#4f7480',true]],base:0,seed:11}),
  plasterInn:facadeGen(260,240,{plaster:'#e6d2aa',base:92,wins:[[50,40],[170,40]],seed:12}),
  gEnd:mkHi(200,120,2,c=>{c.fillStyle='#efdfbc';c.fillRect(0,0,200,120);beam(c,100,0,100,120,8);}),
  gEndInn:mkHi(200,120,2,c=>{c.fillStyle='#e6d2aa';c.fillRect(0,0,200,120);beam(c,100,0,100,120,8);}),
  gEndStone:mkHi(240,100,2,c=>{blocks(c,0,0,240,100,{bw:24,bh:13,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:8});for(let i=0;i<8;i++){c.fillStyle=['#c44','#3a7bd5','#e6b422','#3c9a5a'][i%4];c.beginPath();c.moveTo(120,62);c.arc(120,62,19,i*Math.PI/4,(i+1)*Math.PI/4);c.fill();}c.strokeStyle=INK;c.lineWidth=3;c.beginPath();c.arc(120,62,24,0,7);c.stroke();}),
  awning:mkHi(240,120,2,c=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#f3e6c6':'#b8473a';c.fillRect(i*30,0,30,120);}c.fillStyle='rgba(0,0,0,.08)';c.fillRect(0,100,240,20);}),
  board:mkHi(160,110,2,c=>{planks(c,0,0,160,110,{pw:22,seed:5,cols:['#8a6a40','#7d5c36']});const r=mulberry(4);for(let i=0;i<6;i++){c.save();c.translate(18+(i%3)*46,14+Math.floor(i/3)*46);c.rotate((r()-.5)*.2);c.fillStyle=['#f3ead2','#efe0c0','#f6f0dc'][i%3];c.fillRect(0,0,36,36);c.fillStyle='rgba(60,40,20,.5)';for(let l=0;l<4;l++)c.fillRect(5,7+l*7,26-r()*10,2);c.fillStyle='#b8473a';c.beginPath();c.arc(18,3,3,0,7);c.fill();c.restore();}}),
  };
  // neighbour fronts: same kit, different colours and openings
  TX.nb1=facadeGen(230,250,{plaster:'#efe3c4',base:70,floor:140,wins:[[30,40,44,56,'#7a4a6a',true],[150,40,44,56,'#7a4a6a',true],[30,190-80,44,50],[150,190-80,44,50]],door:[95,56,100],seed:13});
  TX.nb2=facadeGen(240,250,{plaster:'#d9c7a3',base:0,floor:130,wins:[[24,40,46,56,'#4f6b48',true],[160,40,46,56,'#4f6b48',true],[24,160,46,56],[160,160,46,56]],door:[96,56,104],doorCol:'#4a5a3a',seed:14});
  TX.nb3=facadeGen(220,240,{stone:true,stoneCols:['#c9c0ae','#bdb4a3','#d4ccbb'],mortar:'#7d7464',wins:[[30,50,40,56,null,false,true],[150,50,40,56,null,false,true]],door:[84,52,108],doorCol:'#5a3a22',seed:15});
  TX.shopFront=facadeGen(240,250,{plaster:'#f0e6cc',base:0,floor:130,wins:[[22,150,80,70],[160,40,46,56,'#8a3a2a',true],[30,40,46,56,'#8a3a2a',true]],door:[140,60,108],doorCol:'#7a3a2a',sign:[120,124,'Bakery',{col:'#e8d3a0'}],seed:16});
  TX.shed=facadeGen(160,130,{planks:['#8a6a40','#7d5c36','#96744a'],extra:(c,w,h)=>{c.fillStyle='#2e2016';c.fillRect(40,40,80,90);beam(c,40,40,120,40,8);for(let i=0;i<5;i++){c.strokeStyle='#d8b65a';c.lineWidth=2;c.beginPath();c.moveTo(50+i*14,130);c.lineTo(56+i*14,96);c.stroke();}}});
  TX.belfry=mkHi(80,120,2,c=>{blocks(c,0,0,80,120,{bw:20,bh:12,cols:['#e8e2d3','#dcd5c4','#efe9dc'],mortar:'#b5ad9c',seed:4});c.fillStyle='#2e2a33';c.beginPath();c.moveTo(22,110);c.lineTo(22,50);c.arc(40,50,18,Math.PI,0);c.lineTo(58,110);c.fill();c.fillStyle='#c9a032';c.beginPath();c.arc(40,72,11,Math.PI,0);c.lineTo(51,86);c.lineTo(29,86);c.fill();});
  TX.tower=blockTex(560,320,{bw:28,bh:15,cols:['#c2b9a6','#b5ac99','#ccc3b0'],mortar:'#7d7464',seed:14,moss:.08});
  TX.templeSide=facadeGen(320,250,{stone:true,wins:[[60,70,40,90,null,false,true],[220,70,40,90,null,false,true]],seed:17});
  TX.homeSideLow=blockTex(200,118,{bw:28,bh:14,cols:['#bdb4a3','#aca392','#c9c0ae'],mortar:'#7d7464',seed:9});
  TX.homeSideUp=facadeGen(200,94,{wins:[[76,18,46,52,'#4f7480',true]],seed:18});
  TX.innSide=facadeGen(260,240,{plaster:'#e6d2aa',base:92,wins:[[46,40],[168,40],[100,160,44,56,null,false,true]],seed:19});
  TX.gateArch=mkHi(240,200,2,c=>{blocks(c,0,0,240,200,{bw:30,bh:16,cols:['#b3aa98','#a59c8a','#bfb6a4'],mortar:'#6f6656',seed:41});c.globalCompositeOperation='destination-out';c.beginPath();c.moveTo(50,200);c.lineTo(50,90);c.arc(120,90,70,Math.PI,0);c.lineTo(190,200);c.closePath();c.fill();c.globalCompositeOperation='source-over';
    c.strokeStyle=INK;c.lineWidth=3;c.beginPath();c.moveTo(50,200);c.lineTo(50,90);c.arc(120,90,70,Math.PI,0);c.lineTo(190,200);c.stroke();for(let i=0;i<9;i++){const a=Math.PI+i*Math.PI/8;c.beginPath();c.moveTo(120+Math.cos(a)*70,90+Math.sin(a)*70);c.lineTo(120+Math.cos(a)*92,90+Math.sin(a)*92);c.stroke();}
    c.fillStyle='#3a3026';for(let x=58;x<186;x+=16)c.fillRect(x,20+Math.abs(x-120)*.0,5,48);c.fillRect(54,60,132,6);});
  return TX;}

/* ---- building kit ---- */
function kit(o){const ca=Math.cos(o.yaw||0),sa=Math.sin(o.yaw||0);return p=>[o.x+p[0]*ca-p[2]*sa,p[1],o.z+p[0]*sa+p[2]*ca];}
function box(c,K,b){const{x0,x1,z0,z1,y0=0,y1}=b,Q=(x,y,z)=>K([x,y,z]);
  const F=(a,e,img,sh)=>{if(!img)return;const TL=Q(a[0],y1,a[1]),TR=Q(e[0],y1,e[1]),BL=Q(a[0],y0,a[1]),BR=Q(e[0],y0,e[1]);if(v3vis([TL,TR,BR,BL]))texQ(c,img,TL,TR,BL,BR,b.n||8,sh);};
  F([x1,z1],[x0,z1],b.back||b.side,.35);F([x0,z1],[x0,z0],b.left||b.side,.26);F([x1,z0],[x1,z1],b.right||b.side,.16);F([x0,z0],[x1,z0],b.front,b.fshade||0);
  if(b.top){const TL=Q(x0,y1,z1),TR=Q(x1,y1,z1),BL=Q(x0,y1,z0),BR=Q(x1,y1,z0);if(v3vis([TL,TR,BR,BL]))texQ(c,b.top,TL,TR,BL,BR,4,0);}}
function gable(c,K,g){const{x0,x1,z0,z1,ye,yr,ov=14,axis='x',roof,end}=g,Q=(x,y,z)=>K([x,y,z]);
  if(axis==='x'){const zm=(z0+z1)/2,fl=Q(x0-ov,ye,z0-ov),fr=Q(x1+ov,ye,z0-ov),rl=Q(x0-ov,yr,zm),rr=Q(x1+ov,yr,zm),bl=Q(x0-ov,ye,z1+ov),br=Q(x1+ov,ye,z1+ov);
    for(const sx of[x0,x1]){const a=Q(sx,ye+4,z0),b=Q(sx,ye+4,z1),t=Q(sx,yr-4,zm),pts=sx===x1?[t,b,a]:[t,a,b];if(end&&v3vis(pts))texQ(c,end,t,t,sx===x1?a:b,sx===x1?b:a,5,sx===x1?.16:.26);}
    if(v3vis([rr,rl,bl,br]))texQ(c,roof,rr,rl,br,bl,7,.25);if(v3vis([rl,rr,fr,fl]))texQ(c,roof,rl,rr,fl,fr,7,0);}
  else{const xm=(x0+x1)/2,fl=Q(x0-ov,ye,z0-ov),fr=Q(x1+ov,ye,z0-ov),ft=Q(xm,yr,z0-ov),bl=Q(x0-ov,ye,z1+ov),br=Q(x1+ov,ye,z1+ov),bt=Q(xm,yr,z1+ov);
    const ga=Q(x0,ye+4,z0),gb=Q(x1,ye+4,z0),gt=Q(xm,yr-4,z0);if(end&&v3vis([gt,gb,ga]))texQ(c,end,gt,gt,ga,gb,5,0);
    if(v3vis([fl,bl,bt,ft]))texQ(c,roof,bt,ft,bl,fl,7,.12);if(v3vis([br,fr,ft,bt]))texQ(c,roof,ft,bt,fr,br,7,.3);}}
function hip(c,K,o){const{x0,x1,z0,z1,ye,yr,ov=16,roof}=o,zm=(z0+z1)/2,k=o.inset??(z1-z0)/2,Q=(x,y,z)=>K([x,y,z]);
  const A=Q(x0-ov,ye,z0-ov),B=Q(x1+ov,ye,z0-ov),C=Q(x1+ov,ye,z1+ov),D=Q(x0-ov,ye,z1+ov),L=Q(x0+k,yr,zm),R=Q(x1-k,yr,zm);
  for(const[f,sh]of[[[R,L,D,C],.3],[[L,A,D],.26],[[R,C,B],.14],[[L,R,B,A],0]]){if(!v3vis(f))continue;if(f.length===4)texQ(c,roof,f[0],f[1],f[3],f[2],7,sh);else texQ(c,roof,f[0],f[0],f[1],f[2],5,sh);}}
function roofQ(c,roof,A,B,C,D){if(v3vis([A,B,C,D]))texQ(c,roof,A,B,D,C,6,0);else texQ(c,roof,B,A,C,D,6,.3);}
function pyramid(c,K,p){const{x0,x1,z0,z1,ye,ya,roof}=p,Q=(x,y,z)=>K([x,y,z]),A=Q((x0+x1)/2,ya,(z0+z1)/2),o=8,cs=[Q(x0-o,ye,z0-o),Q(x1+o,ye,z0-o),Q(x1+o,ye,z1+o),Q(x0-o,ye,z1+o)];
  for(let i=0;i<4;i++){const a=cs[i],b=cs[(i+1)%4];if(v3vis([A,b,a]))texQ(c,sub(roof,[0,0,256,256]),A,A,a,b,5,[0,.15,.3,.2][i]);}}
function cyl(c,K,o){const{cx,cz,r,y0=0,y1,img,seg=14}=o,tw=img.width/seg,P=a=>[cx+Math.cos(a)*r,cz+Math.sin(a)*r];
  for(let i=0;i<seg;i++){const a=P(i/seg*Math.PI*2),b=P((i+1)/seg*Math.PI*2),TL=K([a[0],y1,a[1]]),TR=K([b[0],y1,b[1]]),BL=K([a[0],y0,a[1]]),BR=K([b[0],y0,b[1]]);
    if(v3vis([TR,TL,BL,BR])){const nx=Math.cos((i+.5)/seg*Math.PI*2);texQ(c,sub(img,[i*tw,0,tw,img.height]),TR,TL,BR,BL,3,.06+.24*(1-(nx+1)/2),false);}}
  const ring=y=>{const o2=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;o2.push(v3p(v3w(K([cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]))));}return o2;},top=ring(y1),bot=ring(y0);
  let li=0,ri=0;bot.forEach((q,i)=>{if(q[0]<bot[li][0])li=i;if(q[0]>bot[ri][0])ri=i;});
  c.save();c.strokeStyle=INK;c.lineWidth=3;c.beginPath();c.moveTo(top[li][0],top[li][1]);c.lineTo(bot[li][0],bot[li][1]);c.moveTo(top[ri][0],top[ri][1]);c.lineTo(bot[ri][0],bot[ri][1]);c.stroke();
  const mid=(bot[li][1]+bot[ri][1])/2;c.beginPath();let s=false;for(const q of bot){if(q[1]>=mid-1){s?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);s=true;}else s=false;}c.stroke();c.restore();}
function cone(c,K,o){const{cx,cz,r,ye,ya,roof,seg=16}=o,A=K([cx,ya,cz]);
  for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,p0=K([cx+Math.cos(a0)*r,ye,cz+Math.sin(a0)*r]),p1=K([cx+Math.cos(a1)*r,ye,cz+Math.sin(a1)*r]);
    if(v3vis([A,p0,p1])){const nx=Math.cos((i+.5)/seg*Math.PI*2);texQ(c,sub(roof,[i*32%480,0,32,256]),A,A,p0,p1,3,.05+.25*(1-(nx+1)/2),false);}}
  const ring=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;ring.push(v3p(v3w(K([cx+Math.cos(a)*r,ye,cz+Math.sin(a)*r]))));}
  const ap=v3p(v3w(A));let lo=ring[0],hi=ring[0];for(const q of ring){if(q[0]<lo[0])lo=q;if(q[0]>hi[0])hi=q;}
  c.save();c.strokeStyle=INK;c.lineWidth=3;c.lineJoin='round';c.beginPath();c.moveTo(lo[0],lo[1]);c.lineTo(ap[0],ap[1]);c.lineTo(hi[0],hi[1]);c.stroke();
  c.beginPath();let st=false;for(const q of ring){if(q[1]>=(lo[1]+hi[1])/2-1){st?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);st=true;}else st=false;}c.stroke();c.restore();}
function post3(c,K,x,z,y0,y1,w=9,col='#6b4429'){const a=v3p(v3w(K([x,y1,z]))),b=v3p(v3w(K([x,y0,z]))),s=v3k(K([x,0,z]));inkLine(c,[a[0],a[1],b[0],b[1]],w*s+5,INK);inkLine(c,[a[0],a[1],b[0],b[1]],w*s,col);}
function ground3(c,img,x0,x1,z0,z1,tile=260){for(let x=x0;x<x1;x+=tile)for(let z=z0;z<z1;z+=tile){const xa=Math.min(x+tile,x1),za=Math.min(z+tile,z1),im=(xa-x<tile||za-z<tile)?sub(img,[0,0,img.width*(xa-x)/tile,img.height*(za-z)/tile]):img;
  texQ(c,im,[x,0,za],[xa,0,za],[x,0,z],[xa,0,z],4,0,false);}}
function patch3(c,pts,col,shade){cel(c,c2=>{pts.forEach((p,i)=>{const q=v3p([p[0],0,p[1]]);i?c2.lineTo(q[0],q[1]):c2.moveTo(q[0],q[1]);});c2.closePath();},col,{shade,lw:2.4});}
function blob3(x,z,r,ry,seed){const pts=[];for(let i=0;i<40;i++){const a=i/40*6.283,k=1+.07*Math.sin(i*1.3+seed);pts.push([x+Math.cos(a)*r*k,z+Math.sin(a)*(ry??r)*k]);}return pts;}
// billboard art standing on the ground at world point
function at3(x,z,fn){const q=v3p([x,0,z]),k=v3k([x,0,z]);fn(q[0],q[1],k);}
function wellArt(c,x,y,k){const rx=52*k,ry=20*k,h=30*k;cel(c,c=>{c.ellipse(x,y,rx,ry,0,0,Math.PI);c.lineTo(x-rx,y-h);c.ellipse(x,y-h,rx,ry,0,Math.PI,0,true);c.closePath();},'#a69f93',{shade:'#857e72',lw:3,tex:c=>{c.strokeStyle='rgba(60,50,40,.5)';c.lineWidth=1.5;for(let i=1;i<3;i++){c.beginPath();c.ellipse(x,y-h*i/3,rx,ry,0,0,Math.PI);c.stroke();}for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(x+i*rx/3.6,y-h+ry*Math.sqrt(1-(i/3.6)**2));c.lineTo(x+i*rx/3.6,y+ry*Math.sqrt(1-(i/3.6)**2)-2);c.stroke();}}});
  cel(c,c=>c.ellipse(x,y-h,rx,ry,0,0,7),'#bdb6aa',{lw:3});cel(c,c=>c.ellipse(x,y-h,rx*.76,ry*.7,0,0,7),'#2f4652',{lw:2.4});
  for(const s of[-1,1]){inkLine(c,[x+s*rx*.82,y-h,x+s*rx*.82,y-h-62*k],7*k+4,INK);inkLine(c,[x+s*rx*.82,y-h,x+s*rx*.82,y-h-62*k],7*k,'#6b4429');}
  cel(c,c=>{c.moveTo(x-rx*1.05,y-h-56*k);c.lineTo(x,y-h-84*k);c.lineTo(x+rx*1.05,y-h-56*k);c.lineTo(x+rx*1.05,y-h-50*k);c.lineTo(x-rx*1.05,y-h-50*k);c.closePath();},'#8a5a3a',{shade:'#6e4630',lw:3});
  inkLine(c,[x-rx*.8,y-h-44*k,x+rx*.8,y-h-44*k],4*k+3,INK);inkLine(c,[x,y-h-44*k,x,y-h-22*k],1.6,'#3a3026');cel(c,c=>rr(c,x-7*k,y-h-24*k,14*k,12*k,2),'#7a5a3a',{lw:2});}
function lampPost(c,x,y,k){inkLine(c,[x,y,x,y-118*k],6*k+4,INK);inkLine(c,[x,y,x,y-118*k],6*k,'#3a3633');inkLine(c,[x,y-116*k,x+16*k,y-116*k],3,'#3a3633');c.save();c.translate(x+16*k,y-104*k);c.scale(k*1.1,k*1.1);lanternD(c,0,0,true);c.restore();}

/* ---- the five town screens ---- */
const TCAM={target:[640,40,330]};
// each scene: draw ground, then buildings back to front, then baked props behind the walking area
const SCN={
  square(c){const T=townTex();c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);
    ground3(c,T.cob,-700,2000,-200,1500);
    // the lane to the temple, beyond the gap in the back row
    V3.warp=warpOf(4.1);{const K=kit({x:640,z:1240,yaw:0});box(c,K,{x0:-150,x1:150,z0:-160,z1:160,y1:312,front:T.templeFront,side:T.templeSide});gable(c,K,{x0:-150,x1:150,z0:-160,z1:160,ye:312,yr:420,axis:'z',roof:T.rSlate,end:T.gEndStone});}
    // back row
    const row=[[180,T.nb3,.04,T.rBrown,250,'hip'],[420,T.shopFront,0,T.rRed,250],[860,T.nb1,0,T.rSlate,250],[1100,T.nb2,-.04,T.rGrn,250,'hip']];
    for(const[x,img,yaw,roof,h,kind]of row){V3.warp=warpOf(x*.01);const K=kit({x,z:760,yaw});const w=img.width/3;
      box(c,K,{x0:-w/2,x1:w/2,z0:-120,z1:120,y1:h,front:img,side:T.plaster});
      if(kind==='hip')hip(c,K,{x0:-w/2,x1:w/2,z0:-120,z1:120,ye:h,yr:h+110,roof,ov:16,inset:70});else gable(c,K,{x0:-w/2,x1:w/2,z0:-120,z1:120,ye:h,yr:h+120,roof,end:T.gEnd,ov:18});}
    V3.warp=null;
    // market stall in front of the bakery, notice board, lamps, crates
    {const K=kit({x:420,z:590});box(c,K,{x0:-90,x1:90,z0:-30,z1:30,y1:52,front:T.wood,side:T.wood,top:T.wood});for(const x of[-86,86])post3(c,K,x,-36,0,150,6);
      roofQ(c,T.awning,K([-100,158,-10]),K([100,158,-10]),K([100,128,-64]),K([-100,128,-64]));
      at3(370,590,(x,y,k)=>{for(let i=0;i<5;i++){cel(c,c=>c.ellipse(x+i*14*k,y-56*k,9*k,6*k,0,0,7),['#d9a441','#c0392b','#e3b23c','#7da756','#d9a441'][i],{lw:1.6});}});}
    {const K=kit({x:870,z:600});for(const x of[-60,60])post3(c,K,x,0,0,150,7);box(c,K,{x0:-74,x1:74,z0:-4,z1:4,y0:62,y1:140,front:T.board,side:T.wood});}
    at3(330,560,(x,y,k)=>lampPost(c,x,y,k));at3(990,560,(x,y,k)=>lampPost(c,x,y,k));
    at3(1010,620,(x,y,k)=>{barrel(c,x,y,k*1.4);barrel(c,x+40*k,y+6*k,k*1.2);});at3(260,630,(x,y,k)=>crate(c,x,y,k*1.5));},
  lane(c){const T=townTex();c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);ground3(c,T.cob,-700,2000,-200,1500);
    // stable across the lane's far end, wall and tree on the left
    V3.warp=warpOf(2);{const K=kit({x:230,z:700,yaw:.35});box(c,K,{x0:-80,x1:80,z0:-80,z1:80,y1:130,front:T.shed,side:T.wood});roofQ(c,T.rBrown,K([-96,186,30]),K([96,186,30]),K([96,120,-100]),K([-96,120,-100]));}
    {const K=kit({x:-60,z:640,yaw:.0});box(c,K,{x0:-260,x1:180,z0:-20,z1:20,y1:90,front:sub(T.wall,[0,0,512,180]),side:T.wall,top:T.wall});}
    // the inn: hipped roof, round corner turret, porch over the door
    V3.warp=warpOf(2.3);{const K=kit({x:690,z:760,yaw:-.12});
      box(c,K,{x0:-190,x1:190,z0:-130,z1:130,y1:240,front:T.innFront,side:T.innSide});
      hip(c,K,{x0:-190,x1:190,z0:-130,z1:130,ye:240,yr:360,roof:T.rGrn,ov:20,inset:90});
      cyl(c,K,{cx:-200,cz:-118,r:58,y1:330,img:T.tower});cone(c,K,{cx:-200,cz:-118,r:72,ye:326,ya:480,roof:T.rGrn});
      for(const x of[-30,62])post3(c,K,x,-196,0,124,10);roofQ(c,T.rGrn,K([-44,150,-130]),K([76,150,-130]),K([76,122,-206]),K([-44,122,-206]));}
    V3.warp=null;
    at3(990,600,(x,y,k)=>{barrel(c,x,y,k*1.4);barrel(c,x+44*k,y-4*k,k*1.4);crate(c,x+20*k,y+30*k,k*1.4);});
    at3(470,600,(x,y,k)=>{cel(c,c=>rr(c,x-60*k,y-40*k,120*k,12*k,3),'#8a6a40',{lw:2.4});for(const s of[-1,1])inkLine(c,[x+s*50*k,y-30*k,x+s*50*k,y],5*k+3,INK);});
    at3(1170,620,(x,y,k)=>lampPost(c,x,y,k));},
  steps(c){const T=townTex();c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);ground3(c,T.cob,-700,2000,-200,1500);
    // churchyard grass behind low walls, yews
    patch3(c,[[-700,560],[400,560],[400,1500],[-700,1500]],'#7d9a4e','#6b8a40');patch3(c,[[880,560],[2000,560],[2000,1500],[880,1500]],'#7d9a4e','#6b8a40');
    for(const[x,z,h]of[[160,900,520],[300,1100,600],[1000,880,520],[1180,1050,600],[-60,800,480],[1380,820,480]])at3(x,z,(sx,sy,k)=>treeD(c,sx,sy,h*k*.35,{bark:'#5a3e26',leaf:'#4f7a3a'},x|0));
    V3.warp=warpOf(1.1);{const K=kit({x:640,z:860,yaw:0});
      box(c,K,{x0:-56,x1:56,z0:80,z1:190,y0:0,y1:520,front:sub(T.tower,[0,0,140,320]),side:sub(T.tower,[140,0,140,320])});pyramid(c,K,{x0:-56,x1:56,z0:80,z1:190,ye:520,ya:700,roof:T.rSlate});
      box(c,K,{x0:-150,x1:150,z0:-200,z1:200,y1:312,front:T.templeFront,side:T.templeSide});gable(c,K,{x0:-150,x1:150,z0:-200,z1:200,ye:312,yr:430,axis:'z',roof:T.rSlate,end:T.gEndStone});
      for(let i=0;i<3;i++)box(c,K,{x0:-110+i*14,x1:110-i*14,z0:-262+i*20,z1:-200,y0:i*14,y1:(i+1)*14,front:sub(T.wstone,[0,0,256,24]),side:sub(T.wstone,[0,0,60,24]),top:T.wstone,n:4});}
    V3.warp=null;
    for(const s of[-1,1]){const K=kit({x:640+s*330,z:580});box(c,K,{x0:-170,x1:170,z0:-14,z1:14,y1:52,front:sub(T.wall,[0,0,512,100]),side:sub(T.wall,[0,0,40,100]),top:T.wall,n:4});}
    at3(470,600,(x,y,k)=>{cel(c,c=>rr(c,x-56*k,y-36*k,112*k,10*k,3),'#9a948a',{lw:2.4});for(const s of[-1,1])cel(c,c=>rr(c,x+s*44*k-6*k,y-28*k,12*k,28*k,2),'#8a847a',{lw:2});});},
  row(c){const T=townTex();c.fillStyle='#5a7a40';c.fillRect(XL,0,XW,H);ground3(c,T.cob,-700,2000,-200,1500);
    patch3(c,[[820,560],[2000,560],[2000,1500],[820,1500]],'#7d9a4e','#6b8a40');
    // neighbour's place on the right, past a garden fence
    V3.warp=warpOf(5.2);{const K=kit({x:1180,z:780,yaw:-.55});box(c,K,{x0:-115,x1:115,z0:-110,z1:110,y1:250,front:T.nb2,side:T.plaster});gable(c,K,{x0:-115,x1:115,z0:-110,z1:110,ye:250,yr:370,roof:T.rSlate,end:T.gEnd,ov:18});}
    // home: stone ground floor, jettied upper floor, chimney, stair tower behind, lean-to
    V3.warp=warpOf(3.7);{const K=kit({x:600,z:700,yaw:.1});
      cyl(c,K,{cx:150,cz:90,r:46,y1:300,img:T.tower});cone(c,K,{cx:150,cz:90,r:58,ye:296,ya:420,roof:T.rRed});
      box(c,K,{x0:-230,x1:-130,z0:-70,z1:80,y1:120,front:T.wood,side:T.wood});roofQ(c,T.rRed,K([-128,182,92]),K([-128,182,-82]),K([-244,112,-82]),K([-244,112,92]));
      box(c,K,{x0:-130,x1:130,z0:-100,z1:100,y1:118,front:T.homeLow,side:T.homeSideLow});
      box(c,K,{x0:-144,x1:144,z0:-116,z1:100,y0:118,y1:212,front:T.homeUp,side:T.homeSideUp});
      gable(c,K,{x0:-144,x1:144,z0:-116,z1:100,ye:212,yr:330,roof:T.rRed,end:T.gEnd,ov:20});
      box(c,K,{x0:72,x1:108,z0:-62,z1:-26,y0:230,y1:338,front:T.brick,side:T.brick,top:T.brick});}
    V3.warp=null;
    for(let x=830;x<1400;x+=34)at3(x,560,(sx,sy,k)=>{inkLine(c,[sx,sy,sx,sy-46*k],6*k+3,INK);inkLine(c,[sx,sy,sx,sy-46*k],6*k,'#d8c9a6');});
    {const a=v3p([830,30,560]),b=v3p([1400,30,560]);inkLine(c,[a[0],a[1],b[0],b[1]],5,'#c8b996');}
    at3(380,590,(x,y,k)=>{bush(c,x,y,110*k,60*k,'#5f8a42',3,{berries:'#d9534f'});});at3(1000,700,(x,y,k)=>bush(c,x,y,120*k,70*k,'#6b9a4a',5,{berries:'#f0c560'}));
    at3(820,620,(x,y,k)=>{pot(c,x,y,'#5f8a42');});},
  gate(c){const T=townTex();c.fillStyle='#6f8f4a';c.fillRect(XL,0,XW,H);
    // the world beyond the gate
    ground3(c,T.grass,-900,2200,700,2400,300);patch3(c,[[560,700],[720,700],[900,2400],[380,2400]],'#b08c60','#9a7a52');
    for(const[x,z,h]of[[300,1200,560],[520,1500,620],[860,1300,600],[1050,1600,640],[700,1900,640],[150,1700,600]])at3(x,z,(sx,sy,k)=>treeD(c,sx,sy,h*k*.35,{bark:'#5e4128',leaf:x%2?'#5f8a42':'#6c9a4a'},x|0));
    ground3(c,T.cob,-700,2000,-200,700);
    // wall, gatehouse with round towers, archway
    V3.warp=warpOf(6.1);{const K=kit({x:640,z:720});
      for(const[x0,x1]of[[-1400,-170],[170,1400]])box(c,K,{x0,x1,z0:-20,z1:20,y1:200,front:sub(T.wall,[0,0,512,200]),side:sub(T.wall,[0,0,40,200]),top:T.wall,n:6});
      box(c,K,{x0:-120,x1:120,z0:-30,z1:30,y1:200,front:T.gateArch,side:sub(T.wall,[0,0,60,200]),n:8});
      for(const s of[-1,1]){cyl(c,K,{cx:s*150,cz:0,r:62,y1:300,img:T.tower});cone(c,K,{cx:s*150,cz:0,r:76,ye:296,ya:430,roof:T.rSlate});}}
    V3.warp=null;
    {const K=kit({x:300,z:600,yaw:.4});box(c,K,{x0:-70,x1:70,z0:-60,z1:60,y1:130,front:T.shed,side:T.wood});roofQ(c,T.rBrown,K([-86,180,0]),K([86,180,0]),K([86,120,-76]),K([-86,120,-76]));}
    at3(980,610,(x,y,k)=>{crate(c,x,y,k*1.5);barrel(c,x+50*k,y-10*k,k*1.4);});},
};
// lamps and torches that flicker, chimney smoke: world points, projected at room setup
const SCN_FX={square:{glows:[[346,128,560],[1006,128,560]]},lane:{glows:[[1186,128,620],[742,120,628]]},row:{smoke:[[600+.1*0,0,0]]},gate:{glows:[[490,250,700],[790,250,700]]}};
function scene3d(id){return(c)=>{const R=ROOMS[id];V3.cam=R.C;SIGNQ=null;SCN[id](c);V3.warp=null;};}
