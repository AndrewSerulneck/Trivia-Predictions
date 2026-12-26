"use client";

import { ExternalLink, Tv } from "lucide-react";
import { FIRE_TV_APP_NAME, FIRE_TV_STICK_SHOP_URL } from "@/lib/tvApp";

// What to order to show the games on a TV (docs/partner-dashboard-cleanup-plan.md Phase 14). Amazon sells it,
// not us: a plain link out, never a catalog product, a price or a cart line. No Amazon logo or product photo
// (public/brand/stores/README.md covers only the Appstore badge).

export const FireTvStickLink = () => (
  <section
    aria-labelledby="fire-tv-stick-heading"
    data-fire-tv-stick
    className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex sm:items-center sm:gap-5"
  >
    <div className="mx-auto flex h-28 w-28 shrink-0 items-center justify-center sm:mx-0">
      <Tv aria-hidden="true" className="h-16 w-16 text-slate-900" strokeWidth={1.5} />
    </div>
    <div className="mt-3 min-w-0 sm:mt-0">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Sold by Amazon</p>
      <h4 id="fire-tv-stick-heading" className="text-lg font-black leading-tight text-slate-900">
        Amazon Fire TV Stick
      </h4>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">
        Shows our games on your TV. Get one for each TV, then add the {FIRE_TV_APP_NAME} app to it.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={FIRE_TV_STICK_SHOP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-black text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          Shop on Amazon
        </a>
      </div>
    </div>
  </section>
);
