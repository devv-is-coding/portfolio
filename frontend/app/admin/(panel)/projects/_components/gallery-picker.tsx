"use client";

import { type ReactNode, useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { useIdempotencyKey } from "@/hooks/use-idempotency-key";
import { type FormAction, type FormState, IDLE } from "@/lib/admin/form-state";

type GalleryPickerProps = {
  action: FormAction;
  /** The pictures to choose from: checkboxes named `ids`, rendered on the server. */
  children: ReactNode;
};

/** Adds every ticked picture to the gallery in one go, and says how it went. */
export function GalleryPicker({ action, children }: GalleryPickerProps) {
  // One key per submit; a retry after a partial failure replays the pictures already added.
  const idempotency = useIdempotencyKey();
  const [state, formAction] = useActionState<FormState, FormData>(async (previous, formData) => {
    idempotency.attach(formData);
    const result = await action(previous, formData);
    if (result.status === "saved") {
      idempotency.reset();
    }
    return result;
  }, IDLE);
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.status === "failed" && <Alert>{state.error}</Alert>}
      {state.status === "saved" && <Alert tone="success">{state.message}</Alert>}
      <fieldset>
        <legend className="mb-3 text-sm text-muted">Tick every picture to add; they go to the end, in this order.</legend>
        {children}
      </fieldset>
      <SubmitButton size="sm" pendingLabel="Adding…" className="self-start">
        Add selected pictures
      </SubmitButton>
    </form>
  );
}
