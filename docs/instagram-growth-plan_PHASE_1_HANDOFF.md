# Instagram growth plan — Phase 1 handoff (mockups)

**For Andrew:** three selfie filters and three bar post styles are on a private page:
https://claude.ai/artifact/9QpFCLwY6y1i5TkYk4vrqz. Nothing in the app changed. Tell an agent your picks (Phase 2).

## For the next agent
- **Next:** Phase 2 is Andrew's. Record his picks as decisions in plan §3, then A2 (filters) or B2 (post engine).
- **State:** branch `feat/victory-selfie` from `a8989756`, worktree `.claude/worktrees/victory-selfie`, not pushed. No data changes.
- **Source:** `docs/instagram-growth-plan-mockups/` (see its README). `selfies.js` and `posts.js` hold every size, color and
  position at 1080 wide. 54 pictures; the script reports text under 34 px, cut off, or on the footer. It reported none.
- **Suggested to Andrew:** keep all three filters (players swipe) and open on House Lights; Full Photo for bars with photos and
  Bold Color for bars without.
- **Learned by looking:** a strong color tint over the whole photo makes skin look ill, so tint the edges and keep faces near
  neutral. Put titles below faces. Prize text is longer than game names: fit it, never let it overflow.
- **Port to canvas:** `mix-blend-mode` maps to `globalCompositeOperation` (soft-light, multiply, screen, overlay). The blurred
  background in filters 2 and 3 used CSS blur; `ctx.filter` is unreliable in Safari, so draw the photo very small and scale it up.
- **Not checked:** real phones, other bar names (long ones), prizes other than a gift card, other games.
- A scratch design named "Full-bleed selfie Instagram Story" (copy) and five AI photos are in Andrew's Canva; safe to delete.
