/** WebGL2 programs for the funny filters. The art they add up is baked by scripts/face-filters. */
const HEAD = `#version 300 es
precision highp float;
`;

/** Everything is placed in picture units (1080 × 1920 for a Story, 1080 × 1350 for a Post). */
const TO_CLIP = `uniform vec2 page;uniform float flipPage;vec4 clip(vec2 p,float z){vec2 c=p/page*2.-1.;return vec4(c.x*flipPage,-c.y,z,1.);}`;

export const QUAD_VS = `${HEAD}${TO_CLIP}
in vec2 corner;uniform vec4 box;uniform vec3 place;uniform vec2 turn;uniform vec4 part;out vec2 uv;out vec2 at;
void main(){vec2 q=mix(box.xy,box.zw,corner);at=q;q=vec2(q.x*turn.x-q.y*turn.y,q.x*turn.y+q.y*turn.x);uv=mix(part.xy,part.zw,corner);gl_Position=clip(place.xy+q*place.z,0.);}`;

/** A flat piece (its colours already multiplied by its alpha). glow 1 = added like light. */
export const QUAD_FS = `${HEAD}in vec2 uv;in vec2 at;uniform sampler2D art;uniform float strength,glow;out vec4 o;
void main(){vec4 c=texture(art,uv)*strength;o=vec4(c.rgb,c.a*(1.-glow));}`;

/** The camera picture as it is; the filter's color treatment goes over it (lib/socialShare/storyCanvas.ts). */
export const PHOTO_FS = `${HEAD}in vec2 uv;in vec2 at;uniform sampler2D art;out vec4 o;
void main(){o=vec4(texture(art,uv).rgb,1.);}`;

/**
 * How much to brighten a face in a dark room. Judged by its brightest spots (teeth, eye whites, shine), which are bright
 * on every skin in good light: so a dark room is put right, and dark skin is left exactly as it is.
 */
export const LIGHT_SPOTS = 32;
const LIGHT = `uniform vec2 spots[${LIGHT_SPOTS}];uniform sampler2D env;
float brighten(){float a=0.,b=0.,c=0.,d=0.;for(int i=0;i<${LIGHT_SPOTS};i++){float y=dot(textureLod(env,spots[i],0.).rgb,vec3(.30,.55,.15));if(y>a){d=c;c=b;b=a;a=y;}else if(y>b){d=c;c=b;b=y;}else if(y>c){d=c;c=y;}else if(y>d)d=y;}return clamp(.60/max((a+b+c+d)*.25,.02),1.,3.4);}`;

/** The player's whole photo under a crown or a wig, put right the same way. Lamps stay as they are. */
export const LIT_PHOTO_VS = `${HEAD}${TO_CLIP}${LIGHT}
in vec2 corner;uniform vec4 box;uniform vec4 part;out vec2 uv;flat out float gain;
void main(){gain=brighten();uv=mix(part.xy,part.zw,corner);gl_Position=clip(mix(box.xy,box.zw,corner),0.);}`;
export const LIT_PHOTO_FS = `${HEAD}in vec2 uv;flat in float gain;uniform sampler2D art;out vec4 o;
void main(){vec3 c=texture(art,uv).rgb;o=vec4(c*gain/(1.+c*(gain-1.)),1.);}`;

/** Straightens the live face into its own small picture. */
export const FRONT_VS = `${HEAD}${LIGHT}in vec3 a;in vec2 st;in vec2 k;uniform vec4 crop;out vec2 uv;out vec2 e;flat out float gain;
void main(){gain=brighten();uv=crop.xy+st*crop.zw;e=k;gl_Position=vec4((a.xy+vec2(145.,115.))/290.*2.-1.,-a.z/400.,1.);}`;
export const FRONT_FS = `${HEAD}in vec2 uv;in vec2 e;flat in float gain;uniform sampler2D photo;layout(location=0)out vec4 c;layout(location=1)out vec4 n;
void main(){c=vec4(min(texture(photo,uv).rgb*gain,1.),1.);n=vec4(e,0.,1.);}`;

const SKIN = `
uniform sampler2D face;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 spot(vec2 h,float l){vec4 c=textureLod(face,(h+vec2(145,115))/290.,l);return c.rgb/max(c.a,.02);}
/* The player's skin: cheeks and forehead, without the darkest and brightest spot. */
vec3 skinTone(){vec3 s[6];s[0]=spot(vec2(-50,36),4.);s[1]=spot(vec2(50,36),4.);s[2]=spot(vec2(-14,-38),4.);s[3]=spot(vec2(14,-38),4.);s[4]=spot(vec2(-40,52),4.);s[5]=spot(vec2(40,52),4.);
 vec3 sum=vec3(0);float lo=9.,hi=-1.;vec3 a=vec3(0),b=vec3(0);for(int i=0;i<6;i++){float y=dot(s[i],vec3(1));sum+=s[i];if(y<lo){lo=y;a=s[i];}if(y>hi){hi=y;b=s[i];}}return (sum-a-b)*.25;}
/* Hair colour: the darkest of three places in each eyebrow. */
uniform vec4 browA,browB,browC;
vec3 browTone(){vec2 at[6];at[0]=browA.xy;at[1]=browA.zw;at[2]=browB.xy;at[3]=browB.zw;at[4]=browC.xy;at[5]=browC.zw;vec3 lo=vec3(1),lo2=vec3(1);for(int i=0;i<6;i++){vec3 c=spot(at[i],2.);if(dot(c,vec3(1))<dot(lo,vec3(1))){lo2=lo;lo=c;}else if(dot(c,vec3(1))<dot(lo2,vec3(1)))lo2=c;}return (lo+lo2)*.5;}`;

/** A ready-made head: always-there light + skin × its part + live face × its part + hair × its part. */
export const HEAD_VS = `${HEAD}${TO_CLIP}${SKIN}
in vec2 corner;uniform vec4 box;uniform vec3 place;uniform vec2 turn;uniform float spill;out vec2 q;flat out vec3 skin;flat out vec3 hair;
void main(){q=mix(box.xy,box.zw,corner)*spill;skin=lin(skinTone());hair=lin(browTone());vec2 r=vec2(q.x*turn.x-q.y*turn.y,q.x*turn.y+q.y*turn.x);gl_Position=clip(place.xy+r*place.z,0.);}`;
export const HEAD_FS = `${HEAD}${SKIN}
in vec2 q;flat in vec3 skin;flat in vec3 hair;out vec4 o;
uniform sampler2D art,aux;uniform vec4 box;uniform vec2 cell,px,atA,atS,atF,atH,atM;uniform vec4 top;uniform float hasFace,hasHair,kind,chin,chinLive,pulse,mirror,side,lens;uniform vec4 eyes;
vec3 part(vec2 at,vec2 p,float m){vec2 u=clamp((p-box.xy)/(box.zw-box.xy),.75/px,1.-.75/px);return pow(texture(art,at+u*cell).rgb,vec3(2.2))*m;}
vec3 raw(vec2 at,vec2 p){vec2 u=clamp((p-box.xy)/(box.zw-box.xy),.75/px,1.-.75/px);return texture(art,at+u*cell).rgb;}
vec3 live(vec2 h,vec3 around){h.x*=mirror;vec2 u=(h+vec2(145,115))/290.,v=vec2((-h.x+145.)/290.,u.y);float w=smoothstep(.1,.75,textureLod(aux,u,3.).r);
 if(abs(side)>.5&&kind<.5)w=mix(w,smoothstep(-4.,9.,h.x*side),lens>.5?0.:smoothstep(46.,26.,h.y));
 vec4 a=texture(face,u),b=texture(face,v);float ia=texture(aux,u).g*a.a,ib=texture(aux,v).g*b.a;vec3 c=mix(a.rgb/max(a.a,.02),b.rgb/max(b.a,.02),w);return mix(around,lin(c),smoothstep(.05,.6,mix(ia,ib,w)));}
void main(){
 vec2 p=q;
 /* the jaw follows the player's: stretched to the live chin, the neck takes up the rest */
 if(hasFace>.5&&p.y>20.){if(p.y<chinLive)p.y=20.+(p.y-20.)*(chin-20.)/(chinLive-20.);else if(chinLive<chin)p.y=p.y<chin+8.?chin+(p.y-chinLive)*8./(chin+8.-chinLive):p.y;else p.y-=chinLive-chin;}
 if(kind>.5&&p.y<-80.)p=vec2(0,-140)+(p-vec2(0,-140))*(1.+.035*.15)/(1.+.035*pulse);
 vec3 m=raw(atM,p);if(m.r<.004)discard;
 vec3 lo=textureLod(face,(vec2(q.x*mirror,q.y)+vec2(145,115))/290.,6.).rgb;float la=textureLod(face,(vec2(q.x*mirror,q.y)+vec2(145,115))/290.,6.).a;
 vec3 around=la>.04?mix(skin,lin(lo/la),.6*smoothstep(.04,.5,la)*(kind>.5?smoothstep(-110.,-40.,q.y):1.)):skin;
 vec3 col=part(atA,p,top.x)+part(atS,p,top.y)*(hasFace>.5?around:skin);
 float mm=0.;
 if(hasFace>.5){vec3 f=part(atF,p,top.z);mm=clamp(dot(f,vec3(1)),0.,1.);float z=kind>.5?0.:m.b*180.-60.;vec2 h=q*(1.-z/1100.);vec3 c=live(h,around);
  if(lens>.5&&m.g>.02){float s=q.x<0.?-1.:1.,bz=74.-q.x*q.x*.0019;vec2 e=s<0.?eyes.xy:eyes.zw,d=q*(1.-bz/1100.)-vec2(46.5*s,6.);vec2 g=e+vec2(0.,1.5)+d*mix(.52,.86,smoothstep(.15,1.2,length(d/vec2(37.5,31.))));if(s*side*mirror>.5)g.x=-g.x;vec3 big=live(g,around);c=mix(c,big,smoothstep(.3,.7,m.g));}
  col+=f*c;}
 if(hasHair>.5){float k=kind>-.5?1.:mix(.42,.9,smoothstep(.02,.25,dot(hair,vec3(.33))));col+=part(atH,p,top.w)*hair*k;}
 if(kind>.5)col+=m.g*vec3(.9,.12,.25)*.14*(min(pulse,1.)-.15);
 {vec3 ta=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);float y=dot(col,vec3(.2126,.7152,.0722));float ty=(y*(2.51*y+.03))/(y*(2.43*y+.59)+.14);col=mix(ta,min(col*ty/max(y,1e-4),1.),.45);}
 col=pow(clamp(col,0.,1.),vec3(1./2.2));o=vec4(col*m.r,m.r);}`;

/** The dunce's cartoon body: flat colours, with the skin parts in the player's own colour. */
export const TOON_FS = `${HEAD}in vec2 uv;in vec2 at;flat in vec3 tone;uniform sampler2D art;out vec4 o;
void main(){vec2 u=vec2(uv.x/3.,uv.y);float a=texture(art,u+vec2(2./3.,0)).g;vec3 c=texture(art,u).rgb+texture(art,u+vec2(1./3.,0)).rgb*min(tone*vec3(1.2,1.17,1.13),1.);o=vec4(min(c,1.)*a,a);}`;
export const TOON_VS = `${HEAD}${TO_CLIP}${SKIN}
in vec2 corner;uniform vec4 box;uniform vec3 place;uniform vec2 turn;out vec2 uv;out vec2 at;flat out vec3 tone;
void main(){vec2 q=mix(box.xy,box.zw,corner);at=q;uv=corner;tone=skinTone();gl_Position=clip(place.xy+q*place.z,0.);}`;

/** The real face as it is, tilted upright, inside the cartoon head's outline. */
export const PATCH_VS = `${HEAD}${TO_CLIP}${LIGHT}
in vec3 a;in vec2 st;in vec2 k;uniform vec4 crop;uniform vec2 eyesAt,size,turn;uniform vec3 place;out vec2 uv;out vec2 at;out float inside;flat out float gain;
void main(){gain=brighten();vec2 d=(st*size-eyesAt)*place.z;d=vec2(d.x*turn.x-d.y*turn.y,d.x*turn.y+d.y*turn.x);at=d;inside=k.y;uv=crop.xy+st*crop.zw;gl_Position=clip(place.xy+d*vec2(1.),0.);}`;
export const PATCH_FS = `${HEAD}in vec2 uv;in vec2 at;in float inside;flat in float gain;uniform sampler2D photo;uniform vec4 oval;out vec4 o;
void main(){float e=length((at-oval.xy)/oval.zw);float a=smoothstep(0.,.55,inside)*smoothstep(1.,.97,e);o=vec4(min(texture(photo,uv).rgb*gain,1.)*a,a);}`;

/** The player's head as a blocker: hides the far side of the crown, and takes its shadow. */
export const SKULL_VS = `${HEAD}${TO_CLIP}
in vec3 ball;uniform vec3 mid,rad,off,org;uniform mat3 toCam;out vec3 p;out vec3 n;
vec4 cam(vec3 v){float w=1100./(1100.-v.z);vec4 c=clip(org.xy+v.xy*w*org.z,0.);c.z=-v.z/600.;return c;}
void main(){p=mid+ball*rad;n=toCam*normalize(ball/rad);gl_Position=cam(toCam*(p-off));}`;
export const SKULL_FS = `${HEAD}in vec3 p;in vec3 n;uniform float shade;out vec4 o;
void main(){vec3 q=p-vec3(0,-68,-27);float c=cos(.12),s=sin(.12);float h=-(c*q.y+s*q.z);float a=shade*.62*exp(-max(-h-2.,0.)/9.)*smoothstep(6.,-1.,h)*smoothstep(.05,.45,normalize(n).z);o=vec4(vec3(.012,.004,.002)*a,a);}`;

export const CROWN_VS = `${HEAD}${TO_CLIP}
in vec4 pos;in vec4 nrm;uniform vec3 off,org;uniform mat3 toCam;out vec3 n,v,f;flat out float kind,id;out float ao;
vec4 cam(vec3 c0){float w=1100./(1100.-c0.z);vec4 c=clip(org.xy+c0.xy*w*org.z,0.);c.z=-c0.z/600.;return c;}
vec3 head(vec3 q){float c=cos(.12),s=sin(.12);return vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);}
void main(){vec3 a=pos.xyz/200.;kind=pos.w;ao=nrm.w;f=a;id=float(gl_InstanceID);float t=id*.7853982,c=cos(t),s=sin(t);a.z/=1.05;vec3 q=vec3(a.x*c+a.z*s,-a.y,(a.z*c-a.x*s)*1.05);vec3 m=nrm.xyz;m=vec3(m.x*c+m.z*s,-m.y,m.z*c-m.x*s);
 vec3 p=toCam*(head(q)+vec3(0,-68,-27)-off);n=toCam*head(m);v=vec3(0,0,1100)-p;gl_Position=cam(p);}`;
export const CROWN_FS = `${HEAD}in vec3 n,v,f;flat in float kind,id;in float ao;uniform sampler2D env;out vec4 o;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 refl(vec3 r,float l){vec2 u=vec2(.5)+r.xy*vec2(.62,.42)*(1.+.4*max(-r.z,0.));vec3 c=lin(textureLod(env,vec2(u.x,u.y*.62),l).rgb)*1.5;c+=vec3(3.2,2.9,2.4)*smoothstep(.55,.80,dot(r,normalize(vec3(-.45,-.62,.62))));c+=vec3(1.7,1.6,1.7)*smoothstep(.12,.0,abs(r.x-.72))*smoothstep(.9,.1,abs(r.y));return c+vec3(.55,.5,.42)*smoothstep(.2,-.6,r.y);}
void main(){vec3 N=normalize(n),V=normalize(v);if(dot(N,V)<0.)N=-N;
 const vec3 key=vec3(-.4506,-.6208,.6408),kc=vec3(1.02,.92,.80);vec3 L=kc*clamp((dot(N,key)+.18)/1.18,0.,1.)+vec3(.68,.43,.16)*max(dot(N,vec3(.922,-.248,-.297)),0.)+vec3(.50,.29,.09)*max(dot(N,vec3(-.923,-.149,-.357)),0.)+vec3(.13,.12,.13)+vec3(.10,.08,.07)*max(-N.y,0.);
 vec3 hv=normalize(key+V);float sp=max(dot(N,hv),0.),fr=pow(1.-max(dot(N,V),0.),4.);vec3 col;
 if(kind<.5){float a=atan(f.x,f.z);float eng=vn(vec2(a*26.+id*3.,f.y*.22))*.6+vn(vec2(a*60.,f.y*.5))*.4;vec3 b=normalize(N+.16*(vec3(vn(f.xy*.42),vn(f.yz*.42+9.),vn(f.zx*.42+4.))-.5));vec3 g=vec3(1.,.66,.22);
  col=refl(reflect(-V,b),2.6)*g*mix(.78,1.,fr)*ao+g*vec3(.55,.42,.30)*L*ao*.75;col*=.80+.4*eng;col+=kc*vec3(1.,.9,.6)*pow(sp,90.)*2.2;}
 else if(kind<1.5)col=vec3(.86,.80,.74)*L*ao*.75+refl(reflect(-V,N),4.)*(.10+.6*fr)+kc*pow(sp,60.)*1.1;
 else if(kind<2.5){float i=mod(id+(f.y>30.?1.:0.)+1.,3.);vec3 g=i<.5?vec3(.95,.012,.05):i<1.5?vec3(.02,.12,.95):vec3(.01,.62,.20);if(abs(f.x)>16.)g=vec3(.85,.93,1.);vec3 c=normalize(floor(N*3.2+.5)+N*.7);vec3 r=refract(-V,c,.62);
  col=g*(.10+1.8*lin(textureLod(env,vec2(.5)+r.xy*.5,3.).rgb)+1.1*pow(max(dot(c,normalize(-key*.6+V)),0.),3.))*mix(ao,1.,.5)+refl(reflect(-V,c),2.5)*(.10+.6*fr)+kc*pow(max(dot(c,hv),0.),50.)*2.4;}
 else{col=vec3(.40,.008,.028)*(.8+.4*vn(f.xy*.8))*L*ao+vec3(.75,.05,.10)*pow(1.-max(dot(N,V),0.),1.6)*L*.45*ao;}
 {vec3 ta=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);float y=dot(col,vec3(.2126,.7152,.0722));float ty=(y*(2.51*y+.03))/(y*(2.43*y+.59)+.14);col=mix(ta,min(col*ty/max(y,1e-4),1.),.45);}
 o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);}`;

/** Gold confetti. */
export const FLECK_VS = `${HEAD}${TO_CLIP}
in vec2 a;in vec4 c;out vec4 k;void main(){k=c;gl_Position=clip(a,0.);}`;
export const FLECK_FS = `${HEAD}in vec4 k;out vec4 o;void main(){o=vec4(k.rgb*k.a,k.a);}`;

/** Mad Genius's hair (wildHair.ts): one thin ribbon a strand, always turned to the camera, tapering to nothing. `lift` 1 = standing on end. */
export const HAIR_STEPS = 11;
/** The light where the player is: the photo's own colour and brightness, never fully dark. */
const ROOM = `vec3 roomLight(sampler2D env){vec3 c=pow(textureLod(env,vec2(.5,.4),7.).rgb,vec3(2.2));float y=dot(c,vec3(.2126,.7152,.0722));return mix(vec3(1),c/max(y,.004),.16)*clamp(pow(y/.06,.42),.5,1.16);}`;
export const HAIR_VS = `${HEAD}${TO_CLIP}${ROOM}
in vec3 tuft,root,way;in vec4 look;in float curl;uniform mat3 toCam;uniform vec3 off,org,mid,rad;uniform vec2 space;uniform float far,time,lift,wig,thick;uniform sampler2D env;out vec3 T,N;out float shade,t,edge,deep;flat out vec3 room;
vec3 at(float u){vec3 w=normalize(way+vec3(way.x*.6,-.9,0.)*lift*wig);float side=(toCam*w).x;float L=look.x*(1.+.42*lift*wig)*mix(1.,mix(1.,side<0.?space.x:space.y,smoothstep(.1,.6,abs(side))),wig);
 vec3 a=normalize(cross(w,vec3(.31,.17,1.))),b=cross(w,a);float c=curl*(1.-.6*lift*wig),u2=u*u;
 vec3 p=tuft+root*mix(1.,.30,u2*(3.-2.*u))+w*L*u;p.y+=L*u2*mix(.16,.40*(1.-lift),wig);
 p+=(a*(sin(look.w+u*4.6*c)-sin(look.w))+b*(cos(look.w*1.7+u*3.8)-cos(look.w*1.7)))*L*mix(.07,.17,wig)*c;
 return p+a*sin(time*1.9+look.w*2.)*L*.035*u2;}
void main(){t=float(gl_VertexID>>1)/${HAIR_STEPS}.;edge=float(gl_VertexID&1)*2.-1.;vec3 q=at(t),n=at(t+.04);room=roomLight(env);
 vec3 p=toCam*(q-off);T=normalize(toCam*(n-q));vec3 side=normalize(cross(T,vec3(0,0,1))+vec3(1e-5,0,0));
 vec3 o=(q-mid)/rad;deep=mix(smoothstep(-.1,.75,t),mix(smoothstep(.98,1.6,length(o)),1.,.55*smoothstep(.2,.75,o.z)),wig);N=normalize(mix(vec3(0,0,1),toCam*o,wig));shade=look.z;
 p+=side*edge*look.y*thick*(1.-t*t*.85)*smoothstep(-.12,.2,t);float w=far/(far-p.z);vec4 c=clip(org.xy+p.xy*w*org.z,0.);c.z=-p.z/600.;gl_Position=c;}`;
export const HAIR_FS = `${HEAD}in vec3 T,N;in float shade,t,edge,deep;flat in vec3 room;uniform float wig;out vec4 o;
void main(){vec3 H=normalize(T),n=normalize(N);const vec3 key=vec3(-.4506,-.6208,.6408),kc=vec3(1.04,.97,.88);
 float d=dot(H,key),along=sqrt(max(0.,1.-d*d)),face=clamp((dot(n,key)+.45)/1.45,0.,1.);vec3 h=normalize(key+vec3(0,0,1));float s=dot(H,h),sp=sqrt(max(0.,1.-s*s));
 vec3 L=kc*face*mix(.45,1.,along)*1.12+vec3(.42,.36,.30)*max(dot(n,vec3(.922,-.248,-.297)),0.)+vec3(.30,.27,.24)*max(dot(n,vec3(-.923,-.149,-.357)),0.)+vec3(.17,.18,.21);
 vec3 col=vec3(.90,.89,.87)*shade*shade*1.28*L*mix(vec3(.16,.14,.14),vec3(1.),deep)*(1.-.22*edge*edge)+kc*(pow(sp,70.)*.42+pow(sp,14.)*.08)*face*deep*shade;
 col*=room;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);}`;
/** Under the loose strands: the same hair, close to the skull, so no head shows through. */
export const FELT_FS = `${HEAD}${ROOM}in vec3 p;in vec3 n;uniform sampler2D env;uniform vec4 line;out vec4 o;
void main(){float front=line.x+p.x*p.x*line.y;float at=front+(line.z-front)*smoothstep(26.,-6.,p.z);if(p.y>at-8.-4.*sin(p.x*.9+p.z*.7))discard;
 vec3 c=vec3(.26,.25,.24)*(.65+.35*sin(p.x*1.7+sin(p.y*.2)*3.))*(.4+.6*clamp(-n.y+.3*n.z,0.,1.))*roomLight(env);o=vec4(pow(c,vec3(1./2.2)),1.);}`;
/** The hair's soft shadow on the player's own forehead and temples. */
export const HAIR_SHADE_FS = `${HEAD}in vec3 p;in vec3 n;uniform vec4 line;out vec4 o;
void main(){float front=line.x+p.x*p.x*line.y;float at=front+(line.z-front)*smoothstep(26.,-6.,p.z);float a=.34*exp(-max(p.y-at,0.)/9.)*smoothstep(-14.,2.,p.y-at)*smoothstep(.05,.45,normalize(n).z);o=vec4(vec3(.03,.012,.006)*a,a);}`;
