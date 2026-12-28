import type { Metadata } from "next";
import { LoginFrame } from "../_components/login-frame";
import { ResetForm } from "../_components/reset-form";

export const metadata: Metadata = {
  title: "New password",
};

/** Where the emailed link leads: /login/reset#<token>. */
export default function ResetPasswordPage() {
  return (
    <LoginFrame title="New password">
      <ResetForm />
    </LoginFrame>
  );
}
