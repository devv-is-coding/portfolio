// The API's limits (backend/app/schemas/auth.py).
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 256;

export type NewPassword = { password: string; errors: Record<string, string> };

/**
 * Reads a new password, typed twice, from a form. The API checks the length again; that both
 * are the same only this side can know. Spaces count: a password is never trimmed.
 */
export function readNewPassword(formData: FormData): NewPassword {
  const password = String(formData.get("new_password") ?? "");
  const errors: Record<string, string> = {};
  // Counted as the API does: an emoji is one character, not two.
  const length = [...password].length;
  if (length < MIN_PASSWORD_LENGTH) {
    errors.new_password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (length > MAX_PASSWORD_LENGTH) {
    errors.new_password = `Use at most ${MAX_PASSWORD_LENGTH} characters.`;
  } else if (password !== formData.get("repeat_password")) {
    errors.repeat_password = "The two passwords aren't the same.";
  }
  return { password, errors };
}
