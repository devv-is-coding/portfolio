// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Field } from "@/lib/admin/fields";
import type { FormAction, FormState } from "@/lib/admin/form-state";
import { IDEMPOTENCY_FIELD } from "@/lib/idempotency";
import { ResourceForm } from "./resource-form";

afterEach(cleanup);

const FIELDS: readonly Field[] = [
  { name: "company", label: "Company", kind: "text", required: true },
  { name: "current", label: "Current job", kind: "checkbox" },
];

function stubAction(...answers: FormState[]) {
  const action = vi.fn<FormAction>();
  for (const answer of answers) {
    action.mockResolvedValueOnce(answer);
  }
  return action;
}

function sentKey(action: ReturnType<typeof stubAction>, call: number): FormDataEntryValue | null {
  return action.mock.calls[call]?.[1].get(IDEMPOTENCY_FIELD) ?? null;
}

describe("ResourceForm", () => {
  it("renders its fields with the stored values", () => {
    render(<ResourceForm fields={FIELDS} action={stubAction()} values={{ company: "Acme", current: true }} />);

    expect((screen.getByLabelText("Company") as HTMLInputElement).value).toBe("Acme");
    expect((screen.getByLabelText("Current job") as HTMLInputElement).checked).toBe(true);
  });

  it("sends the fields of the side panel with the others", async () => {
    const fields: readonly Field[] = [
      { name: "status", label: "Status", kind: "text", side: true },
      { name: "title", label: "Title", kind: "text", half: true },
    ];
    const action = stubAction({ status: "saved", message: "Saved." });
    render(<ResourceForm fields={fields} action={action} values={{ title: "Shop", status: "draft" }} />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Saved.")).toBeTruthy();
    const sent = action.mock.calls[0]?.[1];
    expect([sent?.get("title"), sent?.get("status")]).toEqual(["Shop", "draft"]);
  });

  it("shows a refused save with the field's error and keeps what was typed", async () => {
    const action = stubAction({
      status: "failed",
      error: "Please check the highlighted fields.",
      fieldErrors: { company: "Company is too long." },
    });
    const user = userEvent.setup();
    render(<ResourceForm fields={FIELDS} action={action} values={{ company: "Acme" }} />);

    await user.clear(screen.getByLabelText("Company"));
    await user.type(screen.getByLabelText("Company"), "Acme Corporation Worldwide");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Please check the highlighted fields.")).toBeTruthy();
    expect(screen.getByText("Company is too long.")).toBeTruthy();
    // React resets a form after its action; the typed value must still be there.
    expect((screen.getByLabelText("Company") as HTMLInputElement).value).toBe("Acme Corporation Worldwide");
  });

  it("confirms a save", async () => {
    const user = userEvent.setup();
    render(<ResourceForm fields={FIELDS} action={stubAction({ status: "saved", message: "Saved." })} />);

    await user.type(screen.getByLabelText("Company"), "Acme");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Saved.")).toBeTruthy();
  });

  it("keeps the idempotency key for a retry and renews it after a success", async () => {
    const action = stubAction(
      { status: "failed", error: "The API can't be reached.", fieldErrors: {} },
      { status: "saved", message: "Added the first." },
      { status: "saved", message: "Added the second." },
    );
    const user = userEvent.setup();
    render(<ResourceForm fields={FIELDS} action={action} submitLabel="Add" />);

    // Each answer differs, so each wait really waits for that submit to finish. The form is
    // filled in every time: React empties it after a successful save, as for a person.
    for (const expected of ["The API can't be reached.", "Added the first.", "Added the second."]) {
      await user.clear(screen.getByLabelText("Company"));
      await user.type(screen.getByLabelText("Company"), "Acme");
      await user.click(screen.getByRole("button", { name: "Add" }));
      await screen.findByText(expected);
    }

    expect(action).toHaveBeenCalledTimes(3);
    expect(sentKey(action, 0)).toMatch(/^[0-9a-f-]{36}$/);
    expect(sentKey(action, 1)).toBe(sentKey(action, 0)); // a retry of the same create
    expect(sentKey(action, 2)).not.toBe(sentKey(action, 1)); // a new create after a success
  });
});
