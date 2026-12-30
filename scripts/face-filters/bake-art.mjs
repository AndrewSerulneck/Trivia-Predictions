// Bakes the heavy funny-filter drawings into ready-made pictures, so a phone only adds them up.
//   node scripts/face-filters/bake-art.mjs            (all, about 20 s)   or   ... brainiac,nerd,empty,dunce,genius,extras
// Source drawings: docs/funny-selfie-filters-plan-mockups (evil.js, props.js, heads.js, art.js). How it works: docs/funny-selfie-filters-plan_PHASE_F1_HANDOFF.md.
//
// A head picture is a grid of cells. Every cell is linear light, stored as (value / max) ^ (1 / 2.2):
//   A = light that is always there, S = light per unit of the player's skin colour, F = per unit of the live face,
//   H = per unit of hair colour, M = masks (red: solid, green: lens or brain, blue: how far forward the surface is).
// The phone draws A + S * skin + F * face + H * hair, then the same film curve as the drawings.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const SRC = "docs/funny-selfie-filters-plan-mockups", PHOTOS = "docs/instagram-growth-plan-mockups/photos", FONT = "public/fonts/picture", OUT = "public/face/v1/art";
const only = process.argv[2]?.split(",") ?? ["brainiac", "nerd", "empty", "dunce", "genius", "extras"];
const read = (name) => readFile(join(SRC, name), "utf8");
const swap = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`Drawing changed, can't find: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
};
const between = (text, from, to) => text.slice(text.indexOf(from) + from.length, text.indexOf(to, text.indexOf(from) + from.length));

const [art, evil, rawHeads, props] = await Promise.all(["art.js", "evil.js", "heads.js", "props.js"].map(read));

const heads = swap(rawHeads, "for(let i=0;i<26;i++){const u=(r()+t)%1", "for(let i=0;i<(window.noDust?0:26);i++){const u=(r()+t)%1");

// ── The two head shaders, stopped before the film curve and split into parts ──
let evilFS = between(evil, "const FS_HEAD=`", "`;").replaceAll("${FX}", "-145").replaceAll("${FY}", "-115").replaceAll("${FS}", "290").replaceAll("${VL}", "1.75");
evilFS = swap(evilFS, "uniform vec2 res,org;", "uniform vec2 res,org;uniform float wantMask;");
evilFS = swap(evilFS, "if(lo.a>.04)loc=mix(skin,lin(lo.rgb/lo.a),.6*smoothstep(.04,.5,lo.a));", "");
evilFS = swap(evilFS, "al*=1.+(h1(floor(f*.9))-.5)*.07;", "");
evilFS = swap(evilFS, "if(abs(q.x)>210.||q.y<-310.||q.y>250.)", "if(false)");
evilFS = evilFS.slice(0, evilFS.indexOf("{vec3 ta=")) + "if(wantMask>.5)col=vec3(cov,mode>1.5?smoothstep(-79.,-83.,p.y):0.,mm);o=vec4(col,cov);}";

let propsFS = between(props, "const FS=`", "`;");
propsFS = swap(propsFS, "uniform vec2 res,org;", "uniform vec2 res,org;uniform float wantMask,part;");
propsFS = swap(propsFS, "float head(vec3 p){", "float head(vec3 p){if(part>.5)return 1e3;");
for (const [name, keep] of [["frame(vec3 p)", 0], ["tape(vec3 p)", 0], ["cap(vec3 q)", 0], ["brim(vec3 q)", 0], ["stem(vec3 r)", 0], ["blade(vec3 r)", 1], ["bow(vec3 q)", 2], ["knot(vec3 q)", 2], ["lid(vec3 p)", 3], ["hinge(vec3 p)", 3], ["post(vec3 q)", 0], ["board(vec3 q)", 0]])
  propsFS = swap(propsFS, `float ${name}{`, `float ${name}{if(part!=${keep}.)return 40.;`);
propsFS = swap(propsFS, "if(p.y>40.)return p.y-20.;", "if(part<.5&&p.y>40.)return p.y-20.;");
propsFS = swap(propsFS, "if(p.y>yc-20.)", "if(p.y>yc-20.||part>1.5)");
propsFS = swap(propsFS, "if(q.y<30.)", "if(q.y<30.||part>.5)");
propsFS = swap(propsFS, "if(abs(q.x)>260.||q.y<-330.||q.y>260.)", "if(false)");
propsFS = swap(propsFS, "float d=head(p),m=0.,e;", "float d=head(p),m=0.,e;if(part>.5)d=39.;");
propsFS = swap(propsFS, "if(lo.a>.04)loc=mix(skin,lin(lo.rgb/lo.a),.6*smoothstep(.04,.5,lo.a));", "");
// How dark hair is allowed to get is worked out on the phone, from the real hair colour.
propsFS = swap(propsFS, "vec3 hr=hair*mix(.42,.9,smoothstep(.02,.25,dot(hair,vec3(.33))))*vec3(1.,.86,.74);", "vec3 hr=hair*vec3(1.,.86,.74);");
// The far side of the face and each lens are looked up on the phone.
propsFS = swap(propsFS, "bool own=false;", "bool own=false;float faceM=0.;");
propsFS = swap(propsFS, "al=mix(al,fc,mm);", "al=mix(al,fc,mm);faceM=mm;");
propsFS = propsFS.slice(0, propsFS.indexOf("{vec3 ta=")) +
  "if(wantMask>.5){float lv=lens?(skinHit?1.:1.-step(bend(p.x)-3.,p.z)):0.;col=vec3(alpha,lv,clamp((p.z+60.)/180.,0.,1.));}o=vec4(col,alpha);}";

// ── Pieces the drawings keep to themselves ──
const evilJs = swap(evil, "return{init,face,scene,head,", "return{lair,collarBack,coat,dome,bolt,init,face,scene,head,");
const propsJs = swap(props, "return{init,scene,confetti,star,lidAt}", "return{library,shirt,brow,init,load,scene,confetti,star,lidAt,VACANT,RISE,get cur(){return cur}}");
const toon = between(art, "function dunceToon(x){", "\nfunction dunceReal");
const bodyAt = toon.indexOf(" const X=540"), hatAt = toon.indexOf(" // hat");
if (bodyAt < 0 || hatAt < 0) throw new Error("The dunce drawing changed");
const setupLine = toon.slice(bodyAt, toon.indexOf("\n // arms + shirt"));
const boardWords = "for(let i=0;i<9;i++)x.fillText('I will study before trivia.',34+(i%3)*7,300+i*94);";
const dunceJs = `function dunceBg(x){${swap(toon.slice(0, bodyAt), boardWords, "")}}\nfunction dunceBody(x){const O='#15131c';${toon.slice(bodyAt, hatAt)}}\nfunction dunceHat(x){const O='#15131c';${setupLine}\n${toon.slice(hatAt, toon.lastIndexOf("}"))}}`;

// ── Runs in the page ──
const inPage = ({ evilFS, propsFS }) => {
  const K = EV.kit, gl = K.gl, SS = 2;
  const progs = { evil: K.link(K.VS, evilFS), props: K.link(K.VS, propsFS) };
  const flat = (v) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([v, v, v, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); return t; };
  const black = flat(0), white = flat(255);
  /** One cell as linear floats, averaged down from a drawing twice the size. box = [x0, y0, x1, y1] in head units, r = pixels per unit. */
  const cell = (which, box, r, set) => {
    const w = Math.round((box[2] - box[0]) * r), h = Math.round((box[3] - box[1]) * r), W2 = w * SS, H2 = h * SS;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W2, H2);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, W2, H2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const p = progs[which]; gl.useProgram(p);
    const u = (n, ...v) => { const q = gl.getUniformLocation(p, n); if (q) gl["uniform" + v.length + "f"](q, ...v); };
    const m3 = (n, v) => { const q = gl.getUniformLocation(p, n); if (q) gl.uniformMatrix3fv(q, false, v); };
    u("res", W2, H2); u("org", -box[0] * r * SS, -box[1] * r * SS); u("scl", r * SS);
    const { tex, ...un } = set; for (const [n, v] of Object.entries(un)) v.length === 9 ? m3(n, v) : u(n, ...v);
    Object.entries(tex).forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); const q = gl.getUniformLocation(p, n); if (q) gl.uniform1i(q, i); });
    gl.bindBuffer(gl.ARRAY_BUFFER, K.quad); const l = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.SCISSOR_TEST); for (let y = 0; y < H2; y += 256) { gl.scissor(0, y, W2, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.SCISSOR_TEST);
    gl.disableVertexAttribArray(l);
    const raw = new Float32Array(W2 * H2 * 4); gl.readPixels(0, 0, W2, H2, gl.RGBA, gl.FLOAT, raw);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
    const out = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4; let a = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const k = ((H2 - 1 - (y * SS + j)) * W2 + x * SS + i) * 4, c = raw[k + 3]; a += c; for (let e = 0; e < 3; e++) out[o + e] += Math.min(40, Math.max(0, raw[k + e] || 0)) * c; }
      if (a > 0) for (let e = 0; e < 3; e++) out[o + e] /= a; out[o + 3] = a / SS / SS;
    }
    return { w, h, d: out };
  };
  /** Carries the edge colours outwards, so soft edges never pick up black. */
  const spread = ({ w, h, d }, cov, n = 10) => {
    let done = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) done[i] = cov[i * 4 + 3] > 0.02 ? 1 : 0;
    for (let k = 0; k < n; k++) { const next = done.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (done[i]) continue; let c = 0; const s = [0, 0, 0]; for (const j of [i - 1, i + 1, i - w, i + w]) if (done[j]) { c++; for (let e = 0; e < 3; e++) s[e] += d[j * 4 + e]; } if (c) { for (let e = 0; e < 3; e++) d[i * 4 + e] = s[e] / c; next[i] = 1; } } done = next; }
  };
  const png = (c) => c.toDataURL("image/png").split(",")[1];
  window.B = {
    /** parts = [name, layers]; writes a grid of cells and says where each one is. */
    atlas(which, box, r, base, wanted, cols) {
      const zero = [0, 0, 0], one = [1, 1, 1], F = which === "evil" ? {} : { hair: zero };
      const get = ({ face = black, ...o }) => cell(which, box, r, { wantMask: [0], ...base, skin: zero, ...F, ...o, tex: { ...base.tex, face } });
      const A = get({}), minus = (b) => { for (let i = 0; i < b.d.length; i++) if (i % 4 < 3) b.d[i] = Math.max(0, b.d[i] - A.d[i]); return b; };
      const make = { A: () => A, S: () => minus(get({ skin: one })), F: () => minus(get({ face: white })), H: () => minus(get({ hair: one })), M: () => get({ wantMask: [1] }) };
      const cells = wanted.map((k) => [k, make[k]()]), { w, h } = A, rows = Math.ceil(cells.length / cols), [c, x] = mk(w * cols, h * rows), top = {}, at = {};
      cells.forEach(([k, v], i) => {
        if (k !== "M") spread(v, A.d);
        let max = 0; const lum = []; if (k !== "M") { for (let q = 0; q < v.d.length; q += 4) if (A.d[q + 3] > 0.5) lum.push(Math.max(v.d[q], v.d[q + 1], v.d[q + 2])); lum.sort((a, b) => a - b); max = Math.max(0.05, Math.min(6, lum[Math.floor(lum.length * 0.9995)] ?? 1)); }
        const im = x.createImageData(w, h);
        for (let q = 0; q < v.d.length; q += 4) { for (let e = 0; e < 3; e++) { const n = v.d[q + e]; im.data[q + e] = 255 * (k === "M" ? n * (e ? 1 : A.d[q + 3]) : Math.pow(Math.min(1, n / max), 1 / 2.2)) + 0.5; } im.data[q + 3] = 255; }
        x.putImageData(im, (i % cols) * w, Math.floor(i / cols) * h); top[k] = max; at[k] = [(i % cols) / cols, Math.floor(i / cols) / rows];
      });
      return { png: png(c), meta: { box, cell: [1 / cols, 1 / rows], at, max: top, px: [w, h] } };
    },
    evilBase: (pulse) => ({ roll: [0], pulse: [pulse], mode: [2], yc: [EV.info.chin + 3], time: [0], tex: { face: black, nrm: K.tex.nrm, mask: K.tex.mask, fold: K.tex.fold, vein: K.tex.vein } }),
    propsBase(kind, part, env, extra = {}) {
      const i = PR.cur.i, l = PR.lidAt(extra.lid ?? 1.72);
      return { kind: [kind], photo: [0], part: [part], yc: [i.chin0], time: [extra.spin ?? 0.5], lidR: l.M, hin: l.H, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], off: [0, 0, 0], mirror: [0], eyes: [-31, 0, 31, 0], tex: { face: black, nrm: K.tex.nrm, mask: K.tex.mask, env, art: extra.art ?? env } };
    },
    envOf(paint) { const [c, x] = mk(540, 960); x.scale(0.5, 0.5); paint(x); return K.texOf(c); },
    /** A flat piece, cut to its edges. Drawn at S pixels per head unit with the origin at (540, 700) of a roomy canvas. */
    sprite(paint, S, { shrink = 1, box } = {}) {
      const X = 900, Y = 1100, [c, x] = mk(1800, 2400); paint(x, X, Y, S);
      let b = [1e9, 1e9, -1, -1];
      if (box) b = [X + box[0] * S, Y + box[1] * S, X + box[2] * S, Y + box[3] * S].map(Math.round);
      else { const d = x.getImageData(0, 0, 1800, 2400).data; for (let q = 0; q < 1800 * 2400; q++) if (d[q * 4 + 3] > 2) { const u = q % 1800, v = (q / 1800) | 0; if (u < b[0]) b[0] = u; if (v < b[1]) b[1] = v; if (u > b[2]) b[2] = u; if (v > b[3]) b[3] = v; } b = [b[0] - 2, b[1] - 2, b[2] + 3, b[3] + 3]; }
      const w = b[2] - b[0], h = b[3] - b[1], [o, y] = mk(Math.round(w * shrink), Math.round(h * shrink)); y.imageSmoothingQuality = "high"; y.drawImage(c, b[0], b[1], w, h, 0, 0, o.width, o.height);
      return { png: png(o), meta: { box: [(b[0] - X) / S, (b[1] - Y) / S, (b[2] - X) / S, (b[3] - Y) / S].map((v) => +v.toFixed(3)), px: [o.width, o.height] } };
    },
    full(paint, w = 720) { const [c, x] = mk(1080, 1920); paint(x); const [o, y] = mk(w, (w * 16) / 9); y.imageSmoothingQuality = "high"; y.drawImage(c, 0, 0, o.width, o.height); return { png: png(o), meta: { px: [o.width, o.height] } }; },
    get chin() { return EV.info.chin0; },
  };
};

const jobs = {
  brainiac: () => {
    EV.face(IM.solo, D.solo[0], 1080, 1920, 0);
    const chin = EV.info.chin, S = 2.06, z = S / 2.28, cb = (Y) => Y + chin * S - 120 * z, out = {};
    out["brainiac-head"] = B.atlas("evil", [-176, -300, 176, 180], 2, B.evilBase(0.15), ["A", "S", "F", "M"], 2);
    out["brainiac-head"].meta.chin = EV.info.chin + 3;
    out["brainiac-bg"] = B.full((x) => EV.lair(x));
    out["brainiac-collar"] = B.sprite((x, X, Y) => EV.collarBack(x, X, cb(Y), z), S, { shrink: 0.75 });
    out["brainiac-coat"] = B.sprite((x, X, Y) => EV.coat(x, X, cb(Y), z), S, { shrink: 0.75, box: [-270, 40, 270, 540] });
    out["brainiac-dome"] = B.sprite((x, X, Y) => EV.dome(x, X, Y, S, 0), S, { shrink: 0.8 });
    const [c, x] = mk(1080, 1920); x.fillStyle = "#000"; x.fillRect(0, 0, 1080, 1920); x.globalCompositeOperation = "lighter";
    const frames = [0, 1, 2, 3].map((k) => { x.save(); x.globalCompositeOperation = "source-over"; x.fillStyle = "#000"; x.fillRect(0, 0, 1080, 1920); x.restore(); EV.bolt(x, [40, 610], [262, 430], 5, 40 + k, 0.3); EV.bolt(x, [1040, 610], [826, 450], 5, 90 + k, 0.3); EV.bolt(x, [30, 640], [205, 520], 3, 140 + k, 0.35, 0); EV.bolt(x, [1050, 650], [872, 540], 3, 190 + k, 0.35, 0); const [f, y] = mk(540, 300); y.drawImage(c, 0, 330, 1080, 600, 0, 0, 540, 300); return f; });
    const [a, y] = mk(1080, 600); frames.forEach((f, i) => y.drawImage(f, (i % 2) * 540, (i >> 1) * 300)); out["brainiac-bolts"] = { png: a.toDataURL("image/png").split(",")[1], meta: { px: [1080, 600], opaque: 1 } };
    return out;
  },
  nerd: () => {
    PR.load(IM.solo, D.solo[0], 0, 0);
    const S = 2.75, env = B.envOf((x) => PR.library(x)), chin = B.chin, out = {};
    out["nerd-head"] = B.atlas("props", [-132, -226, 132, 200], 2.2, B.propsBase(0, 0, env), ["A", "S", "F", "H", "M"], 3);
    out["nerd-head"].meta.chin = chin;
    out["nerd-bow"] = B.atlas("props", [-72, chin - 14, 72, chin + 62], 2.2, B.propsBase(0, 2, env), ["A", "M"], 2);
    // The propeller: twelve steps of one turn.
    const box = [-78, -226, 78, -146], r = 2.2, all = Array.from({ length: 12 }, (_, i) => B.atlas("props", box, r, B.propsBase(0, 1, env, { spin: (i / 12) * TAU }), ["A", "M"], 2));
    return Promise.all(all.map(async (a) => { const i = new Image(); i.src = "data:image/png;base64," + a.png; await i.decode(); return i; })).then((ims) => {
      // Same brightness scale for every step: redraw through floats is not worth it, so keep each step's own.
      const [w, h] = all[0].meta.px, [c, x] = mk(w * 2 * 3, h * 4); ims.forEach((im, i) => x.drawImage(im, (i % 3) * w * 2, Math.floor(i / 3) * h));
      out["nerd-propeller"] = { png: c.toDataURL("image/png").split(",")[1], meta: { box, px: [w, h], steps: 12, max: all.map((a) => a.meta.max.A) } };
      out["nerd-bg"] = B.full((x2) => PR.library(x2));
      out["nerd-shirt"] = B.sprite((x2, X, Y) => PR.shirt(x2, X, Y + (chin + 30) * S, S / 2.35), S, { shrink: 0.7, box: [-172, chin - 24, 172, chin + 330] });
      return out;
    });
  },
  empty: () => {
    PR.load(IM.solo, D.solo[0], 0, 2);
    const S = 2.42, env = B.envOf((x) => desert(x, 0.2)), chin = B.chin, sign = K_tex(signArt()), out = {};
    out["empty-head"] = B.atlas("props", [-146, -266, 132, 210], 2.2, B.propsBase(2, 0, env, { art: sign }), ["A", "S", "F", "H", "M"], 3);
    out["empty-head"].meta.chin = chin;
    out["empty-lid"] = B.atlas("props", [0, -290, 175, -70], 2.2, B.propsBase(2, 3, env, { art: sign }), ["A", "S", "H", "M"], 2);
    const w0 = window.weed; window.weed = () => {}; out["empty-bg"] = B.full((x) => desert(x, 0.2)); window.weed = w0;
    out["empty-shirt"] = B.sprite((x, X, Y) => tee(x, X, Y + (chin + 30) * S, S / 2.35), S, { shrink: 0.7, box: [-182, chin - 6, 182, chin + 330] });
    out["empty-weed"] = B.sprite((x, X, Y) => { x.beginPath(); x.arc(X, Y, 91, 0, TAU); x.clip(); const e = x.ellipse; x.ellipse = () => {}; weed(x, X, Y, 88, 0); x.ellipse = e; }, 1, { box: [-92, -92, 92, 92] });
    const wing = (x, X, Y) => moth(x, X, Y, 2, 0, 1); out["empty-moth"] = B.sprite(wing, 2, {});
    const m0 = window.moth; window.moth = () => {}; window.noDust = 1;
    out["empty-web"] = B.sprite((x, X, Y) => flutter(x, { x: X, y: Y, s: S, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, 0, 1.72, 2), S, {}); window.moth = m0;
    return out;
  },
  dunce: () => {
    const real = window.placeFace; window.placeFace = () => {}; const S = 2.02, out = {}, keep = avgSkin;
    out["dunce-bg"] = B.full((x) => dunceBg(x));
    { // The board's lines, one a row; the phone writes one of them nine times (BOARD_LINES in the painter).
      const lines = ["I will study before trivia.", "Pluto is not a dog. Pluto is not a dog.", "I will not shout wrong answers."], [c, x] = mk(920, 96 * lines.length);
      x.fillStyle = "rgba(255,255,255,.88)"; x.font = "46px Chalkduster"; x.textAlign = "left"; lines.forEach((l, i) => x.fillText(l, 34, 64 + i * 96, 880));
      out["dunce-lines"] = { png: c.toDataURL("image/png").split(",")[1], meta: { box: [0, 0, 920, 96], px: [c.width, c.height] } };
    }
    const at = (paint) => (x, X, Y) => { x.save(); x.translate(X - 540, Y - 626); paint(x); x.restore(); };
    const layer = (v) => { avgSkin = v; const r = B.sprite(at(dunceBody), S, { shrink: 0.75, box: [-210, -120, 210, 560] }); avgSkin = keep; return r; };
    const a = layer(0), s = layer(1);
    return Promise.all([a, s].map(async (q) => { const i = new Image(); i.src = "data:image/png;base64," + q.png; await i.decode(); return i; })).then(([ia, is]) => {
      const [w, h] = a.meta.px, px = (im) => { const [, x] = mk(w, h); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h).data; }, pa = px(ia), ps = px(is), [c, x] = mk(w * 3, h), im = x.createImageData(w * 3, h);
      for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) { const q = (y * w + u) * 4; for (let k = 0; k < 3; k++) { const o = (y * w * 3 + k * w + u) * 4; for (let e = 0; e < 3; e++) im.data[o + e] = k === 0 ? pa[q + e] : k === 1 ? Math.max(0, ps[q + e] - pa[q + e]) : pa[q + 3]; im.data[o + 3] = 255; } }
      x.putImageData(im, 0, 0); out["dunce-body"] = { png: c.toDataURL("image/png").split(",")[1], meta: { box: a.meta.box, px: [w, h], opaque: 1 } };
      out["dunce-hat"] = B.sprite(at(dunceHat), S, { shrink: 0.75 }); window.placeFace = real; return out;
    });
  },
  // Mad Genius's chalk sums: ten cells, two across. The painter's CHALK list says how wide each one is.
  genius: () => {
    const [w, h] = [520, 170], [c, x] = mk(w * 2, h * 5), inks = ["#ffffff", "#ffe98a", "#ffffff", "#a8e4ff", "#ffc4dd"], r = rnd(9);
    const lines = ["E = mc\u00b2", "IQ = \u221e", "a\u00b2 + b\u00b2 = c\u00b2", "\u03c0 = 3.14159", "me > you", "\u221a144 = 12", "\u0394x \u2265 genius", "atom", "bulb", "Q.E.D."];
    lines.forEach((line, i) => {
      x.save(); x.translate((i % 2) * w + w / 2, Math.floor(i / 2) * h + h / 2); x.beginPath(); x.rect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6); x.clip();
      x.fillStyle = x.strokeStyle = inks[i % 5]; x.lineWidth = 5; x.lineCap = "round"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 9;
      if (line === "atom") { for (const a of [0, 1, 2]) { x.beginPath(); x.ellipse(0, 0, 68, 25, (a * Math.PI) / 3, 0, TAU); x.stroke(); } x.beginPath(); x.arc(0, 0, 9, 0, TAU); x.fill(); }
      else if (line === "bulb") { x.beginPath(); x.arc(0, -12, 34, Math.PI * 0.72, Math.PI * 0.28); x.lineTo(13, 34); x.lineTo(-13, 34); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(-11, 45); x.lineTo(11, 45); x.moveTo(-10, -6); x.lineTo(-4, 4); x.lineTo(4, -6); x.lineTo(10, 4); x.stroke(); for (let k = 0; k < 7; k++) { const a = Math.PI * (0.95 + k * 0.183); x.beginPath(); x.moveTo(Math.cos(a) * 48, -12 + Math.sin(a) * 48); x.lineTo(Math.cos(a) * 63, -12 + Math.sin(a) * 63); x.stroke(); } }
      else { x.font = "66px Chalkduster"; x.fillText(line, 0, 4, w - 30); }
      x.restore();
    });
    // Chalk skips on a rough board.
    x.globalCompositeOperation = "destination-out"; for (let k = 0; k < 9000; k++) { x.globalAlpha = 0.25 + r() * 0.5; x.beginPath(); x.arc(r() * w * 2, r() * h * 5, 0.5 + r() * 1.1, 0, TAU); x.fill(); }
    return { "genius-chalk": { png: c.toDataURL("image/png").split(",")[1], meta: { box: [-w / 2, -h / 2, w / 2, h / 2], px: [w * 2, h * 5] } } };
  },
  extras: () => ({ star: B.sprite((x, X, Y) => PR.star(x, X, Y, 100, 1), 1, { box: [-100, -100, 100, 100] }) }),
};

// ── Run ──
const FILES = { "/solo.jpg": `${PHOTOS}/solo.jpg`, "/logo.webp": "public/brand/web/htc-logo-192.webp", "/archivo.woff2": `${FONT}/archivo-latin-v1.woff2`, "/league.woff2": `${FONT}/league-gothic-latin-v1.woff2`, "/faces.json": join(SRC, "faces-evil.json") };
const TYPES = { ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };
const SCRIPTS = { "/art.js": `${art}\n${dunceJs}`, "/evil.js": evilJs, "/heads.js": heads, "/props.js": propsJs };
const HTML = `<style>@font-face{font-family:Archivo;src:url(/archivo.woff2);font-weight:100 900}@font-face{font-family:"League Gothic";src:url(/league.woff2)}</style>${Object.keys(SCRIPTS).map((s) => `<script src="${s}"></script>`).join("")}`;
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: process.platform === "darwin" ? ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--ignore-gpu-blocklist"] });
const run = async (name) => {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("ERR", name, e.message)); page.on("console", (m) => console.log(name, m.text()));
  await page.route("**/*", async (r) => {
    const { pathname } = new URL(r.request().url());
    if (pathname === "/") return r.fulfill({ contentType: "text/html", body: HTML });
    if (SCRIPTS[pathname]) return r.fulfill({ contentType: "text/javascript", body: SCRIPTS[pathname] });
    try { return await r.fulfill({ contentType: TYPES[extname(pathname)], body: await readFile(FILES[pathname]) }); } catch { return r.abort(); }
  });
  await page.goto("https://x.test/");
  await page.evaluate(async () => {
    const im = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
    await Promise.all(["800 58px Archivo", "700 56px Archivo", '100px "League Gothic"'].map((f) => document.fonts.load(f)));
    window.D = await (await fetch("/faces.json")).json(); window.IM = { solo: await im("/solo.jpg") }; window.avgSkin = -1;
    OVAL = D.oval; setup(IM.solo, await im("/logo.webp"), D.solo[0]); EV.init(D); PR.init(); window.K_tex = EV.kit.texOf;
    // The dunce's skin: black, then white, to find out how much each pixel follows it.
    const real = window.avg0 = avgOf; window.avgFn = (...a) => (avgSkin < 0 ? real(...a) : avgSkin ? [255 / 1.2, 255 / 1.17, 255 / 1.13] : [0, 0, 0]);
  });
  await page.evaluate(inPage, { evilFS, propsFS });
  const made = await page.evaluate(`(${jobs[name]})()`);
  await page.close();
  const meta = {};
  await Promise.all(Object.entries(made).map(async ([file, { png, meta: m }]) => {
    const data = await sharp(Buffer.from(png, "base64")).webp({ quality: m.at || m.steps ? 92 : 86, alphaQuality: 90, smartSubsample: true, effort: 5 }).toBuffer();
    await writeFile(`${OUT}/${file}.webp`, data); meta[file] = m; console.log(file, m.px.join("x"), `${Math.round(data.length / 1024)} KB`);
  }));
  return meta;
};
// `avg` is a const in the drawing, so it is renamed and re-pointed before the page loads.
SCRIPTS["/art.js"] = swap(SCRIPTS["/art.js"], "const avg=(X,Y,r)=>", "var avgFn;const avg=(...a)=>avgFn?avgFn(...a):avgOf(...a);const avgOf=(X,Y,r)=>").replace("var avgFn;", "");
SCRIPTS["/art.js"] = SCRIPTS["/art.js"].replace("const avg=(...a)=>avgFn?avgFn(...a):avgOf(...a);", "const avg=(...a)=>window.avgFn?window.avgFn(...a):avgOf(...a);");
const metas = await Promise.all(only.map(run));
await browser.close();
const file = `${OUT}/art.json`, before = JSON.parse(await readFile(file, "utf8").catch(() => "{}"));
const merged = { ...before, ...Object.assign({}, ...metas) };
await writeFile(file, `${JSON.stringify(Object.fromEntries(Object.keys(merged).sort().map((k) => [k, merged[k]])), null, 1)}\n`);
