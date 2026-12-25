// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real hook on the real client library, over a stand-in socket that answers every join (docs/tv-channels-plan.md F9).
// The fault was in how the library closes its socket, so a mocked client can't show it.
type Frame = [joinRef: string | null, ref: string | null, topic: string, event: string, payload: unknown];
const wire = vi.hoisted(() => ({ joins: [] as string[], leaves: [] as string[], sockets: [] as { readyState: number; say: (frame: unknown[]) => void }[] }));

vi.mock("@/lib/supabase", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  class FakeSocket {
    readyState = 0;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onclose: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      wire.sockets.push(this);
      setTimeout(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        this.onopen?.();
      }, 0);
    }
    say(frame: unknown[]) {
      if (this.readyState === 1) this.onmessage?.({ data: JSON.stringify(frame) });
    }
    send(data: string) {
      const [joinRef, ref, topic, event] = JSON.parse(data) as Frame;
      if (event === "phx_join") wire.joins.push(topic);
      if (event === "phx_leave") wire.leaves.push(topic);
      setTimeout(() => this.say([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }]), 0);
    }
    close() {
      this.readyState = 3;
    }
  }
  return {
    supabase: createClient("http://realtime.test", "anon-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { transport: FakeSocket as never },
    }),
  };
});
const { usePrivateChannel } = await import("@/components/crowd-sourced/usePrivateChannel");
const { supabase } = await import("@/lib/supabase");

const A = "crowd-sourced:tv:a";
const B = "crowd-sourced:tv:b";
const onStatus = vi.fn();
const onMessage = vi.fn();
const Listener = ({ name }: { name: string | null }) => {
  usePrivateChannel(name, "tv", onMessage, onStatus);
  return null;
};
const pause = (ms: number) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
const live = () => waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(true), { timeout: 4_000 });
const openA = async () => {
  const shown = render(createElement(Listener, { name: A }));
  await live();
  expect(wire.joins).toEqual([`realtime:${A}`]);
  return shown;
};

beforeEach(async () => {
  await supabase!.removeAllChannels();
  await new Promise((done) => setTimeout(done, 150)); // The library takes up to 100 ms to finish closing.
  wire.joins.length = 0;
  wire.leaves.length = 0;
  wire.sockets.length = 0;
});
afterEach(() => cleanup());

describe("a private channel, when its name changes", () => {
  it("opens the next one, and its messages arrive", async () => {
    const shown = await openA();
    shown.rerender(createElement(Listener, { name: B }));
    await live();
    expect(wire.joins).toEqual([`realtime:${A}`, `realtime:${B}`]);
    act(() => wire.sockets.at(-1)!.say([null, null, `realtime:${B}`, "broadcast", { type: "broadcast", event: "tv", payload: { version: 2 } }]));
    expect(onMessage).toHaveBeenCalledExactlyOnceWith({ version: 2 });
  });

  it("opens only the last of several quick changes", async () => {
    const shown = await openA();
    shown.rerender(createElement(Listener, { name: B }));
    await pause(20);
    shown.rerender(createElement(Listener, { name: A }));
    await pause(20);
    shown.rerender(createElement(Listener, { name: B }));
    await live();
    await pause(200);
    expect(onStatus).toHaveBeenLastCalledWith(true);
    expect(supabase!.getChannels().map((c) => c.topic)).toEqual([`realtime:${B}`]);
    expect(wire.joins.filter((topic) => topic === `realtime:${B}`)).toHaveLength(1);
  });

  it("opens nothing if the screen goes while the old one is closing", async () => {
    const shown = await openA();
    shown.rerender(createElement(Listener, { name: B }));
    await pause(20);
    shown.unmount();
    await pause(250);
    expect(wire.joins).toEqual([`realtime:${A}`]);
    expect(supabase!.getChannels()).toEqual([]);
    expect(onStatus).toHaveBeenLastCalledWith(false);
  });
});
