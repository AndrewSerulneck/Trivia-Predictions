"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { ContactForm } from "@/components/info/ContactForm";
import { GameShowcaseBlock, type GameShowcase } from "@/components/info/AnnotatedScreenshot";
import { isCrowdSourcedEnabled } from "@/lib/crowdSourced/flags";
import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";
import { gameHref } from "@/lib/domainSplit";
import { LEGAL_LINKS } from "@/lib/legalInfo";
import { signupEntryPath } from "@/lib/selfServeSignup";
import { FIRE_TV_APP_NAME, FIRE_TV_APPSTORE_URL } from "@/lib/tvApp";
import { AppStoreDownloadSection } from "@/components/native/AppStorePromotion";

// Game CTAs point at the player game, which moves to `play.` under the domain
// split — gameHref stays relative while the split is off. The apex is marketing,
// so it hosts this page and the Partner Login (/owner/login) directly.
const PLAY_HREF = gameHref("/");
const JOIN_HREF = gameHref("/join");

// Partner sign-up. `/owner/*` stays on the apex through the domain split, so this
// is always relative. Resolves to the self-serve wizard when
// NEXT_PUBLIC_SELF_SERVE_SIGNUP_ENABLED is on, else the legacy venue-lookup page
// (which redirects to the wizard anyway once the flag flips).
const SIGNUP_HREF = signupEntryPath();

// Only while the game is on (docs/crowd-sourced-plan.md Phase 11).
const CROWD_SOURCED_SHOWCASE: GameShowcase = {
  name: "Crowd Sourced",
  description:
    "We ask a crowd of people a question. Two teams at your bar guess what most of them said. Guests start a game themselves, any time, with no host and no schedule.",
  shots: [
    {
      src: "/info/crowd-sourced-v2.webp",
      alt: "A Crowd Sourced practice question, with the crowd that gave the right answer on the stage",
      width: 750,
      height: 1484,
      callouts: [
        { x: 74, y: 41, label: "Survey questions", description: "Every question is asked of real people. Guests guess what most of them said." },
        { x: 50, y: 48, label: "The crowd is the score", description: "The more people who gave an answer, the more it's worth." },
        { x: 50, y: 70, label: "Cards teach the rules", description: `New players see how it works, then pick a team of up to ${CROWD_SOURCED_RULES.teamMax}.` },
      ],
    },
  ],
};

const TRIVIA_SHOWCASES: GameShowcase[] = [
  {
    name: "Live Trivia",
    description:
      "A trivia night that runs itself. Every guest competes together in real time — the shared energy drives rounds of drinks, keeps people seated longer, and builds the kind of weekly ritual that fills seats on your slowest nights.",
    shots: [
      {
        src: "/info/live-trivia-question.png",
        alt: "Live Trivia question screen",
        width: 750,
        height: 1484,
        callouts: [
          { x: 50, y: 25, label: "Massive question database", description: "You get access to our huge library of trivia questions across dozens of categories — fresh rounds every time." },
          { x: 22, y: 31, label: "Timed rounds", description: "Every question is a race against the clock, so the energy is always high." },
          { x: 50, y: 40, label: "Everyone answers at once", description: "Every guest at the bar answers in real time from their own phone — no pen and paper." },
        ],
      },
      {
        src: "/info/live-trivia-leaderboard.png",
        alt: "Live Trivia intermission and leaderboard",
        width: 750,
        height: 1484,
        callouts: [
          { x: 80, y: 13, label: "Built-in intermissions", description: "Scheduled breaks between rounds are the perfect window for guests to flag down a bartender for another round." },
          { x: 50, y: 42, label: "Venue-only leaderboard", description: "Standings update live and rank the players in your bar." },
          { x: 86, y: 30, label: "Guests can join anytime", description: "Each round is a new opportunity for new users to join the game. Latecomers are always welcome!" },
        ],
      },
    ],
  },
  {
    name: "Speed Trivia",
    description:
      "Solo multiple-choice trivia your guests can pick up any time they walk in. It's a built-in reason to stay one more drink — and a steady engagement layer that works even when there's no event on the calendar.",
    shots: [
      {
        src: "/info/speed-trivia.png",
        alt: "Speed Trivia multiple-choice question",
        width: 750,
        height: 1484,
        callouts: [
          { x: 27, y: 32, label: "Tap-to-answer multiple choice", description: "Simple A/B/C/D format anyone can start the moment they sit down — no host or event required." },
          { x: 17, y: 19, label: "Beat the clock", description: "A per-question countdown rewards quick thinking and pulls players back to beat their best." },
          { x: 27, y: 47, label: "Instant scoring & accuracy", description: "Immediate feedback after every answer keeps the streak — and the engagement — going." },
        ],
      },
    ],
  },
  {
    name: "Category Blitz",
    description:
      "A fast-paced word game that gets the whole bar involved. One letter, six categories, one minute — guests race to name something in every category that starts with that letter, and only unique answers score points.",
    shots: [
      {
        src: "/info/category-blitz.png",
        alt: "Category Blitz round in progress",
        width: 750,
        height: 1484,
        callouts: [
          { x: 20, y: 6, label: "A new letter every round", description: "Each round there is a new letter and the goal is to fill all 6 categories with a word that starts with that letter. " },
          { x: 82, y: 6, label: "Race the clock", description: "A countdown timer keeps every round high-energy — and rewards the users that think the fastest." },
          { x: 50, y: 30, label: "Users join anytime", description: "This game runs constantly on loop — meaning guests can join anytime." },
        ],
      },
    ],
  },
  ...(isCrowdSourcedEnabled() ? [CROWD_SOURCED_SHOWCASE] : []),
];

const SPORTS_SHOWCASES: GameShowcase[] = [
  {
    name: "Prop Bingo",
    description:
      "Every game already on your TVs becomes a promotional tool. Unique digital bingo cards are created for each player and resolve live against real NFL, NBA, WNBA, and MLB stats — giving them a personal stake in every play, every quarter, every inning. The game on screen sells the next round.",
    shots: [
      {
        src: "/info/bingo-vertical.png",
        alt: "Prop Bingo card during a live NBA game",
        width: 395,
        height: 826,
        callouts: [
          { x: 19, y: 27, label: "Auto-resolves against live stats", description: "Squares light up automatically as real game stats come in — no host, no manual tracking." },
          { x: 50, y: 34, label: "Every card is unique", description: "No two guests get the same board, so everyone is chasing a different bingo all night." },
          { x: 50, y: 54, label: "Real-time near-miss tension", description: "Live alerts like “1 away” keep eyes glued to the TV for the next stat to drop." },
        ],
      },
      {
        src: "/info/bingo-horizontal.png",
        alt: "Prop Bingo landscape view",
        width: 856,
        height: 402,
        wide: true,
        heading: "Turn your phone for the full board",
        blurb:
          "Rotate to landscape and Prop Bingo opens up into a big-screen view — the entire card, your path to bingo, and the live venue leaderboard, all in one glance.",
        callouts: [
          { x: 27, y: 52, label: "Every square at once", description: "All 25 prop squares stay on screen with no scrolling, so guests never miss a hit." },
          { x: 62, y: 38, label: "Track your path to bingo", description: "A live tracker shows how many squares you need and which line is closest." },
          { x: 80, y: 62, label: "Venue leaderboard", description: "See how you rank against everyone else in the bar, updated play by play." },
        ],
      },
    ],
  },
  {
    name: "Pick'Em",
    description:
      "A pick 'em league that all of your guests can join. The goal is simple: Look at the day's matchups and pick more winners than everyone else. Just one idea: Offer a discount to the user who can predict the most winners each week of the NFL season, then watch passive viewers turn into active competitors with a reason to come back week after week.",
    shots: [
      {
        src: "/info/pick-em.png",
        alt: "Pick'Em matchup selection screen",
        width: 750,
        height: 1484,
        callouts: [
          { x: 30, y: 42, label: "Pick the day's winners", description: "Guests check a team to lock a pick — fast, simple, and tied to the games on your screens." },
          { x: 72, y: 17, label: "Daily pick allowance", description: "A set number of daily picks keeps guests coming back day after day to use them up." },
          { x: 50, y: 29, label: "Every league you show", description: "NFL, NBA, MLB, soccer and more — run house challenges around whatever's on TV." },
        ],
      },
    ],
  },
  {
    name: "Fantasy Sports",
    description:
      "Guests choose a daily fantasy roster tied to the games you're already showing. When your patrons have skin in the game, they're not just watching — they're invested. Stack that with bar-run prizes and you've turned even low stakes NBA games into a reason for guests to stay longer and earn points and prizes.",
    shots: [
      {
        src: "/info/fantasy.png",
        alt: "Fantasy Sports roster and scoring screen",
        width: 339,
        height: 711,
        callouts: [
          { x: 50, y: 30, label: "Draft a daily roster", description: "Guests pick a lineup from the games on TV that day and earn points based on how their roster performs." },
          { x: 50, y: 45, label: "Live play by play updates", description: "Users' scores are updated in real time — and users only earn points while they're at your bar." },
          { x: 74, y: 57, label: "Bar-run prizes", description: "Tie a real prize or discount to whoever drafts the best roster that day and encourage guests to stay until the end of every game to win." },
        ],
      },
    ],
  },
];

const FEATURES = [
  { icon: "📍", title: "Geofenced to your address", body: "Games only work in your bar! Players compete with the people around them." },
  { icon: "🎯", title: "Use prizes to boost sales", body: "Offer up discounts to guests who score the most trivia points or make the best sports bracket to encourage repeat visits." },
  { icon: "🍺", title: "Longer stays, higher tabs", body: "Games keep guests engaged longer, encouraging additional food and beverage purchases with every round." },
  { icon: "📱", title: "No hardware required", body: "Players use their own phones. No devices to buy or downloads required." },
  { icon: "📅", title: "Schedule around your business", body: "Schedule group games (like pub trivia) whenever you need a boost. Target slow periods and turn them into your busiest nights." },
  { icon: "💰", title: "Advertise with us!", body: "Subscribe and broadcast your ads to our growing network of partner venues." },
 
];

const HOW_IT_WORKS = [
  { step: "1", title: "Guests scan the QR code", body: "Post your venue's QR code anywhere — at the bar, on tables, on a screen. No app download needed." },
  { step: "2", title: "They play on their own phones", body: "Players join instantly from their browser. Live Trivia, Sports Bingo, Pick'Em — everything runs on whatever phone is already in their pocket." },
  { step: "3", title: "They compete with each other", body: "Real-time leaderboards show who's winning. The competition is between the people actually sitting in your bar." },
  { step: "4", title: "Prizes keep them coming back", body: "Offer discounts, free rounds, or custom prizes. Winners have a reason to return — and bring friends next time." },
];

const SEMANTIC_QA = [
    {
    question: "Why should I sign up?",
    answer:
      "There's lots of online games out there. We're more than that. We're a digital prizes and advertising platform built to increase dwell time and repeat visits.",
  },
  {
    question: "How does it work?",
    answer:
      "Gameplay is geofenced to locations you designate — it only works when users are physically at your establishment. Guests join from their phones by scanning a QR code.",
  },
      {
    question: "What games are there?",
    answer:
      "Everything from classic bar trivia to live sports competitions like pick 'em leagues, fantasy sports, sports brackets, and much more. See below for a partial slate of products we offer.",
  },
  {
    question: "Is it complicated?",
    answer:
      "Not at all. The platform is designed to be simple for both venue operators and guests. Once you subscribe, you're up and running instantly. You can schedule automated group games and offer prizes all from your phone.",
  },
];

type CollapsibleSectionProps = {
  id?: string;
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
};

function CollapsibleSection({ id, eyebrow, title, subtitle, defaultOpen = false, className = "", children }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = `${id ?? eyebrow.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-panel`;

  // The page-level scroll observer only reveals [data-reveal] elements present at
  // mount. Content toggled into the DOM here (e.g. re-opening a section) is never
  // observed, so reveal it directly whenever this panel opens.
  useEffect(() => {
    if (!open) return;
    panelRef.current
      ?.querySelectorAll<HTMLElement>("[data-reveal]")
      .forEach((el) => el.classList.add("htm-visible"));
  }, [open]);

  return (
    <section id={id} className={`py-6 px-5 ${className}`}>
      <div className="mx-auto max-w-6xl rounded-2xl border border-white/8 bg-white/3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="group flex w-full flex-col items-start gap-5 px-6 py-6 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-8 sm:py-7"
        >
          <span>
            <span className="mb-2 block text-xs font-black uppercase tracking-widest text-cyan-400">{eyebrow}</span>
            <span className="block text-2xl sm:text-3xl font-black leading-snug text-white">{title}</span>
            {subtitle ? <span className="mt-2 block text-base sm:text-lg text-slate-400 leading-relaxed">{subtitle}</span> : null}
          </span>
          <span className="flex flex-shrink-0 items-center gap-3 rounded-full border border-cyan-400/40 bg-cyan-400/10 py-2 pl-4 pr-2 text-cyan-300 transition-colors group-hover:bg-cyan-400/20">
            <span className="text-sm font-black uppercase tracking-wide">
              {open ? "Show less" : "Show more"}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
              {open ? (
                // minus = collapse
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <path d="M5 12h14" />
                </svg>
              ) : (
                // plus = expand
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              )}
            </span>
          </span>
        </button>
        {open && (
          <div ref={panelRef} id={panelId} className="border-t border-white/8 px-6 pb-10 pt-10 sm:px-8 sm:pt-12">
            {children}
          </div>
        )}
      </div>
    </section>
  );
}

export default function InfoPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");

    if (prefersReduced) {
      els.forEach((el) => el.classList.add("htm-visible"));
      return;
    }

    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("htm-visible");
            observerRef.current?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    els.forEach((el) => observerRef.current?.observe(el));

    return () => observerRef.current?.disconnect();
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});

    const onInteraction = () => {
      v.muted = true;
      v.play().catch(() => {});
      document.removeEventListener("touchstart", onInteraction);
      document.removeEventListener("click", onInteraction);
    };
    document.addEventListener("touchstart", onInteraction, { passive: true });
    document.addEventListener("click", onInteraction, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onInteraction);
      document.removeEventListener("click", onInteraction);
    };
  }, []);

  return (
    <>
      <style>{`
        .htm-reveal {
          opacity: 0;
          transform: translateY(28px);
          transition: opacity 0.6s ease, transform 0.6s ease;
        }
        .htm-reveal.htm-visible {
          opacity: 1;
          transform: translateY(0);
        }
        .htm-grad {
          background: linear-gradient(135deg, #22d3ee, #818cf8);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .htm-btn-glow {
          box-shadow: 0 0 0 0 rgba(34, 211, 238, 0.4);
          transition: box-shadow 0.3s ease, transform 0.15s ease;
        }
        .htm-btn-glow:hover {
          box-shadow: 0 0 24px 4px rgba(34, 211, 238, 0.3);
          transform: translateY(-1px);
        }
        .htm-card-hover {
          transition: border-color 0.2s ease, transform 0.2s ease;
        }
        .htm-card-hover:hover {
          border-color: rgba(34, 211, 238, 0.4);
          transform: translateY(-3px);
        }
        .htm-nav-blur {
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }
        video::-webkit-media-controls,
        video::-webkit-media-controls-start-playback-button,
        video::-webkit-media-controls-play-button {
          display: none !important;
          -webkit-appearance: none;
        }
      `}</style>

      <div className="min-h-screen bg-slate-950 text-white overflow-x-hidden">

        {/* ── NAV ── */}
        <header className="htm-nav-blur fixed top-0 left-0 right-0 z-50 border-b border-white/8 bg-slate-950/80">
          <div className="mx-auto max-w-6xl px-5 h-16 flex items-center justify-between gap-4">
            <Link href="/info" className="flex-shrink-0">
              <Image src="/brand/htc_logo_glow.svg" alt="Hightop Challenge" width={80} height={48} priority className="h-12 w-auto" />
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
              <a href="#games" className="hover:text-white transition-colors">Games</a>
              <a href="#sports-games" className="hover:text-white transition-colors">Sports</a>
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
              <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
              <a href="#contact" className="hover:text-white transition-colors">Contact</a>
            </nav>
            <div className="hidden md:flex items-center gap-3 border-l border-white/10 pl-4">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Follow us</span>
              <a
                href="https://www.instagram.com/thehightopchallenge"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="text-slate-400 hover:text-white transition-colors"
              >
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href="https://www.facebook.com/share/19Asg9bacc/?mibextid=wwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="text-slate-400 hover:text-white transition-colors"
              >
                <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
            </div>
            <div className="hidden md:flex items-center gap-3">
              <a
                href="/owner/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-4 py-2 text-sm font-bold text-white hover:border-white/50 hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <LogIn aria-hidden className="h-4 w-4" />
                Partner Login
              </a>
              <a
                href={SIGNUP_HREF}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2 text-sm font-black text-slate-950 htm-btn-glow whitespace-nowrap"
              >
                Sign Up
              </a>
            </div>
            <a
              href="/owner/login"
              className="md:hidden ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/30 px-3 text-footnote font-bold text-white whitespace-nowrap hover:bg-white/10 transition-colors"
            >
              <LogIn aria-hidden className="h-4 w-4" />
              Partner Login
            </a>
            <button
              className="md:hidden flex flex-col gap-[5px] p-2"
              aria-label="Toggle menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <span className={`block h-0.5 w-5 bg-white transition-transform ${mobileMenuOpen ? "translate-y-[7px] rotate-45" : ""}`} />
              <span className={`block h-0.5 w-5 bg-white transition-opacity ${mobileMenuOpen ? "opacity-0" : ""}`} />
              <span className={`block h-0.5 w-5 bg-white transition-transform ${mobileMenuOpen ? "-translate-y-[7px] -rotate-45" : ""}`} />
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-t border-white/8 bg-slate-950 px-5 py-6 flex flex-col gap-5 text-base font-medium">
              <a href="#games" onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">Games</a>
              <a href="#sports-games" onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">Sports</a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">How It Works</a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">Pricing</a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">Contact</a>
              <Link href={PLAY_HREF} onClick={() => setMobileMenuOpen(false)} className="text-slate-300 hover:text-white">
                Play now
              </Link>
              <a
                href="/owner/login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-300 hover:text-white"
              >
                Partner Login
              </a>
              <a
                href={SIGNUP_HREF}
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex justify-center rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black text-slate-950"
              >
                Get Your Venue Started
              </a>
            </div>
          )}
        </header>

        {/* ── HERO ── */}
        <section className="relative min-h-screen flex flex-col justify-center overflow-hidden pt-16">
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/brand/hero-poster.jpg')" }}
          />
          <video
            ref={videoRef}
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${videoPlaying ? "opacity-100" : "opacity-0"}`}
            src="/brand/hero-video-2-compressed.mp4"
            autoPlay
            muted
            playsInline
            loop
            preload="auto"
            poster="/brand/hero-poster.jpg"
            onPlay={() => setVideoPlaying(true)}
          />
          <div className="pointer-events-none absolute inset-0 bg-slate-950/70" />

          <div className="relative mx-auto max-w-4xl lg:max-w-6xl px-5 py-24 text-center">
            <div className="mb-6 inline-block rounded-full border border-cyan-400/30 bg-cyan-400/8 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-cyan-300">
              Venue Entertainment Platform
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black leading-tight tracking-tight mb-6">
              Turn Slow Nights Into
              <br />
              <span className="htm-grad">Game Nights</span>
            </h1>
            <div className="flex flex-col gap-4 justify-center items-center mb-10">
              {/* Row 1: Play and Become a Partner side by side */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <Link
                  href={JOIN_HREF}
                  className="group inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-r from-cyan-400 to-cyan-500 px-10 py-5 text-lg font-black text-slate-950 htm-btn-glow shadow-lg shadow-cyan-400/25 hover:shadow-cyan-400/40 transition-all"
                >
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-950/20">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-slate-950 ml-0.5">
                      <path d="M8 5v14l11-7z"/>
                    </svg>
                  </span>
                  Play Hightop Challenge
                </Link>
                <a
                  href={SIGNUP_HREF}
                  className="group inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-r from-indigo-400 to-indigo-500 px-10 py-5 text-lg font-black text-slate-950 htm-btn-glow shadow-lg shadow-indigo-400/25 hover:shadow-indigo-400/40 transition-all"
                >
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-950/20">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-950">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                  </span>
                  Get Your Venue Started
                </a>
              </div>
              {/* Row 2: See the Games + Partner Login (Phase 3B.2) */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <a
                  href="#games"
                  className="group inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-8 py-4 text-base font-black text-slate-950 htm-btn-glow shadow-lg shadow-amber-400/25 hover:shadow-amber-400/40 transition-all"
                >
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-slate-950/20">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-950">
                      <line x1="8" y1="6" x2="21" y2="6"></line>
                      <line x1="8" y1="12" x2="21" y2="12"></line>
                      <line x1="8" y1="18" x2="21" y2="18"></line>
                      <line x1="3" y1="6" x2="3.01" y2="6"></line>
                      <line x1="3" y1="12" x2="3.01" y2="12"></line>
                      <line x1="3" y1="18" x2="3.01" y2="18"></line>
                    </svg>
                  </span>
                  See the Games
                </a>
                <a
                  href="/owner/login"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-8 py-4 text-base font-black text-slate-950 shadow-lg shadow-white/10 hover:bg-slate-200 transition-colors"
                >
                  <LogIn aria-hidden className="h-5 w-5" />
                  Partner Login
                </a>
              </div>
            </div>
            <p className="text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto mb-4 leading-relaxed">
              Digital games that can only be accessed at your bar, played on your guests&apos; phones.
             
            </p>
          </div>

          <a
            href="#overview"
            className="absolute bottom-8 inset-x-0 mx-auto flex w-fit max-w-full flex-col items-center gap-2 px-5 text-center text-sm font-semibold text-slate-300 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
          >
            <span>Explore what you can do with Hightop Challenge</span>
            <svg aria-hidden="true" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 5v14M5 12l7 7 7-7" />
            </svg>
          </a>
        </section>

        {/* ── FIRE TV ── Amazon badge rules: public/brand/stores/README.md (unchanged, >= 40 px high, >= 12 px clear, links
            only to the app's own listing). */}
        <section id="fire-tv" className="scroll-mt-16 px-5 py-16">
          <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
            <div className="text-center md:text-left">
              <h2 className="htm-reveal text-3xl sm:text-4xl font-black leading-tight mb-4" data-reveal>
                Now available on <span className="htm-grad">Amazon Fire TV!</span>
              </h2>
              <p className="htm-reveal text-lg text-slate-400 leading-relaxed mb-8" data-reveal>
                Display games on your TVs using an Amazon Fire TV Stick!
              </p>
              <a
                href={FIRE_TV_APPSTORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block p-3"
              >
                <Image
                  src="/brand/stores/amazon-appstore.png"
                  alt={`Get ${FIRE_TV_APP_NAME} at the Amazon Appstore`}
                  width={572}
                  height={168}
                  className="h-14 w-auto"
                />
              </a>
            </div>
            <div className="htm-reveal rounded-2xl border border-white/15 bg-slate-800 p-2 shadow-2xl shadow-black/60" data-reveal>
              <Image
                src="/info/tv/tv-question.webp"
                alt="A Live Trivia question on a bar TV"
                width={1280}
                height={720}
                className="h-auto w-full rounded-lg"
              />
            </div>
          </div>
        </section>

        {/* ── SEMANTIC QA ── */}
        <CollapsibleSection
          id="overview"
          eyebrow="Overview"
          title="What is Hightop Challenge?"
          subtitle="Hightop Challenge is a digital gaming and prizes platform designed to drive repeat visits and increase business at our partner venues."
          className="bg-slate-900/40"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SEMANTIC_QA.map((item) => (
              <article
                key={item.question}
                className="htm-card-hover rounded-2xl border border-white/8 bg-white/3 p-7"
              >
                <h3 className="text-2xl font-black text-white mb-3">{item.question}</h3>
                <p className="text-lg text-slate-400 leading-relaxed">{item.answer}</p>
              </article>
            ))}
          </div>
        </CollapsibleSection>

        {/* ── GAMES: BAR TRIVIA & PARTY GAMES ── */}
        <CollapsibleSection
          id="games"
          eyebrow="Games"
          title="Bar Trivia & Party Games"
          subtitle="Hosting a trivia night doesn't have to be hard or expensive. Hightop Challenge does all the work for you."
        >
          <div className="flex flex-col gap-24">
            {TRIVIA_SHOWCASES.map((game) => (
              <GameShowcaseBlock
                key={game.name}
                game={game}
                descriptionSide="left"
                id={game.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
              />
            ))}
          </div>
        </CollapsibleSection>

        {/* ── GAMES: SPORTS PREDICTION GAMES ── */}
        <CollapsibleSection
          id="sports-games"
          eyebrow="Games"
          title="Sports Prediction Games"
          subtitle="Turn the sports you show on TV into a promotional tool for your bar. Guests compete for bragging rights and prizes — and they have to be at your venue to play."
        >
          <div className="flex flex-col gap-24">
            {SPORTS_SHOWCASES.map((game) => (
              <GameShowcaseBlock
                key={game.name}
                game={game}
                descriptionSide="left"
                id={game.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
              />
            ))}

            {/* More coming soon */}
            <div
              className="htm-card-hover rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div>
                <div className="text-4xl mb-4">🎮</div>
                <h4 className="text-xl font-black text-white mb-1">More coming soon</h4>
                <p className="text-base text-slate-400 leading-relaxed">New game formats are added regularly. Get in touch to learn what&apos;s next.</p>
              </div>
              <a href="#contact" className="text-base font-bold text-cyan-400 hover:text-cyan-300 transition-colors flex-shrink-0">
                Contact us →
              </a>
            </div>
          </div>
        </CollapsibleSection>

        {/* ── WHY HIGHTOP ── */}
        <CollapsibleSection
          id="features"
          eyebrow="Why Bars Love Hightop Challenge"
          title={<>Designed to help <span className="htm-grad">grow your business.</span></>}
          className="bg-slate-900/40"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="htm-card-hover rounded-2xl border border-white/8 bg-white/3 p-7 flex flex-col gap-3"
              >
                <span className="text-3xl">{f.icon}</span>
                <h3 className="text-xl font-black text-white">{f.title}</h3>
                <p className="text-base text-slate-400 leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* ── HOW IT WORKS ── */}
        <CollapsibleSection
          id="how-it-works"
          eyebrow="How It Works"
          title="Up and running instantly."
        >
          <div className="flex flex-col gap-6 max-w-4xl lg:max-w-6xl">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="flex gap-6 items-start"
              >
                <div className="flex-shrink-0 w-12 h-12 rounded-full bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center text-cyan-400 font-black text-lg">
                  {item.step}
                </div>
                <div className="pt-1">
                  <h3 className="text-xl font-black text-white mb-1">{item.title}</h3>
                  <p className="text-base text-slate-400 leading-relaxed">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* ── QUOTE CALLOUT ── */}
        <section className="py-16 px-5 bg-slate-900/40">
          <div className="mx-auto max-w-3xl lg:max-w-5xl text-center">
            <blockquote className="htm-reveal text-2xl sm:text-3xl font-black leading-snug text-white" data-reveal>
              &ldquo;Turn slow nights into{" "}
              <span className="htm-grad">game nights</span>{" "}
              with Hightop Challenge.&rdquo;
            </blockquote>
          </div>
        </section>

        {/* ── PRICING ── */}
        <section id="pricing" className="py-24 px-5">
          <div className="mx-auto max-w-2xl lg:max-w-4xl">
            <div className="text-center mb-14">
              <div className="mb-4 text-xs font-black uppercase tracking-widest text-cyan-400">Pricing</div>
              <h2 className="htm-reveal text-3xl sm:text-4xl font-black mb-3" data-reveal>Simple, affordable pricing.</h2>
              <p className="htm-reveal text-slate-400" data-reveal>One plan. Everything included. No hidden fees.</p>
            </div>
            <div
              className="htm-reveal htm-card-hover rounded-3xl border border-cyan-400/30 bg-cyan-400/5 p-10 flex flex-col gap-8 relative"
              data-reveal
            >
              <div className="text-center">
                <div className="text-xs font-black uppercase tracking-widest text-cyan-400 mb-4">Monthly License</div>
                <div className="flex items-end justify-center gap-2 mb-2">
                  <span className="text-6xl font-black text-white">$100</span>
                  <span className="text-slate-400 mb-2 text-lg">/mo</span>
                </div>
                <p className="text-slate-500 text-sm">That&apos;s just $25 per week.</p>
              </div>
              <ul className="flex flex-col gap-4 text-sm text-slate-300">
                {[
                  "Schedule games to attract customers during your slowest business hours",
                  "Full game library — Trivia games, Sports Bingo, Pick'Em, Fantasy Leagues, and more",
                  "Players use their own phones — no hardware required",
                  "Real-time leaderboards and venue-scoped competition",
                  "Challenge campaigns and prize tools",
                  "Custom promotions and sponsor opportunities available",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-3">
                    <span className="text-cyan-400 mt-0.5 flex-shrink-0">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <a
                href={SIGNUP_HREF}
                className="rounded-xl bg-cyan-400 px-6 py-4 text-center text-base font-black text-slate-950 htm-btn-glow"
              >
                Sign Up
              </a>
              <p className="text-center text-xs text-slate-500">
                Prefer to talk first?{" "}
                <a href="#contact" className="font-semibold text-slate-300 hover:text-white">
                  Contact us
                </a>
                .
              </p>
            </div>
          </div>
        </section>

        <AppStoreDownloadSection />

        {/* ── CONTACT ── */}
        <section id="contact" className="py-24 px-5">
          <div className="mx-auto max-w-3xl lg:max-w-5xl">
            <div className="htm-reveal mb-4 text-xs font-black uppercase tracking-widest text-cyan-400" data-reveal>
              Get in Touch
            </div>
            <h2 className="htm-reveal text-3xl sm:text-4xl font-black mb-3" data-reveal>
              Interested in Hightop Challenge for your venue?
            </h2>
            <p className="htm-reveal text-slate-400 text-lg mb-10" data-reveal>
              Fill out the form below and we&apos;ll be in touch.
            </p>
            <div className="htm-reveal rounded-3xl border border-white/8 bg-white/3 p-8 md:p-10" data-reveal>
              <ContactForm />
            </div>
          </div>
        </section>

        {/* ── FOOTER ── */}
        <footer className="border-t border-white/8 bg-slate-950 px-5 py-14">
          <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-12">
              <div className="col-span-2 md:col-span-1">
                <Image src="/brand/htc_logo_glow.svg" alt="Hightop Challenge" width={73} height={44} className="mb-4 h-11 w-auto" />
                <p className="text-sm text-slate-500 leading-relaxed mb-6">
                  Venue-based social gaming for bars and restaurants.
                </p>
                <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3">Follow us on social!</p>
                <div className="flex items-center gap-5">
                  <a
                    href="https://www.instagram.com/thehightopchallenge"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Hightop Challenge on Instagram"
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                    </svg>
                  </a>
                </div>
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Games</h4>
                <ul className="flex flex-col gap-2 text-sm text-slate-500">
                  {[
                    ["Live Trivia", "#live-trivia"],
                    ["Speed Trivia", "#speed-trivia"],
                    ["Category Blitz", "#category-blitz"],
                    ["Prop Bingo", "#prop-bingo"],
                    ["Pick'Em", "#pick-em"],
                    ["Fantasy Sports", "#fantasy-sports"],
                  ].map(([label, href]) => (
                    <li key={label}><a href={href} className="hover:text-white transition-colors">{label}</a></li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Platform</h4>
                <ul className="flex flex-col gap-2 text-sm text-slate-500">
                  {[["Features", "#features"], ["How It Works", "#how-it-works"], ["Pricing", "#pricing"], ["Player Game", "/"]].map(([label, href]) => (
                    <li key={label}><a href={href} className="hover:text-white transition-colors">{label}</a></li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Contact</h4>
                <ul className="flex flex-col gap-2 text-sm text-slate-500">
                  <li><a href="#contact" className="hover:text-white transition-colors">Contact Us</a></li>
                  <li><a href="mailto:partnerships@hightopchallenge.com" className="hover:text-white transition-colors">partnerships@hightopchallenge.com</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-white/8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
              <p>© {new Date().getFullYear()} Hightop Challenge. All rights reserved.</p>
              <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                {LEGAL_LINKS.map((link) => (
                  <a key={link.href} href={link.href} className="text-slate-400 hover:text-white transition-colors">
                    {link.label}
                  </a>
                ))}
              </nav>
            </div>
            <p className="mt-6 text-center text-xs text-slate-500">
              Amazon, Fire TV and Amazon Appstore are trademarks of Amazon.com, Inc. or its affiliates.
            </p>
          </div>
        </footer>

      </div>
    </>
  );
}
