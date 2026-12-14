import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Catchphrase } from "@/components/catchphrase/Catchphrase";
import { CATCHPHRASE_TAGLINE } from "@/lib/catchphraseHowToPlay";
import { CATCHPHRASE_NAME, isCatchphraseEnabled } from "@/lib/catchphraseShared";

// Off, the "not found" page doesn't name the game either.
export const generateMetadata = (): Metadata =>
  isCatchphraseEnabled() ? { title: CATCHPHRASE_NAME, description: CATCHPHRASE_TAGLINE } : {};

export default async function CatchphrasePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  // Switch off = the page does not exist (plan D12).
  if (!isCatchphraseEnabled()) notFound();
  const { demo } = await searchParams;
  return <Catchphrase demo={process.env.NODE_ENV === "development" && demo !== undefined} />;
}
