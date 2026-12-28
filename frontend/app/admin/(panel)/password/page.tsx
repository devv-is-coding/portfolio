import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/admin-ui";
import { currentAdmin } from "@/lib/auth/session";
import { PasswordForm } from "./_components/password-form";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Password" };

export default async function PasswordPage() {
  const { email } = await currentAdmin();

  return (
    <>
      <PageHeader title="Password" />
      <p className="mb-8 max-w-prose text-muted">
        You sign in as <span className="break-words text-paper">{email}</span>. A new password signs your other devices out.
      </p>
      <PasswordForm email={email} />
    </>
  );
}
