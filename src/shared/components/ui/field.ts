import type { Html } from "@effect/ui/html";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { booleanAttribute } from "@/shared/lib/utils";

type ClassOption = { readonly class?: string | undefined };

const fieldVariants = cva(
  "data-[invalid=true]:text-destructive group/field flex w-full gap-2",
  {
    variants: {
      orientation: {
        vertical:
          "flex-col [&>*:where(:not([popover]))]:w-full [&>.sr-only]:w-auto",
        horizontal:
          "flex-row items-center has-[>[data-slot=field-content]]:items-start [&>[data-slot=field-label]]:flex-auto has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
        responsive:
          "flex-col @md/field-group:flex-row @md/field-group:items-center @md/field-group:has-[>[data-slot=field-content]]:items-start [&>*:where(:not([popover]))]:w-full @md/field-group:[&>*:where(:not([popover]))]:w-auto [&>.sr-only]:w-auto @md/field-group:[&>[data-slot=field-label]]:flex-auto @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px",
      },
    },
    defaultVariants: {
      orientation: "vertical",
    },
  },
);

export const Field = <M>(
  h: Html.H<M>,
  {
    class: className,
    invalid = false,
    orientation = "vertical",
  }: ClassOption &
    VariantProps<typeof fieldVariants> & {
      readonly invalid?: boolean | undefined;
    } = {},
) =>
  h.div
    .attrs({
      "data-slot": "field",
      "data-orientation": orientation ?? "vertical",
      "data-invalid": booleanAttribute(invalid),
    })
    .class(cn(fieldVariants({ orientation }), className));

export const fieldLabelClass =
  "group/field-label peer/field-label flex w-fit items-center gap-2 text-xs/relaxed leading-snug font-medium select-none group-data-[disabled=true]/field:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50";

export const FieldLabel = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.label
    .attr("data-slot", "field-label")
    .class(cn(fieldLabelClass, options.class));

export const FieldRequiredMark = <M>(h: Html.H<M>) =>
  h.span
    .attrs({ "aria-hidden": "true", "data-slot": "field-required-mark" })
    .class("text-destructive")
    .children("*");

export const FieldDescription = <M>(
  h: Html.H<M>,
  { class: className, id }: ClassOption & { readonly id: string },
) =>
  h.p
    .attrs({ id, "data-slot": "field-description" })
    .class(cn("text-muted-foreground text-xs/relaxed font-normal", className));

export const FieldError = <M>(
  h: Html.H<M>,
  errors: ReadonlyArray<string>,
  { class: className, id }: ClassOption & { readonly id: string },
) => {
  const unique = [...new Set(errors)];
  const [first] = unique;

  const error = h.div
    .attrs({ id, "data-slot": "field-error" })
    .class(cn("text-destructive text-xs/relaxed font-normal", className));

  if (unique.length === 1) return error.children(first);

  return error.children(
    h.ul
      .class("ml-4 flex list-disc flex-col gap-1")
      .children(unique.map((message) => h.li.key(message).children(message))),
  );
};
