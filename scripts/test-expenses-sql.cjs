#!/usr/bin/env node
// Isolated PostgreSQL check for the Expenses migrations (docs/expenses-plan.md Phase 4.1). No network, no application
// imports, never touches Supabase. Runs on PGlite (devDependency):
//   npm run test:expenses-sql
//
// What is proven: existing rows of one cost are joined and the rest stay apart; a price change saves in one upsert,
// whatever the row order; adding twice keeps the first; two prices for one cost can't cover the same month; and only the server can read the table.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");

const migration = (name) => {
  const file = fs.readdirSync("supabase/migrations").find((entry) => entry.endsWith(`_${name}.sql`));
  return fs.readFileSync(`supabase/migrations/${file}`, "utf8");
};
const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

async function run() {
  const db = new PGlite({ extensions: { btree_gist } });
  try {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema extensions;");
    await db.exec(migration("expenses"));
    // Made-up names and prices: this repo is public.
    await db.exec(`
      insert into expense_groups values ('one', 'One', 1), ('two', 'Two', 2);
      insert into expense_fixed_costs (id, name, group_id, amount_cents, cycle, starts_on, ends_on) values
        ('${id(2)}', 'Widgets', 'one', 200, 'monthly', '2030-02-01', null),
        ('${id(1)}', 'Widgets', 'one', 100, 'monthly', '2030-01-01', '2030-01-31'),
        ('${id(3)}', 'Widgets', 'two', 300, 'monthly', '2030-01-01', null),
        ('${id(4)}', 'Gadgets', 'one', 400, 'yearly', '2030-01-01', null);
    `);
    await db.exec(migration("expenses_price_series"));
    await db.exec(migration("expenses_accountant"));
    const { rows: defaults } = await db.query("select distinct purpose, is_estimate from expense_fixed_costs");
    assert.deepEqual(defaults, [{ purpose: "", is_estimate: false }]);

    const rows = async () =>
      (await db.query("select id, series_id, starts_on::text, ends_on::text from expense_fixed_costs order by id")).rows;
    assert.deepEqual((await rows()).map((row) => row.series_id), [id(1), id(1), id(3), id(4)]);

    // As the server saves: one upsert on id, as service_role, which has no rights on the extension's schema.
    const upsert = async (...costs) => {
      const values = costs.map(
        ([n, series, starts, ends]) =>
          `('${id(n)}', '${id(series)}', 'Any', 'one', 500, 'monthly', '${starts}', ${ends ? `'${ends}'` : "null"})`,
      );
      await db.exec("set role service_role");
      try {
        await db.exec(`
          insert into public.expense_fixed_costs (id, series_id, name, group_id, amount_cents, cycle, starts_on, ends_on)
          values ${values.join(", ")}
          on conflict (id) do update set starts_on = excluded.starts_on, ends_on = excluded.ends_on;
        `);
      } finally {
        await db.exec("reset role");
      }
    };
    const refused = async (...costs) => {
      const before = await rows();
      await assert.rejects(upsert(...costs), { code: "23P01" });
      assert.deepEqual(await rows(), before);
    };

    // A price change, with the new row listed last and then first.
    await upsert([2, 1, "2030-02-01", "2030-05-31"], [5, 1, "2030-06-01", null]);
    await upsert([6, 1, "2030-09-01", null], [5, 1, "2030-06-01", "2030-08-31"]);
    // History before the first row.
    await upsert([7, 1, "2029-09-01", "2029-12-31"]);

    // The old price set to run on for ever; the new price started a month early; one month shared; two new rows.
    await refused([2, 1, "2030-02-01", null]);
    await refused([6, 1, "2030-08-01", null]);
    await refused([8, 1, "2029-12-01", "2029-12-31"]);
    await refused([8, 8, "2030-01-01", null], [9, 8, "2030-03-01", null]);

    // Adding, tried twice: the second insert does nothing, even with other values, and the constraint stays quiet.
    const add = async (amount) => {
      await db.exec("set role service_role");
      try {
        await db.exec(`
          insert into public.expense_fixed_costs (id, series_id, name, group_id, amount_cents, cycle, starts_on)
          values ('${id(10)}', '${id(10)}', 'Extra', 'one', ${amount}, 'monthly', '2030-01-01')
          on conflict (id) do nothing;
        `);
      } finally {
        await db.exec("reset role");
      }
    };
    await add(700);
    await add(700);
    await add(900);
    const { rows: added } = await db.query("select amount_cents from expense_fixed_costs where id = $1", [id(10)]);
    assert.deepEqual(added, [{ amount_cents: 700 }]);

    await assert.rejects(
      db.exec("insert into expense_fixed_costs (name, group_id, cycle, starts_on) values ('Any', 'one', 'monthly', '2030-01-01')"),
      { code: "23502" },
    );

    for (const role of ["anon", "authenticated"]) {
      const { rows: found } = await db.query("select has_table_privilege($1, 'public.expense_fixed_costs', 'select') as ok", [role]);
      assert.equal(found[0].ok, false, role);
    }
    console.log("expenses SQL: all checks passed");
  } finally {
    await db.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
