"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminField, adminLabel } from "@/lib/adminStyles";
import { getErrorMessage } from "@/lib/errors";
import { appliesTo } from "@/lib/questionVarietyCells";
import type { VarietyCategories, VarietyGame, VarietyOverview, VarietyOverviewCategory, VarietyReport } from "@/types/questionVariety";

// Admin -> Trivia Questions -> Variety (docs/speed-trivia-backlog-and-quality-plan.md Phase 4a, D14).
// Each category's areas with a question count per era; thin cells are tinted. The daily writer is sent to the
// least-covered cells, so adding an area here steers tomorrow's questions.

const ENDPOINT = "/api/admin/trivia/variety";
const GAME_LABELS: Record<VarietyGame, string> = { speed: "Speed Trivia", live: "Live Trivia" };

type Payload = { categories: VarietyCategories; report: VarietyReport; columns: string[] };

const send = async (body: unknown) => {
  const response = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Couldn't save. Try again.");
};

/** A cell is thin when it's empty or under half the category's even share. */
export const thinThreshold = (report: VarietyReport, columns: string[]): number => {
  let cells = 0;
  let total = 0;
  for (const area of report.areas) {
    if (!area.active) continue;
    for (const era of columns) {
      if (!appliesTo(area.eras, era)) continue;
      cells++;
      total += area.counts[era] ?? 0;
    }
  }
  return cells ? total / cells / 2 : 0;
};

const BAR_WIDTHS = ["w-0", "w-[10%]", "w-[20%]", "w-[30%]", "w-[40%]", "w-[50%]", "w-[60%]", "w-[70%]", "w-[80%]", "w-[90%]", "w-full"];

/** Bar width class for a count against the category's largest area (always a visible sliver when above 0). */
export const barWidth = (total: number, max: number): string =>
  !total || !max ? BAR_WIDTHS[0] : BAR_WIDTHS[Math.max(1, Math.round((total / max) * 10))];

/** An overview area is thin when it holds under half the even share of its category's active areas. */
export const thinAreas = (category: VarietyOverviewCategory): Set<string> => {
  const active = category.areas.filter((area) => area.active);
  const half = active.length ? active.reduce((sum, area) => sum + area.total, 0) / active.length / 2 : 0;
  return new Set(active.filter((area) => area.total <= half).map((area) => area.id));
};

/** Header line: totals per game and the share of tagged questions that map to an area. */
export const overviewHeader = (overview: VarietyOverview): string => {
  const sum = (game: VarietyGame, key: "tagged" | "unmapped") => overview[game].reduce((total, row) => total + row[key], 0);
  const tagged = sum("live", "tagged") + sum("speed", "tagged");
  const unmapped = sum("live", "unmapped") + sum("speed", "unmapped");
  const mapped = tagged ? Math.round(((tagged - unmapped) / tagged) * 100) : 0;
  return `Live ${sum("live", "tagged").toLocaleString("en-US")} · Speed ${sum("speed", "tagged").toLocaleString("en-US")} · ${mapped}% mapped`;
};

/** Darker cell for a bigger count, in three steps. */
const shade = (count: number, max: number): string =>
  !max ? "" : count >= max * 0.66 ? "bg-slate-200" : count >= max * 0.33 ? "bg-slate-100" : "";

export const TriviaVarietySection = () => {
  const [game, setGame] = useState<VarietyGame>("speed");
  const [category, setCategory] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [overview, setOverview] = useState<VarietyOverview | null>(null);
  const [view, setView] = useState<"overview" | "detail">("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [name, setName] = useState("");
  const [eras, setEras] = useState<string[]>([]);
  const [note, setNote] = useState("");
  // Only the latest request may set state (load and loadOverview share it).
  const latest = useRef(0);

  const load = useCallback(async (nextGame: VarietyGame, nextCategory: string) => {
    const mine = ++latest.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ game: nextGame, ...(nextCategory ? { category: nextCategory } : {}) });
      const response = await fetch(`${ENDPOINT}?${params}`, { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as Partial<Payload> & { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok || !payload.report || !payload.categories || !payload.columns) {
        throw new Error(payload.error ?? "Variety is unavailable. Try again.");
      }
      if (mine !== latest.current) return;
      setData({ categories: payload.categories, report: payload.report, columns: payload.columns });
      setCategory(payload.report.category);
    } catch (err) {
      if (mine === latest.current) setError(getErrorMessage(err, "Variety is unavailable. Try again."));
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    const mine = ++latest.current;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${ENDPOINT}?overview=1`, { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; overview?: VarietyOverview };
      if (!response.ok || !payload.ok || !payload.overview) throw new Error(payload.error ?? "Variety is unavailable. Try again.");
      if (mine !== latest.current) return;
      setOverview(payload.overview);
    } catch (err) {
      if (mine === latest.current) setError(getErrorMessage(err, "Variety is unavailable. Try again."));
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const openCategory = (nextGame: VarietyGame, nextCategory: string) => {
    setGame(nextGame);
    setCategory(nextCategory);
    setData(null);
    setEras([]);
    setView("detail");
    void load(nextGame, nextCategory);
  };

  const backToOverview = () => {
    setView("overview");
    setSaved("");
    void loadOverview();
  };

  const report = data?.report ?? null;
  const columns = useMemo(() => data?.columns ?? [], [data]);
  const thin = useMemo(() => (report ? thinThreshold(report, columns) : 0), [report, columns]);
  const maxCell = useMemo(() => Math.max(0, ...(report?.areas.flatMap((area) => Object.values(area.counts)) ?? [])), [report]);

  const run = async (body: Record<string, unknown>, after?: () => void) => {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await send({ game, category, ...body });
      after?.();
      setSaved("Saved.");
      await load(game, category);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't save. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const addArea = () =>
    void run({ action: "add", name, eras, note }, () => {
      setName("");
      setEras([]);
      setNote("");
    });

  if (view === "overview") {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Variety</h2>
          {overview ? <p className="mt-2 text-sm text-slate-600" data-testid="variety-header">{overviewHeader(overview)}</p> : null}
        </div>
        {error ? <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
        {loading && !overview ? <p className="py-10 text-center text-sm text-slate-400">Loading…</p> : null}
        {overview ? (Object.keys(GAME_LABELS) as VarietyGame[]).map((value) => (
          <section key={value} className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">{GAME_LABELS[value]}</h3>
            <div className="grid gap-3 lg:grid-cols-2">
              {overview[value].map((row) => {
                const thin = thinAreas(row);
                const max = Math.max(0, ...row.areas.map((area) => area.total));
                return (
                  <button key={row.category} type="button" data-testid={`overview-${value}-${row.category}`}
                    onClick={() => openCategory(value, row.category)}
                    className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-indigo-300">
                    <span className="flex justify-between gap-3 text-sm font-semibold text-slate-900">
                      <span>{row.category}</span>
                      <span className="tabular-nums">{row.tagged.toLocaleString("en-US")}</span>
                    </span>
                    {row.unmapped || row.untagged ? (
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {row.unmapped ? `${row.unmapped} unmapped` : ""}
                        {row.unmapped && row.untagged ? " · " : ""}
                        {row.untagged ? `${row.untagged} untagged` : ""}
                      </span>
                    ) : null}
                    <span className="mt-3 block space-y-1">
                      {row.areas.map((area) => (
                        <span key={area.id} data-thin={thin.has(area.id) || undefined}
                          className={`grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-2 text-xs ${area.active ? "text-slate-700" : "text-slate-400"}`}>
                          <span className="truncate">{area.name}</span>
                          <span className="block h-2 rounded bg-slate-100">
                            <span className={`block h-2 rounded ${thin.has(area.id) ? "bg-indigo-300" : "bg-indigo-600"} ${barWidth(area.total, max)}`} />
                          </span>
                          <span className={`text-right tabular-nums ${thin.has(area.id) ? "font-semibold text-indigo-700" : ""}`}>{area.total}</span>
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Variety</h2>
          <button type="button" onClick={backToOverview} disabled={busy}
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700">All categories</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={adminLabel} htmlFor="variety-game">Game</label>
            <select id="variety-game" className={adminField} value={game} disabled={loading || busy}
              onChange={(event) => {
                const next = event.target.value as VarietyGame;
                setGame(next);
                setEras([]);
                void load(next, "");
              }}>
              {(Object.keys(GAME_LABELS) as VarietyGame[]).map((value) => <option key={value} value={value}>{GAME_LABELS[value]}</option>)}
            </select>
          </div>
          <div>
            <label className={adminLabel} htmlFor="variety-category">Category</label>
            <select id="variety-category" className={adminField} value={category} disabled={loading || busy || !data}
              onChange={(event) => {
                setCategory(event.target.value);
                setEras([]);
                void load(game, event.target.value);
              }}>
              {(data?.categories[game] ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
        </div>
        {report ? (
          <p className="mt-4 text-sm text-slate-600" data-testid="variety-summary">
            {report.tagged} tagged
            {report.untagged ? ` · ${report.untagged} untagged` : ""}
            {report.unmapped ? ` · ${report.unmapped} unmapped` : ""}
            {report.top5Share !== null ? ` · Top 5 subjects ${Math.round(report.top5Share * 100)}%` : ""}
          </p>
        ) : null}
      </div>

      {error ? <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {saved ? <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700" role="status">{saved}</div> : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading && !report ? <p className="py-10 text-center text-sm text-slate-400">Loading…</p> : null}
        {report && !report.areas.length ? <p className="py-10 text-center text-sm text-slate-500">No areas yet.</p> : null}
        {report && report.areas.length ? (
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Area</th>
                {columns.map((era) => <th key={era} className="px-2 py-3 text-center">{era}</th>)}
                <th className="px-2 py-3 text-center">Total</th>
                <th className="px-4 py-3 text-right">On</th>
              </tr>
            </thead>
            <tbody>
              {report.areas.map((area) => (
                <tr key={area.id} className={`border-b border-slate-100 ${area.active ? "" : "text-slate-400"}`}>
                  <td className="px-4 py-2">
                    <span className="font-medium">{area.name}</span>
                    {area.note ? <span className="block text-xs text-slate-500">{area.note}</span> : null}
                  </td>
                  {columns.map((era) => {
                    if (!appliesTo(area.eras, era)) return <td key={era} className="px-2 py-2 text-center text-slate-300">·</td>;
                    const count = area.counts[era] ?? 0;
                    const isThin = area.active && count <= thin;
                    return (
                      <td key={era} data-thin={isThin || undefined}
                        className={`px-2 py-2 text-center tabular-nums ${isThin ? "bg-indigo-50 font-semibold text-indigo-700" : shade(count, maxCell)}`}>
                        {count}
                      </td>
                    );
                  })}
                  <td data-testid="row-total" className="px-2 py-2 text-center font-semibold tabular-nums">
                    {columns.reduce((sum, era) => sum + (appliesTo(area.eras, era) ? area.counts[era] ?? 0 : 0), 0)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button type="button" role="switch" aria-checked={area.active} aria-label={`${area.name} on`} disabled={busy || loading}
                      onClick={() => void run({ action: "toggle", id: area.id, active: !area.active })}
                      className={`inline-flex h-6 w-11 items-center rounded-full px-0.5 transition ${area.active ? "bg-indigo-600" : "bg-slate-300"}`}>
                      <span className={`h-5 w-5 rounded-full bg-white shadow transition ${area.active ? "translate-x-5" : ""}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-4 py-2">Total</td>
                {columns.map((era) => (
                  <td key={era} data-testid="column-total" className="px-2 py-2 text-center tabular-nums">
                    {report.areas.reduce((sum, area) => sum + (appliesTo(area.eras, era) ? area.counts[era] ?? 0 : 0), 0)}
                  </td>
                ))}
                <td data-testid="grand-total" className="px-2 py-2 text-center tabular-nums">
                  {report.areas.reduce((sum, area) => sum + columns.reduce((inner, era) => inner + (appliesTo(area.eras, era) ? area.counts[era] ?? 0 : 0), 0), 0)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        ) : null}
      </div>

      {report ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            onSubmit={(event) => { event.preventDefault(); addArea(); }}>
            <h3 className="text-sm font-semibold text-slate-900">Add area</h3>
            <div>
              <label className={adminLabel} htmlFor="variety-name">Name</label>
              <input id="variety-name" className={adminField} value={name} maxLength={80} disabled={busy || loading}
                onChange={(event) => setName(event.target.value)} />
            </div>
            <fieldset>
              <legend className={adminLabel}>Eras</legend>
              <div className="flex flex-wrap gap-2">
                {report.eraSet.map((era) => (
                  <label key={era} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-sm text-slate-700">
                    <input type="checkbox" checked={eras.includes(era)} disabled={busy || loading}
                      onChange={(event) => setEras((prev) => event.target.checked ? [...prev, era] : prev.filter((value) => value !== era))} />
                    {era}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label className={adminLabel} htmlFor="variety-note">Note</label>
              <input id="variety-note" className={adminField} value={note} maxLength={200} disabled={busy || loading}
                onChange={(event) => setNote(event.target.value)} />
            </div>
            <button type="submit" disabled={busy || !name.trim() || !eras.length}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Add
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Top subjects</h3>
            {report.topSubjects.length ? (
              <ol className="mt-3 space-y-1 text-sm text-slate-700">
                {report.topSubjects.map((subject) => (
                  <li key={subject.subject} className="flex justify-between gap-3">
                    <span>{subject.subject}</span>
                    <span className="tabular-nums text-slate-500">{subject.count}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-slate-500">None yet.</p>}
          </div>
        </div>
      ) : null}
    </div>
  );
};
