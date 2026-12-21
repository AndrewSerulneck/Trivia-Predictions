import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Snatchphrase } from "@/components/snatchphrase/Snatchphrase";
import { SNATCHPHRASE_TAGLINE } from "@/lib/snatchphraseHowToPlay";
import { SNATCHPHRASE_NAME, isSnatchphraseEnabled } from "@/lib/snatchphraseShared";

// Off, the "not found" page doesn't name the game either.
export const generateMetadata = (): Metadata =>
  isSnatchphraseEnabled() ? { title: SNATCHPHRASE_NAME, description: SNATCHPHRASE_TAGLINE } : {};

export default async function SnatchphrasePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  // Switch off = the page does not exist (plan D12).
  if (!isSnatchphraseEnabled()) notFound();
  const { demo } = await searchParams;
  return <Snatchphrase demo={process.env.NODE_ENV === "development" && demo !== undefined} />;
}
