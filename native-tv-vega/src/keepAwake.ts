import { AudioPlayer } from "@amazon-devices/react-native-w3cmedia";
import { useEffect } from "react";
import { Image } from "react-native";
import silence from "../assets/audio/silence.mp3";
import { SILENT_AUDIO_KEEP_AWAKE } from "./config";

// Holds off the Vega screensaver while the app is on screen by looping 5 minutes of silence (scripts/make-silence.mjs).
// Vega has no keep-screen-on API; only a playing media session counts as "in use". An UNSUPPORTED workaround: Amazon
// staff say so (docs/fire-tv-app-plan_PHASE_13_HANDOFF.md §5). One switch turns it off: config.ts.

/** The player starts late so it never competes with the first page load. */
const START_DELAY_MS = 5_000;

const silenceUri = (): string =>
  // The player wants a plain path; a file:// URL fails.
  Image.resolveAssetSource(silence).uri.replace(/^file:\/\//, "");

const warn = (error: unknown) => console.warn("[HightopTV] keep-awake", error);

export const useKeepAwake = (active: boolean): void => {
  useEffect(() => {
    if (!SILENT_AUDIO_KEEP_AWAKE || !active) return;
    let released = false;
    let player: AudioPlayer | null = null;

    const release = (target: AudioPlayer) => {
      target.pause();
      target.deinitialize().catch(warn);
    };

    const start = async () => {
      const created = new AudioPlayer();
      await created.initialize();
      // The app left the screen while the player was starting: no sound session may outlive it.
      if (released) {
        release(created);
        return;
      }
      player = created;
      created.loop = true;
      created.src = silenceUri();
      await created.play();
    };

    const timer = setTimeout(() => {
      start().catch(warn);
    }, START_DELAY_MS);

    return () => {
      released = true;
      clearTimeout(timer);
      if (player) release(player);
    };
  }, [active]);
};
