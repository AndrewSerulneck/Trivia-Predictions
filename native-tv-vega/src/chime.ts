import { AudioPlayer } from "@amazon-devices/react-native-w3cmedia";
import { Image } from "react-native";
import chimeFile from "../assets/audio/htc_reveal_chime_v1.m4a";
import { stopTimer, type Timer } from "./timer";

// The logo reveal's chime. Best effort: not ready at its cue, or no sound on the device, is silence. It takes the audio
// focus, which would stop the silent keep-awake player (keepAwake.ts) for good, so it must be over well before that
// player's first start, 30 s after the app appears. The latest it can end is about 6 s (tests/tv-vega-app.test.ts).

/** About 1 s of sound, then the player goes: a media session left open counts as "in use" to Vega. */
const RELEASE_AFTER_MS = 2_000;

export type Chime = {
  /** Rings now, or never: a player not ready yet is freed as soon as it is. */
  ring: () => void;
  /** Silences it and frees the player. Safe to call twice. */
  release: () => void;
};

const warn = (error: unknown) => console.warn("[HightopTV] chime", error);

/** Gets a player ready, so the sound starts on its cue. */
export const prepareChime = (): Chime => {
  let player: AudioPlayer | null = null;
  let released = false;
  let timer: Timer;

  const free = (target: AudioPlayer) => {
    try {
      target.pause();
    } catch (error) {
      warn(error);
    }
    target.deinitialize().catch(warn);
  };

  const release = () => {
    released = true;
    stopTimer(timer);
    if (player) free(player);
    player = null;
  };

  const prepare = async () => {
    const created = new AudioPlayer();
    await created.initialize();
    if (released) {
      free(created);
      return;
    }
    created.autoplay = false;
    // The player wants a plain path; a file:// URL fails.
    created.src = Image.resolveAssetSource(chimeFile).uri.replace(/^file:\/\//, "");
    player = created;
  };
  prepare().catch(warn);

  return {
    ring: () => {
      if (!player) {
        release();
        return;
      }
      timer = setTimeout(release, RELEASE_AFTER_MS);
      Promise.resolve(player.play()).catch(warn);
    },
    release,
  };
};
