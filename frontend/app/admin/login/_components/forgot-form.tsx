"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import { IDLE } from "@/lib/admin/form-state";
import { requestResetLink } from "@/lib/auth/password-actions";

export function ForgotForm() {
  const [state, action] = useActionState(requestResetLink, IDLE);

  if (state.status === "saved") {
    return <Alert tone="success">{state.message}</Alert>;
  }
  return (
    <form action={action} className="flex flex-col gap-6">
      {state.status === "failed" && <Alert>{state.error}</Alert>}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        required
        hint="You get a link to set a new password."
        error={state.status === "failed" ? state.fieldErrors.email : undefined}
      />
      <SubmitButton pendingLabel="Sending…">Send the link</SubmitButton>
    </form>
  );
}
