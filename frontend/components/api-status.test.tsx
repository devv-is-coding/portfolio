// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn(async () => new Response("{}"));

async function openPage() {
  vi.resetModules();
  const { WakeUp } = await import("./api-status");
  render(<WakeUp />);
  return WakeUp;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockClear();
});

describe("WakeUp", () => {
  it("asks once, however often it is mounted", async () => {
    const WakeUp = await openPage();
    render(<WakeUp />);
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith("/api/status", expect.objectContaining({ cache: "no-store" }));
  });

  it("doesn't ask again when the visitor loads another page", async () => {
    await openPage();
    await vi.runAllTimersAsync();
    await openPage();
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("stays quiet when nothing answers", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await openPage();
    await expect(vi.runAllTimersAsync()).resolves.toBeDefined();
  });
});
