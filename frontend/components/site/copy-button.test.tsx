// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyButton } from "./copy-button";

const writeText = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const button = () => screen.getByRole("button");
const click = () => act(async () => void fireEvent.click(button()));

describe("CopyButton", () => {
  it("copies the text and says so for two seconds", async () => {
    writeText.mockResolvedValue(undefined);
    render(<CopyButton text="ada@example.com">Copy address</CopyButton>);
    await click();
    expect(writeText).toHaveBeenCalledWith("ada@example.com");
    expect(button().textContent).toBe("Copied");

    act(() => void vi.advanceTimersByTime(2000));
    expect(button().textContent).toBe("Copy address");
  });

  it("selects the text where copying isn't allowed", async () => {
    writeText.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    render(
      <>
        <p id="address">ada@example.com</p>
        <CopyButton text="ada@example.com" shownAt="address">
          Copy address
        </CopyButton>
      </>,
    );
    await click();
    expect(button().textContent).toBe("Selected: press Ctrl+C");
    expect(getSelection()?.toString()).toBe("ada@example.com");
  });
});
