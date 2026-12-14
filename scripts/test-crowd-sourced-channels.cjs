#!/usr/bin/env node
/**
 * Crowd Sourced: who can listen and who can send (docs/crowd-sourced-plan.md Phase 4 step 3). Real clients against the
 * real project, on random one-off topics. Writes nothing to the database and signs nobody in.
 *
 *   node --env-file=.env.local scripts/test-crowd-sourced-channels.cjs
 *
 * Passes only once 20261130132019_crowd_sourced_realtime.sql and 20261214011219_crowd_sourced_tv_channel.sql (the TV
 * channel) are applied.
 */
const { randomBytes } = require("node:crypto");
const { createClient } = require("@supabase/supabase-js");

const env = (name) => {
  const value = (process.env[name] ?? "").trim().replace(/^"+|"+$/g, "");
  if (!value) throw new Error(`${name} is not set.`);
  return value;
};
const URL_ = env("NEXT_PUBLIC_SUPABASE_URL").replace(".supabase.com", ".supabase.co");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const listener = createClient(URL_, env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), options);
const attacker = createClient(URL_, env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), options);
const server = createClient(URL_, env("SUPABASE_SERVICE_ROLE_KEY"), options);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const secret = () => randomBytes(18).toString("base64url");

const join = (client, topic, isPrivate, heard = []) =>
  new Promise((resolve) => {
    const channel = client.channel(topic, { config: { private: isPrivate, broadcast: { ack: true } } });
    const timer = setTimeout(() => resolve({ channel, heard, status: "TIMED_OUT" }), 10_000);
    channel.on("broadcast", { event: "*" }, (m) => heard.push(m.payload?.from)).subscribe((status) => {
      clearTimeout(timer);
      resolve({ channel, heard, status });
    });
  });

const rest = async (client, topic, isPrivate, from) => {
  const channel = client.channel(topic, { config: { private: isPrivate } });
  const result = await channel.httpSend("state", { from }).catch((e) => `refused: ${e?.message ?? e}`);
  return typeof result === "string" ? result : "accepted";
};

const main = async () => {
  let failed = 0;
  const check = (name, ok, detail = "") => {
    if (!ok) failed += 1;
    console.log(`${ok ? "ok  " : "FAIL"}  ${name}${detail ? ` (${detail})` : ""}`);
  };
  const game = `crowd-sourced:game:${secret()}`;
  const team = `crowd-sourced:team:${secret()}`;

  const mine = await join(listener, game, true);
  check("a player can listen to a private game channel", mine.status === "SUBSCRIBED", mine.status);
  const teamMate = await join(listener, team, true);
  check("a teammate can listen to the team channel", teamMate.status === "SUBSCRIBED", teamMate.status);

  const sent = await rest(server, game, true, "server");
  await rest(server, team, true, "server");
  await wait(2500);
  check("the server's message arrives", mine.heard.includes("server"), `send ${sent}`);
  check("the server's team message arrives", teamMate.heard.includes("server"));

  // The attacker knows the game's channel name, as any player does.
  const intruder = await join(attacker, game, true);
  const socket = intruder.status === "SUBSCRIBED"
    ? await intruder.channel.send({ type: "broadcast", event: "state", payload: { from: "attacker-socket" } })
    : intruder.status;
  await attacker.removeChannel(intruder.channel);
  const overRest = await rest(attacker, game, true, "attacker-rest");
  await attacker.removeChannel(attacker.channel(game));
  const fake = await join(attacker, game, false);
  const overPublic = await fake.channel.send({ type: "broadcast", event: "state", payload: { from: "attacker-public" } });
  await wait(2500);
  check("a player can't send over the socket", !mine.heard.includes("attacker-socket"), `${socket}`);
  check("a player can't send over REST", !mine.heard.includes("attacker-rest"), overRest);
  check("a public channel of the same name doesn't reach it", !mine.heard.includes("attacker-public"), `${overPublic}`);

  // The other team's channel name is secret: guesses and wildcards must hear nothing.
  await attacker.removeChannel(fake.channel);
  const guesses = [];
  for (const topic of ["crowd-sourced:team:%", "crowd-sourced:team:*", "crowd-sourced:%", `${team.slice(0, -1)}_`]) {
    guesses.push((await join(attacker, topic, true)).heard);
  }
  const asPublic = await join(attacker, team, false);
  await rest(server, team, true, "server-second");
  await wait(2500);
  check("teammates still hear the second idea", teamMate.heard.includes("server-second"));
  check("the other team can't hear it by guessing", guesses.every((heard) => heard.length === 0) && asPublic.heard.length === 0);

  // The bar's TV (TV display plan D3a): anyone may listen to a game's TV channel, only the server may send.
  const tv = `crowd-sourced:tv:${secret()}`;
  const screen = await join(listener, tv, true);
  check("a TV can listen to its private channel", screen.status === "SUBSCRIBED", screen.status);
  const tvSent = await rest(server, tv, true, "server");
  const viewer = await join(attacker, tv, true);
  const overTvSocket = viewer.status === "SUBSCRIBED"
    ? await viewer.channel.send({ type: "broadcast", event: "state", payload: { from: "attacker-socket" } })
    : viewer.status;
  await attacker.removeChannel(viewer.channel);
  const overTvRest = await rest(attacker, tv, true, "attacker-rest");
  await wait(2500);
  check("the server's message reaches the TV", screen.heard.includes("server"), `send ${tvSent}`);
  check("a visitor can't send to the TV over the socket", !screen.heard.includes("attacker-socket"), `${overTvSocket}`);
  check("a visitor can't send to the TV over REST", !screen.heard.includes("attacker-rest"), overTvRest);
  const wrongShape = await join(attacker, `crowd-sourced:tv:${secret()}x`, true);
  check("only the TV channel's name shape is opened", wrongShape.status !== "SUBSCRIBED", wrongShape.status);

  const outside = await join(attacker, `somewhere-else:${secret()}`, true);
  check("no other private channel was opened up", outside.status !== "SUBSCRIBED", outside.status);

  // For the record: what a plain public channel (every other game's kind) allows today.
  const open = `crowd-sourced-public-check:${secret()}`;
  const openListener = await join(listener, open, false);
  const openSender = await join(attacker, open, false);
  await openSender.channel.send({ type: "broadcast", event: "state", payload: { from: "attacker" } });
  await wait(2000);
  console.log(`note  a public channel lets any visitor send: ${openListener.heard.includes("attacker") ? "yes" : "no"}`);

  for (const client of [listener, attacker, server]) await client.removeAllChannels();
  console.log(failed ? `${failed} check(s) failed.` : "All checks passed.");
  process.exit(failed ? 1 : 0);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
