"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { crowdSound } from "@/components/crowd-sourced/fx/sound";

/** Sound is off until a player taps this. */
export const SoundToggle = ({ className = "" }: { className?: string }) => {
  const on = useSyncExternalStore(crowdSound.subscribe, crowdSound.isOn, () => false);
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      aria-label="Sound"
      aria-pressed={on}
      onClick={crowdSound.toggle}
      className={`tp-player-hit-target tp-player-pressable flex h-11 w-11 shrink-0 items-center justify-center !border-0 !bg-transparent text-slate-300 ${className}`}
    >
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );
};
