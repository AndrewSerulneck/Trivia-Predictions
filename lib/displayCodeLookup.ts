import "server-only";

import { parseDisplayCode } from "@/lib/displayCode";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * The venue behind a 4-character display code, or null (malformed, unknown, or the lookup failed).
 * One indexed read (`venues_display_code_key`). The ONE lookup, shared by the short link `/tv/<code>`
 * (app/tv/[code]/route.ts) and the TV app's typed code (app/api/tv-app/display-code/route.ts).
 * The code only reveals the display, which is already public.
 */
export const findVenueIdByDisplayCode = async (raw: string): Promise<string | null> => {
  const code = parseDisplayCode(raw);
  if (!code || !supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from("venues")
    .select("id")
    .eq("display_code", code)
    .maybeSingle<{ id: string }>();
  if (error || !data) return null;
  return data.id;
};

/**
 * The same one read, plus the name the venue's display already shows (`display_name`, else `name`), so a TV can ask
 * "Connect to <name>?" before switching (docs/tv-remote-control-plan.md Phase 7, D8).
 * A venue whose display is off (`screen_enabled` false) is null too: connecting would leave the TV on a 404.
 */
export const findVenueByDisplayCode = async (raw: string): Promise<{ id: string; name: string } | null> => {
  const code = parseDisplayCode(raw);
  if (!code || !supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from("venues")
    .select("id, name, display_name, screen_enabled")
    .eq("display_code", code)
    .maybeSingle<{ id: string; name: string | null; display_name: string | null; screen_enabled: boolean | null }>();
  if (error || !data || data.screen_enabled === false) return null;
  const name = String(data.display_name ?? "").trim() || String(data.name ?? "").trim();
  return { id: data.id, name };
};
