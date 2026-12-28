// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDEMPOTENCY_FIELD } from "@/lib/idempotency";
import { loadTurnstile, type Turnstile, TURNSTILE_FIELD } from "@/lib/turnstile";
import { type ContactState, sendMessage } from "../_lib/actions";
import { Letter } from "./letter";

// The Server Action calls the API from the server; here it's a stand-in we control.
vi.mock("../_lib/actions", () => ({ sendMessage: vi.fn() }));
const send = vi.mocked(sendMessage);
// Cloudflare's script, and whether the check is on: off, except where a test turns it on.
const check = vi.hoisted(() => ({ siteKey: "" }));
vi.mock("@/lib/turnstile", () => ({
  TURNSTILE_FIELD: "turnstile_token",
  get TURNSTILE_SITE_KEY() {
    return check.siteKey;
  },
  loadTurnstile: vi.fn(),
}));
const load = vi.mocked(loadTurnstile);

beforeEach(() => {
  send.mockReset();
  load.mockReset();
  check.siteKey = "";
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false }) as MediaQueryList;
});
afterEach(async () => {
  // What was typed is remembered between visits: leave nothing for the next test.
  const user = userEvent.setup();
  for (const field of screen.queryAllByRole("textbox")) {
    await user.clear(field);
  }
  cleanup();
});

const field = (name: RegExp) => screen.getByLabelText<HTMLInputElement>(name);
const NAME = /I'm/;
const EMAIL = /Write back to me at/;
const MESSAGE = /Your message/;
const press = (user: UserEvent) => user.click(screen.getByRole("button", { name: "Send message" }));

async function fillAndSend(user: UserEvent) {
  await user.type(field(NAME), "Ada Lovelace");
  await user.type(field(MESSAGE), "Hello there");
  await user.type(field(EMAIL), "ada@example.com");
  await press(user);
}

const sentForm = (index: number) => send.mock.calls[index]?.[1] as FormData;

describe("Letter", () => {
  it("confirms a sent letter and moves focus to the confirmation", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);

    const thanks = await screen.findByRole("heading", { name: "Thanks, Ada." });
    expect(document.activeElement?.contains(thanks)).toBe(true);
    expect(document.activeElement?.textContent).toContain("ada@example.com");
  });

  it("shows what the API refused and keeps the text", async () => {
    const refused: ContactState = {
      status: "failed",
      error: "Please check the highlighted fields.",
      fieldErrors: { email: "Enter a valid email address." },
      values: { name: "Ada Lovelace", email: "ada@example.com", subject: "", message: "Hello there" },
    };
    send.mockResolvedValue(refused);
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);

    const alert = await screen.findByText(/Enter a valid email address/);
    expect(alert.getAttribute("role")).toBe("alert");
    expect(field(EMAIL).getAttribute("aria-invalid")).toBe("true");
    expect([field(NAME).value, field(MESSAGE).value, field(EMAIL).value]).toEqual(["Ada Lovelace", "Hello there", "ada@example.com"]);
  });

  it("survives a dropped connection and resends with the same key", async () => {
    send.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);
    expect(await screen.findByText(/The connection dropped while sending/)).toBeTruthy();
    expect(field(MESSAGE).value).toBe("Hello there");
    await press(user);

    expect(await screen.findByText("Your message is sent.")).toBeTruthy();
    expect(sentForm(0).get(IDEMPOTENCY_FIELD)).toMatch(/^[0-9a-f-]{36}$/);
    // The API stores it once.
    expect(sentForm(1).get(IDEMPOTENCY_FIELD)).toBe(sentForm(0).get(IDEMPOTENCY_FIELD));
    expect(sentForm(1).get("message")).toBe("Hello there");
  });

  it("starts an empty letter with a new key for the next message", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);
    await user.click(await screen.findByRole("button", { name: "Write another message" }));

    expect([field(NAME).value, field(MESSAGE).value, field(EMAIL).value]).toEqual(["", "", ""]);
    expect(document.activeElement).toBe(field(NAME));
    await fillAndSend(user);
    await screen.findByText("Your message is sent.");
    expect(sentForm(1).get(IDEMPOTENCY_FIELD)).not.toBe(sentForm(0).get(IDEMPOTENCY_FIELD));
  });

  it("says what is missing instead of sending, and keeps saying it while the visitor types", async () => {
    const user = userEvent.setup();
    render(<Letter />);
    expect(screen.getByRole("alert").textContent).toBe("");
    await press(user);

    expect(screen.getByRole("alert").textContent).toBe("Still missing: your name, your message, and your email.");
    expect(document.activeElement).toBe(field(NAME));
    expect(send).not.toHaveBeenCalled();

    await user.type(field(NAME), "Ada");
    expect(screen.getByRole("alert").textContent).toBe("Still missing: your message and your email.");
    expect(field(NAME).getAttribute("aria-invalid")).toBeNull();
    expect(field(MESSAGE).getAttribute("aria-invalid")).toBe("true");
  });

  it("asks for what matters to the chosen topic and sends it as the subject", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    expect(field(MESSAGE).placeholder).toBe("Tell me about the role, the project or your question.");
    await user.click(screen.getByRole("radio", { name: "a job" }));
    expect(field(MESSAGE).placeholder).toBe("The role, the company, and whether it's remote or on-site.");
    await fillAndSend(user);

    await screen.findByText("Your message is sent.");
    expect(sentForm(0).get("subject")).toBe("A job");
  });

  it("needs no topic", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);

    await screen.findByText("Your message is sent.");
    expect(sentForm(0).get("subject") ?? "").toBe("");
  });

  it("remembers the text while the visitor looks around", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Letter />);
    await user.type(field(MESSAGE), "Half a letter");
    unmount();
    render(<Letter />);

    expect(field(MESSAGE).value).toBe("Half a letter");
  });

  it("is a new letter when the visitor comes back after sending one", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    // Next.js keeps a page that was left: hidden, with its state.
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Letter />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    await fillAndSend(user);
    await screen.findByText("Your message is sent.");
    // jsdom doesn't know what is visible.
    HTMLElement.prototype.checkVisibility = () => false;
    rerender(page("hidden"));
    rerender(page("visible"));

    expect(field(NAME).value).toBe("");
  });
});

describe("Letter with the spam check", () => {
  type Options = Parameters<Turnstile["render"]>[1];
  let widgets: Options[];
  const remove = vi.fn();
  const failed: ContactState = { status: "failed", error: "Try again.", fieldErrors: {}, values: { name: "", email: "", subject: "", message: "" } };

  beforeEach(() => {
    check.siteKey = "site-key";
    widgets = [];
    remove.mockReset();
    load.mockResolvedValue({ render: (_box, options) => `widget-${widgets.push(options)}`, remove });
  });

  it("loads nothing from Cloudflare until the visitor begins to write", async () => {
    const user = userEvent.setup();
    render(<Letter />);
    expect(load).not.toHaveBeenCalled();
    await user.click(field(NAME));

    await vi.waitFor(() => expect(widgets.map(({ sitekey }) => sitekey)).toEqual(["site-key"]));
    await user.click(field(MESSAGE));
    expect(widgets).toHaveLength(1);
  });

  it("waits for the token, sends it along and then puts the check away", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);
    expect(screen.getByRole("button", { name: "Sending…" })).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    act(() => widgets[0]?.callback("token-1"));

    await screen.findByText("Your message is sent.");
    expect(sentForm(0).get(TURNSTILE_FIELD)).toBe("token-1");
    expect(remove).toHaveBeenCalledExactlyOnceWith("widget-1");
  });

  it("gets a new token for the next try, because one works only once", async () => {
    send.mockResolvedValueOnce(failed).mockResolvedValueOnce({ status: "sent" });
    const user = userEvent.setup();
    render(<Letter />);
    await user.click(field(NAME));
    await vi.waitFor(() => expect(widgets).toHaveLength(1));
    act(() => widgets[0]?.callback("token-1"));
    await fillAndSend(user);
    await screen.findByText("Try again.");
    await vi.waitFor(() => expect(widgets).toHaveLength(2));
    act(() => widgets[1]?.callback("token-2"));
    await press(user);

    await screen.findByText("Your message is sent.");
    expect([0, 1].map((index) => sentForm(index).get(TURNSTILE_FIELD))).toEqual(["token-1", "token-2"]);
  });

  it("says so when Cloudflare is blocked, keeps the text and tries again", async () => {
    load.mockReset().mockRejectedValue(new Error("blocked"));
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);

    expect(await screen.findByText(/The spam check didn't finish/)).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    expect(field(MESSAGE).value).toBe("Hello there");
    const tries = load.mock.calls.length;
    await press(user);
    await vi.waitFor(() => expect(load.mock.calls.length).toBeGreaterThan(tries));
  });

  it("says so at once when Cloudflare reports an error while the visitor waits", async () => {
    const user = userEvent.setup();
    render(<Letter />);
    await fillAndSend(user);
    act(() => void widgets[0]?.["error-callback"]());

    expect(await screen.findByText(/The spam check didn't finish/)).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    await press(user);
    await vi.waitFor(() => expect(widgets).toHaveLength(2));
  });

  it("makes room for Cloudflare's box only while the visitor has to tick it", async () => {
    const user = userEvent.setup();
    const { container } = render(<Letter />);
    await user.click(field(NAME));
    await vi.waitFor(() => expect(widgets).toHaveLength(1));
    const shown = () => container.querySelector("[data-shown]") !== null;
    expect(shown()).toBe(false);
    act(() => widgets[0]?.["before-interactive-callback"]());
    expect(shown()).toBe(true);
    act(() => widgets[0]?.["after-interactive-callback"]());
    expect(shown()).toBe(false);
  });
});
