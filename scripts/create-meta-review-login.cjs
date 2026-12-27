// Makes the partner sign-in for Hightop Demo Bar, the hidden venue Meta's App Review uses
// (docs/instagram-growth-plan_M2_SUBMISSION.md section 6). Asks for the password without showing it, and never prints or saves it.
// Only ever creates: an email or a venue that is already taken stops it (auth.users is shared with players).
//
//   node --env-file=<path to .env.local> scripts/create-meta-review-login.cjs

const readline = require("node:readline");
const { createClient } = require("@supabase/supabase-js");

const VENUE_ID = "venue-hightop-demo-bar";
const EMAIL = "meta-review@hightopchallenge.com";
const OWNER_NAME = "Hightop Demo Bar";
const MIN_LENGTH = 12;

const askHidden = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(question);
    rl._writeToOutput = () => {};
    rl.question("", (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const main = async () => {
  if (!process.stdin.isTTY) stop("Run this in a terminal.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) stop("Missing settings: check the --env-file path.");
  const db = createClient(url, key, { auth: { persistSession: false } });

  const venue = await db.from("venues").select("id").eq("id", VENUE_ID).maybeSingle();
  if (venue.error || !venue.data) stop("Hightop Demo Bar doesn't exist yet.");
  const link = await db.from("venue_owner_venues").select("venue_id").eq("venue_id", VENUE_ID);
  if (link.error) stop("Couldn't check the venue. Nothing was created.");
  if (link.data.length > 0) stop("Hightop Demo Bar already has a sign-in. Nothing was changed.");

  // The sign-in page trims what is typed, so a password with a space at either end could never work.
  const password = (await askHidden(`Choose a password for ${EMAIL} (${MIN_LENGTH}+ characters, not one you use elsewhere): `)).trim();
  if (password.length < MIN_LENGTH) stop(`Too short: use at least ${MIN_LENGTH} characters. Nothing was created.`);
  if ((await askHidden("Type it again: ")).trim() !== password) stop("They don't match. Nothing was created.");

  const made = await db.auth.admin.createUser({ email: EMAIL, password, email_confirm: true });
  if (made.error || !made.data.user) stop(`Couldn't create the sign-in: ${made.error?.message ?? "unknown error"}`);
  const authId = made.data.user.id;

  const owner = await db.from("venue_owners").insert({ auth_id: authId, email: EMAIL, name: OWNER_NAME }).select("id").single();
  const linked = owner.error ? owner : await db.from("venue_owner_venues").insert({ owner_id: owner.data.id, venue_id: VENUE_ID });
  if (linked.error) {
    // Undo only what this run made.
    if (owner.data) await db.from("venue_owners").delete().eq("id", owner.data.id);
    await db.auth.admin.deleteUser(authId);
    stop(`Couldn't finish: ${linked.error.message}. Nothing was kept.`);
  }
  console.log(`Done. Sign in with ${EMAIL}.`);
};

void main();
