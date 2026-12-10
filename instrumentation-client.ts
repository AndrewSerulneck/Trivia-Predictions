import { initBotId } from "botid/client/core";

// Vercel BotID Basic (free) on the survey's arrival only (docs/crowd-sourced-plan.md CR3.1, F33).
initBotId({ protect: [{ path: "/api/ask/start", method: "POST" }] });
