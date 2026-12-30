// Draws the example pictures. From the repo root: node docs/funny-selfie-filters-plan-mockups/shoot.mjs [out folder] [pulse frames]
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
const S = "docs/funny-selfie-filters-plan-mockups", OUT = process.argv[2] ?? `${S}/out`, FR = +(process.argv[3] ?? 0);
const FILES = { "/solo.jpg": "docs/instagram-growth-plan-mockups/photos/solo.jpg", "/logo.webp": "public/brand/web/htc-logo-192.webp", "/archivo-latin-v1.woff2": "public/fonts/picture/archivo-latin-v1.woff2", "/league-gothic-latin-v1.woff2": "public/fonts/picture/league-gothic-latin-v1.woff2" };
await mkdir(OUT, { recursive: true });
const b=await chromium.launch(),p=await b.newPage();p.on("pageerror",e=>console.log("ERR",e.message));
await p.route("**/*",async r=>{const u=new URL(r.request().url());if(u.pathname==="/")return r.fulfill({contentType:"text/html",body:'<style>@font-face{font-family:Archivo;src:url(/archivo-latin-v1.woff2);font-weight:100 900}@font-face{font-family:"League Gothic";src:url(/league-gothic-latin-v1.woff2)}</style><script src="/art.js"></script>'});
 try{return r.fulfill({contentType:{".js":"text/javascript",".jpg":"image/jpeg",".webp":"image/webp",".json":"application/json",".woff2":"font/woff2"}[extname(u.pathname)],body:await readFile(FILES[u.pathname]??join(S,u.pathname))})}catch{return r.abort()}});
await p.goto("https://x.test/");
await p.evaluate(async()=>{const im=async s=>{const i=new Image();i.src=s;await i.decode();return i};await Promise.all(['800 58px Archivo','700 56px Archivo','100px "League Gothic"'].map(f=>document.fonts.load(f)));const d=await(await fetch('/face-solo.json')).json();OVAL=d.oval;setup(await im('/solo.jpg'),await im('/logo.webp'),d.solo);window.C=mk(W,HH)});
const shot=async(id,real,t)=>Buffer.from((await p.evaluate(([i,r,t])=>{draw(C[1],i,r,t);const[c,x]=mk(720,1280);x.imageSmoothingQuality='high';x.drawImage(C[0],0,0,720,1280);return c.toDataURL('image/jpeg',.86)},[id,real,t])).split(",")[1],"base64");
for(const id of["nerd","brain","dunce"])for(const real of[0,1])await writeFile(`${OUT}/${id}-${real?"real":"toon"}.jpg`,await shot(id,real,.2));
if(FR)for(const real of[0,1])for(let i=0;i<FR;i++)await writeFile(`${OUT}/f-${real?"real":"toon"}-${String(i).padStart(2,"0")}.jpg`,await shot("brain",real,i/FR));
await b.close();
await sharp({create:{width:1440,height:1720,channels:3,background:"#222"}}).composite(await Promise.all(["nerd","brain","dunce"].flatMap((id,i)=>["toon","real"].map(async(s,j)=>({input:await sharp(`${OUT}/${id}-${s}.jpg`).resize(476,846).toBuffer(),left:i*480,top:j*858}))))).jpeg().toFile(OUT+"/sheet.jpg");
