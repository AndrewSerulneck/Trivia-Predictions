import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CrowdSourced } from "@/components/crowd-sourced/CrowdSourced";
import { isCrowdSourcedReachable } from "@/lib/crowdSourced/flags";
import { cleanVenueId } from "@/lib/crowdSourced/joinReturn";

// Off, the "not found" page doesn't name the game either.
export const generateMetadata = (): Metadata =>
  isCrowdSourcedReachable() ? { title: "Crowd Sourced", description: "Two teams guess what most people said." } : {};

export default async function CrowdSourcedPage({ searchParams }: { searchParams: Promise<{ code?: string | string[]; v?: string | string[]; moments?: string }> }) {
  // Off = the page does not exist. In rehearsal it does, and the server answers only hidden venues.
  if (!isCrowdSourcedReachable()) notFound();
  const { code, v, moments } = await searchParams;
  const dev = process.env.NODE_ENV === "development" && moments !== undefined ? { devMoments: true } : {};
  return (
    <CrowdSourced
      initialCode={typeof code === "string" ? code.slice(0, 16) : null}
      // The bar a TV's QR names (CR1.1); used only to switch bars through the join flow.
      initialVenueId={cleanVenueId(typeof v === "string" ? v : null)}
      {...dev}
    />
  );
}
