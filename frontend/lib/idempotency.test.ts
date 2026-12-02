import { describe, expect, it } from "vitest";
import { IDEMPOTENCY_FIELD, idempotencyHeader } from "./idempotency";

const KEY = "3f2b8c1e-7d4a-4e2b-9c1f-0a1b2c3d4e5f";

function form(value?: string): FormData {
  const data = new FormData();
  if (value !== undefined) {
    data.set(IDEMPOTENCY_FIELD, value);
  }
  return data;
}

describe("idempotencyHeader", () => {
  it("sends the form's key", () => {
    expect(idempotencyHeader(form(KEY))).toEqual({ "Idempotency-Key": KEY });
  });

  it("tells apart the creates of one submit", () => {
    expect(idempotencyHeader(form(KEY), 42)).toEqual({ "Idempotency-Key": `${KEY}-42` });
  });

  it("sends nothing without a key", () => {
    expect(idempotencyHeader(form())).toEqual({});
  });

  it.each(["short", "has space in it", "semi;colon!", "x".repeat(65)])(
    "sends nothing for a key the API would refuse: %s",
    (value) => {
      expect(idempotencyHeader(form(value))).toEqual({});
    },
  );
});
