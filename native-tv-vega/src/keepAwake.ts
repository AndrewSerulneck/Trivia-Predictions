import { AudioPlayer } from "@amazon-devices/react-native-w3cmedia";
import { useEffect } from "react";
import { Image } from "react-native";
import silence from "../assets/audio/silence.mp3";
import { SILENT_AUDIO_KEEP_AWAKE } from "./config";

// Holds off the Vega screensaver while the app is on screen by looping 5 minutes of silence (scripts/make-silence.mjs).
// Vega has no keep-screen-on API; only a playing media session counts as "in use". An UNSUPPORTED workaround: Amazon
// staff say so (docs/fire-tv-app-plan_PHASE_13_HANDOFF.md §5). One switch turns it off: config.ts.

/**
 * Any other sound takes the audio focus and stops this player for good; the WebView even keeps the focus after its sound
 * ends. So every check that finds the time standing still starts a new player, which takes the focus back. The first one
 * starts a whole check after the app appears: long after the logo reveal's chime (chime.ts), which must never meet this
 * player, and early enough for a 5-minute screensaver.
 */
const CHECK_MS = 30_000;

const silenceUri = (): string =>
  // The player wants a plain path; a file:// URL fails.
  Image.resolveAssetSource(silence).uri.replace(/^file:\/\//, "");

const warn = (error: unknown) => console.warn("[HightopTV] keep-awake", error);

const release = (player: AudioPlayer): void => {
  try {
    player.pause();
  } catch (error) {
    warn(error);
  }
  player.deinitialize().catch(warn);
};

export const useKeepAwake = (active: boolean): void => {
  useEffect(() => {
    if (!SILENT_AUDIO_KEEP_AWAKE || !active) return;
    let run = 0;
    let player: AudioPlayer | null = null;
    let lastTime = -1;

    const stop = () => {
      run += 1;
      if (player) release(player);
      player = null;
      lastTime = -1;
    };

    const start = async () => {
      const mine = run;
      const created = new AudioPlayer();
      await created.initialize();
      // The app left the screen while the player was starting: no sound session may outlive it.
      if (mine !== run) {
        release(created);
        return;
      }
      player = created;
      created.loop = true;
      created.src = silenceUri();
      await created.play();
    };

    const timer = setInterval(() => {
      const time = player?.currentTime ?? lastTime;
      if (time !== lastTime) {
        lastTime = time;
        return;
      }
      stop();
      start().catch(warn);
    }, CHECK_MS);

    return () => {
      clearInterval(timer);
      stop();
    };
  }, [active]);
};
