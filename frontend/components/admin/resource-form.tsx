"use client";

import { useActionState, useId } from "react";
import { Alert } from "@/components/ui/alert";
import { MediaField } from "@/components/admin/media-field";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import { useIdempotencyKey } from "@/hooks/use-idempotency-key";
import { cn } from "@/lib/cn";
import { type Field, type FieldValues, inputValue } from "@/lib/admin/fields";
import { type FormAction, type FormState, IDLE } from "@/lib/admin/form-state";
import type { MediaChoice } from "@/lib/admin/media-options";

type ResourceFormProps = {
  fields: readonly Field[];
  action: FormAction;
  /** The item's current values (edit); empty for a new one. */
  values?: FieldValues;
  /** The media library, for media fields. */
  media?: { image: readonly MediaChoice[]; document: readonly MediaChoice[] };
  submitLabel?: string;
};

const FIELD_GRID = "grid content-start gap-x-4 gap-y-5 grid-cols-1 sm:grid-cols-2";

/** A failed answer with what was typed: React resets a form after its action, even a failed one. */
type ShownState = FormState | (Extract<FormState, { status: "failed" }> & { submitted: FieldValues });

function snapshot(fields: readonly Field[], formData: FormData): FieldValues {
  return Object.fromEntries(
    fields.map((field) => [field.name, field.kind === "checkbox" ? formData.has(field.name) : String(formData.get(field.name) ?? "")]),
  );
}

/**
 * An admin form built from its field list; shows the API's answer and field errors. A long form
 * has its `side` fields in a panel beside the text, and Save stays in sight while it scrolls.
 */
export function ResourceForm({ fields, action, values = {}, media, submitLabel = "Save" }: ResourceFormProps) {
  // Creates send it as Idempotency-Key; edits ignore it. Kept for retries of a failed
  // submit, renewed after a successful one (the "add a social link" form stays on screen).
  const idempotency = useIdempotencyKey();
  const [state, formAction] = useActionState<ShownState, FormData>(async (previous, formData) => {
    idempotency.attach(formData);
    const result = await action(previous, formData);
    if (result.status !== "failed") {
      idempotency.reset();
    }
    return result.status === "failed" ? { ...result, submitted: snapshot(fields, formData) } : result;
  }, IDLE);
  const errors = state.status === "failed" ? state.fieldErrors : {};
  // After a refused save the form shows what was typed, not the stored values.
  const shown = "submitted" in state ? state.submitted : values;
  // Unique per form: a page can hold several (gallery images, social links, settings).
  const formId = useId();

  const sideFields = fields.filter((field) => field.side);
  const hasSide = sideFields.length > 0;
  const isLong = hasSide || fields.some((field) => field.kind === "textarea");

  const control = (field: Field) => {
    const common = {
      className: cn(!field.half && "sm:col-span-2"),
      id: `${formId}-${field.name}`,
      label: field.label,
      name: field.name,
      hint: field.hint,
      error: errors[field.name],
      required: field.required,
    };
    const value = shown[field.name];
    switch (field.kind) {
      case "textarea":
        return (
          <TextAreaField
            key={field.name}
            {...common}
            maxLength={field.maxLength}
            rows={field.rows ?? 6}
            defaultValue={inputValue(field, value)}
          />
        );
      case "checkbox":
        return <CheckboxField key={field.name} {...common} defaultChecked={value === true} />;
      case "select":
        return (
          <SelectField key={field.name} {...common} defaultValue={inputValue(field, value)}>
            {!field.required && <option value="">{field.emptyLabel ?? "None"}</option>}
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
        );
      case "media":
        if (field.upload) {
          return (
            <MediaField
              key={field.name}
              {...common}
              defaultValue={inputValue(field, value)}
              mediaKind={field.mediaKind}
              options={media?.[field.mediaKind] ?? []}
            />
          );
        }
        return (
          <SelectField key={field.name} {...common} defaultValue={inputValue(field, value)}>
            <option value="">None</option>
            {(media?.[field.mediaKind] ?? []).map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </SelectField>
        );
      default:
        return (
          <TextField
            key={field.name}
            {...common}
            type={
              field.kind === "text"
                ? (field.inputType ?? "text")
                : field.kind === "datetime"
                  ? "datetime-local"
                  : field.kind
            }
            maxLength={field.kind === "text" ? field.maxLength : undefined}
            min={field.kind === "number" ? field.min : undefined}
            max={field.kind === "number" ? field.max : undefined}
            defaultValue={inputValue(field, value)}
          />
        );
    }
  };

  return (
    <form
      action={formAction}
      className={cn("grid grid-cols-1 gap-6", hasSide ? "lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8" : "max-w-3xl")}
    >
      <div className={FIELD_GRID}>{fields.filter((field) => !field.side).map(control)}</div>
      {hasSide && <div className={cn(FIELD_GRID, "rounded-card bg-ink-raised p-5")}>{sideFields.map(control)}</div>}
      <div
        className={cn(
          "flex flex-wrap items-center gap-4",
          isLong && "sticky bottom-0 z-10 border-t border-line bg-ink py-3",
          hasSide && "lg:col-span-2",
        )}
      >
        <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
        {/* Beside the button, where the eyes are after pressing it. */}
        {state.status === "failed" && <Alert className="flex-1">{state.error}</Alert>}
        {state.status === "saved" && <Alert tone="success">{state.message}</Alert>}
      </div>
    </form>
  );
}
