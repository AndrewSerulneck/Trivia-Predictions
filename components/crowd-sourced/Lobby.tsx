"use client";

import type { ReactNode } from "react";
import { LayoutGroup } from "framer-motion";
import { Screen } from "@/components/crowd-sourced/Screen";
import { TeamColumn } from "@/components/crowd-sourced/TeamColumn";
import type { LobbySide } from "@/lib/crowdSourced/lobby";
import type { TeamId } from "@/lib/crowdSourced/types";

/** The two sides, before and after sitting down. */
export const Lobby = ({
  title,
  sides,
  busy,
  onBack,
  onTapSide,
  header,
  footer,
  onRename,
  onReport,
}: {
  title: string;
  sides: LobbySide[];
  busy: boolean;
  onBack: () => void;
  onTapSide: (team: TeamId) => void;
  /** The join code, once there is one. */
  header?: ReactNode;
  footer?: ReactNode;
  /** Set when this player can change their side's name. */
  onRename?: () => void;
  /** Set when there is somebody to report. */
  onReport?: () => void;
}) => (
  <Screen onBack={onBack} onReport={onReport}>
    {header}
    <h1 aria-live="polite" className="shrink-0 text-[22px] font-black leading-tight min-[380px]:text-[28px]">
      {title}
    </h1>
    <LayoutGroup>
      <div className="grid flex-1 grid-cols-2 gap-2.5">
        {sides.map((side) => (
          <TeamColumn key={side.team} side={side} busy={busy} onTap={() => onTapSide(side.team)} onRename={side.cta === "Your team" ? onRename : undefined} />
        ))}
      </div>
    </LayoutGroup>
    {footer}
  </Screen>
);
