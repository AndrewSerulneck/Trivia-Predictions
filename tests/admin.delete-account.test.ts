import { beforeEach, describe, expect, it, vi } from "vitest";

// Admin Players page Delete (docs/admin-simplification-plan.md CR-A.3, finding F2): deleteAdminAccount runs the
// player self-delete cleanup by account id (RPC delete_player_account_by_account), never a plain accounts delete,
// and an auth user with an email (a partner) is never deleted.

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  getUserById: vi.fn(),
  deleteUser: vi.fn(),
  authUserIsUnreferenced: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: mocks.rpc,
    from: mocks.from,
    auth: { admin: { getUserById: mocks.getUserById, deleteUser: mocks.deleteUser } },
  },
}));
vi.mock("@/lib/stripe", () => ({ stripe: null }));
vi.mock("@/lib/signupSweep", () => ({ authUserIsUnreferenced: mocks.authUserIsUnreferenced }));

import { deleteAdminAccount } from "@/lib/admin";

const ACCOUNT = "33333333-3333-3333-3333-333333333333";
const AUTH_ANON = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const AUTH_EMAIL = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

describe("deleteAdminAccount", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.authUserIsUnreferenced.mockResolvedValue({ ok: true, unreferenced: true, referencedBy: null });
    mocks.getUserById.mockImplementation(async (id: string) => ({
      data: { user: { id, email: id === AUTH_EMAIL ? "owner@example.com" : undefined } },
      error: null,
    }));
    mocks.deleteUser.mockResolvedValue({ data: {}, error: null });
  });

  it("runs the account-deletion RPC, not a plain accounts delete", async () => {
    mocks.rpc.mockResolvedValue({ data: { outcome: "deleted", unreferenced_auth_ids: [AUTH_ANON] }, error: null });
    await deleteAdminAccount(ACCOUNT);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("delete_player_account_by_account", { p_account_id: ACCOUNT });
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.deleteUser).toHaveBeenCalledExactlyOnceWith(AUTH_ANON);
  });

  it("never deletes an auth user that has an email", async () => {
    mocks.rpc.mockResolvedValue({ data: { outcome: "deleted", unreferenced_auth_ids: [AUTH_EMAIL] }, error: null });
    await deleteAdminAccount(ACCOUNT);
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("treats an already-gone account as done and throws when the RPC fails", async () => {
    mocks.rpc.mockResolvedValue({ data: { outcome: "not_found" }, error: null });
    await expect(deleteAdminAccount(ACCOUNT)).resolves.toBeUndefined();
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "boom" } });
    await expect(deleteAdminAccount(ACCOUNT)).rejects.toThrow("Failed to delete account.");
    await expect(deleteAdminAccount("  ")).rejects.toThrow("Account id is required.");
  });
});
