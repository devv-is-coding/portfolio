"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";

export type DeleteAnswer = { error: string };

type DeleteButtonProps = {
  /** May answer why the item can't be deleted; anything else unexpected shows the error page. */
  action: () => Promise<DeleteAnswer | void>;
  /** What is deleted, for the confirmation: "the skill FastAPI". */
  what: string;
  label?: string;
};

/** Deletes after the browser's confirmation dialog; a cancel sends nothing. */
export function DeleteButton({ action, what, label = "Delete" }: DeleteButtonProps) {
  const [answer, formAction] = useActionState<DeleteAnswer | null>(async () => (await action()) ?? null, null);
  return (
    <form
      action={formAction}
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        if (!window.confirm(`Delete ${what}? This can't be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      {answer && <Alert>{answer.error}</Alert>}
      <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…">
        {label}
      </SubmitButton>
    </form>
  );
}
