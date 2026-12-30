// Nerd (kind 0), Crown (1), Empty Head (2) and Brain Loading (3): 3D props (WebGL2), either on the player's own photo (photo = 1) or in a scene of our own (photo = 0).
// Same head space as evil.js; z comes toward the camera. Needs art.js and evil.js.
const PR=(()=>{
const K=EV.kit,{glow}=K;let gl,prog,envT;
const FS=`#version 300 es
precision highp float;precision highp sampler2D;
uniform vec2 res,org;uniform float mirror,scl,kind,photo,yc,time;uniform mat3 rot;uniform vec3 off,skin,hair;uniform vec4 eyes;uniform sampler2D face,nrm,mask,env,art;uniform mat3 lidR;uniform vec3 hin;out vec4 o;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7)*.08;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// ── head ──
// Empty Head: a hollow skull, cut on a slope so the camera sees in, with the top on a hinge
float cutc(vec3 p){return -(p.y-.42*p.z+84.)*.922;}
float skull(vec3 p){float tp=1.-.30*smoothstep(25.,yc,p.y);vec3 pf=vec3(p.x/tp,p.yz);float f=ell(pf-vec3(0,(yc-62.)*.5+1.,-18),vec3(81,(yc+62.)*.5,84))*tp;return smin(f,ell(p-vec3(0,-46,-34),vec3(92,102,98)),26.);}
float hairM(vec3 p){float ln=-84.+6.*vn(vec2(p.x*.16,2.))+p.x*p.x*.0050;float a=smoothstep(ln+3.,ln-5.,p.y);float b=smoothstep(4.,-10.,p.y+7.*vn(p.yz*.3))*smoothstep(64.,74.,abs(p.x)+3.*vn(vec2(p.y*.16,p.z*.05))-1.5+.05*(p.y+40.))*smoothstep(44.,34.,p.z);float c=smoothstep(-20.,-50.,p.z)*smoothstep(40.,20.,p.y);return max(a,max(b,c));}
float strand(vec3 p){float a=atan(p.x,p.z+34.);float w=a+.05*sin(p.y*.07+a*5.);return vn(vec2(w*30.,p.y*.03+3.))*.55+vn(vec2(w*85.,p.y*.05))*.45;}
float hairy(vec3 p){float h=hairM(p);return h<=0.?0.:h*(4.+3.*strand(p));}
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a;float h=clamp(dot(p-a,ba)/dot(ba,ba),0.,1.);return (length(p-a-ba*h)-mix(r1,r2,h))*.9;}
float tuft(vec3 p){vec3 b=vec3(0,-142,-30);float d=cone(p,b,vec3(-4,-172,-22),8.,1.);d=min(d,cone(p,b+vec3(6,1,0),vec3(18,-166,-26),7.,.9));d=min(d,cone(p,b+vec3(-7,1,2),vec3(-24,-162,-16),7.,.9));return min(d,cone(p,b+vec3(2,2,-6),vec3(8,-178,-44),6.,.8));}
vec3 lidP(vec3 p){return lidR*(p-hin)+hin;}
float lid(vec3 p){vec3 q=lidP(p);float b=length(q-vec3(0,-110,-15))-118.;if(b>14.)return b;float s=skull(q),c=cutc(q);float d=smax(s-hairy(q),1.-c,3.);d=smax(d,-(s+11.),2.5);return smin(d,tuft(q),6.);}
float hinge(vec3 p){vec3 q=p-hin;return min(length(q/vec3(1.25,.8,1.25))-8.,ell(q-vec3(1,0,4),vec3(13,5,13)));}
vec3 sgP(vec3 p){vec3 q=p-vec3(-34,-168,-6);q.xy=ro(-.10)*q.xy;q.xz=ro(-.10)*q.xz;return q;}
float post(vec3 q){return box(q-vec3(0,70,-7),vec3(5.2,112,4.2),1.6)-.35*sin(q.x*2.2+vn(q.xy*vec2(.3,.05))*6.);}
float board(vec3 q){return box(q,vec3(63,31,3.6),2.2)-.22*vn(q.xy*vec2(.06,.9));}
// Brain Loading: an old computer where the brain should be
vec3 moP(vec3 p){return p-vec3(0,-116,-28);}
const vec2 SH=vec2(97,51);
float scrD(vec2 q){return rb(q-vec2(0,-9),SH,17.);}
float scrZ(vec2 q){vec2 e=(q-vec2(0,-9))/SH;return 86.-4.5*dot(e*e,vec2(1.));}
float mon(vec3 q){float t=1.-.30*smoothstep(20.,-92.,q.z);vec3 b=vec3(q.xy/t,q.z);float d=box(b,vec3(124,79,92),15.)*.72;
 float s=scrD(q.xy);d=smax(d,-max(s+(94.-q.z)*.55-4.,76.-q.z),2.);
 d+=1.1*smoothstep(1.8,.3,abs(q.z-40.));
 d=max(d,-box(q-vec3(48,62,92),vec3(35,2.4,9),1.));d=max(d,-box(q-vec3(48,62,92),vec3(9,6.,3),2.));
 float vt=max(abs(q.z+30.)-34.,abs(q.x)-70.);if(vt<4.)d+=1.6*smoothstep(-.2,.5,sin(q.z*.62))*smoothstep(3.,-3.,vt);
 return d;}
float glass(vec3 q){return max((q.z-scrZ(q.xy))*.9,scrD(q.xy)-3.);}
float knobs(vec3 q){return min(ell(q-vec3(-102,62,93),vec3(4.4,4.4,4.)),box(q-vec3(-56,62,92),vec3(30,6.4,2.2),1.2));}
float head(vec3 p){if(kind>1.5&&photo<.5){float s=skull(p);float d=smax(s-hairy(p),cutc(p),3.);d=smax(d,-smax(s+11.,p.y+4.,8.),2.5);
  vec3 e=vec3(abs(p.x),p.yz)-vec3(94,18,-24);e.xy=ro(.30)*e.xy;float ear=ell(e,vec3(25,37,12));ear=max(ear,-ell(e-vec3(3,-1,9),vec3(15,25,9)));ear=smin(ear,ell(e-vec3(-2,2,3),vec3(6,10,8)),6.);if(p.y>-24.)d=smin(d,ear,9.);
  float n=length((p.xz-vec2(0,-42))/vec2(44,42))-1.;return smin(d,max(n*42.,70.-p.y),12.);}
 float tp=1.-.30*smoothstep(25.,yc,p.y);vec3 pf=vec3(p.x/tp,p.yz);float f=ell(pf-vec3(0,(yc-62.)*.5+1.,-18),vec3(81,(yc+62.)*.5,84))*tp;
 if(photo>.5)return smin(f,ell(p-vec3(0,-32,-36),vec3(85,90,90)),26.);float d=smin(f,ell(p-vec3(0,-32,-34),vec3(87,92,98)),26.);
 vec3 e=vec3(abs(p.x),p.yz)-vec3(94,18,-24);e.xy=ro(.30)*e.xy;float ear=ell(e,vec3(25,37,12));ear=max(ear,-ell(e-vec3(3,-1,9),vec3(15,25,9)));ear=smin(ear,ell(e-vec3(-2,2,3),vec3(6,10,8)),6.);d=smin(d,ear,9.);
 float n=length((p.xz-vec2(0,-42))/vec2(44,42))-1.;return smin(d,max(n*42.,70.-p.y),12.);}
// ── nerd: glasses, beanie, bow tie ──
const vec2 LC=vec2(46.5,6),LB=vec2(37.5,31.);
float bend(float x){return 74.-x*x*.0022;}
float lensD(vec2 q){return rb(vec2(abs(q.x),q.y)-LC,LB,15.);}
float frame(vec3 p){float x=abs(p.x),z=p.z-bend(p.x),l=lensD(p.xy);vec2 w=abs(vec2(l-3.2,z))-vec2(3.8,5.6);float d=length(max(w,0.))+min(max(w.x,w.y),0.)-2.2;
 vec3 b=vec3(p.x,p.y+4.+p.x*p.x*-.018,z);d=smin(d,box(b,vec3(9,5.4,5.4),3.),5.);
 vec3 a=vec3(x-92.,p.y+7.,p.z-18.);a.x+=(p.z-60.)*-.03;d=smin(d,box(a,vec3(3.4,6.4,52.),2.4),3.);return d;}
float tape(vec3 p){vec3 q=p-vec3(0,-3,74);q.xy=ro(-.06)*q.xy;float d=box(q,vec3(8.4,11.5,8.6),2.6);d-=.55*sin(q.y*1.25+.6*sin(q.x*.3))+.25*vn(q.xy*1.3);return d;}
vec3 capP(vec3 p){vec3 q=p-vec3(0,-80,-32);q.xy=ro(.085)*q.xy;q.yz=ro(-.10)*q.yz;return q;}
float seam(float a){float s=.7854;return (fract(a/s)-.5)*s;}
float cap(vec3 q){float a=atan(q.x,q.z)+.3927;float s=.3927-abs(seam(a));float h=clamp(-q.y/88.,0.,1.);float d=smax(ell(q,vec3(101,90,108)),q.y,6.);d+=2.6*exp(-pow(s*60.*(1.-h*.75),2.)/14.)-1.2;return d;}
float brim(vec3 q){float r=(length(q.xz/vec2(102,109))-1.)*105.;float d=length(vec2(r-1.,(q.y-2.)*.72))-7.4;return d-.5*sin(atan(q.x,q.z)*150.);}
vec3 prP(vec3 q){vec3 r=q-vec3(0,-90,0);r.yz=ro(-.42)*r.yz;return r;}
float stem(vec3 r){float d=length(r.xz)-3.2;d=max(d,max(r.y-6.,-r.y-20.));return min(d,min(ell(r-vec3(0,-20,0),vec3(7,6,7)),ell(r-vec3(0,2,0),vec3(13,5,13))));}
float blade(vec3 r){r.y+=14.;r.xz=ro(time)*r.xz;float s=sign(r.x);r.x=abs(r.x);r.yz=ro(.62*s)*r.yz;vec3 b=r-vec3(37,0,0);float w=mix(6.,15.,smoothstep(0.,58.,r.x));vec2 e=vec2(length(vec2(max(abs(b.x)-22.,0.),b.z*13./w))-13.,abs(b.y)-1.1);return (length(max(e,0.))+min(max(e.x,e.y),0.)-.9)*.8;}
vec3 bowP(vec3 p){return p-vec3(0,yc+24.,18);}
float bow(vec3 q){float x=abs(q.x);float h=9.+max(x-8.,0.)*.42;float pl=sin(q.y*.62/(.5+x*.018))*1.7*smoothstep(52.,8.,x);float d=box(vec3(x-33.,q.y*(24./h),q.z-3.+x*.10),vec3(28,24,9.+3.*sin(x*.06)),7.)*.55-pl*.5;return d;}
float knot(vec3 q){return box(q-vec3(0,0,6),vec3(9.5,11.5,11),6.)-.5*sin(q.x*.9);}
// ── crown ──
vec3 crP(vec3 p){vec3 q=p-vec3(0,-68,-27);q.yz=ro(.12)*q.yz;return q;}
const float SG=.7854;
vec4 crF(vec3 q){float a=atan(q.x,q.z);float id=floor(a/SG+.5);float fa=a-id*SG;float rr=length(q.xz/vec2(1.,1.05));return vec4(rr*sin(fa),-q.y,rr*cos(fa),id);}
float RR(float h){return 101.+.0016*h*h+.05*h;}
float topH(float fa){float t=1.-min(abs(fa)/(SG*.5),1.);return 25.+58.*pow(t,1.45);}
float shell(vec4 f){float rr=length(f.xz),h=f.y,fa=atan(f.x,f.z);float d=abs(rr-RR(h))-2.6;float t=topH(fa);d=smax(d,(h-t)*.62,3.);d=smax(d,-h,3.);
 float ed=abs(h-t)*.55;d=min(d,length(vec2(rr-RR(h),ed))-3.4);
 d=smin(d,length(vec2(rr-RR(0.)-1.5,h-2.))-5.2,2.);d=smin(d,length(vec2(rr-RR(24.)-1.,h-24.))-3.6,2.);
 float an=fa/SG+.5;d-=.5*sin(an*50.265)*exp(-pow(h-2.,2.)/12.);return d;}
float pearl(vec4 f){return min(length(f.xyz-vec3(0,87,RR(87.)))-7.6,length(vec3(abs(f.x),f.yz)-vec3(sin(SG*.5)*RR(28.),29.,cos(SG*.5)*RR(28.)))-4.6);}
float bez(vec4 f){vec3 g=f.xyz-vec3(0,13.2,RR(13.)+1.5);float d=ell(g,vec3(13.4,10.6,5.2));g=f.xyz-vec3(0,45,RR(45.)+1.);return min(d,ell(g,vec3(7.6,12.4,4.6)));}
float gem(vec4 f){vec3 g=f.xyz-vec3(0,13.2,RR(13.)+3.2);float d=ell(g,vec3(10.6,8.,7.4));g=f.xyz-vec3(0,45,RR(45.)+2.4);d=min(d,ell(g,vec3(5.4,9.8,6.2)));vec3 e=vec3(abs(f.x),f.yz)-vec3(sin(SG*.36)*RR(13.),13.,cos(SG*.36)*RR(13.));return min(d,length(e)-4.4);}
float velvet(vec3 q){float a=atan(q.x,q.z);return smax(ell(q-vec3(0,-26,0),vec3(97,58.+3.*sin(a*8.),101))-1.8*sin(a*16.+2.*sin(q.y*.08)),q.y+6.,3.);}
// ── everything ── returns distance; m = what it is
float props(vec3 p){if(kind>2.5){vec3 q=moP(p);return min(mon(q),min(glass(q),knobs(q)));}
 if(kind>1.5){if(p.y>40.)return p.y-20.;vec3 q=sgP(p);return min(lid(p),min(hinge(p),min(post(q),board(q))));}
 if(kind<.5){float d=min(frame(p),tape(p));vec3 q=capP(p);if(q.y<30.){vec3 r=prP(q);d=min(d,min(min(cap(q),brim(q)),min(stem(r),blade(r))));}if(p.y>yc-20.){vec3 b=bowP(p);d=min(d,min(bow(b),knot(b)));}return d;}
 vec3 q=crP(p);if(q.y>40.)return q.y-20.;vec4 f=crF(q);return min(min(shell(f),pearl(f)),min(min(bez(f),gem(f)),velvet(q)));}
float map(vec3 p){return min(head(p),props(p));}
float which(vec3 p){float d=head(p),m=0.,e;
 #define T(X,I) e=X;if(e<d){d=e;m=I;}
 if(kind<.5){T(frame(p),1.)T(tape(p),2.)vec3 q=capP(p),r=prP(q),b=bowP(p);T(cap(q),3.)T(brim(q),4.)T(stem(r),5.)T(blade(r),6.)T(bow(b),7.)T(knot(b),8.)}
 else if(kind>2.5){vec3 q=moP(p);T(mon(q),30.)T(glass(q),31.)T(knobs(q),32.)}
 else if(kind>1.5){vec3 q=sgP(p);T(lid(p),22.)T(hinge(p),25.)T(post(q),23.)T(board(q),24.)}
 else{vec3 q=crP(p);vec4 f=crF(q);T(shell(f),10.)T(bez(f),10.)T(pearl(f),11.)T(gem(f),12.)T(velvet(q),13.)}return m;}
vec3 nor(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
// what shiny things reflect: the picture itself, plus two soft lamps. r is in camera space.
vec3 refl(vec3 r,float l){vec2 u=vec2(.5)+vec2(r.x,r.y)*vec2(.62,.42)*(1.+.4*max(-r.z,0.));vec3 c=lin(textureLod(env,vec2(u.x,u.y*.62),l).rgb)*1.5;float k=smoothstep(.55,.80,dot(r,normalize(vec3(-.45,-.62,.62))));c+=vec3(3.2,2.9,2.4)*k;c+=vec3(1.7,1.6,1.7)*smoothstep(.12,.0,abs(r.x-.72))*smoothstep(.9,.1,abs(r.y));c+=vec3(.55,.5,.42)*smoothstep(.2,-.6,r.y);return c;}
vec3 faceTex(vec2 h){vec2 fu=(h+vec2(145,115))/290.;vec4 a=textureLod(face,fu,0.);return mix(skin,lin(a.rgb/max(a.a,.01)),smoothstep(.2,.95,a.a));}
vec3 rot_v(vec3 v,mat3 m){return m*v;}
void main(){
 vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),q=(f-org)/scl;if(abs(q.x)>260.||q.y<-330.||q.y>260.){o=vec4(0);return;}
 const float D=1100.;vec3 ro_=vec3(0,0,D),rd_=normalize(vec3(q,-D));
 vec3 rd=rot*rd_,p=rot*(ro_+rd_*(D-230.)/abs(rd_.z))+off;float d=0.,mn=1e3;bool hit=false;vec3 pm=p;
 vec3 lp=vec3(0);bool lens=false;
 for(int i=0;i<260;i++){d=map(p);if(d<mn){mn=d;pm=p;}if(d<.08){hit=true;break;}vec3 n=p+rd*max(d*.55,.05);if(kind<.5&&!lens){float a=p.z-bend(p.x)-1.,b=n.z-bend(n.x)-1.;if(a>0.&&b<=0.){vec3 c=mix(p,n,a/(a-b));if(lensD(c.xy)<0.){lens=true;lp=c;}}}p=n;if(dot(p-off,rot*vec3(0,0,1))<-190.)break;}
 float cov=hit?1.:smoothstep(.5,.0,mn);if(cov<=0.){o=vec4(0);return;}
 if(!hit)p=pm;float m=which(p);vec3 V=-rd;mat3 inv=transpose(rot);
 // light directions live in camera space
 vec3 key=rot*normalize(vec3(-.45,-.62,.64)),rimR=rot*normalize(vec3(.93,-.25,-.30)),rimL=rot*normalize(vec3(-.93,-.15,-.36));
 vec3 kc=vec3(1.02,.92,.80),rc=kind<.5?vec3(.25,1.05,1.35):vec3(1.5,.95,.35),lc=kind<.5?vec3(1.35,.62,.22):vec3(1.4,.8,.25);if(kind>1.5&&photo<.5){kc=vec3(1.12,1.0,.84);rc=vec3(1.0,.72,.42);lc=vec3(.42,.72,1.1);}if(photo>.5){rc*=.45;lc*=.45;}
 // soft shadow of the props
 float sh=1.;{float a=0.,w=1.;for(int i=1;i<=7;i++){float h=float(i)*4.5;float s=props(p+key*h+(m<.5?nor(p,3.)*1.:vec3(0)));a+=w*clamp(1.-s/(h*.55),0.,1.);w*=.82;}sh=1.-clamp(a*.24,0.,.86);if(!hit&&photo>.5&&m<.5){o=vec4(0);return;}}
 bool skinHit=m<.5;vec3 col=vec3(0);float alpha=cov;
 vec3 n=nor(p,skinHit?.7:.35);
 float ao=1.;{float a=0.,w=1.;for(int i=1;i<=5;i++){float h=float(i)*5.;a+=w*max(h-map(p+n*h),0.);w*=.7;}ao=clamp(1.-a*.026,.12,1.);}
 vec3 L=kc*clamp((dot(n,key)+.18)/1.18,0.,1.)*mix(1.,sh,skinHit?0.:.8)+rc*max(dot(n,rimR),0.)+lc*max(dot(n,rimL),0.)*.8+vec3(.13,.12,.13)+vec3(.10,.08,.07)*max(-n.y,0.);
 vec3 hv=normalize(key+V);float sp=max(dot(n,hv),0.);
 vec3 rv=inv*reflect(rd,n);float fr=pow(1.-max(dot(n,V),0.),4.);
 bool own=false;
 if(kind>1.5&&photo<.5&&(m<.5||(m>21.5&&m<22.5))){ // the hollow head and its lid, except the outside skin of the face
  vec3 hr=hair*mix(.42,.9,smoothstep(.02,.25,dot(hair,vec3(.33))))*vec3(1.,.86,.74);vec3 q=m<.5?p:lidP(p);float s=skull(q),c=cutc(q);bool ear=m<.5&&p.y>-24.&&abs(p.x)>85.;
  if(s<-2.2&&!ear){own=true;bool rim=abs(c)<3.2+0.*s&&s>-11.6;float w=fbm(q.xy*.07+q.z*.05);
   if(rim){vec3 al=mix(vec3(.93,.84,.68),vec3(.80,.62,.44),smoothstep(-4.,-2.4,s));al*=.86+.25*vn(q.xz*.6);col=al*L*mix(ao,1.,.35)*1.05+kc*pow(sp,40.)*.12;}
   else{vec3 al=mix(vec3(.80,.47,.40),vec3(.60,.27,.25),w);float a=atan(q.x,q.z+34.);al*=.88+.18*sin(a*9.+w*9.);col=al*(L*.8+vec3(.20,.15,.13))*mix(ao,1.,.12)+kc*pow(sp,18.)*.05;}}
  else if(m>.5){own=true;float h=hairM(q);if(q.y<-150.)h=1.;float g=strand(q);vec3 al=mix(skin*(1.+(fbm(q.xy*.09)-.5)*.2),hr*(.35+1.3*g),smoothstep(.1,.6,h));vec3 W=clamp((dot(n,key)+vec3(.34,.14,.1))/(1.+vec3(.34,.14,.1)),0.,1.);
   col=al*(kc*W*mix(1.,sh,.6)+rc*max(dot(n,rimR),0.)+lc*max(dot(n,rimL),0.)+vec3(.14))*1.15*ao+kc*(pow(sp,26.)*.10*(.4+g))*sh;}
  else if(!ear){float h=hairM(p);if(h>.5){own=true;float g=strand(p);col=hr*(.35+1.3*g)*(L+.05)*1.15*ao+kc*vec3(1.,.8,.6)*pow(sp,16.)*.10*g*sh;}}}
 if(own){}
 else if(m>22.5&&m<23.5){vec3 q=sgP(p);float g=vn(vec2(q.x*1.2+vn(q.xy*.08)*5.,q.y*.05));col=mix(vec3(.50,.29,.13),vec3(.26,.13,.05),g)*L*ao*1.1;
 }else if(m>23.5&&m<24.5){vec3 q=sgP(p);vec3 al=vec3(.62,.42,.22);if(q.z>2.){vec4 a=texture(art,(q.xy+vec2(63,31))/vec2(126,62));al=lin(a.rgb);}col=al*(L*.95+.06)*mix(ao,1.,.4)*mix(.75,1.,sh)+kc*pow(sp,50.)*.10;
 }else if(m>24.5&&m<25.5){col=refl(rv,3.6)*vec3(1.,.72,.34)*mix(.7,1.,fr)*ao+vec3(.5,.32,.12)*L*ao*.5+kc*pow(sp,80.)*1.6;
 }else if(m>29.5&&m<30.5){ // yellowed plastic
  vec3 q=moP(p);float w=fbm(q.xy*.035+q.z*.02);vec3 al=mix(vec3(.80,.72,.55),vec3(.66,.53,.33),smoothstep(.35,.75,w));float s=scrD(q.xy);if(q.z>74.&&s<10.)al*=mix(.30,1.,smoothstep(3.,10.,s+(q.z-86.)*.4));al*=.95+.10*vn(q.xy*1.7+q.z);
  al=mix(al,al*.62,smoothstep(.62,.80,fbm(q.xy*.06+31.))*.5);
  col=al*L*ao+refl(rv,5.5)*(.018+.28*fr)*ao+kc*pow(sp,26.)*.10*sh;
  if(q.z>70.)col+=vec3(.05,.42,.62)*exp(-max(s+2.,0.)/7.)*.85*max(.25+.75*dot(n,rot*vec3(0,0,1))*0.+.75*step(s,8.),0.);
 }else if(m>30.5&&m<31.5){vec3 q=moP(p);vec2 e=(q.xy-vec2(0,-9))/(SH+3.);vec2 u=e*(1.+.035*dot(e,e))*.5+.5;vec3 em=lin(texture(art,u).rgb);float ln=.80+.20*sin(q.y*5.2);float vg=smoothstep(1.55,.5,length(e*vec2(.95,1.)));
  col=em*2.0*ln*vg+vec3(.004,.02,.03);vec3 gn=normalize(vec3(e*vec2(.30,.24),1.));vec3 gr=reflect(rot_v(rd,inv),gn);col+=refl(gr,4.)*(.035+.5*pow(1.-max(gr.z,0.),4.));col+=vec3(.8,.9,1.)*.10*smoothstep(.10,.0,abs(e.x*.55+e.y+.62)-.10)*smoothstep(1.,.7,abs(e.x));
 }else if(m>31.5){vec3 q=moP(p);if(q.x<-90.){col=vec3(.02,1.5,.35)*(.6+.6*max(dot(n,V),0.));}else{vec3 al=vec3(.10,.09,.085);float st=step(.5,fract(q.x*.11))*step(abs(q.y-62.),3.2)*step(q.z,95.);al=mix(al,vec3(.55,.52,.46),st*step(-82.,q.x)*step(q.x,-30.));col=al*L*ao+refl(rv,4.)*(.05+.3*fr);}
 }else if(skinHit){
  if(photo>.5){alpha=cov*min(1.,(1.-sh)*1.25)*.86*smoothstep(.05,.45,dot(n,V));if(kind>.5)alpha*=smoothstep(8.,-6.,p.y);col=vec3(.012,.004,.002);}
  else{vec2 fu=(p.xy+vec2(145,115))/290.;vec3 nb=nor(p,3.5);float mm=texture(mask,fu).r*step(0.,p.z);vec4 nq=textureLod(nrm,fu,3.);vec2 fm=vec2((-p.x+145.)/290.,fu.y);float mw=smoothstep(.1,.75,nq.a);if(kind>1.5&&mirror*mirror>.5)mw=mix(mw,smoothstep(-4.,9.,p.x*mirror),smoothstep(46.,26.,p.y));vec3 fc=lin(mix(texture(face,fu).rgb,texture(face,fm).rgb,mw));vec3 loc=skin;vec4 lo=textureLod(face,fu,7.);if(lo.a>.04)loc=mix(skin,lin(lo.rgb/lo.a),.6*smoothstep(.04,.5,lo.a));
   vec3 fn=textureLod(nrm,fu,2.).xyz;fn=length(fn)>.1?normalize(fn):vec3(0,0,1);vec3 N=normalize(mix(n,normalize(mix(nb,fn,.8)),mm));
   vec3 al=loc*(1.+(fbm(p.xy*.09)-.5)*.22);
   // short hair from under the beanie, in the player's own eyebrow colour
   float hl=smoothstep(-4.,-16.,p.y+6.*vn(p.yz*.35)+ (abs(p.x)-78.)*-1.1)*smoothstep(66.,76.,abs(p.x))*step(p.z,46.);hl*=step(kind,1.5)*smoothstep(.15,.55,vn(vec2(p.z*.9+p.y*.25,p.y*.12))+.35);al=mix(al,hair*(.55+.9*vn(vec2(p.z*1.4+p.y*.5,p.y*.16))),hl*.95);
   al=mix(al,fc,mm);
   vec3 W=clamp((dot(N,key)+vec3(.34,.14,.1))/(1.+vec3(.34,.14,.1)),0.,1.);vec3 S=kc*W*mix(1.,sh,mix(.75,.5,mm))+(rc*max(dot(N,rimR),0.)+lc*max(dot(N,rimL),0.))*(1.-.45*mm)+vec3(.13,.115,.11);S*=1.22;S=mix(S,S*.74+.30*mix(.55,1.,sh),mm);
   col=al*S*mix(ao,1.,.4*mm)+kc*(pow(sp,40.)*.16+pow(sp,10.)*.03)*(1.-.7*mm)*sh;
   if(p.y>yc+(kind>1.5?35.-p.x*p.x*.0125:42.-abs(p.x)*.94)){o=vec4(0);return;}float jl=yc-3.-p.x*p.x*.020;float nk=smoothstep(jl-3.,jl+9.,p.y)*smoothstep(60.,90.,p.y);col*=1.-.62*nk;}
 }else if(m<1.5){ // thick tortoiseshell-black plastic
  float t=fbm(p.xy*.06+p.z*.02);vec3 al=mix(vec3(.010,.007,.006),vec3(.11,.036,.010),smoothstep(.48,.66,t));col=al*L*ao+refl(rv,4.)*(.045+.75*fr)*mix(ao,1.,.4)+kc*pow(sp,120.)*1.6*sh;
 }else if(m<2.5){vec3 al=vec3(.82,.79,.70)*(.9+.16*vn(p.xy*.5));col=al*L*mix(ao,1.,.3)*.95+kc*pow(sp,24.)*.10;
 }else if(m<4.5){vec3 c=capP(p);float a=atan(c.x,c.z)+.3927;float id=mod(floor(a/SG)+80.,4.);vec3 al=id<.5?vec3(.86,.035,.045):id<1.5?vec3(.03,.16,.72):id<2.5?vec3(.02,.42,.13):vec3(.95,.60,.03);if(m>3.5)al=vec3(.70,.028,.038);
  float wv=.86+.28*vn(vec2(a*140.,c.y*1.6))*1.;al*=wv*(.85+.3*fbm(vec2(a*9.,c.y*.09)));col=al*L*ao+al*fr*.8*(rc+lc)*.3+vec3(.04)*pow(1.-max(dot(n,V),0.),2.)*L;
 }else if(m<5.5){col=vec3(.9,.5,.06)*L*ao*.6+refl(rv,5.)*vec3(.9,.62,.25)*.4;
 }else if(m<6.5){vec3 r=prP(capP(p));r.xz=ro(time)*r.xz;vec3 al=r.x>0.?vec3(.88,.03,.05):vec3(.98,.62,.02);col=al*(L+.12)*mix(ao,1.,.5)+refl(rv,4.)*(.05+.6*fr)+kc*pow(sp,70.)*.8;
 }else if(m<8.5){vec3 b=bowP(p);vec3 al=vec3(.62,.022,.035);vec2 g=b.xy/11.;g.x+=.5*mod(floor(g.y),2.);vec2 c=fract(g)-.5;float dt=smoothstep(.27,.21,length(c));if(m<7.5)al=mix(al,vec3(.95,.92,.85),dt);al*=.92+.14*vn(b.xy*vec2(.5,2.));col=al*L*ao+vec3(.05,.04,.04)*pow(sp,12.)*L;
 }else if(m<10.5){ // gold
  vec3 c=crP(p);vec4 cf=crF(c);float fa=atan(cf.x,cf.z);float eng=fbm(vec2(fa*26.+cf.w*3.,cf.y*.22));vec3 bn=normalize(n+.16*(vec3(vn(p.xy*.42),vn(p.yz*.42+9.),vn(p.zx*.42+4.))-.5));vec3 r2=inv*reflect(rd,bn);
  vec3 g=vec3(1.,.66,.22);col=refl(r2,3.2)*g*mix(.78,1.,fr)*ao+g*vec3(.55,.42,.30)*L*ao*.75;col*=.80+.4*eng;col+=kc*vec3(1.,.9,.6)*pow(sp,90.)*2.2*sh;
  col*=mix(.45,1.,step(0.,dot(normalize(vec3(c.x,0.,c.z)),rot*vec3(0,0,1))*sign(dot(normalize(vec3(c.x,0.,c.z)),n))+.2));
 }else if(m<11.5){col=vec3(.86,.80,.74)*L*ao*.75+refl(rv,4.5)*(.10+.6*fr)+kc*pow(sp,60.)*1.1+vec3(.10,.05,.07)*fr;
 }else if(m<12.5){vec3 c=crP(p);vec4 cf=crF(c);bool sm=abs(cf.x)>16.;float id=mod(cf.w+(cf.y>30.?1.:0.)+90.,3.);vec3 g=id<.5?vec3(.95,.012,.05):id<1.5?vec3(.02,.12,.95):vec3(.01,.62,.20);if(sm)g=vec3(.85,.93,1.);
  vec3 fn=normalize(floor(n*3.2+.5)+n*.7);vec3 r2=inv*reflect(rd,fn);float in_=pow(max(dot(-n,normalize(-key+V*.35)),0.),1.)+.0;vec3 r3=inv*refract(rd,fn,.62);
  col=g*(.10+.9*lin(textureLod(env,vec2(.5)+r3.xy*.5,3.5).rgb)*2.+1.1*pow(max(dot(fn,normalize(-key*.6+V)),0.),3.))*mix(ao,1.,.5)+refl(r2,3.)*(.10+.6*fr)+kc*pow(max(dot(fn,hv),0.),50.)*2.4;
 }else{vec3 c=crP(p);float a=atan(c.x,c.z);vec3 al=vec3(.40,.008,.028)*(.8+.4*vn(vec2(a*60.,c.y*.8)));float sh2=pow(1.-max(dot(n,V),0.),1.6);col=al*L*ao+vec3(.75,.05,.10)*sh2*L*.45*ao;}
 // lens: a thick magnifying glass over the eye
 if(lens){vec2 s=vec2(sign(lp.x),1.),c=lp.xy-LC*s,e=s.x<0.?eyes.xy:eyes.zw;float l=-lensD(lp.xy),rr=length(c/LB);
  float zoom=mix(.52,.86,smoothstep(.15,1.2,rr));vec2 hp=e+vec2(0.,1.5)+c*zoom;vec3 g=faceTex(hp);
  if(photo<.5){if(s.x*mirror>.5)g=faceTex(vec2(-hp.x,hp.y));g*=vec3(1.04,1.0,.95)*1.12;}
  // thick glass: a darker, greener rim with rings in it
  float rim=exp(-l/5.);g*=1.-.42*rim;g=mix(g,g*vec3(.72,1.,.92)+vec3(.02,.05,.045),.25+.5*rim);g*=1.+.16*exp(-pow(l-8.5,2.)/1.8)-.12*exp(-pow(l-11.5,2.)/2.6);
  g*=mix(1.,.76,smoothstep(12.,32.,-c.y-4.)); // frame's shadow at the top
  vec3 ln=normalize(vec3(c*vec2(.0085,.0085),1.));vec3 r=inv*reflect(rd,ln);
  // window reflection, bent like the glass
  vec2 w=c+vec2(21.,17.);w+=c*dot(c,c)*.00012;w=ro(.10)*w;float win=smoothstep(1.2,0.,rb(w,vec2(8.6,7.4),2.));win*=smoothstep(.5,1.4,abs(w.x))*smoothstep(.5,1.4,abs(w.y));g+=vec3(.95,.97,1.)*win*.5;
  vec2 w2=c-vec2(24.,20.);g+=vec3(.5,.9,1.)*exp(-dot(w2*vec2(1.,1.6),w2*vec2(1.,1.6))/60.)*.18;
  g+=refl(r,5.)*(.028+.35*exp(-l/2.2));
  if(skinHit){col=g;alpha=1.;}else{col=mix(g,col,step(bend(p.x)-3.,p.z));alpha=1.;}}
 {vec3 ta=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);float y=dot(col,vec3(.2126,.7152,.0722));float ty=(y*(2.51*y+.03))/(y*(2.43*y+.59)+.14);col=mix(ta,min(col*ty/max(y,1e-4),1.),.45);}
 if(photo>.5&&lens&&skinHit)col*=1.;
 col=pow(clamp(col,0.,1.),vec3(1./2.2));col+=(h1(floor(f*.9))-.5)*.022*step(.5,alpha);
 o=vec4(clamp(col,0.,1.)*alpha,alpha);}`;
function init(){gl=K.gl;prog=K.link(K.VS,FS)}
const brow=(img,P,w,h)=>{const[c,x]=mk(w,h);x.drawImage(img,0,0,w,h);const S=[];for(const i of[105,334,66,296,52,282]){const d=x.getImageData(P[i][0]-2|0,P[i][1]-2|0,5,5).data;for(let j=0;j<d.length;j+=4)S.push([d[j],d[j+1],d[j+2]])}S.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);const m=S.slice(0,S.length>>1);return[0,1,2].map(e=>m.reduce((a,b)=>a+b[e],0)/m.length)};
const RISE=[[159,[0,-3.6],7],[386,[0,-3.6],7],[145,[0,2.6],6],[374,[0,2.6],6],[105,[0,-9],15],[334,[0,-9],15],[66,[0,-7],13],[296,[0,-7],13],[70,[0,-6],14],[300,[0,-6],14],[61,[-4,-3],13],[291,[4,-3],13],[152,[0,-3],26]];
// Empty Head: worried inner eyebrows and wide, vacant eyes
const VACANT=[[159,[0,-4.4],7],[386,[0,-4.4],7],[145,[0,3.2],6],[374,[0,3.2],6],[107,[1,-13],12],[336,[-1,-13],12],[66,[0,-9],12],[296,[0,-9],12],[70,[0,3],13],[300,[0,3],13],[152,[0,-3],26]];
let cur;
function load(img,P,photo,kind){EV.face(img,P,W,HH,0,photo?[]:kind===2?VACANT:RISE);cur={i:EV.info,hair:brow(img,P,W,HH).map(v=>(v/255)**2.2)}}
// head space → picture
const place=(o)=>{const{pose:q}=cur.i;if(!o.photo){const c=Math.cos(o.roll),s=Math.sin(o.roll);return{x:o.x,y:o.y,s:o.s,rot:[c,-s,0,s,c,0,0,0,1],off:[0,0,0],pt:i=>{const[a,b]=cur.i.T[i];return[o.x+(a*c-b*s)*o.s,o.y+(a*s+b*c)*o.s]}}}
 const{X,Y,Z}=q;return{x:q.O[0],y:q.O[1],s:q.K,rot:[X[0],Y[0],-Z[0],X[1],Y[1],-Z[1],-X[2],-Y[2],Z[2]],off:[-q.mx,0,45],pt:i=>cur.P[i]}};
// where the skull's lid is hinged, and how far it is open
const lidAt=a=>{const N=[0,-.922,.387],H=[74,-.42*58-84+5,-58],C=[0,-93,-22],R=H.map((v,i)=>v-C[i]);let A=[N[1]*R[2]-N[2]*R[1],N[2]*R[0]-N[0]*R[2],N[0]*R[1]-N[1]*R[0]];const l=Math.hypot(...A);A=A.map(v=>v/l);const c=Math.cos(a),s=Math.sin(a),k=1-c,[x,y,z]=A;return{H,M:[c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k]}};
let artT;
function render(o,envC){const p=place(o),t=K.tex,i=cur.i;if(envT)gl.deleteTexture(envT);envT=K.texOf(envC);gl.viewport(0,0,W,HH);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,K.quad);const l=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 const U=n=>gl.getUniformLocation(prog,n),u=(n,...v)=>gl['uniform'+v.length+'f'](U(n),...v);u('res',W,HH);u('org',p.x,p.y);u('scl',p.s);u('kind',o.kind);u('photo',o.photo?1:0);u('yc',i.chin0+(o.photo?3:0));u('time',o.spin??.5);{const l=lidAt(o.lid??1.7);gl.uniformMatrix3fv(U('lidR'),false,l.M);u('hin',...l.H)}if(artT)gl.deleteTexture(artT);artT=K.texOf(o.art||envC);gl.uniformMatrix3fv(U('rot'),false,p.rot);u('off',...p.off);u('skin',...i.skin);u('hair',...cur.hair);{const e=(a,b)=>Math.hypot(cur.P[a][0]-cur.P[b][0],cur.P[a][1]-cur.P[b][1]),q=e(33,133)/e(362,263);u('mirror',q<.7?-1:q>1/.7?1:0)}u('eyes',...i.T[468].slice(0,2),...i.T[473].slice(0,2));
 [['face',t.face],['nrm',t.nrm],['mask',t.mask],['env',envT],['art',artT]].forEach(([n,x],k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,x);gl.uniform1i(U(n),k)});gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(l);return[K.cv,p]}

// Braces: brackets sit along the upper teeth, turned with the curve of the mouth, wire on top.
function teeth(x,p){const up=UP.map(p.pt),low=LOW.map(p.pt),a=p.pt(61),b=p.pt(291),L=Math.hypot(b[0]-a[0],b[1]-a[1])/50,open=Math.hypot(p.pt(14)[0]-p.pt(13)[0],p.pt(14)[1]-p.pt(13)[1])/L;if(open<5)return;
 const dn=[p.pt(14)[0]-p.pt(13)[0],p.pt(14)[1]-p.pt(13)[1]].map(v=>v/(open*L));x.save();poly(x,[...up,...low]);x.clip();
 const raw=up.map((q,i)=>{const t=i/10,arc=Math.sin(Math.PI*t),d=(2+arc*Math.min(6,open*.36))*L;return[q[0]+dn[0]*d,q[1]+dn[1]*d]});const pts=[];for(let i=0;i<raw.length-1;i++)for(let j=0;j<8;j++)pts.push([0,1].map(e=>lerp(raw[i][e],raw[i+1][e],j/8)));pts.push(raw.at(-1));
 for(let r=0;r<14;r++)for(let i=1;i<pts.length-1;i++)for(let e=0;e<2;e++)pts[i][e]=(pts[i-1][e]+2*pts[i][e]+pts[i+1][e])/4;
 const at=t=>pts[Math.round(t*(pts.length-1))];
 const wire=(w,c,o)=>{x.strokeStyle=c;x.lineWidth=w*L;x.lineCap='round';poly(x,pts.map(q=>[q[0],q[1]+o*L]),0);x.stroke()};wire(1.1,'rgba(40,20,14,.5)',.7);
 const N=8;for(let i=0;i<N;i++){const u=(i+.5)/N*2-1,t=.5+.5*Math.sin(u*1.22)/Math.sin(1.22)*.86,q=at(t),q2=at(Math.min(1,t+.03)),q1=at(Math.max(0,t-.03)),an=Math.atan2(q2[1]-q1[1],q2[0]-q1[0]),h=2.05*L*(1-.32*u*u),w=h*(1.05-.5*u*u);x.save();x.translate(...q);x.rotate(an);
  x.shadowColor='rgba(40,16,8,.75)';x.shadowBlur=1.6*L;x.shadowOffsetY=.8*L;let g=x.createLinearGradient(-w,-h,w,h);g.addColorStop(0,'#ffffff');g.addColorStop(.35,'#c3cbd2');g.addColorStop(.62,'#6d757e');g.addColorStop(1,'#e4e9ed');x.fillStyle=g;x.beginPath();x.roundRect(-w,-h,2*w,2*h,.5*L);x.fill();x.shadowColor='transparent';
  // rubber band
  x.lineWidth=.85*L;x.strokeStyle=['#12b5c9','#ff4f9a'][i%2];x.beginPath();x.ellipse(0,0,w*.66,h*.66,0,0,TAU);x.stroke();x.fillStyle='rgba(40,46,52,.75)';x.fillRect(-w,-.42*L,2*w,.84*L);x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.arc(-w*.5,-h*.55,.36*L,0,TAU);x.fill();x.restore()}
 wire(.8,'#7d868e',0);wire(.3,'#fff',-.18);x.restore()}

// ── Library ──
function library(x){const r=rnd(21);let g=x.createLinearGradient(0,0,0,HH);g.addColorStop(0,'#2a160b');g.addColorStop(1,'#120904');x.fillStyle=g;x.fillRect(0,0,W,HH);
 const[c,y]=mk(W,HH);const C=['#7d2a22','#a5532a','#24584f','#2c466f','#c08a3a','#5b2f4c','#8a7a55','#3d6b3a','#b9a889','#702f1c','#1f3d52'];
 for(let row=0;row<5;row++){const Y=row*290-40,H=290;y.fillStyle='#1a0d06';y.fillRect(0,Y,W,H);let X=-20;while(X<W){if(r()<.07){X+=40+r()*50;continue}const w=26+r()*36,h=170+r()*68,b=Y+H-26,col=C[r()*C.length|0];y.save();y.translate(X+w/2,b);if(r()<.08)y.rotate(.14);const q=y.createLinearGradient(-w/2,0,w/2,0);q.addColorStop(0,'rgba(0,0,0,.45)');q.addColorStop(.35,'rgba(255,255,255,.16)');q.addColorStop(1,'rgba(0,0,0,.5)');y.fillStyle=col;y.fillRect(-w/2,-h,w,h);y.fillStyle=q;y.fillRect(-w/2,-h,w,h);y.fillStyle='rgba(255,214,130,.6)';y.fillRect(-w/2,-h+24,w,5);y.fillRect(-w/2,-h+36,w,3);y.fillRect(-w/2,-40,w,5);if(r()<.5)y.fillRect(-w*.22,-h*.68,w*.44,h*.22);y.restore();X+=w+2}
  const s=y.createLinearGradient(0,Y+H-28,0,Y+H+4);s.addColorStop(0,'#c07a3c');s.addColorStop(.3,'#7e4419');s.addColorStop(1,'#3a1c0a');y.fillStyle=s;y.fillRect(0,Y+H-28,W,30);y.fillStyle='rgba(0,0,0,.45)';y.fillRect(0,Y,W,34)}
 for(const X of[-14,W/2-22,W-30]){const s=y.createLinearGradient(X,0,X+44,0);s.addColorStop(0,'#4a240d');s.addColorStop(.4,'#a8642e');s.addColorStop(1,'#3a1c0a');y.fillStyle=s;y.fillRect(X,0,44,HH)}
 x.save();x.filter='blur(8px)';x.drawImage(c,0,0);x.restore();
 x.fillStyle='rgba(20,8,3,.34)';x.fillRect(0,0,W,HH);glow(x,60,250,820,'255,170,70',.62);glow(x,1040,620,640,'40,190,220',.30);glow(x,540,620,560,'255,190,110',.25);
 g=x.createRadialGradient(540,640,420,540,700,1150);g.addColorStop(0,'rgba(8,3,1,0)');g.addColorStop(1,'rgba(8,3,1,.85)');x.fillStyle=g;x.fillRect(0,0,W,HH)}
// Buttoned-up shirt, braces for the trousers, pocket full of pens. Origin = middle of the collar.
function shirt(x,X,Y,z){x.save();x.translate(X,Y);x.scale(z,z);const B=new Path2D('M-70,-14C-150,14 -262,34 -318,112C-352,170 -372,300 -380,760L-390,1900L390,1900L380,760C372,300 352,170 318,112C262,34 150,14 70,-14Q0,44 -70,-14Z');
 x.save();x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=50;let g=x.createLinearGradient(-330,0,340,0);g.addColorStop(0,'#c9a27c');g.addColorStop(.2,'#f3efe6');g.addColorStop(.55,'#dfe3e4');g.addColorStop(.8,'#9fb4bd');g.addColorStop(1,'#5fb0c4');x.fillStyle=g;x.fill(B);x.restore();
 x.save();x.clip(B);// thin check
 for(let i=0;i<56;i++){x.fillStyle='rgba(50,96,150,.20)';x.fillRect(-420,i*21+380,840,5)}for(let i=-20;i<21;i++){x.fillStyle='rgba(50,96,150,.20)';x.fillRect(i*21,-40,5,1940);x.fillRect(-420,i*21+380,840,5);x.fillStyle='rgba(190,60,60,.16)';x.fillRect(i*21+10,-40,2,1940)}
 x.filter='blur(12px)';for(const s of[-1,1])for(const[a,b,c,d,e,f,w,o]of[[250,60,220,190,240,420,26,.42],[90,40,140,130,120,330,18,.25],[320,150,285,230,300,460,20,.4]]){x.strokeStyle=`rgba(30,26,40,${o})`;x.lineWidth=w;x.beginPath();x.moveTo(s*a,b);x.quadraticCurveTo(s*c,d,s*e,f);x.stroke();x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=w*.5;x.beginPath();x.moveTo(s*(a-24),b);x.quadraticCurveTo(s*(c-24),d,s*(e-24),f);x.stroke()}
 g=x.createRadialGradient(0,-30,20,0,0,190);g.addColorStop(0,'rgba(30,14,10,.75)');g.addColorStop(1,'rgba(30,14,10,0)');x.fillStyle=g;x.fillRect(-300,-80,600,300);x.filter='none';
 x.fillStyle='rgba(255,255,255,.28)';x.fillRect(-17,20,34,740);x.strokeStyle='rgba(40,40,60,.35)';x.lineWidth=1.5;x.strokeRect(-17,20,34,760);for(let i=0;i<4;i++){g=x.createRadialGradient(-2,98+i*90,1,0,100+i*90,9);g.addColorStop(0,'#fff');g.addColorStop(1,'#8d959e');x.fillStyle=g;x.beginPath();x.arc(0,100+i*90,8,0,TAU);x.fill()}
 for(const s of[-1,1]){x.save();x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=16;x.shadowOffsetX=5;x.shadowOffsetY=5;g=x.createLinearGradient(s*160-20,0,s*160+24,0);g.addColorStop(0,'#5c0d13');g.addColorStop(.4,'#d5333c');g.addColorStop(1,'#7a1118');x.strokeStyle=g;x.lineWidth=36;x.beginPath();x.moveTo(s*176,-20);x.quadraticCurveTo(s*158,260,s*140,760);x.lineTo(s*120,1900);x.stroke();x.restore();x.strokeStyle='rgba(255,220,150,.6)';x.lineWidth=2;for(const d of[-12,12]){x.setLineDash([7,5]);x.beginPath();x.moveTo(s*176+d,-20);x.quadraticCurveTo(s*158+d,260,s*140+d,760);x.lineTo(s*120+d,1900);x.stroke()}x.setLineDash([])}
 // pocket protector
 x.save();x.translate(248,150);x.rotate(.03);[['#1d4fb8',-26],['#c62430',-4],['#16181c',18]].forEach(([c,a],i)=>{x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=6;x.shadowOffsetX=3;g=x.createLinearGradient(a-7,0,a+7,0);g.addColorStop(0,'rgba(255,255,255,.65)');g.addColorStop(.4,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.5)');for(const f of[c,g]){x.fillStyle=f;x.beginPath();x.roundRect(a-7,-54+i*5,14,80,5);x.fill()}x.fillStyle='#d9dee2';x.fillRect(a-2,-48+i*5,3.5,40)});
 x.shadowBlur=14;x.shadowOffsetY=4;g=x.createLinearGradient(-44,0,44,90);g.addColorStop(0,'#fff');g.addColorStop(1,'#b5bcc4');x.fillStyle=g;x.beginPath();x.roundRect(-44,-10,86,112,[4,4,14,14]);x.fill();x.shadowColor='transparent';x.strokeStyle='rgba(60,70,90,.4)';x.lineWidth=1.5;x.stroke();x.fillStyle='rgba(255,255,255,.9)';x.fillRect(-44,-10,86,20);x.strokeRect(-44,-10,86,20);x.restore();
 x.restore();
 // collar points
 for(const s of[-1,1]){const c=new Path2D();c.moveTo(s*78,-44);c.quadraticCurveTo(s*56,-4,s*4,24);c.lineTo(s*62,78);c.quadraticCurveTo(s*108,30,s*104,-14);c.closePath();x.save();x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=18;x.shadowOffsetY=8;g=x.createLinearGradient(s*20,-20,s*100,60);g.addColorStop(0,'#cfd3d6');g.addColorStop(.5,'#fbfaf6');g.addColorStop(1,s>0?'#9fc6d2':'#f0d3b0');x.fillStyle=g;x.fill(c);x.restore();x.save();x.clip(c);for(let i=-8;i<9;i++){x.fillStyle='rgba(50,96,150,.18)';x.fillRect(i*15,-60,3.5,160);x.fillRect(-140,i*15+20,280,3.5)}x.restore()}
 x.restore()}

const star=(x,X,Y,r,a=1)=>{x.save();x.globalCompositeOperation='lighter';glow(x,X,Y,r*.5,'255,236,190',.45*a);x.translate(X,Y);for(const[an,l]of[[0,1],[Math.PI/2,1],[Math.PI/4,.4],[-Math.PI/4,.4]]){x.save();x.rotate(an);const g=x.createLinearGradient(-r*l,0,r*l,0);g.addColorStop(0,'rgba(255,240,200,0)');g.addColorStop(.5,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,240,200,0)');x.fillStyle=g;x.beginPath();x.moveTo(-r*l,0);x.lineTo(0,-r*.035);x.lineTo(r*l,0);x.lineTo(0,r*.035);x.fill();x.restore()}x.restore()};
function confetti(x,t,box,seed=5,n=70){const r=rnd(seed);for(let i=0;i<n;i++){const X=r()*W,s=.4+r()*1.5,sp=1+Math.floor(r()*2),Y=((r()+t*sp*.5)%1)*1500-80,ph=r()*TAU,fl=Math.cos(ph+t*TAU*2),big=s>1.55;if(box&&X>box[0]&&X<box[2]&&Y>box[1]&&Y<box[3])continue;x.save();x.translate(X+Math.sin(ph+t*TAU)*14,Y);x.rotate(ph+Math.sin(ph+t*TAU)*.6);x.scale(1,.25+.75*Math.abs(fl));x.globalAlpha=big?.7:.95;if(big)x.filter='blur(5px)';const w=15*s,h=24*s,g=x.createLinearGradient(-w/2,-h/2,w/2,h/2);g.addColorStop(0,fl>0?'#fff3c0':'#b57512');g.addColorStop(.5,fl>0?'#ffc93c':'#8f570a');g.addColorStop(1,fl>0?'#c98612':'#d9981f');x.fillStyle=g;x.fillRect(-w/2,-h/2,w,h);x.restore()}}

// jobs: [{img,P,x,y,s}] one per face
function scene(x,{kind,photo,faces,t=.2,lead}){x.save();x.clearRect(0,0,W,HH);const[ec,ex]=mk(540,960);
 if(photo){x.drawImage(faces[0].img,0,0,W,HH);x.save();x.globalCompositeOperation='soft-light';x.fillStyle='rgba(255,154,60,.3)';x.fillRect(0,0,W,HH);x.restore()}else kind===2?desert(x,t):library(x);if(kind===3)derp(x,faces,t);
 const art=kind===2?signArt():kind===3?screenArt(t):0;
 ex.drawImage(x.canvas,0,0,540,960);
 for(const f of faces){load(f.img,f.P,photo,kind);cur.P=f.P;const o={kind,photo,x:f.x,y:f.y,s:f.s,roll:(cur.i.roll||0)*.38,spin:.1+t*TAU*2,art,lid:1.72+.07*Math.sin(t*TAU*2)};if(!photo)(kind===2?tee:shirt)(x,f.x,f.y+(cur.i.chin0+30)*f.s,f.s/2.35);
  const[c,p]=render(o,ec);x.drawImage(c,0,0);if(!kind)teeth(x,p);else if(kind===2)flutter(x,p,t,o.lid,faces.length>1?(f===faces.at(-1)?1:2):0);else if(kind===3)screenGlow(x,p,t);else for(const[hx,hy,hz,r,k]of[[-20,-84,74,84,0],[-74,-150,34,80,.35],[74,-128,40,90,.7],[2,-128,74,70,.5]]){const v=[hx-p.off[0],hy-p.off[1],hz-p.off[2]],R=p.rot,X=R[0]*v[0]+R[1]*v[1]+R[2]*v[2],Y=R[3]*v[0]+R[4]*v[1]+R[5]*v[2],a=Math.max(0,Math.sin((t+k)*TAU))**2;if(a>.03)star(x,p.x+X*p.s,p.y+Y*p.s,r*p.s*.62*(.5+.5*a),a)}}
 if(kind===3&&faces.length===1)popup(x,t);
 if(kind===1){const b=[1e9,1e9,-1e9,-1e9];for(const f of faces)for(const q of f.P){b[0]=Math.min(b[0],q[0]-30);b[1]=Math.min(b[1],q[1]-10);b[2]=Math.max(b[2],q[0]+30);b[3]=Math.max(b[3],q[1]+20)}confetti(x,t,b)}
 words(x,lead??(kind>1?'I finished 9th in':kind?'I just won':'I finished 3rd in'),'LIVE TRIVIA');x.restore()}
return{init,scene,confetti,star,lidAt}})();
