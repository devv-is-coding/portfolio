import { describe, expect, it } from "vitest";
import { readNewPassword } from "@/lib/auth/passwords";

function typed(password: string, repeated = password): FormData {
  const formData = new FormData();
  formData.set("new_password", password);
  formData.set("repeat_password", repeated);
  return formData;
}

describe("readNewPassword", () => {
  it("takes a password typed twice as it is, spaces included", () => {
    expect(readNewPassword(typed(" twelve chars "))).toEqual({ password: " twelve chars ", errors: {} });
  });

  it.each([
    ["x".repeat(12), true],
    ["x".repeat(256), true],
    ["", false],
    ["x".repeat(11), false],
    ["x".repeat(257), false],
    ["🔑".repeat(11), false],
  ])("checks the length", (password, fits) => {
    expect("new_password" in readNewPassword(typed(password)).errors).toBe(!fits);
  });

  it("wants the same password twice", () => {
    const { errors } = readNewPassword(typed("correct horse battery", "correct horse batterY"));

    expect(Object.keys(errors)).toEqual(["repeat_password"]);
  });

  it("copes with a form without the fields", () => {
    expect(readNewPassword(new FormData()).errors).toHaveProperty("new_password");
  });
});
