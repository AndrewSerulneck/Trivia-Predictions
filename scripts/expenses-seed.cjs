#!/usr/bin/env node
/* Seed the Expenses tables from a private JSON file (docs/expenses-plan.md Phase 2). The file holds names, prices and
 * account names, so it stays outside this public repo.
 *
 *   node --env-file=.env.local scripts/expenses-seed.cjs <path>                    # dry run: what would change
 *   node --env-file=.env.local scripts/expenses-seed.cjs <path> --apply            # adds the missing rows
 *   node --env-file=.env.local scripts/expenses-seed.cjs <path> --apply --update   # also updates groups and sources
 *
 * Shape: { groups: [...], fixed_costs: [...], sources: [...] }, rows as in the migrations. Every fixed cost needs its own
 * fixed uuid. Its series_id is that same uuid, or, for another price of the same cost, the first row's. Running it twice
 * changes nothing. It never changes or removes a fixed cost that is already there, so
 * prices edited on the page always win. Output is row keys and column names only, no values.
 */
const fs = require('node:fs');
const { isDeepStrictEqual } = require('node:util');

const TABLES = [
  { file: 'groups', table: 'expense_groups', key: 'id', columns: ['id', 'label', 'sort'], canUpdate: true },
  {
    file: 'sources',
    table: 'expense_sources',
    key: 'provider',
    columns: ['provider', 'label', 'group_map', 'default_group', 'tax_bps', 'taxed_services', 'tracked_from'],
    canUpdate: true,
  },
  {
    file: 'fixed_costs',
    table: 'expense_fixed_costs',
    key: 'id',
    columns: ['id', 'series_id', 'name', 'group_id', 'amount_cents', 'cycle', 'starts_on', 'ends_on'],
    canUpdate: false,
  },
];

const parseArgs = argv => {
  const args = { file: '', apply: false, update: false };
  for (const arg of argv) {
    if (arg === '--apply') args.apply = true;
    else if (arg === '--update') args.update = true;
    else if (arg.startsWith('--') || args.file) throw new Error(`Unknown argument: ${arg}`);
    else args.file = arg;
  }
  if (!args.file) throw new Error('Give the path of the private seed file.');
  return args;
};

/** Stops on a missing or misspelled column, so a forgotten price can't slip in as unknown. */
const checkSeed = seed => {
  for (const { file, key, columns } of TABLES) {
    const rows = seed[file];
    if (!Array.isArray(rows)) throw new Error(`Missing list: ${file}`);
    rows.forEach((row, i) => {
      if (!isDeepStrictEqual(Object.keys(row).sort(), [...columns].sort())) throw new Error(`${file}[${i}]: wrong columns`);
    });
    if (new Set(rows.map(row => row[key])).size !== rows.length) throw new Error(`${file}: repeated ${key}`);
  }
  const groups = new Set(seed.groups.map(group => group.id));
  const used = [
    ...seed.fixed_costs.map(cost => cost.group_id),
    ...seed.sources.flatMap(source => [source.default_group, ...Object.values(source.group_map)]),
  ];
  const unknown = used.find(id => !groups.has(id));
  if (unknown !== undefined) throw new Error('A row uses a group that is not in the file.');
  return seed;
};

/** What differs between the file and one table. */
const planTable = ({ key, columns }, rows, existing) => {
  const byKey = new Map(existing.map(row => [row[key], row]));
  const add = rows.filter(row => !byKey.has(row[key]));
  const differ = rows
    .filter(row => byKey.has(row[key]))
    .map(row => ({ row, columns: columns.filter(c => !isDeepStrictEqual(row[c], byKey.get(row[key])[c])) }))
    .filter(entry => entry.columns.length > 0);
  return { add, differ };
};

const run = async (client, seed, { apply, update }, log = console.log) => {
  for (const spec of TABLES) {
    const { data, error } = await client.from(spec.table).select(spec.columns.join(', '));
    if (error) throw new Error(`${spec.table}: ${error.message}`);
    const { add, differ } = planTable(spec, seed[spec.file], data);
    log(`${spec.table}: ${data.length} there, ${add.length} to add, ${differ.length} different`);
    for (const { row, columns } of differ) log(`  ${row[spec.key]}: ${columns.join(', ')}`);

    const write = [...add, ...(update && spec.canUpdate ? differ.map(entry => entry.row) : [])];
    if (!apply || write.length === 0) continue;
    const saved = await client.from(spec.table).upsert(write, { onConflict: spec.key });
    if (saved.error) throw new Error(`${spec.table}: ${saved.error.message}`);
    log(`  saved ${write.length}`);
  }
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const seed = checkSeed(JSON.parse(fs.readFileSync(args.file, 'utf8')));
  const { createClient } = require('@supabase/supabase-js');
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await run(client, seed, args);
  if (!args.apply) console.log('Dry run. Nothing saved.');
};

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { checkSeed, parseArgs, planTable, run };
