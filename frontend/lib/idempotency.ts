/** The form field that carries the browser's key to the Server Action (see useIdempotencyKey). */
export const IDEMPOTENCY_FIELD = "idempotency_key";

// What the API accepts (app/dependencies.py, IdempotencyKeyDep).
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * The `Idempotency-Key` header for one create: the API answers a repeat of the request with
 * what the first one created instead of a second copy. `part` tells apart the creates of one
 * submit (each picture added to a gallery). No header when the form sent no usable key.
 */
export function idempotencyHeader(formData: FormData, part?: string | number): { "Idempotency-Key"?: string } {
  const key = formData.get(IDEMPOTENCY_FIELD);
  if (typeof key !== "string") {
    return {};
  }
  const value = part === undefined ? key : `${key}-${part}`;
  return KEY_PATTERN.test(value) ? { "Idempotency-Key": value } : {};
}
