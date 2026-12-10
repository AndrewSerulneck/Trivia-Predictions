"use client";

import { useEffect, type ReactNode } from "react";
import { useNativeBackHandler } from "@/components/navigation/nativeBackButton";
import { setScrollLock } from "@/lib/scrollLock";

/** A sheet over the screen: scrim, Escape, Android Back. Same shell as the Squares sheet. Mounted only while open. */
export const BottomSheet = ({
  id,
  title,
  onClose,
  children,
}: {
  /** Names the sheet's scroll lock and its heading. */
  id: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) => {
  useEffect(() => {
    setScrollLock(id, true, "modal");
    return () => setScrollLock(id, false);
  }, [id]);

  useNativeBackHandler("overlay", onClose);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[1200]" data-tp-scroll-lock="active">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] w-full max-w-md flex-col gap-3 rounded-t-3xl bg-slate-900 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-slate-50"
      >
        <h2 id={`${id}-title`} className="shrink-0 text-[22px] font-black">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
};
