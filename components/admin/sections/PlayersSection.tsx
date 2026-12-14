"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Venue } from "@/types";
import { PaginationBar, TH, TD, TR } from "@/components/admin/AdminShell";

// Admin Players page (docs/admin-simplification-plan.md D3, Phase 2): one page to
// find any player. "All venues" lists every account (also those with no venue);
// a venue lists its players with points. Writes are the existing ones, unchanged:
// God Mode and delete via POST /api/admin (resource "accounts"), edits and point
// resets via PUT /api/admin/users/[id].

type AccountRow = {
  id: string;
  username: string;
  godMode: boolean;
  createdAt: string;
  venues: string[];
};

type PlayerRow = {
  id: string;
  username: string;
  venueId: string;
  points: number;
  isAdmin: boolean;
  createdAt: string;
  accountId: string | null;
  godMode: boolean;
};

type ListPayload<T> = { ok?: boolean; items?: T[]; total?: number; totalPages?: number; error?: string };

const PAGE_SIZE = 25;
const ALL_VENUES = "";

const joined = (iso: string) => new Date(iso).toLocaleDateString();

type PlayersSectionProps = { venues: Venue[] };

export const PlayersSection = ({ venues }: PlayersSectionProps) => {
  const [venueId, setVenueId] = useState(ALL_VENUES);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editPoints, setEditPoints] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const allVenues = venueId === ALL_VENUES;
  const latestRequest = useRef(0);

  const load = useCallback(async (targetVenueId: string, targetSearch: string, targetPage: number) => {
    const requestId = ++latestRequest.current;
    const isLatest = () => requestId === latestRequest.current;
    setLoading(true);
    setError("");
    setSelectedIds(new Set());
    setConfirmDeleteId(null);
    setEditingId(null);
    try {
      const params = new URLSearchParams({ page: String(targetPage), pageSize: String(PAGE_SIZE) });
      if (targetVenueId) params.set("venueId", targetVenueId);
      if (targetSearch) params.set("search", targetSearch);
      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: "no-store" });
      const payload = (await res.json()) as ListPayload<AccountRow | PlayerRow>;
      if (!isLatest()) return;
      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "Failed to load players.");
        return;
      }
      if (targetVenueId) {
        setPlayers((payload.items ?? []) as PlayerRow[]);
        setAccounts([]);
      } else {
        setAccounts((payload.items ?? []) as AccountRow[]);
        setPlayers([]);
      }
      setTotal(payload.total ?? 0);
      setTotalPages(payload.totalPages ?? 1);
    } catch {
      if (isLatest()) setError("Failed to load players.");
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(venueId, search, page);
  }, [load, venueId, search, page]);

  const changeVenue = (next: string) => {
    setNotice("");
    setPage(1);
    setVenueId(next);
  };

  const runSearch = () => {
    setNotice("");
    setPage(1);
    setSearch(searchInput.trim());
  };

  // ── Account writes (unchanged API) ──────────────────────────────────────

  const setGodMode = async (accountId: string, godMode: boolean) => {
    if (busyAccountId) return;
    setBusyAccountId(accountId);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: "accounts", action: "set-god-mode", accountId, godMode }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "Failed to update account.");
        return;
      }
      setAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, godMode } : a)));
      setPlayers((prev) => prev.map((p) => (p.accountId === accountId ? { ...p, godMode } : p)));
    } catch {
      setError("Failed to update account.");
    } finally {
      setBusyAccountId(null);
    }
  };

  const deleteAccount = async (accountId: string) => {
    setConfirmDeleteId(null);
    setBusyAccountId(accountId);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: "accounts", action: "delete", accountId }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "Failed to delete account.");
        return;
      }
      await load(venueId, search, page);
    } catch {
      setError("Failed to delete account.");
    } finally {
      setBusyAccountId(null);
    }
  };

  // ── Venue player writes (unchanged API) ─────────────────────────────────

  const startEdit = (player: PlayerRow) => {
    setNotice("");
    setError("");
    setEditingId(player.id);
    setEditUsername(player.username);
    setEditPoints(String(player.points));
  };

  const saveEdit = async (userId: string) => {
    const points = Number(editPoints);
    if (!editUsername.trim()) {
      setError("Username is required.");
      return;
    }
    if (!Number.isInteger(points) || points < 0) {
      setError("Points must be a whole number, 0 or more.");
      return;
    }
    setEditBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: editUsername.trim(), points }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "Failed to update player.");
        return;
      }
      await load(venueId, search, page);
      setNotice("Saved.");
    } catch {
      setError("Failed to update player.");
    } finally {
      setEditBusy(false);
    }
  };

  const allOnPageSelected = players.length > 0 && players.every((p) => selectedIds.has(p.id));

  const toggleAll = () => setSelectedIds(allOnPageSelected ? new Set() : new Set(players.map((p) => p.id)));

  const toggleRow = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const resetSelectedPoints = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Reset points to 0 for ${selectedIds.size} player(s)?`)) return;
    setBulkBusy(true);
    setError("");
    setNotice("");
    try {
      const results = await Promise.all(
        Array.from(selectedIds).map((userId) =>
          fetch(`/api/admin/users/${userId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ points: 0 }),
          }).then((res) => res.ok)
        )
      );
      await load(venueId, search, page);
      if (results.every(Boolean)) setNotice("Saved.");
      else setError("Some points were not reset.");
    } catch {
      setError("Some points were not reset.");
    } finally {
      setBulkBusy(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  const godModeButton = (accountId: string | null, on: boolean) =>
    accountId ? (
      <button
        type="button"
        onClick={() => void setGodMode(accountId, !on)}
        disabled={Boolean(busyAccountId)}
        className={[
          "rounded-full px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50",
          on ? "bg-amber-100 text-amber-800 hover:bg-amber-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200",
        ].join(" ")}
      >
        {on ? "On" : "Off"}
      </button>
    ) : (
      <span className="text-slate-300">—</span>
    );

  const deleteControl = (accountId: string | null) => {
    if (!accountId) return null;
    if (confirmDeleteId === accountId) {
      return (
        <span className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => void deleteAccount(accountId)}
            className="rounded bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
          >
            Delete account
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteId(null)}
            className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
          >
            Cancel
          </button>
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setConfirmDeleteId(accountId)}
        disabled={busyAccountId === accountId}
        className="rounded px-2.5 py-1 text-xs font-semibold text-red-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
      >
        Delete
      </button>
    );
  };

  const columnCount = allVenues ? 5 : 7;
  const rowCount = allVenues ? accounts.length : players.length;

  return (
    <div className="space-y-4 rounded-lg bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-3 px-6 pt-4">
        <select
          aria-label="Venue"
          value={venueId}
          onChange={(e) => changeVenue(e.target.value)}
          className="h-9 rounded border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
        >
          <option value={ALL_VENUES}>All venues</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search username"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") runSearch();
          }}
          placeholder="Username"
          className="h-9 w-56 rounded border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={runSearch}
          className="h-9 rounded bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Search
        </button>
        <span className="ml-auto text-sm text-slate-500">{total.toLocaleString()}</span>
      </div>

      {!allVenues && selectedIds.size > 0 && (
        <div className="mx-6 flex items-center gap-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm">
          <span className="font-medium text-indigo-800">{selectedIds.size} selected</span>
          <button
            type="button"
            onClick={() => void resetSelectedPoints()}
            disabled={bulkBusy}
            className="font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
          >
            Reset points
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            disabled={bulkBusy}
            className="ml-auto text-slate-500 hover:text-slate-700 disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      )}

      {error && <div className="mx-6 rounded bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}
      {notice && <div className="mx-6 rounded bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{notice}</div>}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              {!allVenues && (
                <th className={`${TH} w-10`}>
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allOnPageSelected}
                    onChange={toggleAll}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                </th>
              )}
              <th className={TH}>Username</th>
              {allVenues ? <th className={TH}>Venues</th> : <th className={TH}>Points</th>}
              <th className={TH}>Joined</th>
              <th className={`${TH} text-center`}>God Mode</th>
              {!allVenues && <th className={TH} aria-label="Edit" />}
              <th className={TH} aria-label="Delete" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columnCount} className="py-10 text-center text-sm text-slate-400">
                  Loading…
                </td>
              </tr>
            ) : rowCount === 0 ? (
              <tr>
                <td colSpan={columnCount} className="py-10 text-center text-sm text-slate-400">
                  No players.
                </td>
              </tr>
            ) : allVenues ? (
              accounts.map((account) => (
                <tr key={account.id} className={TR}>
                  <td className={`${TD} font-medium text-slate-900`}>{account.username}</td>
                  <td className={`${TD} text-slate-500`}>{account.venues.join(", ") || "—"}</td>
                  <td className={`${TD} text-slate-400`}>{joined(account.createdAt)}</td>
                  <td className={`${TD} text-center`}>{godModeButton(account.id, account.godMode)}</td>
                  <td className={`${TD} text-right`}>{deleteControl(account.id)}</td>
                </tr>
              ))
            ) : (
              players.map((player) => {
                const editing = editingId === player.id;
                return (
                  <tr key={player.id} className={TR}>
                    <td className={`${TD} w-10`}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${player.username}`}
                        checked={selectedIds.has(player.id)}
                        onChange={() => toggleRow(player.id)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    </td>
                    <td className={TD}>
                      {editing ? (
                        <input
                          type="text"
                          aria-label="Username"
                          value={editUsername}
                          onChange={(e) => setEditUsername(e.target.value)}
                          className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none focus:border-indigo-500"
                        />
                      ) : (
                        <span className="font-medium text-slate-900">
                          {player.username}
                          {player.isAdmin && (
                            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                              Admin
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className={TD}>
                      {editing ? (
                        <input
                          type="number"
                          aria-label="Points"
                          min={0}
                          value={editPoints}
                          onChange={(e) => setEditPoints(e.target.value)}
                          className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none focus:border-indigo-500"
                        />
                      ) : (
                        <span className="tabular-nums">{player.points.toLocaleString()}</span>
                      )}
                    </td>
                    <td className={`${TD} text-slate-400`}>{joined(player.createdAt)}</td>
                    <td className={`${TD} text-center`}>{godModeButton(player.accountId, player.godMode)}</td>
                    <td className={`${TD} text-right`}>
                      {editing ? (
                        <span className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void saveEdit(player.id)}
                            disabled={editBusy}
                            className="rounded bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={editBusy}
                            className="rounded border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(player)}
                          className="rounded border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                    <td className={`${TD} text-right`}>{deleteControl(player.accountId)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <PaginationBar page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPageChange={setPage} />
      )}
    </div>
  );
};
