// Shared by the Account Settings rows (app/owner/account).

export const GENERIC_ERROR = "Something went wrong. Please try again.";

export type OwnerAccount = { id: string; name: string; email: string; alertEmails: boolean };

export type AccountReply = { ok: boolean; owner?: OwnerAccount; error?: string; code?: string };

export type Feedback = { kind: "success" | "error"; text: string };

export const labelClass = "block text-caption font-black uppercase tracking-wider text-ht-muted";
export const inputClass =
  "min-h-11 w-full rounded-xl border border-ht-elevated-2 bg-ht-elevated px-3 text-sm font-semibold text-ht-primary outline-none transition focus:border-ht-cyan-400";
// `!`: app/globals.css gives every bare button a border and weight 600, and on small phones its own side
// padding; only the `:not(:disabled)` form is specific enough to beat that last one.
export const saveClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl !border-0 bg-ht-cyan-500 px-6 [&:not(:disabled)]:!px-6 text-sm !font-black text-slate-950 shadow-ht-glow-cyan transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";
/** "Change email" / "Change password": opens the form, so it stays quieter than Save. */
export const openFormClass =
  "inline-flex min-h-11 items-center justify-center self-start rounded-xl !border !border-ht-elevated-2 bg-ht-elevated px-5 [&:not(:disabled)]:!px-5 text-sm !font-black text-ht-primary transition active:translate-y-px";
export const textLinkClass =
  "min-h-11 self-start !border-0 [&:not(:disabled)]:!px-0 text-sm !font-black text-ht-cyan-300 underline underline-offset-4 disabled:opacity-60";

/**
 * The reply's body, and whether the partner has been signed out. A wrong current password is ALSO a
 * 401, so only a 401 that names a reason (lib/ownerAuthCodes.ts) means "go sign in".
 */
export const readReply = async (response: Response): Promise<{ data: AccountReply; signedOut: boolean }> => {
  const data = (await response.json().catch(() => ({ ok: false }))) as AccountReply;
  return { data, signedOut: response.status === 401 && Boolean(data.code) };
};
