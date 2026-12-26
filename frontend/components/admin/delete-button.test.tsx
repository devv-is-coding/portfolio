// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeleteButton } from "@/components/admin/delete-button";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("DeleteButton", () => {
  it("says why something can't be deleted", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<DeleteButton action={async () => ({ error: "This is the cover of the folder Tenant" })} what="a.webp" />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe("This is the cover of the folder Tenant");
  });

  it("does nothing when the confirmation is cancelled", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const action = vi.fn(async () => {});
    render(<DeleteButton action={action} what="the folder Tenant" />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(confirm).toHaveBeenCalledWith("Delete the folder Tenant? This can't be undone.");
    expect(action).not.toHaveBeenCalled();
  });
});
