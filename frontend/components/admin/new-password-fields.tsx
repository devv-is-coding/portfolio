import { TextField } from "@/components/ui/fields";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/auth/passwords";

/** A new password and the same again (`readNewPassword` reads them). */
export function NewPasswordFields({ errors }: { errors: Record<string, string> }) {
  const common = {
    type: "password",
    autoComplete: "new-password",
    required: true,
    minLength: MIN_PASSWORD_LENGTH,
    maxLength: MAX_PASSWORD_LENGTH,
  } as const;
  return (
    <>
      <TextField
        label="New password"
        name="new_password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        error={errors.new_password}
        {...common}
      />
      <TextField label="New password again" name="repeat_password" error={errors.repeat_password} {...common} />
    </>
  );
}
