"use client";

import type { ReactNode } from "react";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";

/** Longer than this, a category needs smaller letters. It is never cut: it goes on two lines. */
const LONG_TITLE = 18;

/** The same on every Live Trivia screen: Back, the category (or what the screen is), and one thing at the right. */
export const TopBar = ({ title, right, onExit, disabled }: { title: string; right?: ReactNode; onExit: () => void; disabled: boolean }) => (
  <header className="mx-auto flex min-h-[56px] w-full max-w-md shrink-0 items-center gap-[8px] pl-[8px] pr-[16px]">
    <ExitBackButton onExit={onExit} disabled={disabled} label="Back to venue" />
    <h1 className={`min-w-0 flex-1 font-black leading-[1.1] text-cyan-300 ${title.length > LONG_TITLE ? "text-[18px]" : "text-[22px]"}`}>{title}</h1>
    {right}
  </header>
);
