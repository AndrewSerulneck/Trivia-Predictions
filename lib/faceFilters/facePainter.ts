import type { PhotoCrop } from "@/lib/socialShare/contracts";
import { eyeSpan, facesOn, type FacePoints } from "./faceGeometry";
import { FACE_FILES } from "./faceTracker";
import { MAX_FUNNY_FACES, stageOf, type FunnyFilterId, type SceneId, type Seat } from "./filters";
import { BIG_MOUTH, FRONT_STRIDE, LEFT_IRIS, MESH_POINTS, RIGHT_IRIS, RISE, VACANT, eyebrowsUp, frontFace, headPose, meshShape, mouthWide, type FrontFace, type MeshShape, type Pull } from "./headShape";
import * as glsl from "./shaders";
import { FACE_HAIRS, HAIRLINE, HAIR_STRIDE, SKULL_MIDDLE, SKULL_SIZE, faceHair, wildHair } from "./wildHair";

/**
 * Draws a funny filter with WebGL2. The heavy drawings were made once, on a computer (scripts/face-filters); here they
 * are only added up with the player's skin, hair and live face, so a phone keeps up. One painter for a whole share sheet.
 */
export const PICTURE_WIDTH = 1080;

export interface PaintInput {
  filter: FunnyFilterId;
  /** In picture units, not mirrored. */
  faces: FacePoints[];
  /** Always PICTURE_WIDTH. */
  width: number;
  /** 1920 for a Story, 1350 for a Post. */
  height: number;
  crop: PhotoCrop;
  /** Seconds, for everything that moves. */
  time: number;
  /** Show people as in a mirror. The art and the words are never mirrored. */
  mirrored: boolean;
  /**
   * How many pixels wide to draw it. Absent: as many as the picture it goes on. Two pictures drawn in turn ask for the same,
   * because changing the size of the drawing engine's canvas is slow.
   */
  pixels?: number;
}

export interface FacePainter {
  /** Fetches a filter's pictures. Safe to call again. */
  prepare: (filter: FunnyFilterId) => Promise<void>;
  /** Keeps a camera frame. `slot` 0 or 1, so one can be drawn while the next is being searched. */
  keepFrame: (source: TexImageSource, slot: 0 | 1) => void;
  showFrame: (slot: 0 | 1) => void;
  /**
   * Draws the filter, photo and all, over the picture on `context` (whose units are the picture's). False, and nothing
   * drawn: nobody in it, or the art isn't here yet.
   */
  paintOnto: (context: CanvasRenderingContext2D, input: PaintInput) => boolean;
  /** The phone took the drawing engine back (memory, or another app): nothing can be drawn any more. */
  isLost: () => boolean;
  /** Settles when that happens, whether or not anything is being drawn. Never for our own `dispose`. */
  lost: Promise<void>;
  dispose: () => void;
}

interface Piece {
  box?: number[];
  px?: number[];
  cell?: [number, number];
  at?: Record<string, [number, number]>;
  max?: Record<string, number> | number[];
  chin?: number;
  steps?: number;
}
type ArtList = Record<string, Piece> & { crown: { vertices: number; indices: number } };

const PIECES: Record<FunnyFilterId, readonly string[]> = {
  brainiac: ["brainiac-bg", "brainiac-bolts", "brainiac-collar", "brainiac-head", "brainiac-dome", "brainiac-coat"],
  nerd: ["nerd-bg", "nerd-shirt", "nerd-head", "nerd-bow", "nerd-propeller"],
  empty: ["empty-bg", "empty-shirt", "empty-head", "empty-lid", "empty-web", "empty-moth", "empty-weed"],
  dunce: ["dunce-bg", "dunce-lines", "dunce-body", "dunce-hat"],
  crown: ["star"],
  genius: ["genius-chalk"],
};
/** Stored without see-through parts, so not to be multiplied. */
const OPAQUE = /-(bg|bolts|head|lid|bow|propeller|body)$/;

const TAU = Math.PI * 2;
const FRONT_SIZE = 512;
const ENV_SIZE = 256;
const WHOLE = [0, 0, 1, 1] as const;
/** The dunce's punishment: which line of `dunce-lines` is on the board, a new one each time the share sheet opens. */
const BOARD_LINES = 3;
/**
 * Chalk sums around a genius on a Story: the middle, the cell of `genius-chalk` and its half width in that picture, the
 * size and the tilt. Clear of the logo and the words. Any that would touch a face fade out.
 */
const CHALK: readonly (readonly [x: number, y: number, cell: number, half: number, size: number, tilt: number])[] = [
  [205, 105, 0, 150, 0.95, -0.09], [560, 70, 1, 140, 0.85, 0.05], [905, 135, 7, 75, 1, 0.1], [885, 495, 3, 230, 0.68, -0.07], [105, 330, 8, 70, 0.95, -0.12],
  [185, 985, 2, 210, 0.72, -0.08], [890, 730, 4, 175, 0.8, 0.09], [120, 745, 9, 135, 0.85, 0.1], [870, 1010, 5, 200, 0.75, -0.06],
];
/** Strands in one wig. A group's are smaller, so each gets fewer. */
const WIG_HAIRS = 9000;

type Uniforms = Record<string, number | readonly number[] | Float32Array>;
interface Program {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation>;
  attributes: Map<string, number>;
}

/** The same "random" numbers every time, so nothing jumps between frames. */
const numbers = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) | 0;
    return (s >>> 0) / 4294967296;
  };
};

const loadImage = async (src: string): Promise<HTMLImageElement> => {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  await image.decode();
  return image;
};

export const createFacePainter = async (files = FACE_FILES, luck = Math.random()): Promise<FacePainter> => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!context) throw new Error("No WebGL2");
  const gl = context;
  let gone = false;
  let sayLost = (): void => undefined;
  const lost = new Promise<void>((resolve) => {
    sayLost = () => {
      if (!gone) resolve();
    };
  });
  canvas.addEventListener("webglcontextlost", sayLost);
  const [list, mesh] = await Promise.all([
    fetch(`${files}/art/art.json`).then((r) => r.json() as Promise<ArtList>),
    fetch(`${files}/art/mesh.json`).then((r) => r.json() as Promise<{ tri: number[]; oval: number[] }>),
  ]);
  const shape: MeshShape = meshShape(mesh.tri, mesh.oval);

  // ── Programs ──
  const build = (vertex: string, fragment: string): Program => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("No shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = (gl.getAttachedShaders(program) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n");
      throw new Error(`Shader: ${gl.getProgramInfoLog(program)} ${logs}`);
    }
    const uniforms = new Map<string, WebGLUniformLocation>();
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i += 1) {
      const name = gl.getActiveUniform(program, i)?.name;
      const place = name ? gl.getUniformLocation(program, name) : null;
      if (name && place) uniforms.set(name, place);
    }
    const attributes = new Map<string, number>();
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i += 1) {
      const name = gl.getActiveAttrib(program, i)?.name;
      if (name && !name.startsWith("gl_")) attributes.set(name, gl.getAttribLocation(program, name));
    }
    return { program, uniforms, attributes };
  };
  const quad = build(glsl.QUAD_VS, glsl.QUAD_FS);
  const photo = build(glsl.QUAD_VS, glsl.PHOTO_FS);
  const litPhoto = build(glsl.LIT_PHOTO_VS, glsl.LIT_PHOTO_FS);
  const front = build(glsl.FRONT_VS, glsl.FRONT_FS);
  const headProgram = build(glsl.HEAD_VS, glsl.HEAD_FS);
  const toon = build(glsl.TOON_VS, glsl.TOON_FS);
  const patch = build(glsl.PATCH_VS, glsl.PATCH_FS);
  const skull = build(glsl.SKULL_VS, glsl.SKULL_FS);
  const crown = build(glsl.CROWN_VS, glsl.CROWN_FS);
  const fleck = build(glsl.FLECK_VS, glsl.FLECK_FS);
  const hair = build(glsl.HAIR_VS, glsl.HAIR_FS);
  const felt = build(glsl.SKULL_VS, glsl.FELT_FS);
  const hairShade = build(glsl.SKULL_VS, glsl.HAIR_SHADE_FS);

  const bind = ({ program, uniforms }: Program, values: Uniforms, textures: Record<string, WebGLTexture>): void => {
    gl.useProgram(program);
    for (const [name, value] of Object.entries(values)) {
      const at = uniforms.get(name);
      if (!at) continue;
      if (typeof value === "number") gl.uniform1f(at, value);
      else if (value.length === 9) gl.uniformMatrix3fv(at, false, value as number[]);
      else if (value.length === 4) gl.uniform4fv(at, value as number[]);
      else if (value.length === 3) gl.uniform3fv(at, value as number[]);
      else gl.uniform2fv(at, value as number[]);
    }
    Object.entries(textures).forEach(([name, texture], i) => {
      const at = uniforms.get(name);
      if (!at) return;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(at, i);
    });
    gl.activeTexture(gl.TEXTURE0);
  };

  // ── Shapes ──
  const buffer = (data: ArrayBufferView<ArrayBuffer>, target: number = gl.ARRAY_BUFFER): WebGLBuffer => {
    const made = gl.createBuffer();
    gl.bindBuffer(target, made);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return made;
  };
  /** One reader for each program that shares a buffer. */
  const reader = (program: Program, data: WebGLBuffer, stride: number, parts: [name: string, size: number, type: number, normal: boolean, offset: number][], triangles?: WebGLBuffer): WebGLVertexArrayObject => {
    const made = gl.createVertexArray();
    gl.bindVertexArray(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
    for (const [name, size, type, normal, offset] of parts) {
      const at = program.attributes.get(name);
      if (at === undefined) continue;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, type, normal, stride, offset);
    }
    if (triangles) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
    gl.bindVertexArray(null);
    return made;
  };
  const corners = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const cornerOf = new Map([quad, photo, litPhoto, headProgram, toon].map((p) => [p, reader(p, corners, 8, [["corner", 2, gl.FLOAT, false, 0]])]));
  let pageHeight = 1920;
  const drawQuad = (program: Program, values: Uniforms, textures: Record<string, WebGLTexture>): void => {
    bind(program, { page: [PICTURE_WIDTH, pageHeight], flipPage: 1, turn: [1, 0], part: WHOLE, place: [0, 0, 1], ...values }, textures);
    gl.bindVertexArray(cornerOf.get(program) ?? null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const faceData = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, faceData);
  gl.bufferData(gl.ARRAY_BUFFER, MESH_POINTS * FRONT_STRIDE * 4, gl.DYNAMIC_DRAW);
  const faceTriangles = buffer(new Uint16Array(shape.triangles), gl.ELEMENT_ARRAY_BUFFER);
  const faceParts: Parameters<typeof reader>[3] = [["a", 3, gl.FLOAT, false, 0], ["st", 2, gl.FLOAT, false, 12], ["k", 2, gl.FLOAT, false, 20]];
  const frontReader = reader(front, faceData, FRONT_STRIDE * 4, faceParts, faceTriangles);
  const patchReader = reader(patch, faceData, FRONT_STRIDE * 4, faceParts, faceTriangles);
  const fleckData = gl.createBuffer();
  const fleckReader = reader(fleck, fleckData, 24, [["a", 2, gl.FLOAT, false, 0], ["c", 4, gl.FLOAT, false, 8]]);
  const ball = ((): { reader: WebGLVertexArrayObject; count: number } => {
    const [rows, around] = [14, 24];
    const points: number[] = [];
    const triangles: number[] = [];
    for (let r = 0; r <= rows; r += 1) for (let c = 0; c <= around; c += 1) points.push(Math.sin((r / rows) * Math.PI) * Math.cos((c / around) * TAU), Math.cos((r / rows) * Math.PI), Math.sin((r / rows) * Math.PI) * Math.sin((c / around) * TAU));
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < around; c += 1) {
      const i = r * (around + 1) + c;
      triangles.push(i, i + 1, i + around + 1, i + 1, i + around + 2, i + around + 1);
    }
    return { reader: reader(skull, buffer(new Float32Array(points)), 12, [["ball", 3, gl.FLOAT, false, 0]], buffer(new Uint16Array(triangles), gl.ELEMENT_ARRAY_BUFFER)), count: triangles.length };
  })();
  let crownReader: WebGLVertexArrayObject | null = null;
  /** One thin strip drawn once for each strand. */
  const strands = (data: WebGLBuffer): WebGLVertexArrayObject => {
    const made = reader(hair, data, HAIR_STRIDE * 4, [["tuft", 3, gl.FLOAT, false, 0], ["root", 3, gl.FLOAT, false, 12], ["way", 3, gl.FLOAT, false, 24], ["look", 4, gl.FLOAT, false, 36], ["curl", 1, gl.FLOAT, false, 52]]);
    gl.bindVertexArray(made);
    for (const name of ["tuft", "root", "way", "look", "curl"]) gl.vertexAttribDivisor(hair.attributes.get(name) ?? 0, 1);
    gl.bindVertexArray(null);
    return made;
  };
  const faceHairData = gl.createBuffer();
  const faceHairReader = strands(faceHairData);
  let wigReader: WebGLVertexArrayObject | null = null;

  // ── Pictures ──
  const texture = (mips: boolean): WebGLTexture => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  };
  const upload = (made: WebGLTexture, source: TexImageSource, multiply: boolean): void => {
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, multiply);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  };
  const target = (size: number, count: 1 | 2): { textures: WebGLTexture[]; frame: WebGLFramebuffer } => {
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    const textures = Array.from({ length: count }, (_, i) => {
      const made = texture(true);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(size)) + 1, gl.RGBA8, size, size);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, made, 0);
      return made;
    });
    if (count === 2) {
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { textures, frame };
  };
  const straight = target(FRONT_SIZE, 2);
  const env = target(ENV_SIZE, 1);
  const frames = [texture(false), texture(false)] as const;
  let shown: 0 | 1 = 0;
  const art = new Map<string, WebGLTexture>();
  const ready = new Set<FunnyFilterId>();
  const preparing = new Map<FunnyFilterId, Promise<void>>();

  const prepare = (filter: FunnyFilterId): Promise<void> => {
    const under = preparing.get(filter);
    if (under) return under;
    const work = (async () => {
      const [images, bytes] = await Promise.all([
        Promise.all(PIECES[filter].map((name) => loadImage(`${files}/art/${name}.webp`))),
        filter === "crown" ? fetch(`${files}/art/crown.bin`).then((r) => r.arrayBuffer()) : null,
      ]);
      if (gone) return;
      images.forEach((image, i) => {
        const made = texture(false);
        upload(made, image, !OPAQUE.test(PIECES[filter][i]));
        art.set(PIECES[filter][i], made);
      });
      if (bytes) {
        const split = list.crown.vertices * 12;
        crownReader = reader(crown, buffer(new Uint8Array(bytes, 0, split)), 12, [["pos", 4, gl.SHORT, false, 0], ["nrm", 4, gl.BYTE, true, 8]], buffer(new Uint8Array(bytes, split), gl.ELEMENT_ARRAY_BUFFER));
      }
      if (filter === "genius") wigReader = strands(buffer(wildHair(WIG_HAIRS)));
      ready.add(filter);
    })();
    preparing.set(filter, work);
    // Let a failed download be tried again.
    work.catch(() => preparing.delete(filter));
    return work;
  };

  // ── Drawing ──
  let crop: readonly number[] = WHOLE;
  let mirror = 1;
  const toScreen = (): void => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const toTarget = (frame: WebGLFramebuffer, size: number): void => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, size, size);
  };
  const piece = (name: string): { box: readonly number[]; info: Piece; picture: WebGLTexture } => {
    const picture = art.get(name);
    if (!picture) throw new Error(`Not loaded: ${name}`);
    return { box: list[name].box ?? [0, 0, PICTURE_WIDTH, 1920], info: list[name], picture };
  };
  const sprite = (name: string, place: readonly number[], options: { box?: readonly number[]; angle?: number; strength?: number; glow?: number; part?: readonly number[]; stretch?: number } = {}): void => {
    const { box, picture } = piece(name);
    const { angle = 0, strength = 1, glow = 0, part = WHOLE, stretch = 1 } = options;
    const [x0, y0, x1, y1] = options.box ?? box;
    drawQuad(quad, { box: [x0 * stretch, y0, x1 * stretch, y1], place, turn: [Math.cos(angle), Math.sin(angle)], part, strength, glow }, { art: picture });
  };
  /** The scene behind everybody. A Post shows its middle. */
  const background = (scene: SceneId): number[] => {
    lookAround();
    const place = [0, -stageOf(scene, 1, pageHeight).up, 1];
    sprite(`${scene}-bg`, place);
    return place;
  };
  /** A body goes on down to the bottom of the picture: its last row is repeated. */
  const body = (name: string, { x, y, scale }: Seat): void => {
    const [x0, y0, x1, y1] = piece(name).box;
    const bottom = Math.max(y1, (pageHeight - y) / scale + 2);
    sprite(name, [x, y, scale], { box: [x0, y0, x1, bottom], part: [0, 0, 1, (bottom - y0) / (y1 - y0)] });
  };

  /** Where a face is brightest: forehead, nose, cheeks, chin, both sides of each iris, the upper teeth. */
  const SHINE = [10, 151, 9, 108, 337, 69, 299, 168, 6, 5, 4, 1, 50, 280, 205, 425, 117, 346, 101, 330, 36, 266, 199, 200, 0, 17];
  const lightSpots = (points: FacePoints): number[] => {
    const uv = (i: number, j = i, t = 0): number[] => {
      const [px, py] = [0, 1].map((e) => points[i * 3 + e] + (points[j * 3 + e] - points[i * 3 + e]) * t);
      return [(mirror > 0 ? px : PICTURE_WIDTH - px) / PICTURE_WIDTH, py / pageHeight];
    };
    const eyes = [[LEFT_IRIS, 33], [LEFT_IRIS, 133], [RIGHT_IRIS, 263], [RIGHT_IRIS, 362]].map(([iris, corner]) => uv(iris, corner, 0.6));
    return [...SHINE.map((i) => uv(i)), ...eyes, uv(13, 14, 0.2), uv(13, 14, 0.35)].flat();
  };
  /** A small copy of the picture on show, softened: it lights what is put on top, and says how dark the room is. */
  const lookAround = (): void => {
    toTarget(env.frame, ENV_SIZE);
    // Upside down in the target, so its top row is the picture's top.
    drawQuad(photo, { box: [0, pageHeight, PICTURE_WIDTH, 0], part: cropPart(), flipPage: mirror }, { art: frames[shown] });
    toScreen();
    gl.bindTexture(gl.TEXTURE_2D, env.textures[0]);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const straighten = (face: FrontFace, points: FacePoints): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, faceData);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, face.corners);
    toTarget(straight.frame, FRONT_SIZE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    bind(front, { crop, "spots[0]": lightSpots(points) }, { photo: frames[shown], env: env.textures[0] });
    gl.bindVertexArray(frontReader);
    gl.drawElements(gl.TRIANGLES, shape.triangles.length, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    toScreen();
    for (const made of straight.textures) {
      gl.bindTexture(gl.TEXTURE_2D, made);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  };

  interface HeadOptions {
    /** 1 Brainiac, 0 Nerd, -1 Empty Head. */
    kind: 1 | 0 | -1;
    face: FrontFace | null;
    roll: number;
    pulse?: number;
    /** The brain grows past its picture's edge. */
    spill?: number;
    /** Added to the live chin to match how the head was baked. */
    chinBelow?: number;
    cellPart?: { at: [number, number]; size: [number, number]; max: number; box: readonly number[] };
  }
  const head = (name: string, place: readonly number[], { kind, face, roll, pulse = 0, spill = 1, chinBelow = 0, cellPart }: HeadOptions): void => {
    const { info, box, picture } = piece(name);
    const cells = info.at ?? {};
    const max = (info.max ?? {}) as Record<string, number>;
    const [cw, ch] = cellPart ? cellPart.size : (info.cell ?? [1, 1]);
    const has = (cell: string): boolean => Boolean(cells[cell]);
    const eye = (i: number): [number, number] => (face ? face.point(i) : [0, 0]);
    const [a, b] = [eye(LEFT_IRIS), eye(RIGHT_IRIS)];
    /** Between the top and bottom edge of an eyebrow, once for each side. */
    const brow = (pairs: readonly number[]): number[] => [0, 2].flatMap((n) => [0, 1].map((e) => (eye(pairs[n])[e] + eye(pairs[n + 1])[e]) / 2));
    drawQuad(
      headProgram,
      {
        box: cellPart?.box ?? box,
        place,
        turn: [Math.cos(roll), Math.sin(roll)],
        cell: [cw, ch],
        px: info.px ?? [1, 1],
        atA: cellPart?.at ?? cells.A,
        atS: cells.S ?? [0, 0],
        atF: cells.F ?? [0, 0],
        atH: cells.H ?? [0, 0],
        atM: cellPart ? [cellPart.at[0] + cw, cellPart.at[1]] : cells.M,
        top: [cellPart?.max ?? max.A, has("S") ? max.S : 0, has("F") ? max.F : 0, has("H") ? max.H : 0],
        hasFace: face && has("F") ? 1 : 0,
        hasHair: has("H") ? 1 : 0,
        kind,
        lens: kind === 0 ? 1 : 0,
        chin: info.chin ?? 0,
        chinLive: Math.max(60, (face?.chin ?? 0) + chinBelow),
        browA: brow([63, 53, 293, 283]),
        browB: brow([105, 52, 334, 282]),
        browC: brow([66, 65, 296, 295]),
        pulse,
        spill,
        mirror,
        side: face?.pose.side ?? 0,
        eyes: mirror > 0 ? [...a, ...b] : [-b[0], b[1], -a[0], a[1]],
      },
      { art: picture, face: straight.textures[0], aux: straight.textures[1] },
    );
  };

  /** Nearest person to the front seat; the others keep their order from left to right. */
  const seated = (faces: FacePoints[], filter: SceneId): { face: FacePoints; seat: Seat }[] => {
    const near = [...faces].sort((a, b) => eyeSpan(b) - eyeSpan(a)).slice(0, MAX_FUNNY_FACES);
    const { seats } = stageOf(filter, near.length, pageHeight);
    const x = (face: FacePoints): number => mirror * headPose(face).origin[0];
    const [first, ...others] = near;
    const back = seats.slice(0, -1).map((seat, i) => ({ seat, i })).sort((a, b) => a.seat.x - b.seat.x);
    others.sort((a, b) => x(a) - x(b));
    const placed: { face: FacePoints; seat: Seat }[] = [];
    back.forEach(({ i }, n) => {
      placed[i] = { face: others[n], seat: seats[i] };
    });
    placed.push({ face: first, seat: seats[seats.length - 1] });
    return placed;
  };
  /** The head moves a little with the player, so it feels alive, and never far enough to leave its body. */
  const sway = (face: FrontFace, seat: Seat, alone: boolean): Seat => {
    if (!alone) return seat;
    const [x, y] = face.pose.origin;
    const keep = (v: number, most: number): number => most * Math.tanh(v / most);
    return { ...seat, x: seat.x + keep(mirror * (x - PICTURE_WIDTH / 2) * 0.12, 22), y: seat.y + keep((y - 800) * 0.06, 12) };
  };
  const tilt = (face: FrontFace): number => mirror * Math.max(-0.3, Math.min(0.3, face.pose.roll * 0.45));
  const straightened = (points: FacePoints, pulls: readonly Pull[], mouth = 1): FrontFace => {
    const face = frontFace(points, PICTURE_WIDTH, pageHeight, shape, pulls, mouth);
    straighten(face, points);
    return face;
  };

  const brainiac = (faces: FacePoints[], time: number): void => {
    const behind = background("brainiac");
    const pulse = Math.max(0, Math.sin(time * 2.6)) ** 2;
    if (faces.length === 1) {
      const step = Math.floor(time * 11) % 4;
      const [u, v] = [(step % 2) / 2, (step >> 1) / 2];
      sprite("brainiac-bolts", behind, { box: [0, 330, 1080, 930], part: [u, v, u + 0.5, v + 0.5], glow: 1, strength: 0.75 + 0.25 * Math.sin(time * 31) });
    }
    const placed = seated(faces, "brainiac");
    placed.forEach(({ face: points, seat }, n) => {
      // Eyebrows up and the brain swells. In a group whoever is nearest has the biggest brain.
      const swell = Math.max(2.2 * eyebrowsUp(points), n > 0 && n === placed.length - 1 ? 1.6 : 0);
      const face = straightened(points, []);
      const moved = sway(face, seat, faces.length === 1);
      const roll = tilt(face);
      const place = [moved.x, moved.y, seat.scale];
      sprite("brainiac-collar", [seat.x, seat.y, seat.scale]);
      head("brainiac-head", place, { kind: 1, face, roll, pulse: pulse + swell, spill: 1.15, chinBelow: 3 });
      sprite("brainiac-dome", place, { angle: roll });
      body("brainiac-coat", seat);
    });
  };

  // ── Braces: drawn small in 2D, only while the mouth is open ──
  const BRACKETS = 6;
  const BRACES = { x0: -80, y0: 25, x1: 80, y1: 150, unit: 4 };
  const bracesCanvas = document.createElement("canvas");
  bracesCanvas.width = (BRACES.x1 - BRACES.x0) * BRACES.unit;
  bracesCanvas.height = (BRACES.y1 - BRACES.y0) * BRACES.unit;
  const bracesTexture = texture(false);
  const UPPER_LIP = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308];
  const LOWER_LIP = [308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78];
  const braces = (face: FrontFace, place: readonly number[], roll: number): void => {
    if (face.mouthOpen < 4) return;
    const x = bracesCanvas.getContext("2d");
    if (!x) return;
    const pt = (i: number): [number, number] => {
      const [px, py] = face.point(i);
      return [(mirror * px - BRACES.x0) * BRACES.unit, (py - BRACES.y0) * BRACES.unit];
    };
    x.clearRect(0, 0, bracesCanvas.width, bracesCanvas.height);
    // The size of a bracket follows the mouth: wide smile, big metal; hardly open, only what fits.
    const wide = Math.hypot(face.point(291)[0] - face.point(61)[0], face.point(291)[1] - face.point(61)[1]);
    const size = Math.min(wide * 0.06, face.mouthOpen * 0.28);
    const L = (BRACES.unit * size) / 3.1;
    const line = (points: [number, number][]): void => {
      x.beginPath();
      points.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    };
    x.save();
    line([...UPPER_LIP, ...LOWER_LIP].map(pt));
    x.closePath();
    x.clip();
    const raw = UPPER_LIP.map((i, n): [number, number] => {
      const [a, b] = pt(i);
      return [a, b + (0.7 + Math.sin((Math.PI * n) / 10) * 1.6) * size * BRACES.unit];
    });
    const along: [number, number][] = [];
    for (let i = 0; i < raw.length - 1; i += 1) for (let j = 0; j < 6; j += 1) along.push([raw[i][0] + ((raw[i + 1][0] - raw[i][0]) * j) / 6, raw[i][1] + ((raw[i + 1][1] - raw[i][1]) * j) / 6]);
    along.push(raw[raw.length - 1]);
    for (let r = 0; r < 10; r += 1) for (let i = 1; i < along.length - 1; i += 1) for (const e of [0, 1] as const) along[i][e] = (along[i - 1][e] + 2 * along[i][e] + along[i + 1][e]) / 4;
    // Even steps along the teeth: the lip's own points crowd together at the corners.
    const reach = along.map(() => 0);
    for (let i = 1; i < along.length; i += 1) reach[i] = reach[i - 1] + Math.hypot(along[i][0] - along[i - 1][0], along[i][1] - along[i - 1][1]);
    const spot = (v: number): [number, number] => along[Math.max(0, reach.findIndex((far) => far >= Math.min(1, Math.max(0, v)) * reach[reach.length - 1]))];
    x.lineCap = "round";
    const wire = (width: number, colour: string, drop: number): void => {
      x.strokeStyle = colour;
      x.lineWidth = width * L;
      line(along.map(([a, b]) => [a, b + drop * L]));
      x.stroke();
    };
    wire(1.9, "rgba(40,20,14,.55)", 0.8);
    for (let i = 0; i < BRACKETS; i += 1) {
      const u = ((i + 0.5) / BRACKETS) * 2 - 1;
      const t = 0.5 + ((0.5 * Math.sin(u * 1.22)) / Math.sin(1.22)) * 0.86;
      const [q, q1, q2] = [spot(t), spot(t - 0.03), spot(t + 0.03)];
      const h = 3.1 * L * (1 - 0.3 * u * u);
      const w = h * (1.05 - 0.45 * u * u);
      x.save();
      x.translate(...q);
      x.rotate(Math.atan2(q2[1] - q1[1], q2[0] - q1[0]));
      x.fillStyle = "rgba(40,16,8,.45)";
      x.fillRect(-w - 0.4 * L, -h + 0.5 * L, 2 * w + 0.8 * L, 2 * h + 0.7 * L);
      const metal = x.createLinearGradient(-w, -h, w, h);
      [[0, "#ffffff"], [0.35, "#c3cbd2"], [0.62, "#6d757e"], [1, "#e4e9ed"]].forEach(([s, c]) => metal.addColorStop(Number(s), String(c)));
      x.fillStyle = metal;
      x.fillRect(-w, -h, 2 * w, 2 * h);
      x.lineWidth = 1.1 * L;
      x.strokeStyle = ["#00c2dc", "#ff2f8b"][i % 2];
      x.beginPath();
      x.ellipse(0, 0, w * 0.66, h * 0.66, 0, 0, TAU);
      x.stroke();
      x.fillStyle = "rgba(40,46,52,.75)";
      x.fillRect(-w, -0.7 * L, 2 * w, 1.4 * L);
      x.restore();
    }
    wire(1.35, "#59626b", 0);
    wire(0.95, "#c9d1d8", -0.05);
    wire(0.35, "#fff", -0.3);
    x.restore();
    upload(bracesTexture, bracesCanvas, true);
    drawQuad(quad, { box: [BRACES.x0, BRACES.y0, BRACES.x1, BRACES.y1], place, turn: [Math.cos(roll), Math.sin(roll)], strength: 1, glow: 0 }, { art: bracesTexture });
  };

  const nerd = (faces: FacePoints[], time: number): void => {
    background("nerd");
    const { info } = piece("nerd-propeller");
    const steps = info.steps ?? 12;
    for (const { face: points, seat } of seated(faces, "nerd")) {
      const face = straightened(points, RISE, BIG_MOUTH);
      const moved = sway(face, seat, faces.length === 1);
      const roll = tilt(face);
      const place = [moved.x, moved.y, seat.scale];
      body("nerd-shirt", seat);
      head("nerd-head", place, { kind: 0, face, roll });
      braces(face, place, roll);
      // Friends' propellers aren't in step.
      const step = Math.floor((time * 1.6 + points[0] * 0.01) * steps) % steps;
      head("nerd-propeller", place, { kind: 0, face: null, roll, cellPart: { at: [(step % 3) / 3, Math.floor(step / 3) / 4], size: [1 / 6, 1 / 4], max: (info.max as number[])[step], box: info.box ?? WHOLE } });
      head("nerd-bow", [seat.x, seat.y, seat.scale], { kind: 0, face: null, roll: 0 });
    }
  };

  const empty = (faces: FacePoints[], time: number): void => {
    const [, groundY] = background("empty");
    const across = ((time * 0.11 + 0.12) % 1) * (PICTURE_WIDTH + 360) - 180;
    sprite("empty-weed", [across, groundY + 985 - Math.abs(Math.sin(time * 2.4)) * 46, 1], { angle: across / 88 });
    const moth = (x: number, y: number, scale: number, angle: number, phase: number): void => sprite("empty-moth", [x, y, scale], { angle, stretch: 0.32 + 0.68 * Math.abs(Math.cos((time * 1.7 + phase) * Math.PI)) });
    const placed = seated(faces, "empty");
    placed.forEach(({ face: points, seat }, n) => {
      const face = straightened(points, VACANT);
      const moved = sway(face, seat, faces.length === 1);
      const roll = tilt(face);
      const place = [moved.x, moved.y, seat.scale];
      const s = seat.scale;
      const on = (x: number, y: number): [number, number] => [moved.x + (x * Math.cos(roll) - y * Math.sin(roll)) * s, moved.y + (x * Math.sin(roll) + y * Math.cos(roll)) * s];
      body("empty-shirt", seat);
      // The lid rocks on its hinge. Open your mouth and it flips back, and a moth gets out, on the side away from the sign.
      const open = mouthWide(face);
      const rock = 0.05 * Math.sin(time * 2.1) + 0.2 * open;
      const hinge = on(74, -103);
      const lid = roll + rock;
      const lidPlace = [hinge[0] - (74 * Math.cos(lid) + 103 * Math.sin(lid)) * s, hinge[1] - (74 * Math.sin(lid) - 103 * Math.cos(lid)) * s, s];
      head("empty-lid", lidPlace, { kind: -1, face, roll: lid });
      head("empty-head", place, { kind: -1, face, roll });
      sprite("empty-web", place, { angle: roll });
      const loop = time * 1.5;
      const flight = (time * 0.55 + n * 0.37) % 1;
      if (open > 0.05) moth(...on(34 + flight * 84 + Math.sin(flight * 9) * 8, -100 - flight * 125), (0.3 + 0.36 * flight) * s * open, Math.sin(flight * 9) * 0.4, 0.1);
      if (placed.length === 1) moth(...on(-140 + Math.cos(loop) * 9, -84 + Math.sin(loop) * 7), 0.6 * s, -0.5 + Math.sin(loop) * 0.16, 0);
      moth(...on(24 + Math.cos(loop + 2.5) * 7, -272 + Math.sin(loop + 2.5) * 6), 0.34 * s, 0.35 + Math.sin(loop + 2.5) * 0.16, 0.4);
      moth(...on(-96 + Math.cos(loop + 4.4) * 5, -272 + Math.sin(loop + 4.4) * 4), 0.24 * s, -0.25, 0.7);
      if (n === placed.length - 1) moth(seat.x + 118 * s + Math.cos(loop) * 26, seat.y + 92 * s + Math.sin(loop) * 18, 0.8 * s, 0.8 + Math.sin(loop) * 0.1, 0.25);
    });
  };

  const dunce = (faces: FacePoints[]): void => {
    const behind = background("dunce");
    const line = Math.min(BOARD_LINES - 1, Math.floor(luck * BOARD_LINES));
    const [, , wide, tall] = piece("dunce-lines").box;
    for (let i = 0; i < 9; i += 1) sprite("dunce-lines", [behind[0] + (i % 3) * 7, behind[1] + 300 + i * 94, 1], { box: [0, -tall / 2 - 16, wide, tall / 2 - 16], part: [0, line / BOARD_LINES, 1, (line + 1) / BOARD_LINES] });
    for (const { face: points, seat } of seated(faces, "dunce")) {
      const face = straightened(points, []);
      const place = [seat.x, seat.y, seat.scale];
      const { box, picture } = piece("dunce-body");
      drawQuad(toon, { box, place }, { art: picture, face: straight.textures[0] });
      // Eyes, not the 3D span: a turned head keeps its size.
      const { origin, scale, roll } = face.pose;
      const size = seat.scale / scale;
      bind(
        patch,
        { page: [PICTURE_WIDTH, pageHeight], flipPage: mirror, crop, "spots[0]": lightSpots(points), size: [PICTURE_WIDTH, pageHeight], eyesAt: [origin[0], origin[1]], place: [mirror > 0 ? seat.x : PICTURE_WIDTH - seat.x, seat.y, size], turn: [Math.cos(-roll), Math.sin(-roll)], oval: [0, 60 * (seat.scale / 2.02), 180 * (seat.scale / 2.02), 242 * (seat.scale / 2.02)] },
        { photo: frames[shown], env: env.textures[0] },
      );
      gl.bindVertexArray(patchReader);
      gl.drawElements(gl.TRIANGLES, shape.triangles.length, gl.UNSIGNED_SHORT, 0);
      sprite("dunce-hat", place);
    }
  };

  // ── Crown: a real 3D shape on the real photo ──
  const flecks = (time: number, faces: FacePoints[]): void => {
    const r = numbers(5);
    const data: number[] = [];
    const keepOut = [1e9, 1e9, -1e9, -1e9];
    for (const face of faces) for (let i = 0; i < face.length; i += 3) {
      const x = mirror > 0 ? face[i] : PICTURE_WIDTH - face[i];
      keepOut[0] = Math.min(keepOut[0], x - 30);
      keepOut[1] = Math.min(keepOut[1], face[i + 1] - 10);
      keepOut[2] = Math.max(keepOut[2], x + 30);
      keepOut[3] = Math.max(keepOut[3], face[i + 1] + 20);
    }
    for (let i = 0; i < 70; i += 1) {
      const [x0, s, speed, start, phase] = [r() * PICTURE_WIDTH, 0.4 + r() * 1.5, 1 + Math.floor(r() * 2), r(), r() * TAU];
      const t = time * 0.28;
      const y = ((start + t * speed * 0.5) % 1) * 1500 - 80;
      if (x0 > keepOut[0] && x0 < keepOut[2] && y > keepOut[1] && y < keepOut[3]) continue;
      const flip = Math.cos(phase + time * 5);
      const x = x0 + Math.sin(phase + time * 1.7) * 14;
      const angle = phase + Math.sin(phase + time * 1.7) * 0.6;
      const [w, h] = [7.5 * s, 12 * s * (0.25 + 0.75 * Math.abs(flip))];
      const [light, dark] = flip > 0 ? [[1, 0.95, 0.75], [0.79, 0.53, 0.07]] : [[0.71, 0.46, 0.07], [0.85, 0.6, 0.12]];
      const alpha = s > 1.55 ? 0.6 : 0.95;
      const corner = (a: number, b: number): number[] => {
        const [px, py] = [a * w, b * h];
        return [x + px * Math.cos(angle) - py * Math.sin(angle), y + px * Math.sin(angle) + py * Math.cos(angle), ...(a + b > 0 ? dark : light), alpha];
      };
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]]) data.push(...corner(a, b));
    }
    if (!data.length) return;
    bind(fleck, { page: [PICTURE_WIDTH, pageHeight], flipPage: 1 }, {});
    gl.bindBuffer(gl.ARRAY_BUFFER, fleckData);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.bindVertexArray(fleckReader);
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 6);
  };
  /** The player's own photo, for what sits on top of it. Whoever is nearest says how dark the room is. */
  const ownPhoto = (faces: FacePoints[]): void => {
    lookAround();
    const near = faces.reduce((a, b) => (eyeSpan(b) > eyeSpan(a) ? b : a));
    drawQuad(litPhoto, { box: [0, 0, PICTURE_WIDTH, pageHeight], part: cropPart(), flipPage: mirror, "spots[0]": lightSpots(near) }, { art: frames[shown], env: env.textures[0] });
  };
  const crowns = (faces: FacePoints[], time: number): void => {
    ownPhoto(faces);
    if (!crownReader) return;
    for (const points of [...faces].sort((a, b) => eyeSpan(a) - eyeSpan(b))) {
      const pose = headPose(points);
      const { x, y, z, origin, scale, middle } = pose;
      // Head space to camera space: x right, y down, z towards the camera.
      const toCam = [x[0], x[1], -x[2], y[0], y[1], -y[2], -z[0], -z[1], z[2]];
      const shared = { page: [PICTURE_WIDTH, pageHeight], flipPage: mirror, toCam, off: [-middle, 0, 45], org: [origin[0], origin[1], scale] };
      const chin = Math.max(60, frontChin(points, pose));
      const skulls = [[[0, (chin - 62) * 0.5 + 1, -18], [81, (chin + 62) * 0.5, 84]], [[0, -32, -36], [85, 90, 90]]];
      const drawSkulls = (shade: number): void => {
        for (const [mid, rad] of skulls) {
          bind(skull, { ...shared, mid, rad: rad.map((v) => v * (shade ? 1 : 0.985)), shade }, {});
          gl.bindVertexArray(ball.reader);
          gl.drawElements(gl.TRIANGLES, ball.count, gl.UNSIGNED_SHORT, 0);
        }
      };
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.colorMask(false, false, false, false);
      drawSkulls(0);
      gl.colorMask(true, true, true, true);
      // The crown's shadow, once, on the skull's front.
      bind(skull, { ...shared, mid: skulls[1][0], rad: skulls[1][1], shade: 1 }, {});
      gl.depthMask(false);
      gl.bindVertexArray(ball.reader);
      gl.drawElements(gl.TRIANGLES, ball.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      bind(crown, shared, { env: env.textures[0] });
      gl.bindVertexArray(crownReader);
      gl.drawElementsInstanced(gl.TRIANGLES, list.crown.indices, gl.UNSIGNED_SHORT, 0, 8);
      gl.disable(gl.DEPTH_TEST);
      for (const [hx, hy, hz, reach, phase] of [[-20, -84, 74, 84, 0], [-74, -150, 34, 80, 0.35], [74, -128, 40, 90, 0.7], [2, -128, 74, 70, 0.5]]) {
        const v = [hx + middle, hy, hz - 45];
        const sx = origin[0] + (toCam[0] * v[0] + toCam[3] * v[1] + toCam[6] * v[2]) * scale;
        const sy = origin[1] + (toCam[1] * v[0] + toCam[4] * v[1] + toCam[7] * v[2]) * scale;
        const a = Math.max(0, Math.sin((time * 0.45 + phase) * TAU)) ** 2;
        if (a > 0.03) sprite("star", [mirror > 0 ? sx : PICTURE_WIDTH - sx, sy, (reach * scale * 0.62 * (0.5 + 0.5 * a)) / 100], { strength: a, glow: 1 });
      }
    }
    flecks(time, faces);
  };

  // ── Mad Genius: wild white hair, moustache and eyebrows on the real photo, chalk sums behind ──
  /** How much of its length hair may have on each side, so it stays off the face of whoever stands there. */
  const spaceBeside = (points: FacePoints, everyone: FacePoints[]): [number, number] => {
    const own = headPose(points);
    const space: [number, number] = [1, 1];
    for (const other of everyone) {
      if (other === points) continue;
      const { origin, scale } = headPose(other);
      const [dx, dy] = [origin[0] - own.origin[0], origin[1] - own.origin[1]];
      // From this skull to the other person's cheek, in this head's units.
      const gap = (Math.hypot(dx, dy) - 62 * scale) / own.scale - 85;
      const side = dx < 0 ? 0 : 1;
      space[side] = Math.min(space[side], Math.max(0.3, gap / 75));
    }
    return space;
  };
  const strip = (reader_: WebGLVertexArrayObject | null, count: number): void => {
    gl.bindVertexArray(reader_);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (glsl.HAIR_STEPS + 1) * 2, count);
  };
  const chalk = (faces: FacePoints[], time: number): void => {
    const heads = faces.map((points) => {
      const { origin, scale } = headPose(points);
      return { x: mirror > 0 ? origin[0] : PICTURE_WIDTH - origin[0], y: origin[1] + 35 * scale, wide: 140 * scale, tall: 125 * scale };
    });
    // Our logo, which is higher on a Post.
    heads.push({ x: 949, y: pageHeight < 1920 ? 131 : 330, wide: 60, tall: 60 });
    for (const [x0, y0, cell, half, size, tilt] of CHALK) {
      const x = x0 + Math.sin(time * 0.5 + cell * 2) * 12;
      const y = y0 * (pageHeight / 1920) + Math.cos(time * 0.65 + cell) * 10;
      const clear = Math.min(...heads.map((head) => Math.max(Math.abs(x - head.x) - head.wide - half * size, Math.abs(y - head.y) - head.tall - 45 * size)));
      const strength = 0.92 * Math.min(1, Math.max(0, clear / 45));
      const [u, v] = [(cell % 2) / 2, Math.floor(cell / 2) / 5];
      if (strength > 0.02) sprite("genius-chalk", [x, y, size], { angle: tilt + Math.sin(time * 0.4 + cell) * 0.03, strength, part: [u, v, u + 0.5, v + 0.2] });
    }
  };
  const geniuses = (faces: FacePoints[], time: number): void => {
    ownPhoto(faces);
    chalk(faces, time);
    // The live picture is smaller, and so is everybody in a group: fewer, thicker strands look the same.
    const share = (canvas.width < 900 ? 0.6 : 1) * (faces.length > 1 ? 0.6 : 1);
    const lit = { env: env.textures[0] };
    for (const points of [...faces].sort((a, b) => eyeSpan(a) - eyeSpan(b))) {
      const pose = headPose(points);
      const { x, y, z, origin, scale, middle } = pose;
      const toCam = [x[0], x[1], -x[2], y[0], y[1], -y[2], -z[0], -z[1], z[2]];
      // Eyebrows up: his hair stands on end.
      const shared = { page: [PICTURE_WIDTH, pageHeight], flipPage: mirror, toCam, org: [origin[0], origin[1], scale], mid: SKULL_MIDDLE, rad: SKULL_SIZE, line: HAIRLINE, time, lift: eyebrowsUp(points) };
      const onHead = { ...shared, off: [-middle, 0, 45] };
      const chin = Math.max(60, frontChin(points, pose));
      const front = { mid: [0, (chin - 62) * 0.5 + 1, -18], rad: [80, (chin + 62) * 0.49, 82], shade: 0 };
      const ballOf = (program: Program, values: Uniforms): void => {
        bind(program, { ...onHead, ...values }, lit);
        gl.bindVertexArray(ball.reader);
        gl.drawElements(gl.TRIANGLES, ball.count, gl.UNSIGNED_SHORT, 0);
      };
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.colorMask(false, false, false, false);
      ballOf(skull, front);
      ballOf(skull, { rad: SKULL_SIZE.map((v) => v * 0.985), shade: 0 });
      gl.colorMask(true, true, true, true);
      gl.depthMask(false);
      ballOf(hairShade, {});
      gl.depthMask(true);
      ballOf(felt, {});
      bind(hair, { ...onHead, far: 1100, wig: 1, space: spaceBeside(points, faces), thick: 1 / Math.sqrt(share) }, lit);
      strip(wigReader, Math.round(WIG_HAIRS * share));
      // On the face itself: exactly where the tracker sees the lip and brows.
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, faceHairData);
      gl.bufferData(gl.ARRAY_BUFFER, faceHair(points, pose), gl.DYNAMIC_DRAW);
      bind(hair, { ...shared, off: [0, 0, 0], far: 1e5, wig: 0, space: [1, 1], thick: 1 }, lit);
      strip(faceHairReader, FACE_HAIRS);
      gl.disable(gl.DEPTH_TEST);
    }
  };
  const frontChin = (points: FacePoints, { origin, y, scale }: ReturnType<typeof headPose>): number => {
    const i = 152 * 3;
    return ((points[i] - origin[0]) * y[0] + (points[i + 1] - origin[1]) * y[1] + (points[i + 2] - origin[2]) * y[2]) / scale;
  };
  const cropPart = (): number[] => [crop[0], crop[1], crop[0] + crop[2], crop[1] + crop[3]];

  const paintOne = (filter: FunnyFilterId, faces: FacePoints[], time: number): void => {
    toScreen();
    if (filter === "brainiac") brainiac(faces, time);
    else if (filter === "nerd") nerd(faces, time);
    else if (filter === "empty") empty(faces, time);
    else if (filter === "dunce") dunce(faces);
    else if (filter === "genius") geniuses(faces, time);
    else crowns(faces, time);
  };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);

  return {
    prepare,
    keepFrame: (source, slot) => upload(frames[slot], source, false),
    showFrame: (slot) => {
      shown = slot;
    },
    paintOnto: (page, { filter, faces, width, height, crop: part, time, mirrored, pixels = page.canvas.width }) => {
      if (faces.length === 0 || !ready.has(filter)) return false;
      if (gl.isContextLost()) {
        // The browser says so itself, a moment later.
        sayLost();
        return false;
      }
      // As sharp as the picture it goes on: small for the live camera, full size for a photo.
      const [across, down] = [pixels, Math.round((pixels * height) / width)];
      if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
      crop = [part.x, part.y, part.width, part.height];
      mirror = mirrored ? -1 : 1;
      pageHeight = height;
      paintOne(filter, facesOn(filter, faces, width, height), time);
      page.drawImage(canvas, 0, 0, width, height);
      return true;
    },
    isLost: () => gl.isContextLost(),
    lost,
    dispose: () => {
      gone = true;
      // iPhones cap total canvas memory; a zero-sized canvas gives its share back at once.
      canvas.width = 0;
      bracesCanvas.width = 0;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
};
