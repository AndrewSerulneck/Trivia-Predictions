// Canvas renderer for the intro stinger, used ONLY to render the video file (scripts/render-stinger-video.mjs).
// The app plays the video (components/venue-screen/TvIntroStinger.tsx); nothing in app/ or components/ imports this.
// Kept so htc-stinger-v*.mp4 can be re-rendered (docs/tv-app-smoothness-plan.md Phases 3–4).
//
// Port of `stinger.html` from Andrew's ad library: same timeline, seed, particle counts, spring and colours.

import {
  STINGER_SEED,
  TAG_A,
  TAG_B,
  T_HIT,
  T_IN,
  T_SHINE,
  T_TAG,
  easeIn,
  easeInOut,
  easeOut,
  exitProgress,
  prog,
  rng,
  spring,
  stageAlpha,
  taglineAlpha,
} from "@/components/venue-screen/stingerTimeline";
import { coinSprite, ctx2d, glowStarSprite, makeCanvas, type Ctx, type Sprite } from "@/components/venue-screen/fx/fxSprites";
import { SCREEN_COLORS } from "@/lib/venueScreenBrand";
import { resolveCanvasFont } from "@/lib/socialShare/storyCanvas";

export const STINGER_COIN_COUNT = 34;
export const STINGER_SPARK_COUNT = 46;
export const STINGER_TWINKLE_COUNT = 9;

export type StingerGeometry = {
  /** Logo size in device pixels. */
  L: number;
  CX: number;
  CY: number;
  tagSize: number;
  tagY: number;
};

/** Layout from stinger.html, sized from the actual canvas instead of a fixed 1920×1080. */
export const stingerGeometry = (W: number, H: number): StingerGeometry => {
  const portrait = H > W;
  const L = Math.min(W, H) * (portrait ? 0.86 : 0.64);
  const CY = portrait ? H * 0.43 : H * 0.44;
  const tagSize = L * (portrait ? 0.085 : 0.082);
  return { L, CX: W / 2, CY, tagSize, tagY: CY + L * 0.5 + tagSize * (portrait ? 1.5 : 1.05) };
};

export type StingerCoin = {
  a: number; sp: number; r: number; spin: number; ph: number; off: number; life: number; tilt: number;
};
export type StingerSpark = { a: number; sp: number; r: number; off: number; life: number; gold: boolean };
export type StingerTwinkle = { x: number; y: number; t0: number; r: number };
export type StingerParticles = { coins: StingerCoin[]; sparks: StingerSpark[]; twinkles: StingerTwinkle[] };

/** Deterministic particles, same draw order as stinger.html so the burst matches the ad. */
export const stingerParticles = (L: number): StingerParticles => {
  const rand = rng(STINGER_SEED);
  const coins = Array.from({ length: STINGER_COIN_COUNT }, () => {
    const a = rand() * Math.PI * 2;
    const sp = L * (0.9 + rand() * 1.6);
    return {
      a, sp, r: L * (0.022 + rand() * 0.03), spin: 6 + rand() * 10, ph: rand() * 6.28,
      off: L * (0.08 + rand() * 0.18), life: 1.1 + rand() * 0.7, tilt: rand() * 0.8 - 0.4,
    };
  });
  const sparks = Array.from({ length: STINGER_SPARK_COUNT }, () => {
    const a = rand() * Math.PI * 2;
    return {
      a, sp: L * (1.1 + rand() * 2.0), r: L * (0.008 + rand() * 0.016),
      off: L * (0.05 + rand() * 0.2), life: 0.6 + rand() * 0.7, gold: rand() >= 0.7,
    };
  });
  const twinkles = Array.from({ length: STINGER_TWINKLE_COUNT }, () => {
    const a = rand() * Math.PI * 2;
    const d = L * (0.18 + rand() * 0.3);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.95, t0: 1.45 + rand() * 1.8, r: L * (0.022 + rand() * 0.02) };
  });
  return { coins, sparks, twinkles };
};

const TAG_FONT = (size: number) => resolveCanvasFont(`900 ${Math.round(size)}px var(--ht-font-body)`);

/** The logo at size L with its cyan glow baked in. */
const logoGlowSprite = (logo: HTMLImageElement, L: number): Sprite => {
  const half = L * 0.5 + L * 0.2;
  const canvas = makeCanvas(half * 2, half * 2);
  const ctx = ctx2d(canvas);
  ctx.shadowColor = "rgba(34, 211, 238, 0.45)";
  ctx.shadowBlur = L * 0.08;
  ctx.drawImage(logo, half - L / 2, half - L / 2, L, L);
  return { canvas, half, unit: L };
};

/** Only the tagline's drop shadow (text drawn off-canvas, shadow offset back on). */
const taglineShadowSprite = (font: string, size: number, W: number): { canvas: HTMLCanvasElement; y0: number; x0: number } => {
  const pad = size * 1.2;
  const canvas = makeCanvas(W, size + pad * 2);
  const ctx = ctx2d(canvas);
  ctx.font = font;
  ctx.textBaseline = "middle";
  setTracking(ctx, size * 0.06);
  const gap = size * 0.32;
  const wa = ctx.measureText(TAG_A).width;
  const wb = ctx.measureText(TAG_B).width;
  const x0 = W / 2 - (wa + gap + wb) / 2 + (size * 0.06) / 2;
  const off = W * 2;
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = size * 0.35;
  ctx.shadowOffsetX = off;
  ctx.shadowOffsetY = size * 0.06;
  ctx.fillStyle = "#000";
  const y = canvas.height / 2;
  ctx.fillText(TAG_A, x0 - off, y);
  ctx.fillText(TAG_B, x0 + wa + gap - off, y);
  return { canvas, y0: canvas.height / 2, x0: 0 };
};

const setTracking = (ctx: Ctx, px: number) => {
  const spaced = ctx as Ctx & { letterSpacing?: string };
  if ("letterSpacing" in ctx) spaced.letterSpacing = `${px}px`;
};

export type Scene = {
  W: number;
  H: number;
  g: StingerGeometry;
  parts: StingerParticles;
  coin: Sprite;
  sparkCyan: Sprite;
  sparkGold: Sprite;
  twinkle: Sprite;
  logo: Sprite;
  logoImg: HTMLImageElement;
  shine: HTMLCanvasElement;
  font: string;
  tagShadow: { canvas: HTMLCanvasElement; y0: number; x0: number };
};

export const buildScene = (W: number, H: number, logoImg: HTMLImageElement): Scene => {
  const g = stingerGeometry(W, H);
  const { L } = g;
  const font = TAG_FONT(g.tagSize);
  return {
    W,
    H,
    g,
    parts: stingerParticles(L),
    coin: coinSprite(L * 0.052 * 1.8),
    sparkCyan: glowStarSprite("#67e8f9", L * 0.024),
    sparkGold: glowStarSprite("#fde68a", L * 0.024),
    twinkle: glowStarSprite("#ffffff", L * 0.042),
    logo: logoGlowSprite(logoImg, L),
    logoImg,
    shine: makeCanvas(L, L),
    font,
    tagShadow: taglineShadowSprite(font, g.tagSize, W),
  };
};

const drawSprite = (ctx: Ctx, s: Sprite, x: number, y: number, r: number, alpha: number) => {
  if (alpha <= 0 || r <= 0) return;
  const k = r / s.unit;
  ctx.globalAlpha = alpha;
  ctx.drawImage(s.canvas, x - s.half * k, y - s.half * k, s.half * 2 * k, s.half * 2 * k);
};

const drawBackground = (ctx: Ctx, sc: Scene, t: number, reduced: boolean) => {
  const { W, H, g } = sc;
  const stage = stageAlpha(t);
  if (stage <= 0) return;
  const exitP = exitProgress(t);
  ctx.globalAlpha = stage;
  ctx.fillStyle = SCREEN_COLORS.canvas;
  ctx.fillRect(0, 0, W, H);
  if (reduced) return;

  const R = Math.hypot(W, H) * 0.6;
  const bloom = easeOut(prog(t, 0, 0.45)) * (1 - 0.35 * exitP);
  const bg = ctx.createRadialGradient(g.CX, g.CY, 0, g.CX, g.CY, R);
  bg.addColorStop(0, `rgba(8, 145, 178, ${0.55 * bloom})`);
  bg.addColorStop(0.35, `rgba(30, 58, 138, ${0.35 * bloom})`);
  bg.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const rayA = easeOut(prog(t, 0.15, 0.8)) * (1 - exitP);
  if (rayA > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(g.CX, g.CY);
    ctx.rotate(t * 0.22);
    const n = 18;
    const len = R * 1.1;
    const rg = ctx.createRadialGradient(0, 0, g.L * 0.15, 0, 0, len);
    rg.addColorStop(0, `rgba(34, 211, 238, ${0.3 * rayA})`);
    rg.addColorStop(0.5, `rgba(59, 130, 246, ${0.1 * rayA})`);
    rg.addColorStop(1, "rgba(59, 130, 246, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const w = (Math.PI / n) * 0.55;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, len, a0 - w, a0 + w);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = stage;
  }

  const v = ctx.createRadialGradient(g.CX, g.CY, Math.min(W, H) * 0.35, g.CX, g.CY, Math.hypot(W, H) * 0.62);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
};

const drawShockwave = (ctx: Ctx, sc: Scene, t: number) => {
  const { g, W, H } = sc;
  const p = prog(t, T_HIT, T_HIT + 0.65);
  if (p > 0 && p < 1) {
    const e = easeOut(p);
    const radius = g.L * (0.35 + e * 0.95);
    const core = g.L * 0.03 * (1 - p) + 1;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // Glow stand-in for the ad's blurred ring: a wide faint stroke under the core.
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.28 * (1 - p)})`;
    ctx.lineWidth = core + g.L * 0.05;
    ctx.beginPath();
    ctx.arc(g.CX, g.CY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(165, 243, 252, ${0.75 * (1 - p)})`;
    ctx.lineWidth = core;
    ctx.stroke();
    ctx.restore();
  }
  const f = 1 - prog(t, T_HIT, T_HIT + 0.28);
  if (f > 0 && t >= T_HIT) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const fg = ctx.createRadialGradient(g.CX, g.CY, 0, g.CX, g.CY, g.L * 0.9);
    fg.addColorStop(0, `rgba(255,255,255,${0.55 * f})`);
    fg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
};

const drawParticles = (ctx: Ctx, sc: Scene, t: number, front: boolean) => {
  const dt = t - T_HIT;
  if (dt <= 0) return;
  const { g, parts } = sc;
  const grav = g.L * 1.1;
  const drag = 1.6;
  const travel = (sp: number) => (sp / drag) * (1 - Math.exp(-drag * dt));
  if (front) {
    const s = sc.coin;
    for (const c of parts.coins) {
      if (dt > c.life) continue;
      const d = c.off + travel(c.sp);
      const x = g.CX + Math.cos(c.a) * d;
      const y = g.CY + Math.sin(c.a) * d + 0.5 * grav * dt * dt;
      const fade = 1 - prog(dt, c.life - 0.35, c.life);
      if (fade <= 0) continue;
      const r = c.r * (1 + dt * 0.4);
      const k = r / s.unit;
      const squash = Math.max(0.08, Math.abs(Math.cos(c.ph + c.spin * dt)));
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(x, y);
      ctx.rotate(c.tilt);
      ctx.scale(squash * k, k);
      ctx.drawImage(s.canvas, -s.half, -s.half);
      ctx.restore();
    }
  } else {
    for (const sp of parts.sparks) {
      if (dt > sp.life) continue;
      const d = sp.off + travel(sp.sp);
      const x = g.CX + Math.cos(sp.a) * d;
      const y = g.CY + Math.sin(sp.a) * d + 0.3 * grav * dt * dt;
      drawSprite(ctx, sp.gold ? sc.sparkGold : sc.sparkCyan, x, y, sp.r * (1 - (dt / sp.life) * 0.5), 1 - dt / sp.life);
    }
    ctx.globalAlpha = 1;
  }
};

const drawLogo = (ctx: Ctx, sc: Scene, t: number, reduced: boolean) => {
  const tau = t - T_IN;
  if (tau <= 0) return;
  const { g } = sc;
  const L = g.L;
  const ex = easeIn(exitProgress(t));

  if (reduced) {
    const alpha = easeOut(prog(tau, 0, 0.4)) * (1 - ex);
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(sc.logo.canvas, g.CX - sc.logo.half, g.CY - sc.logo.half);
    ctx.globalAlpha = 1;
    return;
  }

  let s = spring(tau);
  const rot = -0.28 * Math.exp(-7.5 * tau) * Math.cos(13.5 * tau);
  const fadeIn = easeOut(prog(tau, 0, 0.12));
  const idle = prog(t, 1.0, 1.6);
  const fy = Math.sin((t - 1.0) * 2.4) * L * 0.006 * idle;
  s *= 1 + Math.sin((t - 1.0) * 2.4 + 1.2) * 0.006 * idle;
  s *= 1 + ex * 0.45;
  const alpha = fadeIn * (1 - ex);
  if (alpha <= 0) return;

  const sd = t - T_HIT;
  const shake = sd > 0 ? L * 0.014 * Math.exp(-10 * sd) : 0;
  const sx = shake * Math.sin(sd * 71);
  const sy = shake * Math.cos(sd * 53);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(g.CX + sx, g.CY + fy + sy);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.drawImage(sc.logo.canvas, -sc.logo.half, -sc.logo.half);

  const sp = prog(t, T_SHINE, T_SHINE + 0.6);
  if (sp > 0 && sp < 1) {
    // Shine masked to the logo (stinger.html sweeps across a 1.4 L box offset by 0.2 L).
    const S = L * 1.4;
    const o = (S - L) / 2;
    const sctx = ctx2d(sc.shine);
    sctx.globalCompositeOperation = "source-over";
    sctx.clearRect(0, 0, sc.shine.width, sc.shine.height);
    sctx.drawImage(sc.logoImg, 0, 0, L, L);
    sctx.globalCompositeOperation = "source-in";
    const pos = -S * 0.6 + easeInOut(sp) * S * 1.9 - o;
    const sg = sctx.createLinearGradient(pos, -o, pos + S * 0.35, S * 0.35 - o);
    sg.addColorStop(0, "rgba(255,255,255,0)");
    sg.addColorStop(0.5, "rgba(255,255,255,0.65)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, L, L);
    ctx.drawImage(sc.shine, -L / 2, -L / 2, L, L);
  }
  ctx.restore();

  for (const tw of sc.parts.twinkles) {
    const p = prog(t, tw.t0, tw.t0 + 0.5);
    if (p <= 0 || p >= 1) continue;
    const a = Math.sin(p * Math.PI);
    drawSprite(ctx, sc.twinkle, g.CX + tw.x * s + sx, g.CY + tw.y * s + fy + sy, tw.r * a, a * (1 - ex));
  }
  ctx.globalAlpha = 1;
};

const drawTagline = (ctx: Ctx, sc: Scene, t: number, reduced: boolean) => {
  const alpha = taglineAlpha(t);
  if (alpha <= 0) return;
  const { g, W } = sc;
  const size = g.tagSize;
  const p = reduced ? 1 : easeOut(prog(t, T_TAG, T_TAG + 0.55));
  const ex = reduced ? 0 : easeIn(exitProgress(t));
  const y = g.tagY + (1 - p) * size * 0.8 - ex * size * 0.4;

  ctx.save();
  ctx.globalAlpha = alpha;
  const sh = sc.tagShadow;
  ctx.drawImage(sh.canvas, sh.x0, y - sh.y0);
  ctx.font = sc.font;
  ctx.textBaseline = "middle";
  const track = size * (0.06 + (1 - p) * 0.25);
  setTracking(ctx, track);
  const gap = size * 0.32;
  const wa = ctx.measureText(TAG_A).width;
  const wb = ctx.measureText(TAG_B).width;
  const x0 = W / 2 - (wa + gap + wb) / 2 + track / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(TAG_A, x0, y);
  ctx.fillStyle = SCREEN_COLORS.amber300;
  ctx.fillText(TAG_B, x0 + wa + gap, y);
  ctx.restore();
};

export const renderStingerFrame = (ctx: Ctx, sc: Scene, t: number, reduced: boolean) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, sc.W, sc.H);
  drawBackground(ctx, sc, t, reduced);
  ctx.globalAlpha = 1;
  if (!reduced) {
    drawShockwave(ctx, sc, t);
    drawParticles(ctx, sc, t, false);
  }
  drawLogo(ctx, sc, t, reduced);
  if (!reduced) drawParticles(ctx, sc, t, true);
  ctx.globalAlpha = 1;
  drawTagline(ctx, sc, t, reduced);
};
