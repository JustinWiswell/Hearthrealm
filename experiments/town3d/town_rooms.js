
/* ---- town street screens: layout, exits, walkable floor ---- */
const KL={inn:kit({x:690,z:760,yaw:-.12}),home:kit({x:600,z:700,yaw:.1}),temple:kit({x:640,z:860,yaw:0}),gate:kit({x:640,z:720})};
const xz=p=>[p[0],p[2]];
const EDGE_L=(to,label,spawn)=>({to,label,rect:[0,430,150,370],at:[42,640],spawn});
const EDGE_R=(to,label,spawn)=>({to,label,rect:[W-150,430,150,370],at:[W-42,640],spawn});
const FRONT=(to,label,spawn3)=>({to,label,side:'front',rect:[470,748,340,52],at3:[640,236],spawn3});
const doorQ=(K,x0,x1,h,z)=>[K([x0,0,z]),K([x1,0,z]),K([x0,h,z]),K([x1,h,z])];
Object.assign(ROOMS,{
  square:{name:'Hearth Square',town:true,cam:TCAM,walk3:[[-600,230],[1900,230],[1900,520],[702,520],[702,744],[578,744],[578,520],[-600,520]],obs3:[{x:640,z:390,r:62}],
    sprites3:[{x:640,z:390,draw:wellArt},{x:476,z:252,draw:(c,x,y)=>signpostD(c,x,y,'Town Gate',-1)}],
    exits:[EDGE_L('lane','Kettle Lane',[1160,640]),EDGE_R('row','Home Row',[120,640]),
      {to:'steps',label:'Temple Steps',side:'back',rect3:[[582,0,640],[698,0,640],[582,160,800],[698,160,800]],at3:[640,738],spawn3:[640,262]},
      FRONT('gate','Town Gate',[640,262])]},
  lane:{name:'Kettle Lane',town:true,cam:TCAM,walk3:[[-600,230],[1900,230],[1900,535],[-600,535]],
    exits:[EDGE_R('square','Hearth Square',[120,640]),{to:'inn',label:'The Tipsy Kettle',side:'door',rect3:doorQ(KL.inn,-34,44,128,-130),at3:xz(KL.inn([5,0,-236])),spawn:[615,600]}]},
  steps:{name:'Temple Steps',town:true,cam:TCAM,walk3:[[-600,230],[1900,230],[1900,545],[806,545],[806,592],[474,592],[474,545],[-600,545]],
    exits:[{to:'temple',label:'Temple of the Dawn',side:'door',rect3:[...doorQ(KL.temple,-46,46,164,-200),KL.temple([-112,0,-262]),KL.temple([112,0,-262])],at3:[640,586],spawn:[160,650]},
      FRONT('square','Hearth Square',[640,700])]},
  row:{name:'Home Row',town:true,cam:TCAM,walk3:[[-600,230],[1900,230],[1900,540],[-600,540]],
    exits:[EDGE_L('square','Hearth Square',[1160,640]),{to:'house',label:'Your house',side:'door',rect3:doorQ(KL.home,-34,44,122,-100),at3:xz(KL.home([5,0,-192])),spawn:[1150,650]}]},
  gate:{name:'Town Gate',town:true,cam:TCAM,walk3:[[-600,230],[1900,230],[1900,560],[700,560],[700,688],[580,688],[580,560],[-600,560]],
    exits:[{to:'edge',label:'Thornwood',side:'back',rect3:doorQ(KL.gate,-72,72,172,-30),at3:[640,684],spawn:[120,665]},FRONT('square','Hearth Square',[640,262])]},
});
Object.assign(ROOMS.house.exits[0],{to:'row',label:'Out to Home Row',spawn3:xz(KL.home([5,0,-205]))});
Object.assign(ROOMS.inn.exits[0],{to:'lane',label:'Out to Kettle Lane',spawn3:xz(KL.inn([5,0,-250]))});
Object.assign(ROOMS.temple.exits[0],{to:'steps',label:'Out to the Temple Steps',spawn3:[640,560]});
Object.assign(ROOMS.edge.exits[0],{to:'gate',label:'Town Gate',spawn3:[640,672]});
const TOWN3=['square','lane','steps','row','gate'];
// project everything once: walk polygons, obstacles, exits, props, lamp glows
(function setupTown(){
  for(const id of TOWN3)ROOMS[id].C=camOf(ROOMS[id].cam);
  const P2=(p)=>{const q=v3p(p.length===3?p:[p[0],0,p[1]]);return[q[0],q[1]];};
  for(const id in ROOMS){const R=ROOMS[id];
    if(R.C){V3.cam=R.C;R.walkPoly=R.walk3.map(P2);const ys=R.walkPoly.map(p=>p[1]);R.walk=[Math.min(...ys),Math.max(...ys)];
      R.obs=(R.obs3||[]).map(o=>{const c0=v3p([o.x,0,o.z]),a=v3p([o.x+o.r,0,o.z]),b=v3p([o.x,0,o.z-o.r]);return{x:c0[0],y:c0[1],rx:Math.abs(a[0]-c0[0]),ry:Math.abs(b[1]-c0[1])};});
      R.spritesS=(R.sprites3||[]).map(s=>{const q=v3p([s.x,0,s.z]);return{x:q[0],y:q[1],k:v3k([s.x,0,s.z]),draw:s.draw};});
      const fx=SCN_FX[id]||{};R.glowS=(fx.glows||[]).map(P2);R.smokeS=fx.smoke?P2(fx.smoke[0]):null;
      for(const e of R.exits){if(e.rect3){const q=e.rect3.map(v3p),xs=q.map(p=>p[0]),ys2=q.map(p=>p[1]),x0=Math.min(...xs)-8,y0=Math.min(...ys2)-8;e.rect=[x0,y0,Math.max(...xs)+8-x0,Math.max(...ys2)+8-y0];}
        if(e.at3)e.at=P2(e.at3);}}
    for(const e of R.exits)if(e.spawn3){V3.cam=ROOMS[e.to].C;e.spawn=P2(e.spawn3);}}
  V3.cam=null;
  for(const id of TOWN3){const R=ROOMS[id];ROOMART[id]={bg:scene3d(id),
    fx(c,t){R.glowS.forEach(([x,y],i)=>glow(c,x,y,70,'rgba(255,200,110,.35)',.8+.2*Math.sin(t/(430+i*70))));},
    amb(dt){if(R.smokeS&&Math.random()<dt*3.2)ambSpawn({type:'smoke',x:R.smokeS[0]+Math.random()*8-4,y:R.smokeS[1],vx:6+Math.random()*6,vy:-22-Math.random()*10,size:7,max:4.5});}};}
})();
function inPoly(P,x,y){let ins=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)ins=!ins;}return ins;}
// keep a point on the walkable floor and out of obstacles
function walkClamp(R,x,y){if(!R.walkPoly)return[x,clamp(y,R.walk[0],R.walk[1])];
  for(const o of R.obs){const dx=(x-o.x)/o.rx,dy=(y-o.y)/o.ry,d=Math.hypot(dx,dy);if(d<1){const k=1.001/(d||1);x=o.x+(d?dx:0)*k*o.rx;y=o.y+(d?dy:1)*k*o.ry;}}
  if(inPoly(R.walkPoly,x,y))return[x,y];
  let best=[x,y],bd=1e18;const P=R.walkPoly;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],vx=b[0]-a[0],vy=b[1]-a[1],t=clamp(((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy||1),0,1),px=a[0]+vx*t,py=a[1]+vy*t,d=(px-x)**2+(py-y)**2;if(d<bd){bd=d;best=[px,py];}}
  return best;}
// walking into an obstacle slides around it toward the target
function obsSlide(R,x,y,tx,ty){for(const o of R.obs||[]){const dx=(x-o.x)/o.rx,dy=(y-o.y)/o.ry,d=Math.hypot(dx,dy);if(d<1){let a=Math.atan2(dy,dx);const ta=Math.atan2((ty-o.y)/o.ry,(tx-o.x)/o.rx);let da=ta-a;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;a+=(da>=0?1:-1)*Math.min(Math.abs(da),.12);x=o.x+Math.cos(a)*o.rx*1.002;y=o.y+Math.sin(a)*o.ry*1.002;}}return[x,y];}
const depthK=(R,y)=>R.C?personScale(R.C,y):.88;
