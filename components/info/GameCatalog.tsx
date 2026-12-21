"use client";

import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { GameDetail } from "@/components/info/GameDetail";
import { gameSlug, type GameShowcase } from "@/components/info/infoContent";

// The one Games section on /info (docs/info-page-redesign-plan.md D4): a switch between the two game lists, a card
// per game, and a tap opens the game's detail. Both lists are in the page's HTML; the hidden one is `hidden`.
// Deep links (/info#live-trivia) switch to the right list and scroll to the card; card ids are gameSlug(name).

export interface GameGroup {
  id: string;
  /** The switch's label, also the tab's accessible name. */
  label: string;
  subtitle: string;
  games: readonly GameShowcase[];
  /** Ends the list with the "More coming soon" card. */
  moreComingSoon?: boolean;
}

const CARD = "rounded-2xl border border-white/[0.08] bg-white/[0.03]";

const GameCard = ({ game, onOpen }: { game: GameShowcase; onOpen: () => void }) => {
  const shot = game.shots[0];
  return (
    <li
      id={gameSlug(game.name)}
      className={`${CARD} group relative flex scroll-mt-24 gap-4 overflow-hidden p-3 transition-colors hover:border-cyan-400/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-400 md:flex-col md:gap-0 md:p-0`}
    >
      {/* Phones: a small thumbnail. Computers: the top of the phone screen, rising from the card's bottom edge. */}
      <div className="flex-shrink-0 md:h-64 md:border-b md:border-white/[0.08] md:bg-cyan-400/[0.04]">
        <div className="relative h-32 w-20 overflow-hidden rounded-xl border border-white/15 bg-black md:mx-auto md:mt-8 md:h-56 md:w-44 md:rounded-b-none md:rounded-t-[1.75rem] md:border-b-0">
          <Image
            src={shot.src}
            alt={shot.alt}
            fill
            sizes="(min-width: 768px) 176px, 80px"
            className="object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 md:justify-start md:gap-2 md:p-6">
        <h3 className="text-lg text-white md:text-xl">
          {/* The whole card is this button's target (after:inset-0). -ml-2 undoes globals.css's forced button padding on small phones. */}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={onOpen}
            className="inline-flex items-center gap-1 !rounded-none !border-0 bg-transparent p-0 text-left !font-black text-white outline-none after:absolute after:inset-0 max-[380px]:-ml-2"
          >
            {game.name}
            <ChevronRight aria-hidden className="h-5 w-5 flex-shrink-0 text-cyan-400 transition-transform group-hover:translate-x-0.5" />
          </button>
        </h3>
        <p className="line-clamp-3 text-sm leading-relaxed text-slate-400 md:text-base">{game.description}</p>
      </div>
    </li>
  );
};

const MoreComingSoon = () => (
  <li className={`${CARD} flex flex-col justify-center gap-3 p-6`}>
    <h3 className="text-lg font-black text-white md:text-xl">More coming soon</h3>
    <p className="text-sm leading-relaxed text-slate-400 md:text-base">
      New game formats are added regularly. Get in touch to learn what&apos;s next.
    </p>
    <a href="#contact" className="text-base font-bold text-cyan-400 transition-colors hover:text-cyan-300">
      Contact us →
    </a>
  </li>
);

export const GameCatalog = ({ groups }: { groups: readonly GameGroup[] }) => {
  const [tab, setTab] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const groupOf = useMemo(() => {
    const map = new Map<string, number>();
    groups.forEach((group, i) => group.games.forEach((game) => map.set(gameSlug(game.name), i)));
    return map;
  }, [groups]);

  const groupById = useMemo(() => new Map(groups.map((group, i) => [group.id, i] as const)), [groups]);

  /** A game's #hash: show its list, then scroll to its card (a hidden card can't be scrolled to). */
  const reveal = useCallback(
    (hash: string) => {
      const slug = decodeURIComponent(hash.replace(/^#/, ""));
      const listIndex = groupById.get(slug);
      if (listIndex !== undefined) {
        // An old list link (#sports-games): show that list, then go to the Games section.
        flushSync(() => {
          setOpenIndex(null);
          setTab(listIndex);
        });
        document.getElementById("games")?.scrollIntoView({ block: "start" });
        return;
      }
      const group = groupOf.get(slug);
      if (group === undefined) return;
      flushSync(() => {
        setOpenIndex(null);
        setTab(group);
      });
      document.getElementById(slug)?.scrollIntoView({ block: "start" });
    },
    [groupOf, groupById],
  );

  useEffect(() => {
    const frame = requestAnimationFrame(() => reveal(window.location.hash));
    const onHashChange = () => reveal(window.location.hash);
    // A link to the hash already in the address bar fires no hashchange (a footer link clicked twice).
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href^='#']") : null;
      if (link instanceof HTMLAnchorElement && link.hash === window.location.hash) reveal(link.hash);
    };
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, [reveal]);

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = groups.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: i === last ? 0 : i + 1,
      ArrowLeft: i === 0 ? last : i - 1,
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const active = groups[tab] ?? groups[0];

  /** Closing returns focus to the card of the game last shown (prev/next may have moved it). */
  const close = () => {
    const game = openIndex === null ? undefined : active.games[openIndex];
    setOpenIndex(null);
    if (game) document.querySelector<HTMLButtonElement>(`#${gameSlug(game.name)} button`)?.focus();
  };

  return (
    <div>
      <h2 id="games-heading" className="mb-6 text-caption font-black uppercase tracking-widest text-cyan-400">Games</h2>

      <div
        role="tablist"
        aria-labelledby="games-heading"
        className="grid w-full grid-cols-2 gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1 sm:inline-grid sm:w-auto"
      >
        {groups.map((group, i) => (
          <button
            key={group.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${group.id}-tab`}
            aria-selected={i === tab}
            aria-controls={`${group.id}-panel`}
            tabIndex={i === tab ? 0 : -1}
            onClick={() => setTab(i)}
            onKeyDown={(event) => onTabKey(event, i)}
            className={`min-h-12 !rounded-full !border-0 px-4 py-2 text-center text-sm !font-black leading-tight transition-colors sm:px-6 sm:text-base ${
              i === tab ? "bg-cyan-400 text-slate-950" : "bg-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            {group.label}
          </button>
        ))}
      </div>

      {groups.map((group, i) => (
        <div
          key={group.id}
          role="tabpanel"
          id={`${group.id}-panel`}
          aria-labelledby={`${group.id}-tab`}
          hidden={i !== tab}
          className="mt-6"
        >
          <p className="mb-8 max-w-3xl text-lg leading-relaxed text-slate-400">{group.subtitle}</p>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
            {group.games.map((game, gameIndex) => (
              <GameCard key={game.name} game={game} onOpen={() => setOpenIndex(gameIndex)} />
            ))}
            {group.moreComingSoon && <MoreComingSoon />}
          </ul>
        </div>
      ))}

      <GameDetail
        games={active.games}
        index={openIndex}
        groupLabel={active.label}
        onNavigate={setOpenIndex}
        onClose={close}
      />
    </div>
  );
};
