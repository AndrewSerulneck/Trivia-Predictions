# TV logo reveal: code review (CR1) handoff (2026-12-29)

## For Andrew
I reviewed the whole logo change and tried to break it. **The logo can't get stuck on a bar's TV**: it always goes within
15 seconds. I found five small bugs, none of them live, because nothing has shipped:

1. In Try demo, the new apps play the logo a second time.
2. On very weak Wi-Fi, the Fire Stick logo can go away a few seconds before the bar's screen is there.
3. On Vega sticks, holding a remote button through the logo can open the menu or close the app.
4. In a web browser on a slow TV, the chime can sound after the logo has gone.
5. On a very slow Vega stick, the chime's sound player isn't closed properly.

**What I need from you:** your OK to fix them (CR1.1, CR1.2, CR1.3). Then it can ship. I'd fix all three first.

## For the next agent

**1. Next phase: CR1.1**, then CR1.2 and CR1.3, as written in `docs/tv-logo-reveal-plan.md` ("Findings of the code
review"). They **wait for Andrew's OK**. After them: Ship. Out of scope until Ship: any push, store build or version bump.

**2. Starting state.** Branch `feat/tv-logo-reveal`, worktree `.claude/worktrees/tv-logo-reveal`, based on `dd0d0710`,
which was still the tip of `origin/main` on 2026-12-29. Local commits only. This phase changed documents only: the plan
and this note. No data, migration, env var or cron change. Fire OS is still 1.1.1 / vc6, Vega 1.1.2 / build 4.

**3. Decisions.** L1–L11 are settled. Made in this review:
- Try demo gets no web logo anywhere, not only in the new apps: opening it isn't the app appearing (L1), and one rule is
  simpler than detecting the app version.
- CR1.2 is Fire OS only. Vega reports the new page when the old one moves on, so its logo already waits.
- None of the five is a live problem, so nothing was fixed or shipped early.

**4. Files changed:** `docs/tv-logo-reveal-plan.md` (status, phase table, findings, CR1.1–CR1.3 details) and this file.

**5. Facts and traps.**
- Fire OS's WebView calls `onPageStarted` only when the new page's first bytes arrive. Vega calls `onLoadStart` at once.
- The live `/tv-app` always finishes loading before it moves to the display: 9 ms, 38 ms and 53 ms before, at full speed,
  2 Mbps and 1 Mbps. The display's first bytes then came within 0.45 s, so F3 needs a much worse connection than those.
- Vega key events: a held ☰ gives `eventKeyAction` 0 about 0.5 s after the press, then every 0.2 s, and 1 on release.
  Back gives 0, 1 and `hardwareBackPress` together, on release.
- OK held over the logo also reached the shell after the cover had gone. Whether the web page then acted on it wasn't
  checked; the WebView has the focus by then, so assume yes.
- The Virtual Device couldn't load a plain-http page from this Mac, so a slow server can't be tested there.
- The first log lines after a Vega launch are missing. In a throwaway copy, delaying the first load by 5 s shows them.
- Don't leave temporary files in the repo while `npm run lint` runs: it fails when one disappears.
- The Android TV emulator still has a test build that opens `http://10.0.2.2:3127`. `adb install -r` replaces it.
  The build folder and the Virtual Device have the normal builds back.

**6. Build, run, test.** On the committed code: `npx vitest run` 11,882 passed, 13 skipped; `npm run lint` and
`npx tsc --noEmit` pass; `./gradlew … testDebugUnitTest` passes. Commands: `native-tv/README.md`, `native-tv-vega/README.md`.

| Finding | How it was shown |
|---|---|
| F1 | Throwaway test: `<TvDemo />` at `/tv-app/demo?intro=skip` mounts `tv-logo-reveal` and sends "ready" at once |
| F2 | Throwaway test: `initialize()` resolves after `ring()`; 10 minutes later 0 plays, 0 `deinitialize` |
| F3 | Emulator (API 29): playing 21.47, **lifting 25.99**, page ready 30.16. When the page moved on before it finished loading, the logo held correctly |
| F4 | Virtual Device, instrumented copy: ☰ repeats arrived with the cover down; a Back held through the end reached `ownBack` and left the app |
| F5 | Throwaway test: a cue run 1,020 ms late still plays, and is never paused |

To repeat F3, run this with `node`, then `./gradlew assembleDebug -PtvStartUrl=http://10.0.2.2:3127/tv-app`, install, open
the app, and read `adb logcat -s HightopTV`. "lifting" must come after "page ready".

```js
import http from "node:http";
http.createServer((q, r) => {
  const html = (b) => { r.writeHead(200, { "content-type": "text/html" }); r.end(b); };
  if (q.url.startsWith("/tv-app")) return html(`TV-APP<script>addEventListener("load",()=>setTimeout(()=>location.replace("/venue/v1/screen?intro=skip"),150))</script>`);
  setTimeout(() => html(`DISPLAY<script>requestAnimationFrame(()=>requestAnimationFrame(()=>window.HightopTV?.screenReady?.()))</script>`), 8000);
}).listen(3127);
```

**Not verified:** a real Fire Stick or Vega stick (smoothness, sound, sleep and wake); whether F2 disturbs keep-awake;
the two "plausible" items in the plan.

**7. Waiting on Andrew:** his OK for CR1.1–CR1.3.

**8. First steps for CR1.1.** Write the three failing tests, then make the two changes. Model / effort: Sonnet 5.6 / medium.
CR1.2: Opus 5.6 / high. CR1.3: Opus 5.6 / medium.
