// Example art for the filter styles. H = head space: origin between the eyes, x along the eyes, eye span = 100.
const W=1080,HH=1920,TAU=Math.PI*2;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
let photo,logo,F,cx,cy,rot,k,px; // k = px per head unit
const rnd=(s=>()=>((s=Math.imul(s^s>>>15,2246822507)+0x9e3779b9|0)>>>0)/4294967296);
function setup(p,l,f){photo=p;logo=l;F=f;const a=F[33],b=F[263];cx=(a[0]+b[0])/2;cy=(a[1]+b[1])/2;rot=Math.atan2(b[1]-a[1],b[0]-a[0]);k=Math.hypot(b[0]-a[0],b[1]-a[1])/100;const[c,x]=mk(W,HH);x.drawImage(p,0,0,W,HH);px=x.getImageData(0,0,W,HH).data}
const loc=i=>{const dx=F[i][0]-cx,dy=F[i][1]-cy,c=Math.cos(-rot),s=Math.sin(-rot);return[(dx*c-dy*s)/k,(dx*s+dy*c)/k]};
const head=x=>{x.translate(cx,cy);x.rotate(rot);x.scale(k,k)};
const photoIn=x=>{x.scale(1/k,1/k);x.rotate(-rot);x.translate(-cx,-cy);x.drawImage(photo,0,0,W,HH)};
const poly=(x,p,close=1)=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));if(close)x.closePath()};
const curve=(x,p)=>{x.beginPath();x.moveTo(...p[0]);for(let i=1;i<p.length-1;i++){const m=[(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2];x.quadraticCurveTo(...p[i],...m)}x.lineTo(...p.at(-1))};
const sample=(X,Y)=>{const c=Math.cos(rot),s=Math.sin(rot),u=cx+(X*c-Y*s)*k,v=cy+(X*s+Y*c)*k,x0=Math.max(0,Math.min(W-2,u|0)),y0=Math.max(0,Math.min(HH-2,v|0)),fx=u-x0,fy=v-y0,o=[0,0,0];for(let i=0;i<3;i++){const g=(a,b)=>px[((y0+b)*W+x0+a)*4+i];o[i]=lerp(lerp(g(0,0),g(1,0),fx),lerp(g(0,1),g(1,1),fx),fy)}return o};
const avg=(X,Y,r)=>{const o=[0,0,0];let n=0;for(let i=-r;i<=r;i+=2)for(let j=-r;j<=r;j+=2){const s=sample(X+i,Y+j);o[0]+=s[0];o[1]+=s[1];o[2]+=s[2];n++}return o.map(v=>v/n)};
const rgb=(c,m=1,a=1)=>`rgba(${c.map(v=>Math.max(0,Math.min(255,v*m))|0).join(',')},${a})`;

function words(x,lead,hero,y=1330,dark=1){const g=x.createLinearGradient(0,y-230,0,HH);g.addColorStop(0,'rgba(16,6,2,0)');g.addColorStop(.36,'rgba(16,6,2,.82)');g.addColorStop(1,'rgba(16,6,2,.95)');x.fillStyle=g;x.fillRect(0,y-230,W,HH);
 x.textAlign='left';x.textBaseline='alphabetic';x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=16;x.fillStyle='#fff';x.font='700 56px Archivo';x.fillText(lead,64,y+50);x.fillStyle='#FFD24A';x.font='250px "League Gothic"';x.fillText(hero,60,y+275);x.fillStyle='#fff';x.font='800 58px Archivo';x.fillText('The Pour House',64,y+365);x.shadowBlur=0;x.drawImage(logo,W-56-140,250-60,140,140)}

// ── Nerd ──
const LENS=[-1,1].map(s=>({s,w:86,h:74}));
function lensPath(x,s,w=88,h=76,r=22){x.beginPath();x.roundRect(s*52-w/2,-h/2+5,w,h,r)}
function magnify(x,z){for(const s of[-1,1]){x.save();lensPath(x,s);x.clip();const e=loc(s<0?468:473);x.translate(...e);x.scale(z,z);x.translate(-e[0],-e[1]);photoIn(x);x.restore()}}
const UP=[78,191,80,81,82,13,312,311,310,415,308],LOW=[308,324,318,402,317,14,87,178,88,95,78];
function braces(x,real){const up=UP.map(loc),low=LOW.map(loc);x.save();poly(x,[...up,...low]);x.clip();
 const mid=up.map((p,i)=>{const t=i/10,arch=Math.sin(Math.PI*t);return[lerp(p[0],loc(13)[0],.03),p[1]+2.5+arch*4.6]}),pts=mid.slice(1,10);
 const at=t=>{const f=t*(pts.length-1),i=Math.min(pts.length-2,f|0);return[lerp(pts[i][0],pts[i+1][0],f-i),lerp(pts[i][1],pts[i+1][1],f-i)]};
 x.lineCap='round';if(real){x.shadowColor='rgba(40,20,10,.6)';x.shadowBlur=3;x.shadowOffsetY=2;x.strokeStyle='#8f969c';x.lineWidth=.9;curve(x,pts);x.stroke();x.shadowColor='transparent';x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=.3;curve(x,pts.map(p=>[p[0],p[1]-.25]));x.stroke()}
 else{x.strokeStyle='#15131c';x.lineWidth=3;curve(x,pts);x.stroke();x.strokeStyle='#d5dde6';x.lineWidth=1.3;curve(x,pts);x.stroke()}
 for(let i=0;i<8;i++){const t=.05+i*.128,[a,b]=at(t),z=real?2.5+1.3*Math.sin(Math.PI*t):3.4+2.2*Math.sin(Math.PI*t);x.save();x.translate(a,b);x.rotate((t-.5)*-.5);
  if(real){x.shadowColor='rgba(30,15,10,.65)';x.shadowBlur=4;x.shadowOffsetY=2;const g=x.createLinearGradient(-z,-z,z,z);g.addColorStop(0,'#fafcfd');g.addColorStop(.4,'#b7bec4');g.addColorStop(.6,'#767d84');g.addColorStop(1,'#d9dee2');x.fillStyle=g;x.beginPath();x.roundRect(-z*.8,-z*.85,z*1.6,z*1.7,.7);x.fill();x.shadowColor='transparent';x.fillStyle='rgba(40,45,50,.7)';x.fillRect(-z*.8,-z*.16,z*1.6,z*.32);x.fillRect(-z*.14,-z*.85,z*.28,z*1.7)}
  else{x.fillStyle='#e9eef4';x.strokeStyle='#15131c';x.lineWidth=1.3;x.beginPath();x.roundRect(-z*.8,-z*.85,z*1.6,z*1.7,1);x.fill();x.stroke();x.fillStyle=['#ff4fa0','#29c5f6'][i%2];x.fillRect(-z*.34,-z*.34,z*.68,z*.68)}
  x.restore()}x.restore()}
function nerd(x,real){x.save();head(x);braces(x,real);
 if(real){x.save();x.translate(2,7);x.shadowColor='rgba(40,14,6,.75)';x.shadowBlur=26;x.shadowOffsetX=2000;x.shadowOffsetY=6;x.translate(-2000/k,0);
   // the frame's soft shadow on the face
   x.rotate(0);x.lineWidth=9;x.strokeStyle='#000';for(const s of[-1,1]){lensPath(x,s);x.stroke()}x.restore()}
 magnify(x,real?1.5:1.75);
 for(const s of[-1,1]){x.save();lensPath(x,s);x.clip();
  if(real){const g=x.createLinearGradient(s*52-44,-40,s*52+44,45);g.addColorStop(0,'rgba(190,220,255,.34)');g.addColorStop(.35,'rgba(190,220,255,.05)');g.addColorStop(.62,'rgba(255,205,140,.03)');g.addColorStop(1,'rgba(255,200,130,.22)');x.fillStyle=g;x.fillRect(-120,-60,240,120);x.filter='blur(3px)';x.fillStyle='rgba(255,240,215,.42)';poly(x,[[s*52-34,-34],[s*52-16,-34],[s*52-34,10]]);x.fill();x.fillStyle='rgba(255,236,200,.7)';for(const q of[[14,-22,3.4],[23,-19,2.4],[30,-15,1.8]]){x.beginPath();x.arc(s*52+q[0],q[1],q[2],0,TAU);x.fill()}x.filter='none';
   x.shadowColor='rgba(20,8,4,.65)';x.shadowBlur=20;x.lineWidth=6;x.strokeStyle='rgba(20,8,4,.5)';lensPath(x,s,92,80,24);x.stroke()}
  else{x.fillStyle='rgba(140,220,255,.2)';x.fillRect(-120,-60,240,120);x.fillStyle='rgba(255,255,255,.55)';poly(x,[[s*52-42,20],[s*52-20,-36],[s*52-9,-36],[s*52-40,40]]);x.fill();poly(x,[[s*52+20,45],[s*52+42,-10],[s*52+42,4],[s*52+27,45]]);x.fill()}
  x.restore()}
 const frame=(w,c)=>{x.lineWidth=w;x.strokeStyle=c;x.lineCap='round';x.lineJoin='round';for(const s of[-1,1]){lensPath(x,s);x.stroke();x.beginPath();x.moveTo(s*96,-14);x.lineTo(s*(s<0?92:88)+s*8,-13);x.stroke()}x.beginPath();x.moveTo(-10,-4);x.quadraticCurveTo(0,-13,10,-4);x.stroke()};
 if(real){x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=10;x.shadowOffsetY=5;frame(11,'#17130f');x.shadowColor='transparent';const g=x.createLinearGradient(0,-40,0,48);g.addColorStop(0,'#4a3c32');g.addColorStop(.25,'#211a15');g.addColorStop(.8,'#0f0c0a');g.addColorStop(1,'#33291f');frame(9,g);
  x.filter='blur(1.5px)';x.lineWidth=1.3;x.strokeStyle='rgba(255,238,210,.75)';for(const s of[-1,1]){x.beginPath();x.moveTo(s*52-26,-36);x.lineTo(s*52+18,-36);x.stroke();x.beginPath();x.moveTo(s*52-47,-14);x.lineTo(s*52-47,14);x.strokeStyle='rgba(255,238,210,.35)';x.stroke();x.strokeStyle='rgba(255,238,210,.75)'}x.filter='none';
  // tape
  x.save();x.translate(0,-7);x.rotate(-.05);x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=8;x.shadowOffsetY=3;const t=x.createLinearGradient(0,-10,0,11);t.addColorStop(0,'#fffdf6');t.addColorStop(.5,'#e4ddcd');t.addColorStop(1,'#b9b09c');x.fillStyle=t;x.beginPath();x.roundRect(-8,-9,16,19,1.5);x.fill();x.shadowColor='transparent';x.strokeStyle='rgba(90,80,60,.35)';x.lineWidth=.5;for(const q of[-3,2,5]){x.beginPath();x.moveTo(-8,q);x.lineTo(8,q+1);x.stroke()}x.restore()}
 else{frame(17,'#15131c');frame(9,'#ff3d6e');x.lineWidth=2;x.strokeStyle='rgba(255,255,255,.85)';for(const s of[-1,1]){x.beginPath();x.moveTo(s*52-28,-34);x.lineTo(s*52+4,-34);x.stroke()}
  x.save();x.translate(0,-7);x.rotate(-.08);x.fillStyle='#fff';x.strokeStyle='#15131c';x.lineWidth=3.6;x.beginPath();x.roundRect(-10,-12,20,24,2);x.fill();x.stroke();x.lineWidth=1.6;x.strokeStyle='#aab3bf';for(const q of[-4,3]){x.beginPath();x.moveTo(-7,q);x.lineTo(7,q+1);x.stroke()}x.restore()}
 x.restore()}

// ── Brainiac ──
const YB=-31,HF=70;
const half=(d,D,B)=>{const m=D*.56,a=d<m?m/Math.sqrt(1-(HF/B)**2):D-m;return B*Math.sqrt(Math.max(0,1-((d-m)/a)**2))};
function domePath(x,D,B){const l=[],r=[];for(let i=0;i<=80;i++){const d=D*i/80,h=half(d,D,B);l.push([-h,YB-d]);r.push([h,YB-d])}poly(x,[...l,...r.reverse()])}
const vein=(x,v,w)=>{const p=[];for(let i=0;i<v.length-1;i++){const g=(a)=>v[Math.max(0,Math.min(v.length-1,a))];for(let j=0;j<10;j++){const t=j/10,h=(e)=>.5*(2*g(i)[e]+(g(i+1)[e]-g(i-1)[e])*t+(2*g(i-1)[e]-5*g(i)[e]+4*g(i+1)[e]-g(i+2)[e])*t*t+(3*g(i)[e]-g(i-1)[e]-3*g(i+1)[e]+g(i+2)[e])*t*t*t);p.push([h(0),h(1)])}}p.push(v.at(-1));const L=[],R=[];p.forEach((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],n=Math.hypot(b[0]-a[0],b[1]-a[1])||1,z=w*(1-.78*i/(p.length-1))/2;L.push([q[0]-(b[1]-a[1])/n*z,q[1]+(b[0]-a[0])/n*z]);R.push([q[0]+(b[1]-a[1])/n*z,q[1]-(b[0]-a[0])/n*z])});poly(x,[...L,...R.reverse()])};
const VEINS=[[[-44,-40],[-58,-78],[-40,-108],[-62,-140],[-48,-172]],[[-52,-90],[-84,-104],[-98,-134]],[[-42,-110],[-16,-126],[-20,-158],[2,-184]],[[40,-42],[52,-74],[36,-98],[60,-130],[44,-168]],[[48,-84],[80,-94],[100,-122]],[[38,-100],[14,-112],[10,-138]],[[-4,-52],[4,-72],[-8,-92],[-2,-108]],[[60,-128],[86,-146],[82,-168]],[[-62,-138],[-84,-156],[-80,-176]]];
function brain(x,real,t){const p=Math.pow(Math.max(0,Math.sin(t*TAU)),2),D=184*(1+.055*p),B=118*(1+.05*p),vs=1+p*.55;x.save();head(x);
 if(real){const q=2.4,w=300,h=230,[c,g]=mk(w*q,h*q),im=g.createImageData(c.width,c.height),R=rnd(7);const Hs=30;
  for(let j=0;j<c.height;j++){const Y=j/q-h+YB+0,d=YB-Y;if(d<-4||d>D)continue;const hw=half(Math.max(0,d),D,B);for(let i=0;i<c.width;i++){const X=i/q-w/2;if(Math.abs(X)>hw+1)continue;const u=X/hw;
    const ys=YB-Hs*(1-Math.exp(-Math.max(0,d)/Hs/1.25)),xs=u*lerp(HF-5,48,smooth(0,46,d));const s=sample(xs,ys);
    // light from the upper front, falling off round the edge
    const nx=u,ny=(d/D-.5)*2,z=Math.sqrt(Math.max(0,1-Math.min(1,nx*nx*.96)))*Math.sqrt(Math.max(0,1-Math.min(1,Math.max(0,ny)**2*.9)));let m=lerp(1,.4+.86*Math.pow(z,.7),smooth(0,55,d)); const sp=Math.exp(-((u+.18)**2/.05+(ny-.42)**2/.06))*.34;const nn=(R()-.5)*7;
    const o=(j*c.width+i)*4;for(let e=0;e<3;e++)im.data[o+e]=s[e]*m+sp*[255,225,195][e]*.55+nn;im.data[o+3]=255*Math.min(1,(hw-Math.abs(X))/.8+.2)*(d<0?1+d/4:1)}}
  g.putImageData(im,0,0);
  x.save();x.shadowColor='rgba(8,3,1,.75)';x.shadowBlur=46;x.shadowOffsetY=16;domePath(x,D-2,B-1);x.fillStyle=rgb(avg(0,-45,6),.8);x.save();x.beginPath();x.rect(-400,-500,800,500+YB-8);x.clip();domePath(x,D-2,B-1);x.fill();x.restore();x.restore();
  x.drawImage(c,-w/2,YB-h,w,h);
  x.save();domePath(x,D,B);x.clip();const sk=avg(0,-45,6);
  // temples: soft folds, then raised veins
  x.filter='blur(9px)';x.strokeStyle=rgb(sk,.5,.4);x.lineWidth=5;for(const s of[-1,1]){curve(x,[[s*18,-218],[s*8,-180],[s*14,-140],[s*4,-100]].map(a=>[a[0]+s*4,a[1]]));x.stroke()}
  const vg=v=>v.map(a=>[a[0]*(1+.05*p),YB+(a[1]-YB)*(1+.055*p)]);for(const[ox,oy,col,wd,bl]of[[1.6,2.2,'rgba(58,18,14,.5)',7.5,5],[0,0,'rgba(88,70,112,.6)',5.6,3],[-.7,-1,'rgba(255,220,196,.34)',2.2,2.4]]){x.filter=`blur(${bl}px)`;x.fillStyle=col;for(const v of VEINS){vein(x,vg(v).map(a=>[a[0]+ox,a[1]+oy]),wd*vs);x.fill()}}
  x.restore()}
 else{const sk=avg(0,-45,6),base=sk.map((v,i)=>Math.min(255,v*[1.2,1.17,1.14][i]));x.lineJoin='round';
  const shape=()=>{const l=[],r=[];for(let i=0;i<=60;i++){const d=D*i/60,h=half(d,D,B)+4;l.push([-h,YB-d]);r.push([h,YB-d])}x.beginPath();x.moveTo(...l[0]);l.forEach(q=>x.lineTo(...q));r.reverse().forEach(q=>x.lineTo(...q));x.quadraticCurveTo(34,YB-16,0,YB-7);x.quadraticCurveTo(-34,YB-16,...l[0]);x.closePath()};
  x.fillStyle='rgba(0,0,0,.35)';x.save();x.translate(7,8);shape();x.fill();x.restore();
  shape();x.fillStyle=rgb(base);x.fill();x.save();shape();x.clip();
  x.fillStyle=rgb(base,.8);x.beginPath();x.rect(-300,-400,700,420);x.ellipse(-22,YB-D*.6,B*.98,D*.56,0,0,TAU);x.fill('evenodd');
  x.strokeStyle=rgb(base,.66);x.lineWidth=5;x.lineCap='round';for(const c of[[[0,-222],[9,-196],[-6,-170],[4,-146]],[[-86,-190],[-66,-196],[-60,-180]],[[70,-196],[58,-184],[72,-172]]]){curve(x,c);x.stroke()}
  for(const[wd,col]of[[10,'#4b2a8c'],[6,'#8d5cf6']]){x.strokeStyle=col;x.fillStyle=col;for(const v of VEINS){vein(x,v.map(a=>[a[0]*(1+.05*p),YB+(a[1]-YB)*(1+.055*p)]),wd*1.25*vs);x.fill();if(wd>8){x.lineWidth=4.5;x.stroke()}}}
  x.fillStyle='rgba(255,255,255,.85)';x.beginPath();x.ellipse(-64,-178,20,9,-.72,0,TAU);x.fill();x.beginPath();x.ellipse(-91,-148,6,4.4,-.9,0,TAU);x.fill();x.restore();
  shape();x.strokeStyle='#15131c';x.lineWidth=7;x.stroke();
  // pulse marks
  x.globalAlpha=.25+.75*p;x.lineWidth=6;for(const s of[-1,1])for(const a of[.1,.42,.74]){const r1=B+16+p*6,r2=r1+18+p*7,yy=YB-D*.5,c=Math.cos(a),n=Math.sin(a);x.strokeStyle='#ffd24a';x.beginPath();x.moveTo(s*r1*c,yy-r1*n*.86);x.lineTo(s*r2*c,yy-r2*n*.86);x.stroke()}x.globalAlpha=1}
 x.restore()}

// ── The dunce's body ──
function cutout(feather){const[c,x]=mk(W,HH);const o=OVAL.map(i=>F[i]);x.filter=`blur(${feather}px)`;poly(x,o);x.fill();x.filter='none';x.globalCompositeOperation='source-in';x.drawImage(photo,0,0,W,HH);return c}
let OVAL;
function placeFace(x,X,Y,z,feather){x.save();x.translate(X,Y);x.scale(z/k,z/k);x.rotate(-rot+.05);x.translate(-cx,-cy);x.drawImage(cutout(feather),0,0);x.restore()}
// "DUNCE" bent to the cap: every row is as wide as the cone there (less a margin), and the letters follow the curved brim.
function capWord(x,ax,ay,l,r,by,rise){const w=900,h=300,[a,p]=mk(w,h),[b,q]=mk(w,h+80);p.font='300px "League Gothic"';p.textAlign='left';p.textBaseline='alphabetic';p.fillStyle='#e5243b';const m=p.measureText('DUNCE'),up=m.actualBoundingBoxAscent,bw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;p.save();p.scale(w/bw,h/up);p.fillText('DUNCE',m.actualBoundingBoxLeft,up);p.restore();
 const H=118,bow=34,sc=h/H;for(let i=0;i<w;i++){const u=i/w*2-1;q.drawImage(a,i,0,1,h,i,(1-u*u)*bow*sc*.999,1,h)}
 const y0=by-H-36;for(let j=0;j<H+bow;j+=.5){const y=y0+j,t=(y-ay)/(by-ay),L=ax+(l-ax)*t,R=ax+(r-ax)*t,pad=(R-L)*.13;x.drawImage(b,0,Math.min(h+79,j*sc),w,Math.max(1,sc*.5),L+pad,y,R-L-2*pad,.9)}}
function dunceToon(x){const O='#15131c';
 // chalkboard corner
 x.fillStyle='#f2b84b';x.fillRect(0,0,W,HH);x.fillStyle='#e3a233';for(let i=0;i<14;i++)x.fillRect(i*84,0,38,HH);
 x.fillStyle=O;x.fillRect(-20,150,1040,1010);x.fillStyle='#a8622b';x.fillRect(-20,162,1028,986);x.fillStyle=O;x.fillRect(-20,204,986,902);x.fillStyle='#1f6b52';x.fillRect(-20,214,976,882);x.fillStyle='rgba(255,255,255,.07)';x.beginPath();x.ellipse(260,560,330,120,-.4,0,TAU);x.fill();
 x.fillStyle='rgba(255,255,255,.88)';x.font='46px Chalkduster';x.textAlign='left';for(let i=0;i<9;i++)x.fillText('I will study before trivia.',34+(i%3)*7,300+i*94);
 const X=540,Y=620,z=2.02,sk=avg(-28,42,6).map((v,i)=>v*[1.2,1.17,1.13][i]);x.lineJoin='round';x.lineCap='round';
 const st=(w=15,p)=>{x.strokeStyle=O;x.lineWidth=w;p?x.stroke(p):x.stroke()};
 // arms + shirt
 x.fillStyle=rgb(sk);for(const s of[-1,1]){x.beginPath();x.moveTo(X+s*300,1130);x.quadraticCurveTo(X+s*390,1300,X+s*330,1560);x.lineTo(X+s*220,1560);x.lineTo(X+s*220,1130);x.closePath();x.fill();st()}
 const sh=new Path2D();{const x_=x;x=sh;x.moveTo(X-92,935);x.bezierCurveTo(X-190,950,X-275,970,X-325,1040);x.lineTo(X-405,1230);x.lineTo(X-268,1290);x.lineTo(X-245,1225);x.lineTo(X-250,1700);x.lineTo(X+250,1700);x.lineTo(X+245,1225);x.lineTo(X+268,1290);x.lineTo(X+405,1230);x.lineTo(X+325,1040);x.bezierCurveTo(X+275,970,X+190,950,X+92,935);x.quadraticCurveTo(X,1010,X-92,935);x.closePath();x=x_}x.fillStyle='#fff';x.fill(sh);x.save();x.clip(sh);x.fillStyle='#d5dbe8';x.beginPath();x.moveTo(X+130,900);x.quadraticCurveTo(X+215,1250,X+165,1700);x.lineTo(X+460,1700);x.lineTo(X+460,900);x.fill();x.restore();st(15,sh);
 // neck
 x.beginPath();x.moveTo(X-68,820);x.lineTo(X-78,945);x.quadraticCurveTo(X,1000,X+78,945);x.lineTo(X+68,820);x.closePath();x.fillStyle=rgb(sk,.8);x.fill();st();
 // print
 x.fillStyle='#e5243b';poly(x,[[X,1010],[X+92,1098],[X+38,1098],[X+38,1160],[X-38,1160],[X-38,1098],[X-92,1098]]);x.fill();st(10);x.textAlign='center';x.fillStyle=O;x.font='92px "League Gothic"';x.fillText("I'M WITH",X,1252);x.font='130px "League Gothic"';x.fillText('STUPID',X,1368);
 // ears, head
 for(const s of[-1,1]){x.beginPath();x.ellipse(X+s*182,Y+62,48,64,s*.25,0,TAU);x.fillStyle=rgb(sk);x.fill();st();x.beginPath();x.arc(X+s*186,Y+62,22,s>0?-1.4:1.8,s>0?1.4:4.5);st(8)}
 x.beginPath();x.ellipse(X,Y+66,186,248,0,0,TAU);x.fillStyle=rgb(sk);x.fill();st();x.save();x.beginPath();x.ellipse(X,Y+66,180,242,0,0,TAU);x.clip();placeFace(x,X,Y+6,z,9);x.restore();
 // hat
 const ht=new Path2D();ht.moveTo(X+28,150);ht.lineTo(X+192,Y-92);ht.quadraticCurveTo(X,Y-20,X-192,Y-92);ht.closePath();x.fillStyle='#fff';x.fill(ht);x.save();x.clip(ht);x.fillStyle='#d5dbe8';x.beginPath();x.moveTo(X+28,140);x.lineTo(X+60,Y+20);x.lineTo(X+240,Y);x.fill();x.restore();st(15,ht);
 capWord(x,X+28,150,X-192,X+192,Y-92,72);
 x.beginPath();x.arc(X+28,152,32,0,TAU);x.fillStyle='#e5243b';x.fill();st(12)}
function dunceReal(x){const X=540,Y=620,z=2.02;
 // a real-looking board, out of focus
 let g=x.createLinearGradient(0,0,W,HH);g.addColorStop(0,'#35453d');g.addColorStop(.5,'#27352f');g.addColorStop(1,'#141c19');x.fillStyle=g;x.fillRect(0,0,W,HH);x.filter='blur(34px)';const R=rnd(3);for(let i=0;i<26;i++){x.fillStyle=`rgba(215,230,220,${.03+R()*.05})`;x.beginPath();x.ellipse(R()*W,R()*1300,120+R()*260,30+R()*60,-.5+R(),0,TAU);x.fill()}x.filter='blur(2.6px)';x.fillStyle='rgba(236,240,234,.62)';x.font='46px Chalkduster';x.textAlign='left';for(let i=0;i<9;i++)x.fillText('I will study before trivia.',34+(i%3)*7,300+i*94);x.filter='none';
 const sk=avg(-28,42,6).map(v=>v*1.14);
 const shirt=()=>{x.beginPath();x.moveTo(X-88,925);x.bezierCurveTo(X-190,962,X-300,975,X-356,1060);x.bezierCurveTo(X-410,1140,X-440,1240,X-452,1330);x.lineTo(X-300,1372);x.bezierCurveTo(X-285,1320,X-272,1280,X-262,1240);x.bezierCurveTo(X-250,1400,X-258,1560,X-262,1920);x.lineTo(X+262,1920);x.bezierCurveTo(X+258,1560,X+250,1400,X+262,1240);x.bezierCurveTo(X+272,1280,X+285,1320,X+300,1372);x.lineTo(X+452,1330);x.bezierCurveTo(X+440,1240,X+410,1140,X+356,1060);x.bezierCurveTo(X+300,975,X+190,962,X+88,925);x.quadraticCurveTo(X,1022,X-88,925);x.closePath()};
 for(const s of[-1,1]){x.save();x.translate(X+s*372,1290);x.beginPath();x.moveTo(-62,0);x.lineTo(-52,640);x.lineTo(52,640);x.lineTo(62,0);x.closePath();g=x.createLinearGradient(-62,0,62,0);g.addColorStop(0,rgb(sk,s>0?.8:.45));g.addColorStop(.45,rgb(sk,.95));g.addColorStop(1,rgb(sk,s>0?.4:.75));x.fillStyle=g;x.fill();x.restore()}
 // neck
 x.beginPath();x.moveTo(X-84,760);x.bezierCurveTo(X-76,860,X-84,920,X-120,970);x.lineTo(X+120,970);x.bezierCurveTo(X+84,920,X+76,860,X+84,760);x.closePath();g=x.createLinearGradient(X-90,0,X+90,0);g.addColorStop(0,rgb(sk,.42));g.addColorStop(.4,rgb(sk,.86));g.addColorStop(1,rgb(sk,.36));x.fillStyle=g;x.fill();x.save();x.clip();x.filter='blur(22px)';x.fillStyle='rgba(30,8,2,.75)';x.beginPath();x.ellipse(X,828,140,62,0,0,TAU);x.fill();x.restore();
 x.save();x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=60;x.shadowOffsetY=20;shirt();g=x.createLinearGradient(X-300,950,X+340,1500);g.addColorStop(0,'#d9d9d8');g.addColorStop(.4,'#c6c7c8');g.addColorStop(1,'#77797d');x.fillStyle=g;x.fill();x.restore();
 x.save();shirt();x.clip();
 x.textAlign='center';x.fillStyle='rgba(170,22,38,.92)';poly(x,[[X,1024],[X+88,1108],[X+36,1108],[X+36,1166],[X-36,1166],[X-36,1108],[X-88,1108]]);x.fill();x.fillStyle='rgba(28,28,32,.9)';x.font='92px "League Gothic"';x.fillText("I'M WITH",X,1256);x.font='130px "League Gothic"';x.fillText('STUPID',X,1372);
 // folds
 const fold=(p,w,c,b)=>{x.filter=`blur(${b}px)`;x.strokeStyle=c;x.lineWidth=w;x.lineCap='round';curve(x,p.map(q=>[X+q[0],q[1]]));x.stroke()};
 for(const s of[-1,1]){fold([[s*262,1240],[s*200,1190],[s*150,1100]],26,'rgba(20,20,26,.34)',15);fold([[s*262,1262],[s*190,1300],[s*120,1312]],20,'rgba(20,20,26,.3)',12);fold([[s*255,1222],[s*215,1172],[s*175,1090]],10,'rgba(255,255,255,.4)',7);fold([[s*258,1440],[s*170,1500],[s*60,1480]],24,'rgba(20,20,26,.28)',14);fold([[s*320,1010],[s*285,1110],[s*266,1240]],16,'rgba(20,20,26,.4)',8);fold([[s*110,965],[s*170,1040],[s*160,1130]],14,'rgba(20,20,26,.16)',10)}
 fold([[230,1000],[300,1200],[240,1500],[250,1900]],90,'rgba(10,10,16,.3)',40);fold([[-60,1420],[10,1520],[70,1700]],22,'rgba(20,20,26,.25)',14);fold([[-200,1010],[-120,1040],[-60,1080]],26,'rgba(255,255,255,.3)',18);
 x.filter='none';const id=x.getImageData(80,900,920,700),q=rnd(5);for(let i=0;i<id.data.length;i+=4){const v=(q()-.5)*20;id.data[i]+=v;id.data[i+1]+=v;id.data[i+2]+=v}const[nc,ng]=mk(920,700);ng.putImageData(id,0,0);x.drawImage(nc,80,900);
 x.restore();
 // collar
 x.lineWidth=20;x.strokeStyle='#a9abad';x.beginPath();x.moveTo(X-90,926);x.quadraticCurveTo(X,1022,X+90,926);x.stroke();x.lineWidth=3;x.strokeStyle='rgba(40,40,46,.45)';x.beginPath();x.moveTo(X-88,938);x.quadraticCurveTo(X,1034,X+88,938);x.stroke();
 // head: shaded skin under the face
 for(const s of[-1,1]){x.beginPath();x.ellipse(X+s*170,Y+62,30,56,s*.22,0,TAU);g=x.createRadialGradient(X+s*180,Y+50,4,X+s*170,Y+62,60);g.addColorStop(0,rgb(sk,.95));g.addColorStop(1,rgb(sk,.45));x.fillStyle=g;x.fill();x.save();x.clip();x.filter='blur(5px)';x.strokeStyle=rgb(sk,.35,.9);x.lineWidth=9;x.beginPath();x.ellipse(X+s*170,Y+62,15,34,s*.22,0,TAU);x.stroke();x.restore()}
 x.save();x.beginPath();x.ellipse(X,Y+62,172,238,0,0,TAU);g=x.createRadialGradient(X-20,Y+30,60,X,Y+62,240);g.addColorStop(0,rgb(sk,1));g.addColorStop(.72,rgb(sk,.82));g.addColorStop(1,rgb(sk,.4));x.fillStyle=g;x.fill();x.clip();placeFace(x,X,Y+6,z,13);x.filter='blur(16px)';x.fillStyle='rgba(20,6,2,.7)';x.beginPath();x.ellipse(X,Y-92,210,48,0,0,TAU);x.fill();x.restore();
 // paper cone
 x.save();x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=36;x.shadowOffsetY=14;x.beginPath();x.moveTo(X+28,140);x.lineTo(X+190,Y-96);x.quadraticCurveTo(X,Y-26,X-190,Y-96);x.closePath();g=x.createLinearGradient(X-170,0,X+180,0);g.addColorStop(0,'#a59c8b');g.addColorStop(.32,'#f4eee0');g.addColorStop(.55,'#ddd4c2');g.addColorStop(1,'#6f685b');x.fillStyle=g;x.fill();x.restore();
 x.save();x.beginPath();x.moveTo(X+28,140);x.lineTo(X+190,Y-96);x.quadraticCurveTo(X,Y-26,X-190,Y-96);x.closePath();x.clip();x.filter='blur(3px)';for(const[a,b,c,d,o]of[[-90,440,40,520,.22],[-40,300,70,360,.18],[60,470,150,430,.25],[-120,520,-60,480,.2]]){x.strokeStyle=`rgba(70,60,45,${o})`;x.lineWidth=4;x.beginPath();x.moveTo(X+a,b);x.lineTo(X+c,d);x.stroke();x.strokeStyle=`rgba(255,255,255,${o*1.4})`;x.beginPath();x.moveTo(X+a,b-5);x.lineTo(X+c,d-5);x.stroke()}x.filter='none';x.strokeStyle='rgba(80,70,55,.5)';x.lineWidth=2;x.beginPath();x.moveTo(X+28,140);x.lineTo(X+112,Y-36);x.stroke();
 x.textAlign='center';x.fillStyle='rgba(26,24,30,.86)';x.font='100px "Marker Felt"';x.translate(X-16,Y-120);x.rotate(-.03);x.fillText('DUNCE',0,0);x.restore()}

function draw(x,id,real,t=0){x.save();x.clearRect(0,0,W,HH);
 if(id!=='dunce'){x.drawImage(photo,0,0,W,HH);x.save();x.globalCompositeOperation='soft-light';x.fillStyle='rgba(255,154,60,.3)';x.fillRect(0,0,W,HH);x.restore()}
 if(id==='nerd'){nerd(x,real);words(x,'I finished 3rd in','LIVE TRIVIA')}
 if(id==='brain'){brain(x,real,t);words(x,'I just won','LIVE TRIVIA')}
 if(id==='dunce'){real?dunceReal(x):dunceToon(x);words(x,'I finished 9th in','LIVE TRIVIA',1480)}
 x.restore()}
