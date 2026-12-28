"use client";

import Link from "next/link";
import { useActionState } from "react";
import { NewPasswordFields } from "@/components/admin/new-password-fields";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button-link";
import { SubmitButton } from "@/components/ui/submit-button";
import { type FormState, IDLE } from "@/lib/admin/form-state";
import { resetPassword } from "@/lib/auth/password-actions";
import { FORGOT_PATH, LOGIN_PATH } from "@/lib/auth/paths";

/** Sets a new password. The token is behind the # of the address, which the browser never
 * sends by itself: it reaches no log, and goes along only with the form. */
export function ResetForm() {
  const [state, action] = useActionState<FormState, FormData>((previous, formData) => {
    formData.set("token", window.location.hash.slice(1));
    return resetPassword(previous, formData);
  }, IDLE);

  if (state.status === "saved") {
    return (
      <div className="flex flex-col gap-6">
        <Alert tone="success">{state.message}</Alert>
        <ButtonLink href={LOGIN_PATH}>Sign in</ButtonLink>
      </div>
    );
  }
  return (
    <>
      <form action={action} className="flex flex-col gap-6">
        {state.status === "failed" && <Alert>{state.error}</Alert>}
        <NewPasswordFields errors={state.status === "failed" ? state.fieldErrors : {}} />
        <SubmitButton pendingLabel="Saving…">Set the password</SubmitButton>
      </form>
      <Link href={FORGOT_PATH} className="w-fit text-sm text-muted hover:text-accent">
        Ask for a new link
      </Link>
    </>
  );
}
