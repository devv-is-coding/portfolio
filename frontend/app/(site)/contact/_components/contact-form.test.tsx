// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDEMPOTENCY_FIELD } from "@/lib/idempotency";
import { type ContactState, sendMessage } from "../_lib/actions";
import { ContactForm } from "./contact-form";

// The Server Action calls the API from the server; here it's a stand-in we control.
vi.mock("../_lib/actions", () => ({ sendMessage: vi.fn() }));
const send = vi.mocked(sendMessage);

beforeEach(() => send.mockReset());
afterEach(cleanup);

async function fillAndSend(user: UserEvent) {
  await user.type(screen.getByLabelText("Name"), "Ada");
  await user.type(screen.getByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Message"), "Hello there");
  await user.click(screen.getByRole("button", { name: "Send message" }));
}

function keyOfCall(index: number): FormDataEntryValue | null {
  const formData = send.mock.calls[index]?.[1];
  return formData instanceof FormData ? formData.get(IDEMPOTENCY_FIELD) : null;
}

describe("ContactForm", () => {
  it("confirms a sent message and moves focus to the confirmation", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<ContactForm />);

    await fillAndSend(user);

    const confirmation = await screen.findByRole("status");
    expect(confirmation.textContent).toContain("Message sent");
    expect(document.activeElement).toBe(confirmation);
  });

  it("shows the API's field errors and keeps what was typed", async () => {
    const refused: ContactState = {
      status: "failed",
      error: "Please check the highlighted fields.",
      fieldErrors: { email: "Enter a valid email address." },
      values: { name: "Ada", email: "ada@example", subject: "", message: "Hello there" },
    };
    send.mockResolvedValue(refused);
    const user = userEvent.setup();
    render(<ContactForm />);

    await fillAndSend(user);

    expect(await screen.findByText("Please check the highlighted fields.")).toBeTruthy();
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello there");
  });

  it("survives a dropped connection and resends with the same key", async () => {
    send.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({ status: "sent" });
    const user = userEvent.setup();
    render(<ContactForm />);

    await fillAndSend(user);
    expect(await screen.findByText(/The connection dropped while sending/)).toBeTruthy();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello there");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText("Message sent")).toBeTruthy();
    expect(keyOfCall(0)).toMatch(/^[0-9a-f-]{36}$/);
    expect(keyOfCall(1)).toBe(keyOfCall(0)); // the API stores it once
  });

  it("gives the next message a new key", async () => {
    send.mockResolvedValue({ status: "sent" });
    const user = userEvent.setup();
    render(<ContactForm />);
    await fillAndSend(user);
    await user.click(await screen.findByRole("button", { name: "Send another message" }));

    await fillAndSend(user);

    await screen.findByText("Message sent");
    expect(keyOfCall(1)).not.toBe(keyOfCall(0));
  });
});
