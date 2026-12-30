// Finds faces, off the page's own thread. Pictures and face points stay on this phone.
//
// The library reports its usage to Google (docs/funny-selfie-filters-plan.md T1). Two separate blocks stop it:
//   1. here: nothing in this worker may contact another site, and this runs before the library is loaded;
//   2. next.config.ts: this file is served with `connect-src 'self'`, so the browser refuses too.
const ours = (address) => {
  try {
    const url = new URL(typeof address === "string" ? address : (address?.url ?? String(address)), self.location.href);
    return url.origin === self.location.origin || url.protocol === "blob:" || url.protocol === "data:";
  } catch {
    return false;
  }
};
let blocked = 0;
const refuse = () => {
  blocked += 1;
  return new TypeError("Blocked: only our own site may be contacted");
};
const lock = (target, name, value) => Object.defineProperty(target, name, { value, writable: false, configurable: false });

const realFetch = self.fetch.bind(self);
lock(self, "fetch", (input, init) => (ours(input) ? realFetch(input, init) : Promise.reject(refuse())));
if (self.XMLHttpRequest) {
  const open = self.XMLHttpRequest.prototype.open;
  lock(self.XMLHttpRequest.prototype, "open", function (method, address, ...rest) {
    if (!ours(address)) throw refuse();
    return open.call(this, method, address, ...rest);
  });
}
for (const name of ["WebSocket", "EventSource", "WebTransport", "RTCPeerConnection"]) {
  if (name in self) lock(self, name, function () { throw refuse(); });
}
if (self.navigator && "sendBeacon" in self.navigator) lock(self.navigator, "sendBeacon", () => { refuse(); return false; });

const POINTS = 478;
const here = (file) => new URL(file, import.meta.url).href;
let landmarker = null;
let lastTime = 0;

const load = async ({ delegate, maxFaces }) => {
  const started = performance.now();
  // Fetched beside the library, not after it.
  const model = fetch(here("face_landmarker.task")).then(async (reply) => {
    if (!reply.ok) throw new Error("The face model didn't load");
    return new Uint8Array(await reply.arrayBuffer());
  });
  model.catch(() => undefined);
  const { FaceLandmarker } = await import(here("vision_bundle.mjs"));
  landmarker = await FaceLandmarker.createFromOptions(
    { wasmLoaderPath: here("vision_wasm_module_internal.js"), wasmBinaryPath: here("vision_wasm_module_internal.wasm") },
    {
      baseOptions: { modelAssetBuffer: await model, delegate },
      canvas: new OffscreenCanvas(1, 1),
      runningMode: "VIDEO",
      numFaces: maxFaces,
    },
  );
  return { type: "ready", ms: performance.now() - started };
};

const detect = ({ id, picture, time }) => {
  const started = performance.now();
  // The library insists that time only moves forward.
  lastTime = Math.max(lastTime + 1, Math.round(time));
  let found;
  try {
    found = landmarker.detectForVideo(picture, lastTime).faceLandmarks;
  } finally {
    picture.close();
  }
  const points = new Float32Array(found.length * POINTS * 3);
  found.forEach((face, f) => {
    for (let i = 0; i < POINTS; i += 1) {
      const at = (f * POINTS + i) * 3;
      points[at] = face[i].x;
      points[at + 1] = face[i].y;
      points[at + 2] = face[i].z;
    }
  });
  self.postMessage({ type: "faces", id, points, ms: performance.now() - started }, [points.buffer]);
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") self.postMessage(await load(data));
    else if (data.type === "detect") detect(data);
    else if (data.type === "faces") await landmarker?.setOptions({ numFaces: data.maxFaces });
    else if (data.type === "close") {
      landmarker?.close();
      landmarker = null;
      self.postMessage({ type: "closed", blocked });
    }
  } catch (error) {
    self.postMessage({ type: "error", id: data.id, during: data.type, message: error instanceof Error ? error.message : String(error) });
  }
};
