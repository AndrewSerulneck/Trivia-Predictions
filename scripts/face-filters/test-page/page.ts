// F1's private test page. Throwaway: it is never merged (docs/funny-selfie-filters-plan.md F1). It has no sign-in, no
// database and no usage events: the camera, the tracker and the painter, and nothing else.
import { createFaceFollower } from "@/lib/faceFilters/faceGeometry";
import { createFacePainter, STORY_HEIGHT, STORY_WIDTH, type Crop, type FacePainter } from "@/lib/faceFilters/facePainter";
import { canTrackFaces, createFaceTracker, type FaceTracker, type TrackerDelegate } from "@/lib/faceFilters/faceTracker";
import { FUNNY_FILTER_NAMES, MAX_FUNNY_FACES, type FunnyFilterId } from "@/lib/faceFilters/filters";

const ORDER: FunnyFilterId[] = ["brainiac", "crown", "nerd", "dunce", "empty"];
const LEAD: Record<FunnyFilterId, string> = { brainiac: "I just won", crown: "I just won", nerd: "I finished 3rd in", dunce: "I finished 9th in", empty: "I finished 9th in" };
/** Slower than this from frame to faces, the camera is drawn at once and the face's place is guessed ahead. */
const KEEP_IN_STEP_MS = 50;
const LIVE_WIDTH = 720;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("picture");
const [tray, stage, read, wrong, photo] = [$("tray"), $("stage"), $("read"), $("wrong"), $<HTMLImageElement>("photo")];
const video = document.createElement("video");
video.muted = true;
video.playsInline = true;
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;

let painter: FacePainter;
let tracker: FaceTracker | null = null;
let camera: { facing: string; stop: () => void } | null = null;
let facing: "user" | "environment" = "user";
const follower = createFaceFollower();
let slot: 0 | 1 = 0;
let searching = false;
let missed = false;
let fresh = false;
let paused = false;
let glide = false;
let trip = 0;
let clock = 0;

// ── Numbers ──
interface Sums { frames: number; search: number; searches: number; trip: number; paint: number; faces: number; since: number; worst: number; last: number }
const zero = (): Sums => ({ frames: 0, search: 0, searches: 0, trip: 0, paint: 0, faces: 0, since: performance.now(), worst: 0, last: 0 });
let second = zero();
let leg: Sums | null = null;
const each = (add: (s: Sums) => void): void => {
  add(second);
  if (leg) add(leg);
};

const crop = (): Crop => {
  const [w, h] = [video.videoWidth || 1, video.videoHeight || 1];
  const shape = STORY_WIDTH / STORY_HEIGHT;
  const [cw, ch] = w / h > shape ? [h * shape, h] : [w, w / shape];
  return { x: (w - cw) / 2 / w, y: (h - ch) / 2 / h, width: cw / w, height: ch / h };
};
const mirrored = (): boolean => camera?.facing !== "environment";

// ── Camera to faces ──
const search = (): void => {
  if (!tracker || paused) return;
  if (searching) {
    missed = true;
    return;
  }
  searching = true;
  missed = false;
  const time = performance.now();
  const next = (1 - slot) as 0 | 1;
  if (!glide) painter.keepFrame(video, next);
  const part = crop();
  const used = tracker;
  used
    .detect((x) => x.drawImage(video, part.x * video.videoWidth, part.y * video.videoHeight, part.width * video.videoWidth, part.height * video.videoHeight, 0, 0, STORY_WIDTH, STORY_HEIGHT), STORY_WIDTH, STORY_HEIGHT, time)
    .then(({ faces, ms }) => {
      follower.update(faces, time);
      const took = performance.now() - time;
      trip = trip ? trip * 0.9 + took * 0.1 : took;
      each((s) => {
        s.search += ms;
        s.searches += 1;
        s.trip += took;
        s.faces = Math.max(s.faces, faces.length);
      });
      if (!glide) {
        slot = next;
        painter.showFrame(slot);
        fresh = true;
      }
      // Never flip back and forth: only change over well past the line.
      if (!glide && trip > KEEP_IN_STEP_MS + 6) glide = true;
      else if (glide && trip < KEEP_IN_STEP_MS - 14) glide = false;
    })
    .catch((error: Error) => {
      if (used === tracker) say(`Tracker: ${error.message}`);
    })
    .finally(() => {
      searching = false;
      if (missed) search();
    });
};
const onFrame = (): void => {
  if (!paused && video.videoWidth) {
    if (!tracker || glide) {
      slot = (1 - slot) as 0 | 1;
      // While searching in step, the other slot is taken.
      painter.keepFrame(video, slot);
      painter.showFrame(slot);
      fresh = true;
    }
    search();
  }
  watch();
};
let watching = 0;
const watch = (): void => {
  const mine = ++watching;
  const go = (): void => {
    if (mine === watching) onFrame();
  };
  if (typeof video.requestVideoFrameCallback === "function") video.requestVideoFrameCallback(go);
  else requestAnimationFrame(go);
};

// ── Tray: its scroll position decides everything ──
const STEP = 72;
let current = 0;
let along = 0;
const thumbs = ORDER.map((id) => {
  const button = document.createElement("button");
  button.type = "button";
  button.tabIndex = -1;
  button.setAttribute("aria-label", FUNNY_FILTER_NAMES[id]);
  button.innerHTML = `<img src="/face-test/${id}.webp" alt="" draggable="false">`;
  return button;
});
tray.append(...thumbs);
const clampIndex = (i: number): number => Math.max(0, Math.min(ORDER.length - 1, i));
const goTo = (i: number): void => tray.scrollTo({ left: clampIndex(i) * STEP, behavior: still ? "auto" : "smooth" });
const need = (i: number): void => {
  void painter.prepare(ORDER[i]).catch(() => say("A picture didn't load"));
};
const settle = (): void => {
  along = Math.max(0, Math.min(ORDER.length - 1, tray.scrollLeft / STEP));
  const near = Math.round(along);
  fresh = true;
  if (near === current && $("name").textContent?.trim()) return;
  current = near;
  $("name").textContent = FUNNY_FILTER_NAMES[ORDER[near]];
  thumbs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === near)));
  if (painter) for (const i of [near, near + 1, near - 1]) if (ORDER[i]) need(i);
};
tray.addEventListener("scroll", settle, { passive: true });
tray.addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  goTo(current + step);
});
tray.addEventListener("click", (e) => {
  const i = thumbs.indexOf((e.target as HTMLElement).closest("button") as HTMLButtonElement);
  if (i < 0) return;
  if (i === current) take();
  else goTo(i);
});
let drag: { x: number; left: number; at: number; moved: boolean } | null = null;
stage.addEventListener("pointerdown", (e) => {
  if ((e.target as HTMLElement).closest("button,pre") || !photo.hidden) return;
  drag = { x: e.clientX, left: tray.scrollLeft, at: current, moved: false };
});
stage.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved) {
    if (Math.abs(dx) < 6) return;
    drag.moved = true;
    stage.setPointerCapture(e.pointerId);
    tray.style.scrollSnapType = "none";
  }
  tray.scrollLeft = drag.left - (dx * STEP) / canvas.clientWidth;
});
const drop = (e: PointerEvent): void => {
  const was = drag;
  drag = null;
  if (!was?.moved) return;
  const dx = e.clientX - was.x;
  goTo(Math.abs(dx) >= 40 ? was.at - Math.sign(dx) : was.at);
  setTimeout(() => {
    if (!drag) tray.style.scrollSnapType = "";
  }, 500);
};
stage.addEventListener("pointerup", drop);
stage.addEventListener("pointercancel", drop);

// ── Drawing ──
const paint = (mirror: boolean): void => {
  const low = Math.floor(along + 1e-3);
  const share = along - low;
  const faces = (glide ? follower.at(performance.now()) : follower.at(0)).map(({ points }) => points);
  painter.paint({ filter: ORDER[low], faces, crop: crop(), time: clock, mirrored: mirror, wipe: share > 0.01 && ORDER[low + 1] ? { next: ORDER[low + 1], share } : undefined });
};
const loop = (now: number): void => {
  requestAnimationFrame(loop);
  if (paused) return;
  clock = now / 1000;
  if (!fresh) return;
  fresh = false;
  const started = performance.now();
  paint(mirrored());
  const took = performance.now() - started;
  each((s) => {
    s.frames += 1;
    s.paint += took;
    if (s.last) s.worst = Math.max(s.worst, now - s.last);
    s.last = now;
  });
};
let message = "";
const say = (text: string): void => {
  message = text;
  read.hidden = false;
  read.textContent = text;
};
const average = (sum: number, count: number): number => (count ? sum / count : 0);
setInterval(() => {
  const s = second;
  second = zero();
  if (!camera || paused) return;
  const seconds = (performance.now() - s.since) / 1000;
  if (tracker) message = "";
  if (!tracker || message) return;
  read.hidden = false;
  read.textContent = `${Math.round(s.frames / seconds)} a second · finds in ${Math.round(average(s.search, s.searches))} ms · ready in ${(tracker.loadMs / 1000).toFixed(1)} s · ${s.faces} ${s.faces === 1 ? "face" : "faces"} · ${cameraSize()}`;
}, 1000);

// ── Words, as in the example drawings ──
const words = async (): Promise<void> => {
  const logo = new Image();
  logo.src = "/brand/web/htc-logo-192.webp";
  await Promise.all([logo.decode(), ...["800 58px Archivo", "700 56px Archivo", '100px "League Gothic"'].map((f) => document.fonts.load(f))]);
  const layer = document.createElement("canvas");
  layer.width = STORY_WIDTH;
  layer.height = STORY_HEIGHT;
  const x = layer.getContext("2d");
  if (!x) return;
  for (const id of ORDER) {
    const y = id === "dunce" ? 1480 : 1330;
    x.clearRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    const shade = x.createLinearGradient(0, y - 230, 0, STORY_HEIGHT);
    shade.addColorStop(0, "rgba(16,6,2,0)");
    shade.addColorStop(0.36, "rgba(16,6,2,.82)");
    shade.addColorStop(1, "rgba(16,6,2,.95)");
    x.fillStyle = shade;
    x.fillRect(0, y - 230, STORY_WIDTH, STORY_HEIGHT);
    x.fillStyle = "#fff";
    x.font = "700 56px Archivo";
    x.fillText(LEAD[id], 64, y + 50);
    x.fillStyle = "#FFD24A";
    x.font = '250px "League Gothic"';
    x.fillText("LIVE TRIVIA", 60, y + 275);
    x.fillStyle = "#fff";
    x.font = "800 58px Archivo";
    x.fillText("The Pour House", 64, y + 365);
    x.drawImage(logo, STORY_WIDTH - 196, 190, 140, 140);
    painter.setWords(id, layer);
  }
  layer.width = 0;
};

// ── Taking the picture ──
let picture: Blob | null = null;
const take = (): void => {
  if (!camera || paused) return;
  paused = true;
  if (!still) $("flash").animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 400, easing: "ease-out" });
  // The saved size, the right way round, drawn from the frame on screen.
  canvas.width = STORY_WIDTH;
  canvas.height = STORY_HEIGHT;
  paint(false);
  canvas.toBlob(
    (blob) => {
      canvas.width = LIVE_WIDTH;
      canvas.height = (LIVE_WIDTH * 16) / 9;
      if (!blob) {
        paused = false;
        return;
      }
      picture = blob;
      photo.src = URL.createObjectURL(blob);
      photo.hidden = false;
      read.hidden = true;
      $("live").hidden = true;
      $("review").hidden = false;
    },
    "image/jpeg",
    0.92,
  );
};
$("again").onclick = () => {
  URL.revokeObjectURL(photo.src);
  photo.hidden = true;
  picture = null;
  $("live").hidden = false;
  $("review").hidden = true;
  tray.scrollLeft = current * STEP;
  paused = false;
  search();
};
$("share").onclick = async () => {
  if (!picture) return;
  const file = new File([picture], "funny-selfie.jpg", { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => undefined);
  else Object.assign(document.createElement("a"), { href: photo.src, download: file.name }).click();
};

// ── Starting ──
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/**
 * Ways to ask for the camera. Held upright, an iPhone can answer a request for a tall picture (2, what the real selfie
 * camera asks for) with a sideways one. The middle strip of that looks zoomed in about three times. Asked for a wide
 * picture (1, 3) it turns it upright itself.
 */
const ASKS: MediaTrackConstraints[] = [
  { width: { ideal: 1920 }, height: { ideal: 1080 } },
  { width: { ideal: 1080 }, height: { ideal: 1920 }, aspectRatio: { ideal: 9 / 16 } },
  { width: { ideal: 1440 }, height: { ideal: 1080 }, aspectRatio: { ideal: 4 / 3 } },
];
const phoneUpright = (): boolean => matchMedia("(pointer:coarse) and (orientation:portrait)").matches;
let ask = phoneUpright() ? 0 : 1;
let chosen = false;
const openAsk = async (): Promise<void> => {
  camera?.stop();
  const open = (facingMode: ConstrainDOMString): Promise<MediaStream> => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode, ...ASKS[ask] } });
  const stream = await open({ exact: facing }).catch((error: Error) => {
    if (error.name !== "OverconstrainedError") throw error;
    return open(facing);
  });
  camera = { facing: stream.getVideoTracks()[0]?.getSettings().facingMode ?? facing, stop: () => stream.getTracks().forEach((track) => track.stop()) };
  video.srcObject = stream;
  await video.play();
  // The size is only right once a picture has arrived.
  await Promise.race([wait(1500), new Promise<void>((done) => (typeof video.requestVideoFrameCallback === "function" ? video.requestVideoFrameCallback(() => done()) : setTimeout(done, 500)))]);
  $("camera").textContent = `Camera ${ask + 1}`;
};
const cameraSize = (): string => `camera ${ask + 1}: ${video.videoWidth}×${video.videoHeight}`;
const openCamera = async (): Promise<void> => {
  await openAsk();
  // A sideways picture on an upright phone: ask another way, unless this one was picked by hand.
  for (let tries = 1; tries < ASKS.length && !chosen && phoneUpright() && video.videoWidth > video.videoHeight; tries += 1) {
    ask = (ask + 1) % ASKS.length;
    await openAsk();
  }
  follower.reset();
  watch();
};
const openTracker = async (delegate: TrackerDelegate, maxFaces: number): Promise<void> => {
  const old = tracker;
  tracker = null;
  await old?.close();
  trip = 0;
  glide = false;
  follower.reset();
  tracker = await createFaceTracker({ delegate, maxFaces });
};
const start = async (): Promise<void> => {
  $("go").hidden = true;
  wrong.textContent = "";
  try {
    if (!painter) {
      canvas.width = LIVE_WIDTH;
      canvas.height = (LIVE_WIDTH * 16) / 9;
      painter = await createFacePainter(canvas);
      requestAnimationFrame(loop);
      void words();
    }
    await openCamera();
    $("start").hidden = true;
    settle();
    need(current);
    say("Getting ready…");
    if (!canTrackFaces()) return say("This phone can't follow faces");
    await openTracker("GPU", MAX_FUNNY_FACES).catch(() => openTracker("CPU", MAX_FUNNY_FACES));
    ORDER.forEach((_, i) => need(i));
  } catch (error) {
    $("start").hidden = false;
    $("go").hidden = false;
    wrong.textContent = error instanceof Error ? error.message : String(error);
  }
};
$("go").onclick = () => void start();
$("camera").onclick = async () => {
  const button = $<HTMLButtonElement>("camera");
  button.disabled = true;
  chosen = true;
  ask = (ask + 1) % ASKS.length;
  await openCamera().catch(() => say("That camera didn't open"));
  button.disabled = false;
};
$("flip").onclick = () => {
  facing = facing === "user" ? "environment" : "user";
  openCamera().catch(() => say("No other camera"));
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) camera?.stop();
  else if (camera && photo.hidden) openCamera().catch(() => say("The camera closed. Reload the page."));
});

// ── Speed test: every filter on each engine, about a minute ──
const LEG_MS = Number(new URLSearchParams(location.search).get("leg")) || 4000;
const runTest = async (): Promise<void> => {
  const button = $<HTMLButtonElement>("test");
  if (!tracker || button.disabled) return;
  button.disabled = true;
  const lines = [navigator.userAgent, `Screen ${screen.width}×${screen.height} @${devicePixelRatio}, used ${cameraSize()}`, `First ready in ${(tracker.loadMs / 1000).toFixed(1)} s`];
  // Which picture each way of asking gives on this phone; then back to the one in use.
  const used = ask;
  const wasChosen = chosen;
  chosen = true;
  for (let i = 1; i <= ASKS.length; i += 1) {
    ask = (used + i) % ASKS.length;
    await openCamera().then(() => lines.push(cameraSize()), (error: Error) => lines.push(`camera ${ask + 1}: ${error.message}`));
  }
  chosen = wasChosen;
  const speeds: Partial<Record<TrackerDelegate, number>> = {};
  const measure = async (label: string): Promise<number> => {
    await wait(500);
    leg = zero();
    await wait(LEG_MS);
    const s = leg;
    leg = null;
    const perSecond = s.frames / ((performance.now() - s.since) / 1000);
    lines.push(`${label}: ${perSecond.toFixed(1)}/s, slowest ${Math.round(s.worst)} ms, find ${average(s.search, s.searches).toFixed(1)}, whole trip ${average(s.trip, s.searches).toFixed(1)}, draw ${average(s.paint, s.frames).toFixed(1)}, faces ${s.faces}${glide ? ", guessing ahead" : ""}`);
    return average(s.trip, s.searches);
  };
  await Promise.all(ORDER.map((id) => painter.prepare(id)));
  for (const delegate of ["GPU", "CPU"] as const) {
    try {
      await openTracker(delegate, MAX_FUNNY_FACES);
      lines.push("", `${delegate}, up to ${MAX_FUNNY_FACES} faces, ready in ${(tracker?.loadMs ?? 0) / 1000} s`);
      const trips: number[] = [];
      for (let i = 0; i < ORDER.length; i += 1) {
        tray.scrollLeft = i * STEP;
        trips.push(await measure(FUNNY_FILTER_NAMES[ORDER[i]]));
      }
      if (trips.every((t) => t > 0)) speeds[delegate] = average(trips.reduce((a, b) => a + b, 0), trips.length);
    } catch (error) {
      lines.push(`${delegate} failed: ${error instanceof Error ? error.message : error}`);
    }
  }
  const best: TrackerDelegate = (speeds.GPU ?? Infinity) <= (speeds.CPU ?? Infinity) ? "GPU" : "CPU";
  try {
    await openTracker(best, 1);
    lines.push("", `${best}, 1 face`);
    await measure(FUNNY_FILTER_NAMES[ORDER[current]]);
    await openTracker(best, MAX_FUNNY_FACES);
  } catch (error) {
    lines.push(`${best} failed: ${error instanceof Error ? error.message : error}`);
  }
  $("report").textContent = lines.join("\n");
  $("done").hidden = false;
  button.disabled = false;
};
$("test").onclick = () => void runTest();
$("back").onclick = () => {
  $("done").hidden = true;
};
$("copy").onclick = async () => {
  const text = $("report").textContent ?? "";
  await navigator.clipboard.writeText(text).catch(() => navigator.share?.({ text }));
  $("copy").textContent = "Copied";
};
