import { useRef } from "react";
import { IDEMPOTENCY_FIELD } from "@/lib/idempotency";

/**
 * One idempotency key per create: the same key for every try of one submit (a double click,
 * a retry after an error whose request did get through), a new one once a submit succeeded.
 * Made in the browser at submit time, never while rendering: the contact page is prerendered,
 * so a key made on the server would be the same for every visitor.
 */
export function useIdempotencyKey() {
  const key = useRef<string | null>(null);
  return {
    /** Adds the current key to the submitted form data. */
    attach(formData: FormData) {
      key.current ??= crypto.randomUUID();
      formData.set(IDEMPOTENCY_FIELD, key.current);
    },
    /** The submit went through: the next one is a new request. */
    reset() {
      key.current = null;
    },
  };
}
