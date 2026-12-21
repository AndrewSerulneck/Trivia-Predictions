// /info, the home page on the website (docs/info-page-redesign-plan.md). A server component: only the top bar's
// menu, the hero video, the scroll fade-in and the games catalog run in the browser. Andrew's wording is frozen
// (tests/info-wording-contract.test.ts); the words and data live in components/info/infoContent.ts.

import Image from "next/image";
import { Beer, CalendarClock, ChevronDown, MapPin, Megaphone, Smartphone, Trophy, type LucideIcon } from "lucide-react";
import { ContactForm } from "@/components/info/ContactForm";
import { GameCatalog } from "@/components/info/GameCatalog";
import { HeroVideo } from "@/components/info/HeroVideo";
import { InfoTopBar } from "@/components/info/InfoTopBar";
import { Reveal } from "@/components/info/Reveal";
import { GradientText, SectionHeading } from "@/components/info/SectionHeading";
import {
  FAQ,
  FEATURES,
  FOOTER_PLATFORM,
  HOW_IT_WORKS,
  PARTNER_TOOLS_COPY,
  PRICING_POINTS,
  SIGNUP_HREF,
  SPORTS_SHOWCASES,
  barGames,
  footerGames,
  type FeatureIcon,
} from "@/components/info/infoContent";
import { AppStoreDownloadSection } from "@/components/native/AppStorePromotion";
import { LEGAL_LINKS } from "@/lib/legalInfo";
import { FIRE_TV_APP_NAME, FIRE_TV_APPSTORE_URL } from "@/lib/tvApp";

// The one accent (D6): a cyan main button and an outline button.
const PRIMARY_BUTTON =
  "inline-flex w-full items-center justify-center rounded-full bg-cyan-400 px-8 py-4 text-lg font-black text-slate-950 shadow-lg shadow-cyan-400/20 transition-colors hover:bg-cyan-300 sm:w-auto";
const OUTLINE_BUTTON =
  "inline-flex w-full items-center justify-center rounded-full border border-white/30 px-8 py-4 text-lg font-black text-white transition-colors hover:border-white/60 hover:bg-white/10 sm:w-auto";
const CARD = "rounded-2xl border border-white/[0.08] bg-white/[0.03]";
const FEATURE_ICONS: Record<FeatureIcon, LucideIcon> = {
  "map-pin": MapPin,
  trophy: Trophy,
  beer: Beer,
  smartphone: Smartphone,
  "calendar-clock": CalendarClock,
  megaphone: Megaphone,
};
// One picture per partner tool, in the same 4:5 frame. The Prizes shot is a phone screen, so its top is shown.
const TOOL_PICTURES = [
  { src: "/info/prizes-setup.webp", alt: "A partner creating a prize", width: 750, height: 1484, crop: true },
  { src: "/info/share-to-social.webp", alt: "A Live Trivia night as a ready-to-post picture", width: 1080, height: 1350, crop: false },
] as const;
const SECTION = "scroll-mt-16 px-5 py-20 sm:py-24";

export default function InfoPage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-950 text-white">
      <InfoTopBar />

      <main>
        {/* 2 ── HERO */}
        <section className="relative flex min-h-[90svh] flex-col justify-center overflow-hidden pt-16 md:min-h-screen">
          <HeroVideo />
          <div className="relative mx-auto w-full max-w-4xl px-5 pb-28 pt-16 text-center">
            <p className="mb-6 inline-block rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-1.5 text-caption font-black uppercase tracking-widest text-cyan-300">
              Venue Entertainment Platform
            </p>
            <h1 className="mb-6 text-4xl font-black leading-tight tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
              Turn Slow Nights Into
              <br />
              <GradientText>Game Nights</GradientText>
            </h1>
            <p className="mx-auto mb-10 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl">
              Digital games that can only be accessed at your bar, played on your guests&apos; phones.
            </p>
            <div className="mx-auto flex max-w-sm flex-col items-stretch gap-4 sm:max-w-none sm:flex-row sm:justify-center">
              <a href={SIGNUP_HREF} className={PRIMARY_BUTTON}>
                Get Your Venue Started
              </a>
              <a href="#games" className={OUTLINE_BUTTON}>
                See the Games
              </a>
            </div>
          </div>

          <a
            href="#overview"
            className="absolute inset-x-0 bottom-8 mx-auto flex w-fit max-w-full flex-col items-center gap-2 px-5 text-center text-sm font-semibold text-slate-300 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
          >
            <span>Explore what you can do with Hightop Challenge</span>
            <svg aria-hidden="true" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 5v14M5 12l7 7 7-7" />
            </svg>
          </a>
        </section>

        {/* 3 ── INTRO */}
        <section id="overview" className={SECTION}>
          <Reveal>
            <SectionHeading
              centered
              eyebrow="Overview"
              title="What is Hightop Challenge?"
              subtitle="Hightop Challenge is a digital gaming and prizes platform designed to drive repeat visits and increase business at our partner venues."
            />
          </Reveal>
        </section>

        {/* 4 ── FIRE TV. Amazon badge rules: public/brand/stores/README.md (unchanged file, >= 40 px high,
            >= 12 px clear, links only to the app's own listing). */}
        <section id="fire-tv" className="scroll-mt-16 px-5 pb-20 sm:pb-24">
          <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
            <Reveal className="text-center md:text-left">
              <h2 className="mb-4 text-3xl font-black leading-tight sm:text-4xl">
                Now available on <GradientText>Amazon Fire TV!</GradientText>
              </h2>
              <p className="mb-8 text-lg leading-relaxed text-slate-400">
                Display games on your TVs using an Amazon Fire TV Stick!
              </p>
              <a href={FIRE_TV_APPSTORE_URL} target="_blank" rel="noopener noreferrer" className="inline-block p-3">
                <Image
                  src="/brand/stores/amazon-appstore.png"
                  alt={`Get ${FIRE_TV_APP_NAME} at the Amazon Appstore`}
                  width={572}
                  height={168}
                  className="h-14 w-auto"
                />
              </a>
            </Reveal>
            <Reveal className="rounded-2xl border border-white/15 bg-slate-800 p-2 shadow-2xl shadow-black/60">
              <Image
                src="/info/tv/tv-question.webp"
                alt="A Live Trivia question on a bar TV"
                width={1280}
                height={720}
                className="h-auto w-full rounded-lg"
              />
            </Reveal>
          </div>
        </section>

        {/* 5 ── GAMES: one catalog (D4). A new game is one entry in components/info/infoContent.ts. */}
        <section id="games" className={`${SECTION} bg-slate-900/40`}>
          <div className="mx-auto max-w-6xl">
            <GameCatalog
              groups={[
                {
                  id: "bar-games",
                  label: "Bar Trivia & Party Games",
                  subtitle: "Hosting a trivia night doesn't have to be hard or expensive. Hightop Challenge does all the work for you.",
                  games: barGames(),
                },
                {
                  id: "sports-games",
                  label: "Sports Prediction Games",
                  subtitle:
                    "Turn the sports you show on TV into a promotional tool for your bar. Guests compete for bragging rights and prizes — and they have to be at your venue to play.",
                  games: SPORTS_SHOWCASES,
                  moreComingSoon: true,
                },
              ]}
            />
          </div>
        </section>

        {/* 6 ── HOW IT WORKS */}
        <section id="how-it-works" className={SECTION}>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading eyebrow="How It Works" title="Up and running instantly." />
            </Reveal>
            <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {HOW_IT_WORKS.map((item) => (
                <li key={item.step}>
                  <Reveal className="flex gap-5 lg:flex-col lg:gap-4">
                    <span
                      aria-hidden
                      className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border border-cyan-400/30 bg-cyan-400/10 text-lg font-black text-cyan-400"
                    >
                      {item.step}
                    </span>
                    <div>
                      <h3 className="mb-1 text-xl font-black text-white">{item.title}</h3>
                      <p className="text-base leading-relaxed text-slate-400">{item.body}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 7 ── PARTNER TOOLS (D12) */}
        <section id="tools" className={SECTION}>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading eyebrow={PARTNER_TOOLS_COPY.eyebrow} title={PARTNER_TOOLS_COPY.heading} />
            </Reveal>
            <ul className="grid gap-5 md:grid-cols-2">
              {PARTNER_TOOLS_COPY.tools.map((tool, i) => {
                const picture = TOOL_PICTURES[i];
                return (
                  <li key={tool.name} className="h-full">
                    <Reveal className={`${CARD} flex h-full flex-col overflow-hidden`}>
                      <Image
                        src={picture.src}
                        alt={picture.alt}
                        width={picture.width}
                        height={picture.height}
                        sizes="(min-width: 768px) 560px, 100vw"
                        className={`aspect-[4/5] w-full ${picture.crop ? "object-cover object-top" : "object-cover"}`}
                      />
                      <div className="p-7">
                        <h3 className="mb-2 text-xl font-black text-white">{tool.name}</h3>
                        <p className="text-base leading-relaxed text-slate-400">{tool.description}</p>
                      </div>
                    </Reveal>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 8 ── WHY BARS LOVE IT */}
        <section id="features" className={`${SECTION} bg-slate-900/40`}>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading
                eyebrow="Why Bars Love Hightop Challenge"
                title={
                  <>
                    Designed to help <GradientText>grow your business.</GradientText>
                  </>
                }
              />
            </Reveal>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = FEATURE_ICONS[f.icon];
                return (
                <Reveal key={f.title} className={`${CARD} flex h-full flex-col gap-3 p-7`}>
                  <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-400">
                    <Icon className="h-6 w-6" strokeWidth={2} />
                  </span>
                  <h3 className="text-xl font-black text-white">{f.title}</h3>
                  <p className="text-base leading-relaxed text-slate-400">{f.body}</p>
                </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 9 ── PRICING */}
        <section id="pricing" className={SECTION}>
          <div className="mx-auto max-w-2xl">
            <Reveal>
              <SectionHeading centered eyebrow="Pricing" title="Simple, affordable pricing." subtitle="One plan. Everything included. No hidden fees." />
            </Reveal>
            <Reveal className="flex flex-col gap-8 rounded-3xl border border-cyan-400/30 bg-cyan-400/5 p-8 sm:p-10">
              <div className="text-center">
                <p className="mb-4 text-caption font-black uppercase tracking-widest text-cyan-400">Monthly License</p>
                <p className="mb-2 flex items-end justify-center gap-2">
                  <span className="text-6xl font-black text-white">$100</span>
                  <span className="mb-2 text-lg text-slate-400">/mo</span>
                </p>
                <p className="text-sm text-slate-400">That&apos;s just $25 per week.</p>
              </div>
              <ul className="flex flex-col gap-4 text-sm text-slate-300">
                {PRICING_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <span aria-hidden className="mt-0.5 flex-shrink-0 text-cyan-400">
                      ✓
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <a
                href={SIGNUP_HREF}
                className="rounded-xl bg-cyan-400 px-6 py-4 text-center text-base font-black text-slate-950 transition-colors hover:bg-cyan-300"
              >
                Sign Up
              </a>
              <p className="text-center text-caption text-slate-400">
                Prefer to talk first?{" "}
                <a href="#contact" className="font-semibold text-slate-300 hover:text-white">
                  Contact us
                </a>
                .
              </p>
            </Reveal>
          </div>
        </section>

        {/* 10 ── FAQ: an accordion, the first question open. No heading: that would be new wording. */}
        <section id="faq" aria-label="Questions" className={`${SECTION} bg-slate-900/40`}>
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {FAQ.map((item, i) => (
              <details key={item.question} open={i === 0} className={`${CARD} group`}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 p-5 text-lg font-black text-white marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 sm:p-6 sm:text-xl [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown aria-hidden className="h-5 w-5 flex-shrink-0 text-cyan-400 motion-safe:transition-transform group-open:rotate-180" />
                </summary>
                <p className="px-5 pb-6 text-base leading-relaxed text-slate-400 sm:px-6 sm:text-lg">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 11 ── FOR PLAYERS (#app) */}
        <AppStoreDownloadSection />

        {/* 12 ── CONTACT */}
        <section id="contact" className={SECTION}>
          <div className="mx-auto max-w-3xl">
            <Reveal>
              <SectionHeading
                eyebrow="Get in Touch"
                title="Interested in Hightop Challenge for your venue?"
                subtitle="Fill out the form below and we'll be in touch."
              />
            </Reveal>
            <Reveal className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-8 md:p-10">
              <ContactForm />
            </Reveal>
          </div>
        </section>
      </main>

      {/* 13 ── FOOTER */}
      <footer className="border-t border-white/[0.08] bg-slate-950 px-5 py-14">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 grid grid-cols-2 gap-10 md:grid-cols-4">
            <div className="col-span-2 md:col-span-1">
              <Image src="/brand/htc_logo_glow.svg" alt="Hightop Challenge" width={73} height={44} className="mb-4 h-11 w-auto" />
              <p className="mb-6 text-sm leading-relaxed text-slate-400">Venue-based social gaming for bars and restaurants.</p>
              <p className="mb-3 text-caption font-black uppercase tracking-widest text-slate-400">Follow us on social!</p>
              <div className="flex items-center gap-5">
                <a
                  href="https://www.instagram.com/thehightopchallenge"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hightop Challenge on Instagram"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" stroke="none" />
                  </svg>
                </a>
                <a
                  href="https://www.facebook.com/share/19Asg9bacc/?mibextid=wwXIfr"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hightop Challenge on Facebook"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>
              </div>
            </div>
            <FooterList title="Games" links={footerGames()} />
            <FooterList title="Platform" links={FOOTER_PLATFORM} />
            <div className="col-span-2 md:col-span-1">
              <h2 className="mb-4 text-caption font-black uppercase tracking-widest text-slate-400">Contact</h2>
              <ul className="flex flex-col gap-2 text-sm text-slate-400">
                <li>
                  <a href="#contact" className="transition-colors hover:text-white">
                    Contact Us
                  </a>
                </li>
                <li>
                  <a href="mailto:partnerships@hightopchallenge.com" className="break-all transition-colors hover:text-white">
                    partnerships@hightopchallenge.com
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-caption text-slate-400 sm:flex-row">
            <p>© {year} Hightop Challenge. All rights reserved.</p>
            <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              {LEGAL_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="text-slate-400 transition-colors hover:text-white">
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
          <p className="mt-6 text-center text-caption text-slate-400">
            Amazon, Fire TV and Amazon Appstore are trademarks of Amazon.com, Inc. or its affiliates.
          </p>
        </div>
      </footer>
    </div>
  );
}

const FooterList = ({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) => (
  <div>
    <h2 className="mb-4 text-caption font-black uppercase tracking-widest text-slate-400">{title}</h2>
    <ul className="flex flex-col gap-2 text-sm text-slate-400">
      {links.map(([label, href]) => (
        <li key={label}>
          <a href={href} className="transition-colors hover:text-white">
            {label}
          </a>
        </li>
      ))}
    </ul>
  </div>
);
