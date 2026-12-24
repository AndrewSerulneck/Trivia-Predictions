#!/usr/bin/env node
/* Seed the Expenses tables from a private JSON file (docs/expenses-plan.md Phase 2). The file holds names, prices and
 * account names, so it stays outside this public repo.
 *
 *   node --env-file=.env.local scripts/expenses-seed.cjs <path>                    # dry run: what would change
 *   node --env-file=.env.local scripts/expenses-seed.cjs <path> --apply            # adds the missing rows
 *   node --env-file=.env.local scripts/expenses-seed.cjs <path> --apply --update   # also updates groups and sources
 *
 * Add --reread <provider> to read that service's closed months again, for a corrected figure. Changing how a source is
 * grouped or taxed with --update does the same by itself. Months before its tracked_from were entered by hand and stay
 * closed. The figures change the next time the Expenses page is opened; close it first.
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

/** A change to one of these makes a service's saved figures wrong. */
const RULE_COLUMNS = ['group_map', 'default_group', 'tax_bps', 'taxed_services'];

const parseArgs = argv => {
  const args = { file: '', apply: false, update: false, reread: [] };
  const left = [...argv];
  while (left.length > 0) {
    const arg = left.shift();
    if (arg === '--apply') args.apply = true;
    else if (arg === '--update') args.update = true;
    else if (arg === '--reread') {
      const provider = left.shift();
      if (!provider || provider.startsWith('--')) throw new Error('--reread needs a service.');
      args.reread.push(provider);
    } else if (arg.startsWith('--') || args.file) throw new Error(`Unknown argument: ${arg}`);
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

/** Opens a service's closed months and makes them due now (lib/expenses/summary.ts monthsToRead). */
const reopenMonths = async (client, { provider, tracked_from: from }, apply, log) => {
  const check = ({ data, error }) => {
    if (error) throw new Error(`${provider}: ${error.message}. Run again with --reread ${provider}.`);
    return data;
  };
  const rows = check(await client.from('expense_actuals').select('provider, month, is_final'));
  const closed = rows.filter(row => row.provider === provider && row.is_final && row.month >= from);
  const count = new Set(closed.map(row => row.month)).size;
  log(`${provider}: ${count} closed ${count === 1 ? 'month' : 'months'} to read again`);
  if (!apply) return;
  check(await client.from('expense_actuals').update({ is_final: false }).eq('provider', provider).gte('month', from));
  // Last, so a page opened in between can't use up the request before the months are open.
  check(await client.from('expense_sources').update({ last_attempt_at: null }).eq('provider', provider));
};

const run = async (client, seed, { apply, update, reread = [] }, log = console.log) => {
  const unknown = reread.find(provider => !seed.sources.some(source => source.provider === provider));
  if (unknown !== undefined) throw new Error(`Unknown service: ${unknown}`);
  const toReopen = new Map();
  for (const spec of TABLES) {
    const { data, error } = await client.from(spec.table).select(spec.columns.join(', '));
    if (error) throw new Error(`${spec.table}: ${error.message}`);
    const { add, differ } = planTable(spec, seed[spec.file], data);
    log(`${spec.table}: ${data.length} there, ${add.length} to add, ${differ.length} different`);
    for (const { row, columns } of differ) log(`  ${row[spec.key]}: ${columns.join(', ')}`);

    if (spec.file === 'sources') {
      const live = new Map(data.map(row => [row.provider, row]));
      for (const row of seed.sources) {
        const change = update ? differ.find(entry => entry.row === row) : undefined;
        const newRules = change?.columns.some(column => RULE_COLUMNS.includes(column));
        // Without --update the file's own tracked_from isn't in force.
        if (newRules || reread.includes(row.provider)) {
          toReopen.set(row.provider, update ? row : (live.get(row.provider) ?? row));
        }
      }
    }

    const write = [...add, ...(update && spec.canUpdate ? differ.map(entry => entry.row) : [])];
    if (!apply || write.length === 0) continue;
    const saved = await client.from(spec.table).upsert(write, { onConflict: spec.key });
    if (saved.error) throw new Error(`${spec.table}: ${saved.error.message}`);
    log(`  saved ${write.length}`);
  }
  for (const source of toReopen.values()) await reopenMonths(client, source, apply, log);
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
