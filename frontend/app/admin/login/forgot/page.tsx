import type { Metadata } from "next";
import Link from "next/link";
import { LOGIN_PATH } from "@/lib/auth/paths";
import { LoginFrame } from "../_components/login-frame";
import { ForgotForm } from "../_components/forgot-form";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default function ForgotPasswordPage() {
  return (
    <LoginFrame title="Forgot password">
      <ForgotForm />
      <Link href={LOGIN_PATH} className="w-fit text-sm text-muted hover:text-accent">
        ← Sign in
      </Link>
    </LoginFrame>
  );
}
