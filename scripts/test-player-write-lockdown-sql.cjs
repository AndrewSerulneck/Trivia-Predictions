#!/usr/bin/env node
// Isolated PostgreSQL check for the Pick 'Em Phase 7.1 / 7.1b lockdown migrations
// (docs/pickem-college-football-and-prize-plan.md §9 finding F1):
//   supabase/migrations/20261101150024_pickem_picks_server_only_writes.sql
//   supabase/migrations/20261101150026_users_server_only_writes.sql
// and for the trivia answer tables (docs/live-trivia-phone-hierarchy-plan.md, phase CR1.6):
//   supabase/migrations/20261231150736_trivia_answers_server_only_writes.sql
// and for the other games, prizes, challenges and notifications (same plan, phase CR1.7):
//   supabase/migrations/20261231153227_game_tables_server_only_writes.sql
// and for reading Category Blitz (same plan, phase CR1.9), applied last because the checks before it cover the reads:
//   supabase/migrations/20261231160604_category_blitz_server_only_reads.sql
// No network, no application imports, never touches Supabase. Runs on PGlite (devDependency):
//   npm run test:player-write-lockdown-sql
// or point at another copy: PICKEM_POINTS_PGLITE_MODULE=/path/to/node_modules/@electric-sql/pglite node scripts/test-player-write-lockdown-sql.cjs
//
// users and pickem_picks are minimal stand-ins carrying production's state before the fix: RLS on,
// the policies copied verbatim from 20260214153000_initial_schema.sql and
// 20260427113000_add_pickem_tables.sql, and the ALL grants from
// 20260923130841_explicit_api_grants_baseline.sql. What is proven: before the fix a signed-in
// player CAN forge a won pick and their own points (the hole is real); after it, insert / update /
// delete / truncate are refused for authenticated and anon; a player still reads their own rows
// (and only those); service_role still writes both tables.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { PGlite } = require(process.env.PICKEM_POINTS_PGLITE_MODULE || "@electric-sql/pglite");

const MIGRATIONS = [
  "supabase/migrations/20261101150024_pickem_picks_server_only_writes.sql",
  "supabase/migrations/20261101150026_users_server_only_writes.sql",
  "supabase/migrations/20261231150736_trivia_answers_server_only_writes.sql",
  "supabase/migrations/20261231153227_game_tables_server_only_writes.sql",
];
const CATEGORY_BLITZ_READS = "supabase/migrations/20261231160604_category_blitz_server_only_reads.sql";

// Each table as a minimal stand-in: its columns, one of the player's own rows to try to write, and
// production's policies (read on 2026-12-31). `write` policies are the ones the migrations drop.
const OWN_USER = "user_id in (select id from users where auth_id = auth.uid())";
const OWN_CARD = `card_id in (select id from sports_bingo_cards where ${OWN_USER})`;
const OWN_AUTH = "auth_id = (select auth.uid())";
const SAME_VENUE = "venue_id in (select venue_id from users where auth_id = (select auth.uid()))";
const OWN_CHALLENGE =
  "sender_user_id in (select id from users where auth_id = auth.uid()) or receiver_user_id in (select id from users where auth_id = auth.uid())";
const USER_ID = "user_id uuid not null references public.users(id) on delete cascade";

// `owner` names the row's owner column; `seed` is the rest of a seeded row, `forged` what a player would add.
const SERVER_ONLY_TABLES = [
  {
    table: "live_showdown_answers",
    schema: `${USER_ID}, is_correct boolean not null default false, points_awarded integer not null default 0`,
    read: ["Users can read own live showdown answers", OWN_USER],
    write: [["Users can insert own live showdown answers", "insert", OWN_USER]],
    forged: { is_correct: "true", points_awarded: "10" },
  },
  {
    table: "trivia_answers",
    schema: `${USER_ID}, is_correct boolean not null default false`,
    read: ["Users can read own trivia answers", OWN_USER],
    write: [["Users can insert own trivia answers", "insert", OWN_USER]],
    forged: { is_correct: "true" },
  },
  {
    table: "user_seen_questions",
    schema: `${USER_ID}, question_id text not null default 'q-1'`,
    read: ["Users can read own seen questions", OWN_USER],
    write: [["Users can insert own seen questions", "insert", OWN_USER]],
    forged: { question_id: "'q-2'" },
  },
  {
    table: "sports_bingo_cards",
    schema: `${USER_ID}, status text not null default 'active', reward_points integer not null default 0`,
    read: ["Users can read own sports bingo cards", OWN_USER],
    write: [
      ["Users can insert own sports bingo cards", "insert", OWN_USER],
      ["Users can update own sports bingo cards", "update", OWN_USER],
    ],
    forged: { status: "'won'", reward_points: "50" },
  },
  {
    table: "sports_bingo_squares",
    schema: `card_id uuid not null references public.sports_bingo_cards(id) on delete cascade, status text not null default 'pending'`,
    owner: "card_id",
    ownerValue: (userId) => `(select id from sports_bingo_cards where user_id = '${userId}' order by id limit 1)`,
    read: ["Users can read own sports bingo squares", OWN_CARD],
    write: [
      ["Users can insert own sports bingo squares", "insert", OWN_CARD],
      ["Users can update own sports bingo squares", "update", OWN_CARD],
    ],
    forged: { status: "'hit'" },
  },
  {
    table: "fantasy_entries",
    schema: `${USER_ID}, status text not null default 'pending', reward_points integer not null default 0`,
    read: ["Users can read own fantasy entries", OWN_USER],
    write: [
      ["Users can insert own fantasy entries", "insert", OWN_USER],
      ["Users can update own fantasy entries", "update", OWN_USER],
    ],
    forged: { status: "'final'", reward_points: "500" },
  },
  {
    table: "user_predictions",
    schema: `${USER_ID}, status text not null default 'pending', points integer not null default 0`,
    read: ["Users can read own predictions", OWN_USER],
    write: [["Users can insert own predictions", "insert", OWN_USER]],
    forged: { status: "'won'", points: "500" },
  },
  {
    table: "category_blitz_submissions",
    schema: `${USER_ID}, auth_id uuid, venue_id text not null default 'venue-a', points_awarded integer not null default 0`,
    authId: true,
    readsVenue: true,
    read: ["players can view submissions at their venue", SAME_VENUE],
    write: [["players can insert own submissions", "insert", OWN_AUTH]],
    forged: { points_awarded: "3" },
  },
  {
    table: "category_blitz_session_participants",
    schema: `${USER_ID}, auth_id uuid, venue_id text not null default 'venue-a'`,
    authId: true,
    readsVenue: true,
    read: ["players can view participants at their venue", SAME_VENUE],
    write: [["players can insert own presence", "insert", OWN_AUTH]],
    forged: { venue_id: "'venue-a'" },
  },
  {
    table: "challenge_invites",
    schema: `sender_user_id uuid not null references public.users(id) on delete cascade,
      receiver_user_id uuid references public.users(id) on delete cascade, status text not null default 'pending'`,
    owner: "sender_user_id",
    read: ["Users can read own challenges", OWN_CHALLENGE],
    write: [
      ["Users can create own challenges", "insert", "sender_user_id in (select id from users where auth_id = auth.uid())"],
      ["Users can update own challenges", "update", OWN_CHALLENGE],
    ],
    forged: { status: "'completed'" },
  },
  {
    table: "prize_wins",
    schema: `${USER_ID}, status text not null default 'awarded'`,
    read: ["Users can read own prize wins", OWN_USER],
    write: [["Users can claim own prize wins", "update", OWN_USER]],
    forged: { status: "'claimed'" },
  },
  {
    table: "notifications",
    schema: `${USER_ID}, read boolean not null default false`,
    read: ["Users can read own notifications", OWN_USER],
    write: [["Users can update own notifications", "update", OWN_USER]],
    forged: { read: "true" },
  },
];

const ownerColumn = (entry) => entry.owner ?? "user_id";
const ownerValue = (entry, userId) => (entry.ownerValue ? entry.ownerValue(userId) : `'${userId}'`);
/** One row belonging to `userId`, with `extra` columns on top. */
const insertRowSql = (entry, userId, authId, extra = {}) => {
  const row = { [ownerColumn(entry)]: ownerValue(entry, userId), ...(entry.authId ? { auth_id: `'${authId}'` } : {}), ...extra };
  return `insert into ${entry.table}(${Object.keys(row).join(", ")}) values (${Object.values(row).join(", ")})`;
};
const policySql = (table, [name, command, rule]) =>
  `create policy "${name}" on ${table} for ${command} ` +
  (command === "insert" ? `with check (${rule});` : `using (${rule}) with check (${rule});`);

const PLAYER_AUTH = "11111111-1111-1111-1111-111111111111";
const OTHER_AUTH = "22222222-2222-2222-2222-222222222222";
const PLAYER_USER = "aaaaaaaa-0000-0000-0000-000000000001";
const OTHER_USER = "aaaaaaaa-0000-0000-0000-000000000002";

const SCHEMA = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;

  create table public.users(
    id uuid primary key default gen_random_uuid(),
    auth_id uuid,
    username text not null,
    venue_id text not null,
    points integer not null default 0
  );
  create table public.pickem_picks(
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    venue_id text not null,
    game_id text not null,
    status text not null default 'pending',
    reward_points integer not null default 0,
    reward_claimed_at timestamptz
  );

  ${SERVER_ONLY_TABLES.map(
    ({ table, schema }) => `create table public.${table}(id uuid primary key default gen_random_uuid(), ${schema});`,
  ).join("\n  ")}

  alter table users enable row level security;
  drop policy if exists "Users can read own profiles" on users;
  create policy "Users can read own profiles"
    on users for select
    using (auth_id = auth.uid());
  drop policy if exists "Users can create own profiles" on users;
  create policy "Users can create own profiles"
    on users for insert
    with check (auth_id = auth.uid());
  drop policy if exists "Users can update own profiles" on users;
  create policy "Users can update own profiles"
    on users for update
    using (auth_id = auth.uid())
    with check (auth_id = auth.uid());

  alter table pickem_picks enable row level security;
  drop policy if exists "Users can read own pickem picks" on pickem_picks;
  create policy "Users can read own pickem picks"
    on pickem_picks for select
    using (user_id in (select id from users where auth_id = auth.uid()));
  drop policy if exists "Users can insert own pickem picks" on pickem_picks;
  create policy "Users can insert own pickem picks"
    on pickem_picks for insert
    with check (user_id in (select id from users where auth_id = auth.uid()));
  drop policy if exists "Users can update own pickem picks" on pickem_picks;
  create policy "Users can update own pickem picks"
    on pickem_picks for update
    using (user_id in (select id from users where auth_id = auth.uid()))
    with check (user_id in (select id from users where auth_id = auth.uid()));

  ${SERVER_ONLY_TABLES.map(
    ({ table, read, write }) => `
  alter table ${table} enable row level security;
  create policy "${read[0]}" on ${table} for select using (${read[1]});
  ${write.map((policy) => policySql(table, policy)).join("\n  ")}
  grant all privileges on table public.${table} to anon, authenticated, service_role;`,
  ).join("\n")}

  grant all privileges on table public.pickem_picks to anon;
  grant all privileges on table public.pickem_picks to authenticated;
  grant all privileges on table public.pickem_picks to service_role;
  grant all privileges on table public.users to anon;
  grant all privileges on table public.users to authenticated;
  grant all privileges on table public.users to service_role;
`;

const SEED = `
  insert into users(id, auth_id, username, venue_id, points) values
    ('${PLAYER_USER}', '${PLAYER_AUTH}', 'player', 'venue-a', 40),
    ('${OTHER_USER}', '${OTHER_AUTH}', 'other', 'venue-a', 70);
  insert into pickem_picks(user_id, venue_id, game_id, status, reward_points, reward_claimed_at) values
    ('${PLAYER_USER}', 'venue-a', 'g-lost', 'lost', 0, null),
    ('${PLAYER_USER}', 'venue-a', 'g-paid', 'won', 10, '2026-10-31T20:00:00Z'),
    ('${OTHER_USER}', 'venue-a', 'g-other', 'won', 10, '2026-10-31T20:00:00Z');
  ${SERVER_ONLY_TABLES.flatMap((entry) => [
    `${insertRowSql(entry, PLAYER_USER, PLAYER_AUTH)};`,
    `${insertRowSql(entry, OTHER_USER, OTHER_AUTH)};`,
  ]).join("\n  ")}
`;

const DENIED = /permission denied/i;

async function run() {
  const db = new PGlite();
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;

  // Runs `fn` as `role` (with a JWT sub when given), always returning to the superuser.
  const as = async (role, authId, fn) => {
    await db.exec(`set role ${role}`);
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [authId ?? ""]);
    try {
      return await fn();
    } finally {
      await db.exec(`reset role`);
      await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
    }
  };
  const player = (fn) => as("authenticated", PLAYER_AUTH, fn);

  // Every write a player could send through PostgREST, against their OWN rows (the case the
  // policies allowed).
  const forgeWonPick = () =>
    rows(`insert into pickem_picks(user_id, venue_id, game_id, status) values ($1, 'venue-a', 'g-forged', 'won')`, [PLAYER_USER]);
  const flipLostToWon = () => rows(`update pickem_picks set status = 'won' where game_id = 'g-lost'`);
  const unclaimPaidPick = () => rows(`update pickem_picks set reward_claimed_at = null where game_id = 'g-paid'`);
  const setOwnPoints = () => rows(`update users set points = 999999 where id = $1`, [PLAYER_USER]);
  const createProfile = () =>
    rows(`insert into users(auth_id, username, venue_id, points) values ($1, 'clone', 'venue-b', 5000)`, [PLAYER_AUTH]);

  const insertOwnRow = (entry) => rows(insertRowSql(entry, PLAYER_USER, PLAYER_AUTH, entry.forged));
  // Returns the rows it changed, so "before the fix" can tell a real write from an update of nothing.
  const updateOwnRow = ({ table, forged }) =>
    rows(`update ${table} set ${Object.entries(forged).map(([column, value]) => `${column} = ${value}`).join(", ")} returning id`);

  try {
    await db.exec(SCHEMA);
    await db.exec(SEED);

    // ── Before the fix: the hole is real (so the "after" checks below prove something) ───────────
    await db.exec("begin");
    await player(async () => {
      await forgeWonPick();
      await flipLostToWon();
      await unclaimPaidPick();
      await setOwnPoints();
      await createProfile();
      for (const entry of SERVER_ONLY_TABLES) {
        for (const [name, command] of entry.write) {
          if (command === "insert") await insertOwnRow(entry);
          else assert.ok((await updateOwnRow(entry)).length > 0, `${entry.table}: "${name}" let nothing through`);
        }
      }
    });
    assert.equal((await rows(`select count(*)::int as n from pickem_picks where status = 'won' and user_id = $1`, [PLAYER_USER]))[0].n, 3);
    assert.equal((await rows(`select points from users where id = $1`, [PLAYER_USER]))[0].points, 999999);
    await db.exec("rollback");
    console.log("ok - before the fix a signed-in player can forge a won pick, un-pay a pick, set own points, add a profile");

    for (const file of MIGRATIONS) await db.exec(fs.readFileSync(file, "utf8"));

    // ── After: every player write is refused ─────────────────────────────────────────────────────
    for (const [label, write] of [
      ["insert a won pick", forgeWonPick],
      ["flip a lost pick to won", flipLostToWon],
      ["un-pay a paid pick", unclaimPaidPick],
      ["delete own pick", () => rows(`delete from pickem_picks where game_id = 'g-lost'`)],
      ["truncate pickem_picks", () => rows(`truncate pickem_picks`)],
      ["set own points", setOwnPoints],
      ["create a profile", createProfile],
      ["delete own profile", () => rows(`delete from users where id = $1`, [PLAYER_USER])],
      ["truncate users", () => rows(`truncate users cascade`)],
      ...SERVER_ONLY_TABLES.flatMap((entry) => [
        [`insert into ${entry.table}`, () => insertOwnRow(entry)],
        [`update ${entry.table}`, () => updateOwnRow(entry)],
        [`delete from ${entry.table}`, () => rows(`delete from ${entry.table}`)],
        [`truncate ${entry.table}`, () => rows(`truncate ${entry.table}`)],
      ]),
    ]) {
      await assert.rejects(player(write), DENIED, `authenticated: ${label}`);
      await assert.rejects(as("anon", null, write), DENIED, `anon: ${label}`);
    }
    const unchanged = await rows(`select game_id, status, reward_claimed_at from pickem_picks where user_id = $1 order by game_id`, [PLAYER_USER]);
    assert.deepEqual(unchanged.map((row) => [row.game_id, row.status, row.reward_claimed_at !== null]), [
      ["g-lost", "lost", false],
      ["g-paid", "won", true],
    ]);
    assert.equal((await rows(`select points from users where id = $1`, [PLAYER_USER]))[0].points, 40);
    assert.equal((await rows(`select count(*)::int as n from users`))[0].n, 2);
    for (const { table } of SERVER_ONLY_TABLES) assert.equal((await rows(`select count(*)::int as n from ${table}`))[0].n, 2, table);
    console.log("ok - after the fix authenticated and anon can't insert, update, delete or truncate any of the tables");

    // The write policies are gone; the read policies stay.
    const policies = await rows(`select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by tablename, policyname`);
    assert.deepEqual(policies.map((row) => [row.tablename, row.policyname, row.cmd]), [
      ["pickem_picks", "Users can read own pickem picks", "SELECT"],
      ["users", "Users can read own profiles", "SELECT"],
      ...SERVER_ONLY_TABLES.map(({ table, read }) => [table, read[0], "SELECT"]),
    ].sort(([a], [b]) => (a < b ? -1 : 1)));
    for (const table of ["pickem_picks", "users", ...SERVER_ONLY_TABLES.map((entry) => entry.table)]) {
      for (const role of ["anon", "authenticated"]) {
        assert.equal((await rows(`select has_table_privilege($1, $2, 'SELECT') as ok`, [role, `public.${table}`]))[0].ok, true);
        for (const privilege of ["INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER"]) {
          assert.equal(
            (await rows(`select has_table_privilege($1, $2, $3) as ok`, [role, `public.${table}`, privilege]))[0].ok,
            false,
            `${role} ${privilege} on ${table}`,
          );
        }
      }
    }
    console.log("ok - only the read policies remain; anon/authenticated keep SELECT and nothing else");

    // ── Reads still work, scoped to the player's own rows ────────────────────────────────────────
    const ownPicks = await player(() => rows(`select game_id from pickem_picks order by game_id`));
    assert.deepEqual(ownPicks.map((row) => row.game_id), ["g-lost", "g-paid"]);
    const ownProfiles = await player(() => rows(`select id from users`));
    assert.deepEqual(ownProfiles.map((row) => row.id), [PLAYER_USER]);
    assert.equal((await as("anon", null, () => rows(`select count(*)::int as n from pickem_picks`)))[0].n, 0);
    for (const entry of SERVER_ONLY_TABLES) {
      const { table } = entry;
      const seen = await player(() => rows(`select t.${ownerColumn(entry)} = ${ownerValue(entry, PLAYER_USER)} as mine from ${table} t`));
      // Category Blitz shows a venue's players each other's rows, as it did before.
      assert.deepEqual(seen.map((row) => row.mine).sort(), entry.readsVenue ? [false, true] : [true], table);
      assert.equal((await as("anon", null, () => rows(`select count(*)::int as n from ${table}`)))[0].n, 0, table);
    }
    console.log("ok - a player still reads what they read before (their own rows; in Category Blitz, their venue's); anon sees none");

    // ── Category Blitz answers and participants: from here on, the server alone reads them ────────
    await db.exec(fs.readFileSync(CATEGORY_BLITZ_READS, "utf8"));
    for (const { table, readsVenue } of SERVER_ONLY_TABLES) {
      const count = () => rows(`select count(*)::int as n from ${table}`);
      if (readsVenue) {
        await assert.rejects(player(count), DENIED, `authenticated: read ${table}`);
        await assert.rejects(as("anon", null, count), DENIED, `anon: read ${table}`);
      } else assert.equal((await player(count))[0].n, 1, table);
      assert.equal((await as("service_role", null, count))[0].n, 2, table);
    }
    console.log("ok - only service_role reads the Category Blitz tables; the other reads are as before");

    // ── The server (service_role) still writes every table ───────────────────────────────────────
    await as("service_role", null, async () => {
      const [created] = await rows(`insert into users(auth_id, username, venue_id) values ($1, 'new', 'venue-b') returning id`, [OTHER_AUTH]);
      await rows(`update users set points = points + 10 where id = $1`, [created.id]);
      await rows(`insert into pickem_picks(user_id, venue_id, game_id) values ($1, 'venue-b', 'g-new')`, [created.id]);
      await rows(`update pickem_picks set status = 'won', reward_claimed_at = now(), reward_points = 10 where game_id = 'g-new'`);
      await rows(`delete from pickem_picks where game_id = 'g-new'`);
      await rows(`delete from users where id = $1`, [created.id]);
      for (const entry of SERVER_ONLY_TABLES) {
        await insertOwnRow(entry);
        await updateOwnRow(entry);
      }
      // Children before parents: a Bingo square belongs to a card.
      for (const { table } of [...SERVER_ONLY_TABLES].reverse()) await rows(`delete from ${table}`);
    });
    console.log("ok - service_role still inserts, updates and deletes every table");

    // ── Re-running the migrations is harmless ────────────────────────────────────────────────────
    for (const file of [...MIGRATIONS, CATEGORY_BLITZ_READS]) await db.exec(fs.readFileSync(file, "utf8"));
    console.log("ok - all the migrations re-run cleanly");
  } finally {
    await db.close();
  }
}

run().then(
  () => console.log("player write lockdown SQL: all checks passed"),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
