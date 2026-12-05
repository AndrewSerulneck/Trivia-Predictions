import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isCrowdSurveyEnabled } from "@/lib/crowdSourced/flags";

// The public survey page (docs/crowd-sourced-plan.md §13; the page itself is S3). Shared by link, never listed by search
// engines, and not there at all while its switch is off.
export const metadata: Metadata = { robots: { index: false, follow: false } };

const AskLayout = ({ children }: { children: ReactNode }): ReactNode => {
  if (!isCrowdSurveyEnabled()) notFound();
  return children;
};

export default AskLayout;
