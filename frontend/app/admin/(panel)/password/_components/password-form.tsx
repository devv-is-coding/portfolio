"use client";

import { useActionState } from "react";
import { NewPasswordFields } from "@/components/admin/new-password-fields";
import { Alert } from "@/components/ui/alert";
import { TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import { IDLE } from "@/lib/admin/form-state";
import { changePassword } from "@/lib/auth/password-actions";

export function PasswordForm({ email }: { email: string }) {
  const [state, action] = useActionState(changePassword, IDLE);
  const errors = state.status === "failed" ? state.fieldErrors : {};

  return (
    <form action={action} className="flex max-w-sm flex-col gap-6">
      {state.status === "failed" && <Alert>{state.error}</Alert>}
      {state.status === "saved" && <Alert tone="success">{state.message}</Alert>}
      {/* Tells password managers which account the new password belongs to. */}
      <input type="hidden" name="username" autoComplete="username" value={email} />
      <TextField
        label="Current password"
        name="current_password"
        type="password"
        autoComplete="current-password"
        required
        error={errors.current_password}
      />
      <NewPasswordFields errors={errors} />
      <SubmitButton pendingLabel="Saving…" className="self-start">
        Change password
      </SubmitButton>
    </form>
  );
}
