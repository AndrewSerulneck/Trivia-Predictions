// Evil genius: the player's own face, turned to the front and scowling, on a sculpted head in a villain's lair.
// Head space: origin between the eyes, y down, outer eye corners 100 apart. The head is a lit 3D shape (WebGL2).
const EV=(()=>{
const N3=(a)=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
const FX=-145,FY=-115,FS=290,FN=1024;
let gl,cv,prog,faceP,tex={},fbo,TRI,OV,quad;
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const link=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p};
const texOf=(src,mip=1)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);if(mip)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);return t};

// Brain folds: noise sharpened again and again until it makes a maze, like real folds do.
function folds(n=384){const r=rnd(11);let v=new Float32Array(n*n).map(()=>r()-.5);const blur=(s,R)=>{const o=new Float32Array(n*n),t=new Float32Array(n*n),w=2*R+1;for(let j=0;j<n;j++){let a=0;for(let i=-R;i<=R;i++)a+=s[j*n+(i+n)%n];for(let i=0;i<n;i++){t[j*n+i]=a/w;a+=s[j*n+(i+R+1)%n]-s[j*n+(i-R+n)%n]}}for(let i=0;i<n;i++){let a=0;for(let j=-R;j<=R;j++)a+=t[((j+n)%n)*n+i];for(let j=0;j<n;j++){o[j*n+i]=a/w;a+=t[((j+R+1)%n)*n+i]-t[((j-R+n)%n)*n+i]}}return o},bb=(s,R)=>blur(blur(s,R),R);
 for(let k=0;k<26;k++){const a=bb(v,4),b=bb(v,9);v=v.map((_,i)=>Math.max(-1,Math.min(1,(a[i]-b[i])*7)))}
 v=bb(v,2);const[c,x]=mk(n,n),d=x.createImageData(n,n);for(let i=0;i<n*n;i++){const z=Math.sqrt(Math.max(0,Math.min(1,v[i]*.5+.5)));d.data.set([z*255,z*255,z*255,255],i*4)}x.putImageData(d,0,0);return c}
// Veins, grown like branches in the head's own longitude and latitude.
const VW=1024,VL=1.75;
function veins(){const[c,x]=mk(VW,VW),r=rnd(23),P=(a,b)=>[(a/VL+1)*VW/2,(b/VL+1)*VW/2],segs=[];
 const grow=(a,b,an,w,len,dep)=>{let wob=r()*9;const n=Math.round(len/.03);for(let i=0;i<n;i++){const t=i/n,ww=w*(1-.62*t);wob+=.4;const h=an+Math.sin(wob)*.62+Math.sin(wob*.43+2)*.12,a2=a+Math.cos(h)*.03,b2=b+Math.sin(h)*.03;segs.push([a,b,a2,b2,ww]);a=a2;b=b2;if(dep<3&&i>4&&r()<(dep?.05:.085)&&w>.035)grow(a,b,an+(a<0?-1:1)*(r()<.72?1:-1)*(.5+r()*.4),ww*.68,len*(.38+r()*.3),dep+1)}};
 for(const s of[-1,1]){grow(s*.66,.56,-Math.PI/2+s*.16,.095,1.5,0);grow(s*.2,.5,-Math.PI/2+s*.22,.07,1.0,1)}
 x.lineCap='round';x.globalCompositeOperation='lighten';for(let k=0;k<9;k++){const q=k/8;x.strokeStyle=`rgb(${[0,0,0].map(()=>Math.round(255*Math.sqrt(1-(1-q)**2)*1))})`;for(const[a,b,c2,d,w]of segs){x.lineWidth=Math.max(1,w*VW/VL/2*1.15*(1-q*.94));x.beginPath();x.moveTo(...P(a,b));x.lineTo(...P(c2,d));x.stroke()}}
 const[o,y]=mk(VW,VW);y.fillStyle='#000';y.fillRect(0,0,VW,VW);y.filter='blur(2px)';y.drawImage(c,0,0);return o}

const VS=`#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;
const FS_HEAD=`#version 300 es
precision highp float;precision highp sampler2D;
uniform vec2 res,org;uniform float scl,roll,pulse,mode,yc,time;uniform vec3 skin;uniform sampler2D face,nrm,mask,fold,vein;out vec4 o;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7)*.08;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
const vec3 CC=vec3(0,-140,-28);
vec2 ll(vec3 p){vec3 d=normalize(p-CC);return vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)));}
float up(vec3 p){return smoothstep(-48.,-112.,p.y);}
float foldAt(vec3 p){vec2 q=ll(p);q.x+=.02*sin(q.y*9.);float s=sign(q.x);q.x=abs(q.x);q+=.05*vec2(sin(q.y*7.),sin(q.x*6.));float k=mode<1.5?.27:.36;vec2 w=vec2(q.x*k+(s>0.?.07:.55),q.y*k+.4);float f=mode<1.5?textureLod(fold,w,2.6).r:textureLod(fold,w,0.).r;return mix(mode<1.5?.6:.35,f,smoothstep(.0,.075,q.x));}
float veinAt(vec3 p){vec2 q=ll(p)/${VL}*.5+.5;return texture(vein,q).r*smoothstep(-22.,-48.,p.y)*smoothstep(-272.,-215.,p.y)*smoothstep(-20.,40.,p.z-CC.z);}
float cleft(vec3 p){float w=p.x+2.*sin(p.y*.08);return exp(-w*w/50.)*smoothstep(-105.,-185.,p.y);}
float cran(vec3 p){float g=1.+.035*pulse;vec3 q=(p-CC)/g;q.x=abs(q.x);float a=ell(q-vec3(34,-8,0),vec3(134,134,142));return smin(a,ell(vec3(q.x,q.y-42.,q.z),vec3(112,78,112)),46.)*g;}
float base(vec3 p){
 float tp=1.-.30*smoothstep(25.,yc,p.y);vec3 pf=vec3(p.x/tp,p.yz);float f=ell(pf-vec3(0,(yc-62.)*.5+1.,-18),vec3(81,(yc+62.)*.5,84))*tp;
 float c=cran(p),d=smin(f,c,44.);
 vec3 e=vec3(abs(p.x),p.yz)-vec3(90,20,-26);float ca=.97,sa=.24;e.xy=mat2(ca,-sa,sa,ca)*e.xy;
 float ear=ell(e,vec3(21,35,12));ear=max(ear,-ell(e-vec3(3,-1,9),vec3(12,23,9)));ear=smin(ear,ell(e-vec3(-2,2,3),vec3(6,10,8)),6.);d=smin(d,ear,9.);
 float n=length((p.xz-vec2(0,-46))/vec2(50,46))-1.;d=smin(d,max(n*46.,70.-p.y),12.);return d;}
float map(vec3 p){float d=base(p);if(mode<1.5){float u=up(p);if(u>0.||p.y<-20.){d-=u*((foldAt(p)-.6)*7.*(1.+.3*pulse)-cleft(p)*9.);d-=veinAt(p)*(6.+3.*pulse);}}
 else{float u=smoothstep(-78.,-84.,p.y);d-=u*((foldAt(p)-.75)*13.*(1.+.2*pulse)-cleft(p)*13.-1.)*smoothstep(-292.,-262.,-abs(p.y+0.)*1.)+(1.-u)*veinAt(p)*(4.+2.*pulse);}return d;}
vec3 nor(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
void main(){
 vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec2 q=(f-org)/scl;float c=cos(-roll),s=sin(-roll);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
 if(abs(q.x)>210.||q.y<-310.||q.y>250.){o=vec4(0);return;}
 vec3 p=vec3(q,170);float d=0.,t=0.,mn=1e3;bool hit=false;for(int i=0;i<220;i++){d=map(p);mn=min(mn,d);if(d<.1){hit=true;break;}p.z-=d*.42;if(p.z<-190.)break;}
 float cov=hit?1.:smoothstep(.9,.0,mn);if(cov<=0.){o=vec4(0);return;}
 vec3 n=nor(p,.7),nb=nor(p,3.5);
 vec2 fu=(q-vec2(${FX},${FY}))/${FS}.;float m=0.;vec3 fc=vec3(0),fn=vec3(0,0,1);vec3 loc=skin;
 if(fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.){m=texture(mask,fu).r;vec4 nq=textureLod(nrm,fu,3.);vec2 fm=vec2((-q.x-(${FX}.))/${FS}.,fu.y);fc=lin(mix(texture(face,fu).rgb,texture(face,fm).rgb,smoothstep(.1,.75,nq.a)));vec4 lo=textureLod(face,fu,7.);if(lo.a>.04)loc=mix(skin,lin(lo.rgb/lo.a),.6*smoothstep(.04,.5,lo.a));fn=textureLod(nrm,fu,2.).xyz;fn=length(fn)>.1?normalize(fn):vec3(0,0,1);}
 float u=up(p),fo=foldAt(p),ve=veinAt(p),cl=cleft(p);
 vec3 al=mix(loc,skin,smoothstep(-40.,-110.,q.y));
 float mott=fbm(ll(p)*9.)-.5;al*=1.+mott*.34;al=mix(al,al*vec3(1.18,.84,.8),smoothstep(.05,.3,mott+.1));
 float gls=.42;vec3 ex=vec3(0);
 if(mode<1.5){
  al*=mix(vec3(1),mix(vec3(.74,.57,.53),vec3(1.05,1.02,1.),smoothstep(.2,.8,fo)),u*.8);al*=1.-.45*cl*u;
  vec3 vc=al*mix(vec3(.40,.50,.80),vec3(.78,.24,.5),pulse*.7);al=mix(al,vc,smoothstep(.08,.6,ve)*.9);
  ex=vec3(.5,.06,.32)*pulse*ve*.12;
 }else{float w=smoothstep(-79.,-83.,p.y);vec3 pk=mix(vec3(.30,.035,.06),vec3(.80,.27,.29),smoothstep(.3,.95,fo));pk*=1.-.6*cl;pk*=1.+mott*.35;al=mix(mix(al,al*vec3(.62,.6,.98),smoothstep(.12,.7,ve)*.8),pk,w);gls=mix(.42,1.5,w);ex=w*vec3(.9,.12,.25)*(.05+.14*pulse);}
 al*=1.+(h1(floor(f*.9))-.5)*.07;
 float mm=m;vec3 N=normalize(mix(n,normalize(mix(nb,fn,.8)),mm));
 float ao=1.;{float a=0.,w=1.;for(int i=1;i<=5;i++){float h=float(i)*7.;a+=w*(h-base(p+nb*h));w*=.72;}ao=clamp(1.-a*.021,0.15,1.);}
 float pao=mode<1.5?mix(1.,smoothstep(-.1,.75,fo),u*.45):mix(1.,smoothstep(0.,.8,fo),smoothstep(-79.,-83.,p.y)*.75);
 al=mix(al,fc,mm);ao=mix(ao,mix(ao,1.,.45),mm);pao=mix(pao,1.,mm);
 vec3 V=vec3(0,0,1);vec3 L=vec3(0);vec3 sp=vec3(0);
 #define LIT(D,C,W,S) {vec3 l=normalize(D);float x=dot(N,l);vec3 wr=clamp((x+vec3(.34,.14,.1)*W)/(1.+vec3(.34,.14,.1)*W),0.,1.);L+=C*wr;vec3 hh=normalize(l+V);sp+=C*S*(pow(max(dot(N,hh),0.),46.)*.55+pow(max(dot(N,hh),0.),12.)*.09)*step(0.,x);}
 LIT(vec3(-.42,-.62,.72),vec3(.96,.87,.80),1.,.75)
 LIT(vec3(.25,.9,.5),vec3(.05,.34,.11)*smoothstep(20.,120.,p.y),1.,.8)
 float fr=pow(1.-max(N.z,0.),1.6);
 LIT(vec3(.93,-.22,-.34),vec3(1.0,.32,1.9)*(.5+.5*smoothstep(-20.,-110.,p.y))*(1.-.4*mm),0.,.4)
 LIT(vec3(-.93,-.12,-.40),vec3(.62,.25,1.7)*(.5+.5*smoothstep(-20.,-110.,p.y))*(1.-.4*mm),0.,.4)
 L+=vec3(.11,.09,.085);
 L=mix(L,L*.78+.13,mm);
 vec3 col=al*L*ao*pao+sp*gls*mix(.55+.7*vn(q*.5),.28,mm)*ao+ex;
 col+=fr*vec3(.03,.01,.07)*(1.-mm);
 float jl=yc-3.-q.x*q.x*.020;float nk=smoothstep(jl-3.,jl+9.,q.y)*smoothstep(60.,90.,q.y);col*=1.-.80*nk;col*=.98;{vec3 ta=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);float y=dot(col,vec3(.2126,.7152,.0722));float ty=(y*(2.51*y+.03))/(y*(2.43*y+.59)+.14);col=mix(ta,min(col*ty/max(y,1e-4),1.),.45);}col=pow(clamp(col,0.,1.),vec3(1./2.2));col=clamp(mix(vec3(dot(col,vec3(.3,.59,.11))),col,mix(1.02,.93,mm)),0.,1.);
 o=vec4(col*cov,cov);}`;
const FV=`#version 300 es
in vec3 a;in vec2 uv;in vec3 n;in float s;out vec2 v;out vec3 w;out float e;void main(){v=uv;w=n;e=s;gl_Position=vec4((a.xy-vec2(${FX},${FY}))/${FS}.*2.-1.,-a.z/400.,1);}`;
const FF=`#version 300 es
precision highp float;in vec2 v;in vec3 w;in float e;uniform sampler2D photo;layout(location=0)out vec4 c;layout(location=1)out vec4 n;void main(){c=vec4(texture(photo,v).rgb,1);n=vec4(normalize(w),e);}`;

function init(meta){TRI=meta.tri;OV=meta.oval;cv=document.createElement('canvas');cv.width=W;cv.height=HH;gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)throw Error('no webgl2');gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');prog=link(VS,FS_HEAD);faceP=link(FV,FF);tex.fold=texOf(folds());gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);tex.vein=texOf(veins(),0);
 fbo=gl.createFramebuffer();quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)}

let info;
function face(img,P,w,h,evil=1,warp=null){
 const X=N3(sub(P[263],P[33]));let Y=sub(P[152],P[10]);Y=N3(sub(Y,X.map(v=>v*dot(X,Y))));const Z=cross(X,Y),O=P[33].map((v,i)=>(v+P[263][i])/2),K=Math.hypot(...sub(P[263],P[33]))/100;
 const Q=P.map(p=>{const d=sub(p,O);return[dot(d,X)/K,dot(d,Y)/K,-dot(d,Z)/K]});
 const mx=(Q[234][0]+Q[454][0])/2*.6;for(const q of Q)q[0]-=mx;
 const chin=Q[152][1],B=[[107,[4,9],15],[336,[-4,9],15],[66,[2,5],11],[296,[-2,5],11],[63,[-3,-7],13],[293,[3,-7],13],[70,[-7,-13],14],[300,[7,-13],14],[61,[-5,-5],13],[291,[5,-5],13],[152,[0,9],24]].map(([i,d,s])=>[[...Q[i]],d,s]);
 if(warp)B.splice(0,B.length,...warp.map(([i,d,s])=>[[...Q[i]],d,s]));
 const sm=(a,b,x)=>smooth(a,b,x);
 const T=Q.map(q=>{let[x,y,z]=q;for(const[c,d,s]of B){const e=(warp?1:evil)*Math.exp(-((q[0]-c[0])**2+(q[1]-c[1])**2)/(2*s*s));x+=d[0]*e;y+=d[1]*e}x*=1-.15*evil*sm(chin*.45,chin,q[1]);x*=1+.12*evil*sm(-15,-55,q[1]);y-=6*evil*sm(-25,-60,q[1]);return[x,y,z]});
 const nn=T.map(()=>[0,0,0]);for(const t of TRI){const a=T[t[0]],b=T[t[1]],c=T[t[2]];let m=cross(sub(b,a),sub(c,a));if(m[2]<0)m=m.map(v=>-v);for(const i of t)for(let e=0;e<3;e++)nn[i][e]+=m[e]}
 const sn=P.map(()=>[0,0,0]);for(const t of TRI){const a=P[t[0]],b=P[t[1]],c=P[t[2]],a2=T[t[0]],b2=T[t[1]],c2=T[t[2]];let m=cross(sub(b,a),sub(c,a)).map(v=>-v);if(cross(sub(b2,a2),sub(c2,a2))[2]<0===false)m=m.map(v=>-v);for(const i of t)for(let e=0;e<3;e++)sn[i][e]+=m[e]}for(const q of sn)q[2]=q[2];
 const data=[];for(const t of TRI)for(const i of t){data.push(...T[i],P[i][0]/w,P[i][1]/h,...N3(nn[i]),1-smooth(.12,.5,N3(sn[i])[2]))}
 // edge mask
 const[mc,mx2]=mk(512,512),z=512/FS;const o=OV.map(i=>[(T[i][0]-FX)*z,(T[i][1]-FY)*z]),cm=[o.reduce((a,b)=>a+b[0],0)/o.length,o.reduce((a,b)=>a+b[1],0)/o.length];mx2.fillStyle='#000';mx2.fillRect(0,0,512,512);mx2.filter='blur(9px)';mx2.fillStyle='#fff';poly(mx2,o.map(p=>[cm[0]+(p[0]-cm[0])*.885,cm[1]+(p[1]-cm[1])*(p[1]<cm[1]?.86:.93)]));mx2.fill();
 for(const k of['photo','mask','face','nrm'])if(tex[k])gl.deleteTexture(tex[k]);
 tex.photo=texOf(img);tex.mask=texOf(mc);
 const tgt=(f,ty)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,11,f,FN,FN);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);return t};
 tex.face=tgt(gl.RGBA8);tex.nrm=tgt(gl.RGBA16F);const db=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,db);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,FN,FN);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex.face,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,tex.nrm,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,db);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
 gl.viewport(0,0,FN,FN);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(faceP);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);let of=0;for(const[k,s]of[['a',3],['uv',2],['n',3],['s',1]]){const l=gl.getAttribLocation(faceP,k);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,36,of);of+=s*4}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.photo);gl.uniform1i(gl.getUniformLocation(faceP,'photo'),0);gl.drawArrays(gl.TRIANGLES,0,data.length/9);
 for(const k of['a','uv','n','s'])gl.disableVertexAttribArray(gl.getAttribLocation(faceP,k));
 gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);for(const k of['face','nrm']){gl.bindTexture(gl.TEXTURE_2D,tex[k]);gl.generateMipmap(gl.TEXTURE_2D)}
 // skin colour: cheeks and forehead, middle of the brightness range
 const[pc,px_]=mk(w,h);px_.drawImage(img,0,0,w,h);const S=[];for(const i of[151,108,337,9,50,280,205,425,117,346,101,330]){const d=px_.getImageData(P[i][0]-3|0,P[i][1]-3|0,7,7).data;const a=[0,0,0];for(let j=0;j<d.length;j+=4)for(let e=0;e<3;e++)a[e]+=d[j+e]/49;S.push(a)}S.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);const md=S.slice(2,8),sk=[0,1,2].map(e=>md.reduce((a,b)=>a+b[e],0)/md.length);
 info={T,Q,pose:{O,X,Y,Z,K,mx},chin0:chin,skin:sk.map(v=>(v/255)**2.2),chin:chin+9*evil,roll:Math.atan2(P[263][1]-P[33][1],P[263][0]-P[33][0])}}
function head(o){gl.viewport(0,0,W,HH);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,quad);const l=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 const u=(n,...v)=>{const q=gl.getUniformLocation(prog,n);if(q)gl['uniform'+v.length+'f'](q,...v)};u('res',W,HH);u('org',o.x,o.y);u('scl',o.s);u('roll',o.roll);u('pulse',o.pulse);u('mode',o.mode);u('yc',info.chin+3);u('skin',...info.skin);
 ['face','nrm','mask','fold','vein'].forEach((k,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[k]);gl.uniform1i(gl.getUniformLocation(prog,k),i)});gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(l);return cv}

// ── The lair ──
const glow=(x,X,Y,r,c,a=1)=>{const g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(.4,`rgba(${c},${a*.38})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(X-r,Y-r,2*r,2*r)};
function bolt(x,a,b,w,seed,am=.2,br=1){const r=rnd(seed);let p=[a,b];let d=Math.hypot(b[0]-a[0],b[1]-a[1])*am;for(let k=0;k<6;k++){const q=[p[0]];for(let i=1;i<p.length;i++){const m=[(p[i-1][0]+p[i][0])/2+(r()-.5)*d,(p[i-1][1]+p[i][1])/2+(r()-.5)*d];q.push(m,p[i])}p=q;d*=.52}
 x.save();x.globalCompositeOperation='lighter';x.lineCap=x.lineJoin='round';for(const[k,c,bl]of[[5,'rgba(120,50,255,.32)',40],[2.2,'rgba(180,120,255,.75)',18],[.9,'#fff',6]]){x.shadowColor='#8a4bff';x.shadowBlur=bl;x.strokeStyle=c;x.lineWidth=w*k;poly(x,p,0);x.stroke()}x.restore();
 if(br)for(let i=0;i<3;i++){const s=p[10+Math.floor(r()*44)],an=Math.atan2(b[1]-a[1],b[0]-a[0])+(r()-.5)*2,L=70+r()*130;bolt(x,s,[s[0]+Math.cos(an)*L,s[1]+Math.sin(an)*L],w*.45,seed*7+i,.25,0)}}
function lair(x){let g=x.createLinearGradient(0,0,0,HH);g.addColorStop(0,'#0b0a1c');g.addColorStop(.5,'#131a33');g.addColorStop(1,'#050609');x.fillStyle=g;x.fillRect(0,0,W,HH);
 x.save();x.filter='blur(7px)';
 // great round window
 glow(x,540,560,760,'70,40,170',.75);x.lineWidth=34;x.strokeStyle='#0a0914';x.beginPath();x.arc(540,560,610,0,TAU);x.stroke();x.lineWidth=20;for(let i=0;i<12;i++){const a=i/12*TAU;x.beginPath();x.moveTo(540+Math.cos(a)*200,560+Math.sin(a)*200);x.lineTo(540+Math.cos(a)*610,560+Math.sin(a)*610);x.stroke()}x.lineWidth=16;x.beginPath();x.arc(540,560,420,0,TAU);x.stroke();
 // coils
 for(const s of[-1,1]){const X=540+s*500;g=x.createLinearGradient(X-60,0,X+60,0);g.addColorStop(0,'#1a1626');g.addColorStop(.5,'#6a5a86');g.addColorStop(1,'#14101f');x.fillStyle=g;x.fillRect(X-34,690,68,700);x.fillStyle='rgba(0,0,0,.5)';for(let i=0;i<22;i++)x.fillRect(X-40,705+i*30,80,13);
  g=x.createRadialGradient(X-20,600,8,X,630,90);g.addColorStop(0,'#fff');g.addColorStop(.3,'#a993d8');g.addColorStop(1,'#2a2140');x.fillStyle=g;x.beginPath();x.ellipse(X,632,92,62,0,0,TAU);x.fill()}
 x.restore();for(const s of[-1,1])glow(x,540+s*500,632,330,'150,90,255',.6);
 glow(x,140,1330,430,'40,255,110',.42);glow(x,960,1330,430,'40,255,110',.42);glow(x,540,540,640,'120,70,230',.35)}
function collarBack(x,X0,Y0,z=1){x.save();x.translate(X0,Y0);x.scale(z,z);const X=0,Y=0;const g=x.createLinearGradient(0,Y-150,0,Y+330);g.addColorStop(0,'#7a1030');g.addColorStop(.6,'#3a0618');g.addColorStop(1,'#120208');x.fillStyle=g;x.beginPath();x.moveTo(X-150,Y+330);x.bezierCurveTo(X-250,Y+180,X-330,Y+10,X-345,Y-135);x.bezierCurveTo(X-240,Y-60,X-160,Y+20,X-120,Y+90);x.lineTo(X+120,Y+90);x.bezierCurveTo(X+160,Y+20,X+240,Y-60,X+345,Y-135);x.bezierCurveTo(X+330,Y+10,X+250,Y+180,X+150,Y+330);x.closePath();x.fill();x.restore()}
function coat(x,X0,Y0,z=1){x.save();x.translate(X0,Y0);x.scale(z,z);const X=0,Y=0,HH=1300;// Y = collar base line
 const rim=(p,c,w,b)=>{x.save();x.shadowColor=c;x.shadowBlur=b;x.strokeStyle=c;x.lineWidth=w;x.lineCap='round';x.stroke(p);x.restore()};
 const body=new Path2D();body.moveTo(X-140,Y+190);body.bezierCurveTo(X-260,Y+215,X-400,Y+250,X-470,Y+330);body.bezierCurveTo(X-540,Y+430,X-570,Y+640,X-590,HH+20);body.lineTo(X+590,HH+20);body.bezierCurveTo(X+570,Y+640,X+540,Y+430,X+470,Y+330);body.bezierCurveTo(X+400,Y+250,X+260,Y+215,X+140,Y+190);body.quadraticCurveTo(X,Y+262,X-140,Y+190);body.closePath();
 let g=x.createLinearGradient(X-560,0,X+560,0);g.addColorStop(0,'#241a3c');g.addColorStop(.25,'#0f0d18');g.addColorStop(.5,'#1a1824');g.addColorStop(.78,'#0f0d18');g.addColorStop(1,'#30204e');x.fillStyle=g;x.fill(body);
 x.save();x.clip(body);glow(x,X-330,Y+640,520,'40,255,120',.2);glow(x,X+330,Y+640,520,'40,255,120',.2);x.filter='blur(12px)';for(const s of[-1,1])for(const[a,b,c,d,e,f]of[[150,240,260,420,250,700],[360,290,400,460,380,700],[60,380,120,500,110,700]]){x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=26;x.beginPath();x.moveTo(X+s*a,Y+b);x.quadraticCurveTo(X+s*c,Y+d,X+s*e,Y+f);x.stroke();x.strokeStyle='rgba(150,120,220,.16)';x.lineWidth=12;x.beginPath();x.moveTo(X+s*(a+26),Y+b);x.quadraticCurveTo(X+s*(c+26),Y+d,X+s*(e+26),Y+f);x.stroke()}x.restore();
 for(const s of[-1,1]){const e=new Path2D();e.moveTo(X+s*250,Y+212);e.bezierCurveTo(X+s*400,Y+248,X+s*450,Y+300,X+s*472,Y+332);e.bezierCurveTo(X+s*540,Y+430,X+s*570,Y+640,X+s*586,HH);rim(e,'rgba(170,105,255,.85)',5,26)}
 // stand-up collar, two flaps meeting in front
 for(const s of[-1,1]){const c=new Path2D();c.moveTo(X+s*2,Y+330);c.bezierCurveTo(X+s*-6,Y+230,X+s*40,Y+165,X+s*118,Y+92);c.bezierCurveTo(X+s*190,Y+20,X+s*270,Y-70,X+s*345,Y-135);c.bezierCurveTo(X+s*352,Y+30,X+s*310,Y+190,X+s*215,Y+300);c.bezierCurveTo(X+s*150,Y+360,X+s*60,Y+380,X+s*2,Y+330);c.closePath();
  g=x.createLinearGradient(X+s*20,Y+300,X+s*350,Y-60);g.addColorStop(0,'#0b0a12');g.addColorStop(.55,'#1d1830');g.addColorStop(1,'#3b2a60');x.save();x.shadowColor='rgba(0,0,0,.8)';x.shadowBlur=40;x.shadowOffsetY=18;x.fillStyle=g;x.fill(c);x.restore();
  x.save();x.clip(c);glow(x,X+s*60,Y+330,260,'50,255,130',.3);x.restore();
  const e=new Path2D();e.moveTo(X+s*2,Y+318);e.bezierCurveTo(X+s*-4,Y+228,X+s*42,Y+165,X+s*118,Y+92);e.bezierCurveTo(X+s*190,Y+20,X+s*270,Y-70,X+s*345,Y-135);rim(e,'#d23a5e',5,8);
  const f=new Path2D();f.moveTo(X+s*345,Y-135);f.bezierCurveTo(X+s*352,Y+30,X+s*310,Y+190,X+s*215,Y+300);rim(f,'rgba(185,120,255,.95)',5,26)}
  x.restore()}
function dome(x,X,Y,s,roll){x.save();x.translate(X,Y);x.rotate(roll);x.scale(s,s);const D=()=>{x.beginPath();x.moveTo(-160,-84);x.bezierCurveTo(-252,-196,-180,-326,0,-326);x.bezierCurveTo(180,-326,252,-196,160,-84);x.closePath()};
 D();let g=x.createRadialGradient(0,-190,90,0,-185,215);g.addColorStop(0,'rgba(120,255,190,0)');g.addColorStop(.72,'rgba(120,255,190,.07)');g.addColorStop(1,'rgba(170,255,215,.42)');x.fillStyle=g;x.fill();x.strokeStyle='rgba(205,255,232,.8)';x.lineWidth=1.8;x.beginPath();x.moveTo(-160,-84);x.bezierCurveTo(-252,-196,-180,-326,0,-326);x.bezierCurveTo(180,-326,252,-196,160,-84);x.stroke();
 x.save();D();x.clip();x.filter='blur(2px)';x.strokeStyle='rgba(255,255,255,.75)';x.lineCap='round';x.lineWidth=9;x.beginPath();x.arc(-10,-190,170,Math.PI*1.03,Math.PI*1.3);x.stroke();x.lineWidth=5;x.beginPath();x.arc(-10,-190,170,Math.PI*1.35,Math.PI*1.4);x.stroke();x.strokeStyle='rgba(200,150,255,.6)';x.lineWidth=6;x.beginPath();x.arc(10,-190,174,-.35,.2);x.stroke();x.restore();
 // brass ring
 x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=26;x.shadowOffsetY=10;g=x.createLinearGradient(-160,0,160,0);g.addColorStop(0,'#3b2208');g.addColorStop(.18,'#c98a35');g.addColorStop(.32,'#ffe6a8');g.addColorStop(.5,'#a96d24');g.addColorStop(.72,'#f0bd66');g.addColorStop(1,'#2e1a06');x.fillStyle=g;x.beginPath();x.moveTo(-160,-92);x.quadraticCurveTo(0,-58,160,-92);x.lineTo(156,-70);x.quadraticCurveTo(0,-36,-156,-70);x.closePath();x.fill();x.shadowColor='transparent';x.strokeStyle='rgba(60,30,5,.8)';x.lineWidth=1.2;x.stroke();for(let i=0;i<9;i++){const u=(i-4)/4.4,X2=u*150,Y2=-81+(1-u*u)*17+0;g=x.createRadialGradient(X2-1.5,Y2-1.5,.4,X2,Y2,5);g.addColorStop(0,'#fff3cf');g.addColorStop(.5,'#b77c2c');g.addColorStop(1,'#3a2106');x.fillStyle=g;x.beginPath();x.arc(X2,Y2,4.4,0,TAU);x.fill()}x.restore()}

const one=(x,{X,Y,S,mode,p})=>{const z=S/2.28,cb=Y+info.chin*S-120*z,roll=info.roll*.38;collarBack(x,X,cb,z);x.drawImage(head({x:X,y:Y,s:S,roll,pulse:p,mode}),0,0);if(mode>1.5)dome(x,X,Y,S,roll);coat(x,X,cb,z)};
function scene(x,{mode=1,t=.25,lead='I just won',many}={}){const p=Math.max(0,Math.sin(t*TAU))**2,sd=Math.floor(t*12);
 x.save();x.clearRect(0,0,W,HH);lair(x);
 if(many)for(const m of many){m.load();one(x,{X:m.X,Y:m.Y,S:m.S,mode,p})}
 else{bolt(x,[40,610],[262,430],5,40+sd,.3);bolt(x,[1040,610],[826,450],5,90+sd,.3);one(x,{X:540,Y:mode>1.5?818:806,S:mode>1.5?2.06:2.2,mode,p});bolt(x,[30,640],[205,520],3,140+sd,.35,0);bolt(x,[1050,650],[872,540],3,190+sd,.35,0)}
 words(x,lead,'LIVE TRIVIA');x.restore()}
return{init,face,scene,head,kit:{VS,link,texOf,tex,glow,N3,get gl(){return gl},get cv(){return cv},get quad(){return quad}},get info(){return info}}})();
