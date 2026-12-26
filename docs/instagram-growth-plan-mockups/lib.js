// Shared pieces for the mockups. Plain strings so every page is self-contained HTML.
const FONTS=[['League Gothic','leaguegothic','400'],['Archivo','archivo','100 900','font-stretch:62% 125%;'],['Fraunces','fraunces','100 900'],['Abril Fatface','abril','400']]
 .map(([n,f,w,x=''])=>`@font-face{font-family:"${n}";src:url(fonts/${f}.woff2) format("woff2");font-weight:${w};${x}}`).join('');
const BAR={name:"Joe’s Bar and Grill",line:"48 Mill Street, Riverton",handle:"@joesbarandgrill"};
const logo=(size,color,extra='')=>`<svg class="logo" width="${size}" height="${size}" viewBox="0 0 200 200" style="color:${color};${extra}"><defs><path id="t" d="M100 100 m-74 0 a74 74 0 1 1 148 0"/><path id="b" d="M100 100 m-86 0 a86 86 0 0 0 172 0"/></defs>
<circle cx="100" cy="100" r="97" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="100" cy="100" r="66" fill="none" stroke="currentColor" stroke-width="2.5"/>
<text font-family="Archivo" font-weight="800" font-size="19" letter-spacing="4.5" fill="currentColor" text-anchor="middle"><textPath href="#t" startOffset="50%">BAR AND GRILL</textPath></text>
<text font-family="Archivo" font-weight="700" font-size="16" letter-spacing="5" fill="currentColor" text-anchor="middle"><textPath href="#b" startOffset="50%">RIVERTON</textPath></text>
<text x="100" y="120" font-family="Abril Fatface" font-size="50" fill="currentColor" text-anchor="middle">Joe’s</text><path d="M62 134h76M70 78h60" stroke="currentColor" stroke-width="2.5"/></svg>`;
const grain=`<svg class="grain" width="100%" height="100%"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
const football=(fill,lace,w,extra='')=>`<svg width="${w}" viewBox="0 0 400 240" style="${extra}"><path d="M8 120C60 20 150 4 200 4s140 16 192 116c-52 100-142 116-192 116S60 220 8 120Z" fill="${fill}"/><g stroke="${lace}" stroke-width="9" stroke-linecap="round" fill="none"><path d="M130 120h140M150 98v44M183 98v44M217 98v44M250 98v44"/><path d="M78 47c22 46 22 100 0 146M322 47c-22 46-22 100 0 146"/></g></svg>`;
module.exports={FONTS,BAR,logo,grain,football};
