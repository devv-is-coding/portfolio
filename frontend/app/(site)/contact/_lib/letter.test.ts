import { describe, expect, it } from "vitest";
import { letterProblem } from "./letter";

const complete = { name: "Maria", message: "Hello there", email: "maria@example.com" };

describe("letterProblem", () => {
  it("names everything that is missing, in the letter's order", () => {
    expect(letterProblem({ name: "", message: "", email: "" })).toEqual({
      text: "Still missing: your name, your message, and your email.",
      fields: ["name", "message", "email"],
    });
    expect(letterProblem({ ...complete, message: "", email: "" })?.text).toBe("Still missing: your message and your email.");
    expect(letterProblem({ ...complete, name: "" })).toEqual({ text: "Still missing: your name.", fields: ["name"] });
  });

  it("takes spaces for nothing", () => {
    expect(letterProblem({ ...complete, message: " \n " })?.fields).toEqual(["message"]);
  });

  it.each(["maria@", "maria", "maria@example", "maria @example.com"])("doesn't take %s for an email address", (email) => {
    expect(letterProblem({ ...complete, email })).toEqual({ text: "That email address doesn't look complete.", fields: ["email"] });
  });

  it("finds nothing wrong with a complete letter", () => {
    expect(letterProblem({ ...complete, email: " maria@example.com " })).toBeNull();
  });
});
