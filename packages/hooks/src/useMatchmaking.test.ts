import { EventEmitter } from "node:events";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Socket } from "socket.io-client";
import { ChatMode, ClientSocketEvent, ServerSocketEvent, SessionEndReason } from "@nepchat/types";
import { MatchmakingStatus, useMatchmaking } from "./useMatchmaking.js";

class FakeSocket extends EventEmitter {
  connected = false;
  readonly emitted: Array<{ event: string; payload: unknown }> = [];

  override emit(event: string, payload?: unknown): boolean {
    this.emitted.push({ event, payload });
    return true;
  }

  serverEmit(event: string, payload?: unknown): void {
    super.emit(event, payload);
  }

  simulateReconnect(): void {
    this.connected = false;
    super.emit("disconnect");
    this.connected = true;
    super.emit("connect");
  }
}

function asSocket(fake: FakeSocket): Socket {
  return fake as unknown as Socket;
}

describe("useMatchmaking reconnect resync", () => {
  it("does not treat the initial connection as a reconnect", () => {
    const fake = new FakeSocket();
    const { result } = renderHook(() => useMatchmaking(asSocket(fake)));

    act(() => fake.serverEmit("connect"));

    expect(result.current.status).toBe(MatchmakingStatus.Idle);
    expect(fake.emitted).toHaveLength(0);
  });

  it("re-emits queue:join with the last mode after a reconnect while searching", () => {
    const fake = new FakeSocket();
    const { result } = renderHook(() => useMatchmaking(asSocket(fake)));

    act(() => fake.serverEmit("connect"));
    act(() => result.current.join(ChatMode.Video));
    expect(result.current.status).toBe(MatchmakingStatus.Searching);
    fake.emitted.length = 0;

    act(() => fake.simulateReconnect());

    expect(fake.emitted).toContainEqual({
      event: ClientSocketEvent.JoinQueue,
      payload: { mode: ChatMode.Video },
    });
    expect(result.current.status).toBe(MatchmakingStatus.Searching);
  });

  it("resolves to Ended with PeerDisconnected after a reconnect mid-call, instead of staying stuck", () => {
    const fake = new FakeSocket();
    const { result } = renderHook(() => useMatchmaking(asSocket(fake)));

    act(() => fake.serverEmit("connect"));
    act(() =>
      fake.serverEmit(ServerSocketEvent.Matched, {
        sessionId: "session-1",
        mode: ChatMode.Video,
        isInitiator: true,
        shouldSampleRemote: false,
      }),
    );
    expect(result.current.status).toBe(MatchmakingStatus.Matched);

    act(() => fake.simulateReconnect());

    expect(result.current.status).toBe(MatchmakingStatus.Ended);
    expect(result.current.endReason).toBe(SessionEndReason.PeerDisconnected);
    expect(result.current.sessionId).toBeNull();
  });

  it("does nothing on reconnect while idle", () => {
    const fake = new FakeSocket();
    const { result } = renderHook(() => useMatchmaking(asSocket(fake)));

    act(() => fake.serverEmit("connect"));
    act(() => fake.simulateReconnect());

    expect(result.current.status).toBe(MatchmakingStatus.Idle);
    expect(fake.emitted).toHaveLength(0);
  });
});
