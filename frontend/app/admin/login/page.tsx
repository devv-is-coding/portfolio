import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FORGOT_PATH } from "@/lib/auth/paths";
import { LoginForm } from "./_components/login-form";
import { LoginFrame } from "./_components/login-frame";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <LoginFrame title="Sign in">
      {/* The form reads ?next= from the URL, which only exists at request time. */}
      <Suspense>
        <LoginForm />
      </Suspense>
      <Link href={FORGOT_PATH} className="w-fit text-sm text-muted hover:text-accent">
        Forgot password?
      </Link>
    </LoginFrame>
  );
}
