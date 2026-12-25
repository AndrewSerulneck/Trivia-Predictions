/**
 * Static accent theme maps — all class strings are complete literals so Tailwind
 * can statically scan this file and include every class in the production bundle.
 * Never use dynamic string interpolation (e.g. `text-${color}-300`) in this file
 * or in any component that derives classes from these maps.
 */

export const THEME = {
  /** Venue hub, lobby, and any pre-game context */
  hub: {
    label:    "text-cyan-300 tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-cyan-400/60",
    card:     "border-cyan-400/30",
    text:     "text-cyan-200",
    fill:     "bg-cyan-500",
    tint:     "bg-cyan-950/30",
    primary:  "bg-cyan-400 text-slate-950 font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-cyan-400/50 text-cyan-300 rounded-xl",
  },
  /** Login / join flow */
  login: {
    label:    "text-cyan-300 tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-cyan-400/60",
    card:     "border-cyan-400/40",
    text:     "text-cyan-300",
    fill:     "bg-cyan-400",
    tint:     "bg-cyan-950/30",
    primary:  "bg-cyan-400 text-slate-950 font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-cyan-400/50 text-cyan-300 rounded-xl",
  },
  /** Leaderboard */
  leaderboard: {
    label:    "text-amber-300 tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-amber-400/60",
    card:     "border-amber-400/30",
    text:     "text-amber-200",
    fill:     "bg-amber-500",
    tint:     "bg-amber-950/30",
    primary:  "bg-amber-400 text-slate-950 font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-amber-400/50 text-amber-300 rounded-xl",
  },
  /** Profile / activity / career */
  activity: {
    label:    "text-blue-300 tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-blue-400/60",
    card:     "border-blue-400/30",
    text:     "text-blue-200",
    fill:     "bg-blue-500",
    tint:     "bg-blue-950/30",
    primary:  "bg-blue-400 text-slate-950 font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-blue-400/50 text-blue-300 rounded-xl",
  },
  /** Prizes / redeem */
  prizes: {
    label:    "text-[#d89a4f] tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-[#d89a4f]/60",
    card:     "border-[#d89a4f]/50",
    text:     "text-[#d89a4f]",
    fill:     "bg-[#d89a4f]",
    tint:     "bg-[#5c3a12]/30",
    primary:  "bg-[#d89a4f] text-slate-950 font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-[#d89a4f]/50 text-[#d89a4f] rounded-xl",
  },
  /** FAQs / info pages */
  faq: {
    label:    "text-slate-400 tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-slate-600",
    card:     "border-slate-600",
    text:     "text-slate-300",
    fill:     "bg-slate-600",
    tint:     "bg-slate-800/50",
    primary:  "bg-slate-600 text-white font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-slate-600 text-slate-300 rounded-xl",
  },
  /** Error / danger states (universal — not overridden per game) */
  error: {
    label:    "text-rose-300 tracking-[0.14em] uppercase font-black text-sm",
    border:   "border-rose-400/60",
    card:     "border-rose-400/30",
    text:     "text-rose-200",
    fill:     "bg-rose-500",
    tint:     "bg-rose-950/30",
    primary:  "bg-rose-500 text-white font-black rounded-xl py-3 px-4 active:translate-y-[1px] disabled:opacity-50",
    secondary:"bg-transparent border border-rose-400/50 text-rose-300 rounded-xl",
  },
} as const;

export const GAME_THEME = {
  /** Live Trivia — "The Broadcast": cyan→sky→blue */
  liveTrivia: {
    gradient:  "from-cyan-500 via-sky-500 to-blue-600",
    label:     "text-cyan-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-cyan-400/60",
    card:      "border-cyan-400/30",
    fill:      "bg-cyan-400",
    tint:      "bg-cyan-950/30",
    primary:   "bg-cyan-400 text-slate-950 font-black rounded-xl",
    phases: {
      lobby:        { border: "border-cyan-400/60",    fill: "bg-cyan-500",        text: "text-cyan-300"    },
      answering:    { border: "border-emerald-400/60", fill: "bg-emerald-500",      text: "text-emerald-300" },
      reveal:       { border: "border-fuchsia-400/60", fill: "bg-fuchsia-500",      text: "text-fuchsia-300" },
      intermission: { border: "border-fuchsia-400/60", fill: "bg-fuchsia-500",      text: "text-fuchsia-300" },
      countdown:    { border: "border-amber-400/60",   fill: "bg-amber-500",        text: "text-amber-300"   },
      correct:      { border: "border-emerald-400/60", fill: "bg-emerald-500/20",   text: "text-emerald-300" },
      wrong:        { border: "border-rose-400/60",    fill: "bg-rose-500/20",      text: "text-rose-300"    },
    },
  },
  /** Speed Trivia — "The Sprint": sky→blue→violet */
  speedTrivia: {
    gradient:  "from-sky-500 via-blue-600 to-violet-700",
    label:     "text-blue-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-blue-400/60",
    card:      "border-blue-400/30",
    fill:      "bg-blue-500",
    tint:      "bg-blue-950/30",
    primary:   "bg-blue-500 text-white font-black rounded-xl",
    phases: {
      answering: { border: "border-blue-400/60",    fill: "bg-blue-500",       text: "text-blue-300"    },
      correct:   { border: "border-emerald-400/60", fill: "bg-emerald-500/20", text: "text-emerald-300" },
      wrong:     { border: "border-rose-400/60",    fill: "bg-rose-500/20",    text: "text-rose-300"    },
      next:      { border: "border-violet-400/60",  fill: "bg-violet-500",     text: "text-violet-300"  },
    },
  },
  /** Sports Bingo — "The Wild Card": orange→red→pink */
  bingo: {
    gradient:  "from-orange-500 via-red-500 to-pink-500",
    label:     "text-orange-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-orange-400/60",
    card:      "border-orange-400/30",
    fill:      "bg-orange-500",
    tint:      "bg-orange-950/30",
    primary:   "bg-orange-500 text-white font-black rounded-xl",
    phases: {
      idle:   { border: "border-orange-400/60", fill: "bg-slate-900",  text: "text-orange-300" },
      marked: { border: "border-orange-300",    fill: "bg-orange-500", text: "text-white"       },
      bingo:  { border: "border-rose-400/60",   fill: "bg-rose-500",   text: "text-rose-300"   },
    },
  },
  /** Pick 'Em — "The Rival": blue→violet→pink */
  pickem: {
    gradient:  "from-blue-600 via-violet-700 to-pink-500",
    label:     "text-indigo-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-indigo-400/60",
    card:      "border-indigo-400/30",
    fill:      "bg-indigo-500",
    tint:      "bg-indigo-950/30",
    primary:   "bg-indigo-500 text-white font-black rounded-xl",
    phases: {
      default:  { border: "border-indigo-400/60", fill: "bg-slate-900",      text: "text-indigo-300"  },
      selected: { border: "border-cyan-300/80",   fill: "bg-cyan-500/15",    text: "text-cyan-200"    },
      winner:   { border: "border-emerald-400/60",fill: "bg-emerald-500/20", text: "text-emerald-300" },
      loser:    { border: "border-rose-400/60",   fill: "bg-rose-500/20",    text: "text-rose-300"    },
    },
  },
  /** Fantasy — "The Dynasty": violet→blue→cyan */
  fantasy: {
    gradient:  "from-violet-700 via-blue-600 to-cyan-500",
    label:     "text-violet-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-violet-400/60",
    card:      "border-violet-400/30",
    fill:      "bg-violet-500",
    tint:      "bg-violet-950/30",
    primary:   "bg-violet-500 text-white font-black rounded-xl",
    phases: {
      filled:  { border: "border-violet-300/60", fill: "bg-violet-900/30", text: "text-violet-300"  },
      empty:   { border: "border-slate-600",      fill: "bg-slate-800/50", text: "text-slate-400"   },
      points:  { border: "border-cyan-400/60",    fill: "bg-cyan-500",     text: "text-cyan-300"    },
      top:     { border: "border-[#d89a4f]/60",   fill: "bg-[#d89a4f]",    text: "text-[#d89a4f]"  },
    },
  },
  /** Category Blitz — "The Word Rush": emerald→green→teal */
  "category-blitz": {
    gradient:  "from-emerald-500 via-green-500 to-teal-500",
    label:     "text-emerald-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-emerald-400/60",
    card:      "border-emerald-400/30",
    fill:      "bg-emerald-500",
    tint:      "bg-emerald-950/30",
    primary:   "bg-emerald-500 text-slate-950 font-black rounded-xl",
    phases: {
      lobby:    { border: "border-emerald-400/60", fill: "bg-emerald-500",     text: "text-emerald-300" },
      answering:{ border: "border-green-400/60",   fill: "bg-green-500",       text: "text-green-300"   },
      scoring:  { border: "border-teal-400/60",    fill: "bg-teal-500",        text: "text-teal-300"    },
      unique:   { border: "border-emerald-400/60", fill: "bg-emerald-500/20",  text: "text-emerald-300" },
      duplicate:{ border: "border-slate-600",      fill: "bg-slate-800/50",    text: "text-slate-400"   },
    },
  },
  /**
   * Category Blitz "Be Unique!" round — the standard scoring world (score by
   * uniqueness). Mirrors "category-blitz" above; kept as its own key so
   * lib/categoryBlitzModes.ts MODE_CONFIG.standard.themeKey can look it up
   * without the game surface needing a fallback branch.
   */
  blitzStandard: {
    /** Full-page canvas behind the board for the round's duration (§4c). */
    pageBg:        "bg-slate-950",
    gradient:      "from-emerald-500 via-green-500 to-teal-500",
    letterGradient:"bg-[linear-gradient(132deg,#10b981_0%,#22c55e_50%,#14b8a6_100%)]",
    letterGlow:    "shadow-[0_0_18px_rgba(16,185,129,0.35)]",
    borderActive:  "border-emerald-400/60",
    borderCard:    "border-emerald-400/30",
    textAccent:    "text-emerald-300",
    textLabel:     "text-emerald-300 tracking-[0.14em] uppercase font-black text-xs",
    bgTint:        "bg-emerald-500/10",
    bgTintDeep:    "bg-emerald-950/30",
    progressFill:  "bg-emerald-500",
    spinnerRing:   "border-emerald-400/40 border-t-emerald-400",
    filledBorder:  "border-emerald-400/50",
    filledBg:      "bg-emerald-950/30",
    filledText:    "text-emerald-200",
    borderSoft:    "border-emerald-400/20",
    textSoft:      "text-emerald-100/70",
    textAccentSoft:"text-emerald-300/70",
    /** Letter die (components/category-blitz/LetterDieRoll.tsx): stage glow, inner core, landing ring. */
    dieGlow:       "bg-[radial-gradient(120%_70%_at_50%_46%,rgba(16,185,129,0.20),transparent_60%)]",
    dieCore:       "bg-emerald-800",
    dieRing:       "border-emerald-400/60",
  },
  /**
   * Category Blitz "Blend In!" round — the reverse/consensus scoring world
   * (score by matching the crowd). Hot magenta/gold vs. the standard round's
   * cool emerald, so the flip reads as an unmistakable full color-world swap
   * per docs/category-blitz-mode-b-plan.md §4c — never a hardcoded color in
   * the component, always this token set via MODE_CONFIG.reverse.themeKey.
   */
  blitzReverse: {
    /** Deep magenta/violet canvas — the ambient "sustained cue" a player who
     *  missed the flip takeover still reads as "different mode" (§4c). */
    pageBg:        "bg-[#1a0b2e]",
    gradient:      "from-fuchsia-600 via-pink-500 to-amber-400",
    letterGradient:"bg-[linear-gradient(132deg,#d946ef_0%,#ec4899_50%,#f59e0b_100%)]",
    letterGlow:    "shadow-[0_0_18px_rgba(217,70,239,0.45)]",
    borderActive:  "border-fuchsia-400/60",
    borderCard:    "border-fuchsia-400/30",
    textAccent:    "text-fuchsia-300",
    textLabel:     "text-fuchsia-300 tracking-[0.14em] uppercase font-black text-xs",
    bgTint:        "bg-fuchsia-500/10",
    bgTintDeep:    "bg-fuchsia-950/30",
    progressFill:  "bg-fuchsia-500",
    spinnerRing:   "border-fuchsia-400/40 border-t-fuchsia-400",
    filledBorder:  "border-fuchsia-400/50",
    filledBg:      "bg-fuchsia-950/30",
    filledText:    "text-fuchsia-200",
    borderSoft:    "border-fuchsia-400/20",
    textSoft:      "text-fuchsia-100/70",
    textAccentSoft:"text-fuchsia-300/70",
    dieGlow:       "bg-[radial-gradient(120%_70%_at_50%_46%,rgba(217,70,239,0.24),transparent_60%)]",
    dieCore:       "bg-fuchsia-800",
    dieRing:       "border-fuchsia-400/70",
  },
  /**
   * Crowd Sourced: wine stage, lime accent, and two sides told apart by colour AND shape
   * (docs/crowd-sourced-plan.md D20). Dark only. `!` beats the global bare-button styles.
   */
  crowdSourced: {
    pageBg:    "bg-slate-950",
    accent:    "text-lime-300",
    primary:   "!border-0 !rounded-2xl bg-lime-300 text-lime-950",
    secondary: "!border !border-slate-700 !rounded-[14px] bg-slate-800 text-slate-50",
    inactive:  "!border-0 !rounded-2xl bg-slate-800 text-slate-300",
    card:      "!border !border-slate-800 !rounded-2xl bg-slate-900 text-slate-50",
    cardMine:  "ring-2 ring-lime-300",
    column:    "!border-2 !rounded-[20px] text-slate-50",
    columnIdle:"!border-slate-800 bg-[#0b1120]",
    mySeat:    "bg-lime-300/20",
    myFigure:  "fill-lime-300",
    openFigure:"fill-slate-700",
    teams: {
      regulars: { text: "text-sky-300",    figure: "fill-sky-300",    mine: "!border-sky-300 bg-slate-900" },
      walk_ins: { text: "text-orange-400", figure: "fill-orange-400", mine: "!border-orange-400 bg-slate-900" },
    },
    line:      { regulars: "border-sky-300", walk_ins: "border-orange-400", off: "border-slate-800" },
    tone: {
      plain: "text-slate-50", accent: "text-lime-300", miss: "text-rose-300", warm: "text-[#FFF1C9]",
      regulars: "text-sky-300", walk_ins: "text-orange-400",
    },
    clock:     "text-slate-50",
    clockLow:  "text-amber-400",
    sub:       "text-slate-300",
    warm:      "text-[#FFF1C9]",
    panel:     "rounded-2xl bg-slate-900",
    field:     "!rounded-[14px] !border-2 bg-slate-900 text-slate-50",
    fieldMine: "!border-lime-300",
    fieldIdea: "!border-slate-600",
    idea:      "!border !border-slate-700 !rounded-xl bg-slate-800 text-slate-50",
    offline:   "rounded-2xl bg-amber-400 text-[#1C1300]",
    stageFill: "bg-[#22081A]",
    miss:      { on: "border-rose-300 bg-rose-300", off: "border-[#B7799B]" },
    found: {
      row:    "border-transparent bg-slate-900 text-slate-50",
      latest: "border-lime-300 bg-slate-900 text-slate-50",
      nobody: "border-slate-800 text-slate-300",
    },
    stageText: "text-[#FFF8E7]",
    takeover:  { regulars: "bg-sky-300 text-sky-950", walk_ins: "bg-orange-400 text-orange-950" },
    /** Behind the line about somebody else's turn. */
    tint: { regulars: "bg-[#0b2536]", walk_ins: "bg-[#33180a]" },
    /** The banners and the panel: whose moment it is, or neither team's. */
    callout: {
      regulars: "bg-sky-300 text-sky-950", walk_ins: "bg-orange-400 text-orange-950",
      accent: "bg-lime-300 text-lime-950", miss: "bg-rose-300 text-rose-950",
    },
  },
  /**
   * Snatchphrase: night indigo, warm amber tiles (docs/snatchphrase-plan.md D11: our own look). Dark only.
   * `!` beats the global bare-button styles.
   */
  snatchphrase: {
    pageBg:    "bg-slate-950",
    accent:    "text-amber-300",
    primary:   "!border-0 !rounded-2xl bg-amber-300 text-slate-950",
    inactive:  "!border-0 !rounded-2xl bg-slate-800 text-slate-300",
    panel:     "rounded-2xl bg-slate-900",
    sub:       "text-slate-300",
    blank:     "border-2 border-indigo-400/50 bg-indigo-950 text-slate-50",
    typed:     "border-2 border-slate-300 bg-slate-900 text-slate-50",
    revealed:  "border-2 border-amber-300 bg-amber-300 text-slate-950",
    won:       "border-2 border-emerald-300 bg-emerald-300 text-slate-950",
    cursor:    "ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950",
    ringTrack: "stroke-slate-700",
    ringFill:  "stroke-amber-300",
    mine:      "bg-amber-300/15 text-amber-200",
    out:       "rounded-2xl bg-slate-800 text-slate-50",
  },
  /** Predictions — "The Oracle": slate-950→deep navy→sky */
  predictions: {
    gradient:  "from-slate-950 via-[#1e3a5f] to-sky-700",
    label:     "text-sky-300 tracking-[0.14em] uppercase font-black text-sm",
    border:    "border-sky-400/60",
    card:      "border-sky-400/30",
    fill:      "bg-sky-700",
    tint:      "bg-sky-950/30",
    primary:   "bg-sky-700 text-white font-black rounded-xl",
    phases: {
      prediction: { border: "border-sky-400/60",     fill: "bg-slate-900",      text: "text-sky-300"     },
      locked:     { border: "border-sky-300/80",      fill: "bg-sky-950/30",     text: "text-sky-200"     },
      correct:    { border: "border-emerald-400/60",  fill: "bg-emerald-500/20", text: "text-emerald-300" },
      wrong:      { border: "border-rose-400/60",     fill: "bg-rose-500/20",    text: "text-rose-300"    },
    },
  },
} as const;

export type ThemeKey = keyof typeof THEME;
export type GameThemeKey = keyof typeof GAME_THEME;

/**
 * Join Merch store panel paper colour. Mirrors `--ht-store-paper` in
 * `app/globals.css` (use the `bg-ht-store-paper` class in components, never a
 * hex). Matches the product photos' white, measured ≈ #FEFEFE.
 * See docs/join-merch-store-plan.md §3a.
 */
export const STORE_PAPER_HEX = "#fefefe";

/**
 * Prize gift card (Redeem Prizes). Mirrors the `--ht-prize-card-*` tokens in
 * design-system/hightop-challenge-design-system/project/colors_and_type.css.
 * Class strings are written in full so Tailwind generates them. One glow, not five.
 * Spec: docs/prize-gift-card-redesign-plan.md §2.
 */
export const PRIZE_CARD = {
  /** White card, a whisper of grey toward the bottom-right so it reads as printed stock. */
  base: "bg-gradient-to-br from-white to-slate-100",
  /** The single cyan→violet glow, anchored top-right, transparent by ~60% (softer on white). */
  glow: "bg-[radial-gradient(circle_at_100%_0%,rgba(34,211,238,0.22),rgba(139,92,246,0.14)_30%,transparent_60%)]",
  /** Faint top-edge highlight so it reads as a printed card. */
  highlight: "bg-gradient-to-b from-white/60 to-transparent",
  /** 1px inner hairline. */
  edge: "ring-1 ring-inset ring-slate-900/10",
  /** One soft drop shadow. */
  shadow: "shadow-[0_18px_40px_-12px_rgba(0,0,0,0.65)]",
  /** ISO ID-1 ratio, full width up to max-w-sm. */
  shape: "aspect-[1.586/1] w-full max-w-sm rounded-2xl",
  text: "text-slate-950",
  labelText: "text-slate-500",
  venueText: "text-slate-600",
  /** The "Expired" / "Redeemed" status chip on the front. */
  chip: "bg-slate-900/[0.06] text-slate-600",
  /** The back's one action button ("Redeem" / "Show gift card"). */
  action: "bg-slate-950 text-white hover:bg-slate-800",
  /** Keyboard focus ring for controls on the card face. */
  focusRing: "focus-visible:outline-slate-900/60",
  /** The back's one accent: the "Redeemed {date, time}" stamp (§2.8). */
  stamp: "bg-cyan-50 text-cyan-800 ring-1 ring-inset ring-cyan-600/25",
  /** Expiry urgency on the back (the wallet line's amber/red, on white). */
  urgentText: "font-semibold text-red-600",
  soonText: "font-semibold text-amber-700",
} as const;

/**
 * The same card as raw colours, for the share picture drawn on a canvas
 * (lib/socialShare/shareDesigns.ts, docs/native-app-store-plan.md Phase 9b). Mirrors PRIZE_CARD
 * above (white → slate-100, the cyan→violet glow, slate-950/500/600 text) — change both together.
 */
export const PRIZE_CARD_PICTURE = {
  baseFrom: "#FFFFFF",
  baseTo: "#F1F5F9",
  glowInner: "rgba(34, 211, 238, 0.22)",
  glowMid: "rgba(139, 92, 246, 0.14)",
  glowOuter: "rgba(139, 92, 246, 0)",
  shadow: "rgba(0, 0, 0, 0.55)",
  text: "#020617",
  labelText: "#64748B",
  venueText: "#475569",
} as const;

/** Inline email colours, mapped from colors_and_type.css; email clients cannot use CSS variables. */
export const PARTNER_EMAIL_THEME = {
  canvas: "#020617",
  surface: "#0f172a",
  elevated: "#1e293b",
  border: "#334155",
  text: "#f8fafc",
  secondary: "#e2e8f0",
  muted: "#94a3b8",
  cyan: "#22d3ee",
  cyanLight: "#67e8f9",
  emerald: "#6ee7b7",
  violet: "#a78bfa",
  gold: "#d89a4f",
} as const;

/** Venue Location's light editor panel; scoped by ht-light-surface at the page. */
export const VENUE_LOCATION = {
  closeAction: "inline-flex h-[44px] shrink-0 items-center justify-center rounded-xl bg-ht-cyan-400 px-4 text-footnote font-black text-slate-950 transition hover:bg-ht-cyan-300 active:bg-ht-cyan-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ht-cyan-500 disabled:opacity-60",
  // Explicit height preserves the 48px target under the legacy small-phone min-height override.
  editAction: "mt-3 h-[48px] min-h-[48px] w-full rounded-xl bg-ht-cyan-400 px-4 text-sm font-black text-slate-950 transition hover:bg-ht-cyan-300 active:bg-ht-cyan-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ht-cyan-500 disabled:opacity-60",
} as const;

/**
 * The public survey page (/ask): the S2 mockup's look A, "wine stage" (docs/crowd-sourced-plan.md S3, D106). The `!`s
 * beat the dark app's element-level button and input styles in app/globals.css.
 */
export const SURVEY_THEME = {
  page:    "bg-[#2A0A20] text-[#FFF8E7]",
  panel:   "!border-0 !rounded-[20px] bg-[#22081A]",
  muted:   "text-[#E7C9D8]",
  accent:  "text-[#BEF264]",
  error:   "text-[#FCA5A5]",
  field:   "!rounded-[14px] !border !border-[#FFF8E73D] bg-[#FFF8E712] text-[#FFF8E7] placeholder:!text-[#FFF8E78C] focus:!border-[#FFF8E73D] focus:!shadow-none focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#BEF264]",
  primary: "!border-0 bg-[#BEF264] text-[#1A2E05] !font-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFF8E7]",
  outline: "!border !border-[#FFF8E73D] bg-transparent text-[#FFF8E7] !font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BEF264]",
  quiet:   "!border-0 bg-transparent text-[#E7C9D8] !font-extrabold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BEF264]",
  dot:     { off: "bg-[#FFF8E73D]", answered: "bg-[#BEF264]", skipped: "bg-[#E7C9D8]" },
  toast:   "bg-slate-50 text-slate-900",
  ring:    "border-[#BEF264]",
  /** Canvas colours (components/ask/scene.ts). */
  canvas:  {
    top: "#5C1440", bottom: "#22081A", figures: ["#8C4A70", "#7A3B5E", "#9A5A7E"], lit: "#BEF264",
    cream: "#FFF1C9", pink: "#F9A8D4",
  },
  /** The sparks around the next question (components/ask/QuestionSparks.tsx), alternating. */
  spark:   ["bg-[#BEF264]", "bg-[#FFF1C9]"],
} as const;

/** Partner Results uses the existing brand cyan palette, with neutral supporting details.
 * See design-system/hightop-challenge-design-system/project/colors_and_type.css. */
export const RESULTS_THEME = {
  month: "text-ht-cyan-300",
  winner: "text-ht-cyan-200",
  secondary: "text-ht-muted",
} as const;
