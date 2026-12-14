import type { Metadata, Viewport } from "next";
import { FIRE_TV_APPSTORE_URL, FIRE_TV_APP_NAME } from "@/lib/tvApp";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://hightopchallenge.com";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
const INFO_CANONICAL_PATH = "/";

export const metadata: Metadata = {
  title: "Bar Trivia & Sports Games on Your TVs | Hightop Challenge",
  description:
    "Bar trivia and sports games on your TVs with Amazon Fire TV. Guests play on their phones at bars and restaurants.",
  alternates: {
    canonical: INFO_CANONICAL_PATH,
  },
  openGraph: {
    type: "website",
    url: INFO_CANONICAL_PATH,
    title: "Bar Trivia & Sports Games on Your TVs | Hightop Challenge",
    description:
      "Trivia and sports games on your bar's TVs with Amazon Fire TV. Guests play on their phones.",
    images: [
      {
        url: "/brand/share/hightop-link-preview-v1.png",
        width: 1200,
        height: 630,
        alt: "Hightop Challenge logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bar Trivia & Sports Games on Your TVs | Hightop Challenge",
    description:
      "Trivia and sports games on your bar's TVs with Amazon Fire TV. Guests play on their phones.",
    images: ["/brand/share/hightop-link-preview-v1.png"],
  },
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Hightop Challenge",
  url: SITE_URL,
  logo: `${SITE_URL}/brand/htc-logo.png`,
  sameAs: ["https://www.instagram.com/thehightopchallenge"],
  contactPoint: {
    "@type": "ContactPoint",
    email: "partnerships@hightopchallenge.com",
    contactType: "sales",
  },
};

const WEB_APPLICATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Hightop Challenge",
  url: SITE_URL,
  applicationCategory: "EntertainmentApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript and a modern mobile or desktop web browser.",
  offers: {
    "@type": "Offer",
    price: "100",
    priceCurrency: "USD",
  },
  audience: {
    "@type": "Audience",
    audienceType: "Bars, restaurants, and hospitality venues",
  },
  description:
    "Hightop Challenge is a mobile-first web application for venue-based guest engagement. It delivers geofenced live trivia, speed trivia, sports prop bingo, pick'em, fantasy sports, and venue-specific challenge campaigns that guests play from their phone browser.",
  featureList: [
    "Geofenced venue-scoped gameplay",
    "Live trivia and speed trivia",
    "Sports prop bingo with live stat resolution",
    "Pick'em and fantasy sports contests",
    "Venue leaderboards and challenge campaigns",
    "Guests play on their phones, no download required",
    "Venue TV display on Amazon Fire TV",
  ],
};

const FIRE_TV_APP_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: FIRE_TV_APP_NAME,
  applicationCategory: "EntertainmentApplication",
  operatingSystem: "Fire OS, Vega OS",
  url: FIRE_TV_APPSTORE_URL,
};

export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_JSON_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(WEB_APPLICATION_JSON_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FIRE_TV_APP_JSON_LD) }}
      />
      {children}
    </>
  );
}
