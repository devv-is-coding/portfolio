"use server";

import { cookies } from "next/headers";
import type { FormState } from "@/lib/admin/form-state";
import { CHECK_FIELDS, formFailure } from "@/lib/admin/save";
import { apiClient, unwrap } from "@/lib/api/client";
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookies } from "@/lib/auth/cookies";
import { readNewPassword } from "@/lib/auth/passwords";
import { asAdmin } from "@/lib/auth/session";
import { clientIp } from "@/lib/request";

function invalid(fieldErrors: Record<string, string>): FormState {
  return { status: "failed", error: CHECK_FIELDS, fieldErrors };
}

/** Changes the signed-in admin's password. The API ends every session; this browser goes on
 * with the new one it gets back. */
export async function changePassword(_state: FormState, formData: FormData): Promise<FormState> {
  const currentPassword = String(formData.get("current_password") ?? "");
  const { password, errors } = readNewPassword(formData);
  if (!currentPassword) {
    errors.current_password = "Enter your current password.";
  }
  if (Object.keys(errors).length > 0) {
    return invalid(errors);
  }
  let tokens;
  try {
    tokens = await asAdmin((api) =>
      api.POST("/auth/change-password", { body: { current_password: currentPassword, new_password: password } }),
    );
  } catch (error) {
    return formFailure(error);
  }
  const store = await cookies();
  for (const cookie of sessionCookies(tokens)) {
    store.set(cookie);
  }
  return { status: "saved", message: "Your password is changed. Your other devices are signed out within 15 minutes." };
}

/** Asks the API to email a link. The answer never says whether the account exists. */
export async function requestResetLink(_state: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    return invalid({ email: "Enter your email address." });
  }
  try {
    await unwrap(apiClient({ clientIp: await clientIp() }).POST("/auth/forgot-password", { body: { email } }));
  } catch (error) {
    return formFailure(error);
  }
  return {
    status: "saved",
    message: "If this is the admin's address, a link is on its way. It works for 30 minutes. Nothing there? Look in the spam folder, or ask again in five minutes.",
  };
}

/** Sets a new password with the token from the emailed link. */
export async function resetPassword(_state: FormState, formData: FormData): Promise<FormState> {
  const { password, errors } = readNewPassword(formData);
  if (Object.keys(errors).length > 0) {
    return invalid(errors);
  }
  const token = String(formData.get("token") ?? "");
  if (!token) {
    return { status: "failed", error: "This link isn't complete. Open it again from the email, or ask for a new one.", fieldErrors: {} };
  }
  try {
    await unwrap(
      apiClient({ clientIp: await clientIp() }).POST("/auth/reset-password", { body: { token, new_password: password } }),
    );
  } catch (error) {
    return formFailure(error);
  }
  // A session this browser still had ended with the old password.
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
  return { status: "saved", message: "Your new password is set. Sign in with it." };
}
