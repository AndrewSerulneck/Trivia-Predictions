const R=Math.random,N=(m,s)=>Math.max(2,m+s*Math.sqrt(-2*Math.log(R()))*Math.cos(6.283*R()));
function game(B,F,T,m,half){let t=14+10;for(let b=0;b<B;b++){if(half&&b===half)t+=20;const k=4+Math.floor(R()*4);t+=5;let left=k;const p=r=>0.72*Math.pow(r/k,0.55);
 for(let i=0;i<2;i++){t+=Math.max(Math.min(20,N(11,4)),Math.min(20,N(11,4)))+1.5+4;const a=R()<.62,c=R()<.5;if(a||c){left-=a+(c&&R()<.7);break;}}
 let miss=0;while(left>0&&miss<3){t+=Math.min(T,N(m,6))+1.2+3;R()<p(left)?left--:miss++;}
 if(left>0){t+=Math.min(30,N(19,6))+1.2+4;}t+=5+1.1*left+3;}
 t+=6;for(let i=0;i<F;i++)t+=4+20+6;return t/60;}
for(const c of [[4,3,30,14,2],[5,3,20,10.5,0],[5,3,25,12,3],[5,3,30,14,3],[5,3,30,14,0],[5,4,25,12,3],[6,3,25,12,3]]){const a=[];for(let i=0;i<20000;i++)a.push(game(...c));a.sort((x,y)=>x-y);console.log(c.join(','),'median',a[10000].toFixed(1),'p10',a[2000].toFixed(1),'p90',a[18000].toFixed(1));}
