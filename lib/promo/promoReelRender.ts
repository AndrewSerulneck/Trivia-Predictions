import type { StoryBeat, StoryImageBlock, StoryRenderSpec } from "@/lib/socialShare/contracts";
import {
  loadStoryImage,
  paintStoryBlocks,
  paintStoryImage,
  paintStoryPicture,
  prepareStoryPainter,
  resolveCanvasFont,
} from "@/lib/socialShare/storyCanvas";
import { buildPostLayout } from "@/lib/promo/posts/buildPost";
import { readPost, type RenderPostInput } from "@/lib/promo/posts/postRender";
import {
  easeOut,
  REEL_ARRIVE_S,
  REEL_AUDIO_BITRATE,
  REEL_DRIFT,
  REEL_FPS,
  REEL_HEIGHT,
  REEL_MUSIC_FADE_S,
  REEL_RISE_PX,
  REEL_SAMPLE_RATE,
  REEL_VIDEO_BITRATE,
  REEL_WIDTH,
  reelBeatStartS,
  reelFrameCount,
  reelHoldStartS,
  reelPlan,
  reelSfxCues,
  seededRandom,
  type ReelPlan,
} from "@/lib/promo/promoReel";
import { promoSoundFor, type PromoSound } from "@/lib/promo/promoSounds";
import { PROMO_SYNTHS, type SynthKit } from "@/lib/promo/promoSynth";

// Browser-only: the Share to social Reel (docs/partner-social-promo-plan.md Phase 2, §4.3; the new look and its calmer motion,
// docs/instagram-growth-plan.md Phase B4). Frames drawn on a canvas, the sound mixed with Web Audio offline, both encoded on the
// partner's device (H.264 + AAC in MP4 via Mediabunny, loaded only when a Reel is made). No server work and no recurring cost (D6).
//
// There is no separate Reel design: the Reel is the bar's Story post. Its photo drifts into place while the blocks each style
// marked with a beat fade and rise in, and from reelHoldStartS() on every frame is that post, painted once and held. This file
// never names a game or a style.

export type ReelInput = {
  /** The post the Reel ends on; always drawn in the Story size. */
  post: Omit<RenderPostInput, "format">;
  /** A music sound id, or null for "No music" (the sound effects stay). */
  musicId: string | null;
};

export type ReelScene = {
  plan: ReelPlan;
  /** Draws the frame at `t` seconds, in 1080×1920 units (scale the context for a smaller canvas). */
  draw: (context: CanvasRenderingContext2D, t: number) => void;
  /** The mixed sound for the whole Reel. Mixed once, then reused (preview and file). */
  mix: () => Promise<AudioBuffer>;
};

export class ReelUnsupportedError extends Error {
  constructor() {
    super("This browser can't make video.");
    this.name = "ReelUnsupportedError";
  }
}

const W = REEL_WIDTH;
const H = REEL_HEIGHT;
const BEATS: readonly StoryBeat[] = ["title", "when", "prize", "details"];

const createCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const context = canvas.getContext("2d");
  if (!context) throw new ReelUnsupportedError();
  return context;
};

// ── Sound ──

const decoded = new Map<string, Promise<AudioBuffer>>();

/** Fetches and decodes a sound file once per page (the file itself is cached forever by name). */
const loadSound = (sound: PromoSound): Promise<AudioBuffer> | null => {
  if (sound.audio.kind !== "file") return null;
  const file = sound.audio.file;
  const cached = decoded.get(file);
  if (cached) return cached;
  const loading = (async () => {
    const response = await fetch(file);
    if (!response.ok) throw new Error(`Sound ${sound.id}: HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    return new OfflineAudioContext(2, 1, REEL_SAMPLE_RATE).decodeAudioData(bytes);
  })();
  decoded.set(file, loading);
  loading.catch(() => decoded.delete(file));
  return loading;
};

const mixReel = async (plan: ReelPlan, musicId: string | null): Promise<AudioBuffer> => {
  const cues = reelSfxCues(plan);
  const music = musicId ? promoSoundFor(musicId) : null;
  const used = [...new Set([...cues.map((cue) => cue.soundId), ...(music ? [music.id] : [])])].map(promoSoundFor);
  const buffers = new Map<string, AudioBuffer>();
  await Promise.all(
    used.map(async (sound) => {
      const loading = loadSound(sound);
      if (loading) buffers.set(sound.id, await loading);
    }),
  );

  const off = new OfflineAudioContext(2, Math.ceil(plan.durationS * REEL_SAMPLE_RATE), REEL_SAMPLE_RATE);
  const random = seededRandom(42);
  const noise = off.createBuffer(1, REEL_SAMPLE_RATE * 2, REEL_SAMPLE_RATE);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = random() * 2 - 1;
  const kit: SynthKit = { context: off, noise, random };

  // A gentle limiter so the crowd + music + ka-ching never clip.
  const limiter = off.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  limiter.connect(off.destination);
  const master = off.createGain();
  master.gain.value = 0.9;
  master.connect(limiter);

  /** A recorded clip at `at` in the Reel, read from `offset` in the file, with linear fades. */
  const clip = (buffer: AudioBuffer, at: number, offset: number, length: number, peak: number, fadeIn: number, fadeOut: number, out: AudioNode) => {
    const duration = Math.min(length, plan.durationS - at, buffer.duration - offset);
    if (duration <= 0) return;
    const source = off.createBufferSource();
    source.buffer = buffer;
    const gain = off.createGain();
    gain.gain.setValueAtTime(fadeIn > 0 ? 0 : peak, at);
    if (fadeIn > 0) gain.gain.linearRampToValueAtTime(peak, at + Math.min(fadeIn, duration));
    if (fadeOut > 0 && duration > fadeIn + fadeOut) {
      gain.gain.setValueAtTime(peak, at + duration - fadeOut);
      gain.gain.linearRampToValueAtTime(0, at + duration);
    }
    source.connect(gain).connect(out);
    source.start(at, offset, duration);
  };

  if (music) {
    // Full level throughout, faded only over the last second (D21).
    const bus = off.createGain();
    bus.gain.setValueAtTime(music.gain, 0);
    bus.gain.setValueAtTime(music.gain, plan.durationS - REEL_MUSIC_FADE_S);
    bus.gain.linearRampToValueAtTime(0.0001, plan.durationS);
    bus.connect(master);
    if (music.audio.kind === "synth") PROMO_SYNTHS[music.audio.synth](kit, bus, 0, plan.durationS);
    else {
      const buffer = buffers.get(music.id);
      if (buffer) clip(buffer, 0, 0, plan.durationS, 1, 0.02, 0, bus);
    }
  }

  const sfx = off.createGain();
  sfx.connect(master);
  for (const cue of cues) {
    const sound = promoSoundFor(cue.soundId);
    if (sound.audio.kind === "synth") {
      const level = off.createGain();
      level.gain.value = cue.gain * sound.gain;
      level.connect(sfx);
      PROMO_SYNTHS[sound.audio.synth](kit, level, cue.atS, cue.durationS);
    } else {
      const buffer = buffers.get(sound.id);
      if (buffer) clip(buffer, cue.atS, cue.offsetS, cue.durationS, cue.gain * sound.gain, cue.fadeInS, cue.fadeOutS, sfx);
    }
  }
  return off.startRendering();
};

// ── The scene ──

/** The blocks of one beat (undefined: the ones there from the start), on a see-through layer painted once. */
const layerFor = (spec: StoryRenderSpec, beat: StoryBeat | undefined, images: ReadonlyMap<string, HTMLImageElement>): HTMLCanvasElement | null => {
  const shapes = (spec.shapes ?? []).filter((shape) => shape.beat === beat);
  const texts = spec.textBlocks.filter((block) => block.beat === beat);
  const pictures = beat ? [] : (spec.images ?? []);
  if (shapes.length + texts.length + pictures.length === 0) return null;
  const canvas = createCanvas(W, H);
  const context = context2d(canvas);
  paintStoryBlocks(context, { shapes });
  for (const block of pictures) {
    const image = images.get(block.src);
    if (image) paintStoryImage(context, block, image);
  }
  paintStoryBlocks(context, { textBlocks: texts.map((block) => ({ ...block, font: resolveCanvasFont(block.font) })) });
  return canvas;
};

/** The photo's box, `zoom` times as large about its middle. A window's clip path stays where it is. */
const zoomed = (block: StoryImageBlock, zoom: number): StoryImageBlock => ({
  ...block,
  x: block.x - (block.width * (zoom - 1)) / 2,
  y: block.y - (block.height * (zoom - 1)) / 2,
  width: block.width * zoom,
  height: block.height * zoom,
});

/** Loads what a Reel needs (the post's pictures, fonts and sounds) and lays it out. Then draw any frame, or mix. */
export const prepareReel = async ({ post, musicId }: ReelInput): Promise<ReelScene> => {
  const { input } = await readPost({ ...post, format: "story" });
  const { spec } = buildPostLayout(input);
  const plan = reelPlan(input.subject.design !== "whats_on" && input.subject.prizes.length > 0);

  // The post itself, painted once: the held frames copy it. This also loads its fonts and pictures.
  const painter = await prepareStoryPainter({ spec });
  const endCard = createCanvas(W, H);
  paintStoryPicture(context2d(endCard), painter, spec.effects);

  const sources = [...new Set([...(spec.underlay ?? []), ...(spec.images ?? [])].map((block) => block.src))];
  const images = new Map(await Promise.all(sources.map(async (src) => [src, await loadStoryImage(src)] as const)));
  const start = layerFor(spec, undefined, images);
  const arriving = BEATS.flatMap((beat) => {
    const layer = layerFor(spec, beat, images);
    return layer ? [{ layer, at: reelBeatStartS(plan, beat) }] : [];
  });
  const holdFrom = reelHoldStartS(plan);

  const draw = (context: CanvasRenderingContext2D, t: number) => {
    if (t >= holdFrom) {
      context.drawImage(endCard, 0, 0, W, H);
      return;
    }
    paintStoryBlocks(context, { background: spec.background, width: W, height: H });
    const zoom = 1 + REEL_DRIFT * (1 - Math.max(0, t) / holdFrom);
    for (const block of spec.underlay ?? []) {
      const image = images.get(block.src);
      if (image) paintStoryImage(context, zoomed(block, zoom), image);
    }
    if (start) context.drawImage(start, 0, 0, W, H);
    for (const { layer, at } of arriving) {
      const shown = easeOut((t - at) / REEL_ARRIVE_S);
      if (shown <= 0.005) continue;
      context.save();
      context.globalAlpha = shown;
      context.drawImage(layer, 0, REEL_RISE_PX * (1 - shown), W, H);
      context.restore();
    }
  };

  let mixed: Promise<AudioBuffer> | null = null;
  const mix = () => {
    if (!mixed) {
      mixed = mixReel(plan, musicId);
      mixed.catch(() => {
        mixed = null;
      });
    }
    return mixed;
  };

  return { plan, draw, mix };
};

// ── Preview: plays live on a canvas with the mixed sound ──

/**
 * Plays the Reel on `canvas` (any size; drawn scaled) with sound through `audio`. Create `audio` in the
 * tap handler itself, before any await, or iPhones stay silent. Returns a stop function.
 */
export const playReelPreview = async (
  scene: ReelScene,
  canvas: HTMLCanvasElement,
  audio: AudioContext | null,
  onEnded: () => void,
): Promise<() => void> => {
  const context = context2d(canvas);
  let source: AudioBufferSourceNode | null = null;
  let frame = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
    if (frame) cancelAnimationFrame(frame);
    try {
      source?.stop();
    } catch {
      // Already stopped.
    }
  };
  if (audio) {
    try {
      const buffer = await scene.mix();
      if (stopped) return stop;
      await audio.resume().catch(() => undefined);
      source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      source.start();
    } catch {
      source = null; // A silent preview beats none.
    }
  }
  const startedAt = performance.now();
  const scale = canvas.width / W;
  const tick = () => {
    if (stopped) return;
    const t = (performance.now() - startedAt) / 1000;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    scene.draw(context, Math.min(t, scene.plan.durationS - 0.001));
    if (t < scene.plan.durationS) frame = requestAnimationFrame(tick);
    else onEnded();
  };
  tick();
  return stop;
};

// ── The MP4 ──

/** Makes the Reel file: H.264 + AAC in MP4, 1080×1920 at 30 fps. `onProgress` gets 0…1. */
export const encodeReel = async (
  scene: ReelScene,
  { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<Blob> => {
  const abortIfNeeded = () => {
    if (signal?.aborted) throw new DOMException("Reel cancelled.", "AbortError");
  };
  const mb = await import("mediabunny");
  abortIfNeeded();
  if (!(await mb.canEncodeVideo("avc", { width: W, height: H, bitrate: REEL_VIDEO_BITRATE }))) throw new ReelUnsupportedError();
  if (!(await mb.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: REEL_SAMPLE_RATE }))) {
    // Phase 0 never needed it (Mac Chrome and iPhone have AAC built in), but older browsers might.
    const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
    registerAacEncoder();
  }
  onProgress?.(0.02);
  const sound = await scene.mix();
  abortIfNeeded();

  const canvas = createCanvas(W, H);
  const context = context2d(canvas);
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new mb.CanvasSource(canvas, { codec: "avc", bitrate: REEL_VIDEO_BITRATE, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: REEL_FPS });
  const audioTrack = new mb.AudioBufferSource({ codec: "aac", bitrate: REEL_AUDIO_BITRATE });
  output.addAudioTrack(audioTrack);

  try {
    await output.start();
    await audioTrack.add(sound);
    const frames = reelFrameCount(scene.plan);
    for (let i = 0; i < frames; i += 1) {
      abortIfNeeded();
      scene.draw(context, i / REEL_FPS);
      await video.add(i / REEL_FPS, 1 / REEL_FPS);
      if (i % 10 === 0) {
        onProgress?.(0.05 + 0.9 * (i / frames));
        // Let the page breathe (progress bar, taps) between batches.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    onProgress?.(0.97);
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  }
  if (!target.buffer) throw new Error("The Reel came out empty.");
  onProgress?.(1);
  return new Blob([target.buffer], { type: "video/mp4" });
};
