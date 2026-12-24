import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { readFixedCostInput } from "@/lib/expenses/fixedCostInput";
import { currentExpenseMonth, firstDay, isExpenseMonth, lastDay } from "@/lib/expenses/months";
import { createReaders, refreshExpenses } from "@/lib/expenses/refresh";
import { expenseStore, saveFixedCosts } from "@/lib/expenses/store";
import { earliestMonth, overlapsAnotherPrice, planFixedCostEdit, startsNewPrice, summarizeMonth } from "@/lib/expenses/summary";

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

/** The month asked for: the current one if none is given; null if it isn't a month or hasn't started. */
const readMonth = (value: unknown, now: Date): string | null => {
  const current = currentExpenseMonth(now);
  if (value === null || value === undefined) return current;
  return typeof value === "string" && isExpenseMonth(value) && value <= current ? value : null;
};

/** One month's saved figures. With `refresh=1`, reads the services that are out of date instead. */
export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return fail("Unauthorized", auth.status);

  const url = new URL(request.url);
  const now = new Date();
  try {
    if (url.searchParams.get("refresh") === "1") {
      const readers = createReaders(request.headers.get("x-vercel-oidc-token"));
      const outcomes = await refreshExpenses({ readers, now });
      const changed = Object.values(outcomes).some((outcome) => outcome === "updated" || outcome === "failed");
      return NextResponse.json({ ok: true, changed });
    }

    const month = readMonth(url.searchParams.get("month"), now);
    if (!month) return fail("Invalid month.", 400);
    const data = await expenseStore.loadMonth(month);
    return NextResponse.json({
      ok: true,
      summary: summarizeMonth(data, month, now),
      earliestMonth: earliestMonth(data.sources, now),
    });
  } catch {
    return fail("Couldn't load.", 500);
  }
}

const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
};

/** Adds a fixed cost. */
export async function POST(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return fail("Unauthorized", auth.status);

  const body = await readBody(request);
  try {
    const { groups } = await expenseStore.loadMonth(currentExpenseMonth(new Date()));
    const input = readFixedCostInput(body, groups.map((group) => group.id));
    if ("error" in input) return fail(input.error, 400);
    const id = randomUUID();
    await saveFixedCosts([{ id, series_id: id, ...input.values }]);
    return NextResponse.json({ ok: true });
  } catch {
    return fail("Couldn't save.", 500);
  }
}

/** Edits a fixed cost, seen from `month`: a new price applies from there on. */
export async function PATCH(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return fail("Unauthorized", auth.status);

  const body = await readBody(request);
  const now = new Date();
  const month = readMonth(body.month, now);
  if (!month) return fail("Invalid month.", 400);

  try {
    const data = await expenseStore.loadMonth(month);
    const cost = data.fixedCosts.find((row) => row.id === body.id);
    if (!cost) return fail("Not found.", 404);
    // An out-of-date form could reopen a row that has since been split, and count the cost twice.
    const loadedEnd = typeof body.loadedEndsMonth === "string" ? lastDay(body.loadedEndsMonth) : null;
    if (loadedEnd !== cost.ends_on) return fail("Changed elsewhere. Reload.", 409);

    const input = readFixedCostInput(body, data.groups.map((group) => group.id));
    if ("error" in input) return fail(input.error, 400);
    const { ends_on: endsOn } = input.values;
    if (endsOn !== null && endsOn < firstDay(month) && startsNewPrice(cost, input.values, month)) {
      return fail("Ends is before the month you're changing.", 400);
    }
    const planned = planFixedCostEdit(cost, input.values, month, randomUUID());
    if (overlapsAnotherPrice(planned, data.fixedCosts)) return fail("Overlaps another price.", 400);
    await saveFixedCosts(planned);
    return NextResponse.json({ ok: true });
  } catch {
    return fail("Couldn't save.", 500);
  }
}
