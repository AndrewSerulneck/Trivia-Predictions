// Writes assets/audio/silence.mp3: 5 minutes of silence (MPEG-2 Layer III, 8 kbps, 16 kHz, mono; 36-byte frames of
// 36 ms). Long, so the loop restarts the playback session rarely. No encoder needed: a silent frame is all zeros.
import { writeFileSync } from "node:fs";

const FRAME_BYTES = 36;
const FRAMES = Math.ceil(300_000 / 36);
const audio = Buffer.alloc(FRAME_BYTES * FRAMES);
for (let i = 0; i < FRAMES; i += 1) audio.set([0xff, 0xf3, 0x18, 0xc0], i * FRAME_BYTES);
writeFileSync(new URL("../assets/audio/silence.mp3", import.meta.url), audio);
