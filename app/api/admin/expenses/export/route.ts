import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { currentExpenseMonth } from "@/lib/expenses/months";
import { expenseStore } from "@/lib/expenses/store";
import { yearCsv } from "@/lib/expenses/yearExport";

/** A year's saved figures as a spreadsheet. Reads the database only, never the services. */
export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: auth.status });

  const now = new Date();
  const year = new URL(request.url).searchParams.get("year") ?? "";
  if (!/^20\d{2}$/.test(year) || year > currentExpenseMonth(now).slice(0, 4)) {
    return NextResponse.json({ ok: false, error: "Invalid year." }, { status: 400 });
  }
  try {
    const data = await expenseStore.loadYear(Number(year));
    return new Response(yearCsv(data, Number(year), now), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="expenses-${year}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Couldn't load." }, { status: 500 });
  }
}
