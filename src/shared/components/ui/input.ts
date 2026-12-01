import type { Html } from "@effect/ui/html";

import { cn, focusRing } from "@/shared/lib/utils";

export const inputClass = cn(
  focusRing,
  "bg-muted/40 border-input aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 file:text-foreground placeholder:text-muted-foreground min-h-7 w-full min-w-0 rounded-md border px-2 py-0.5 text-sm transition-colors outline-none file:inline-flex file:min-h-6 file:border-0 file:bg-transparent file:text-xs/relaxed file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-2 md:text-xs/relaxed",
);

/** A styled `<input>`. Attributes, `.value(...)` and handlers chain on it. */
export const Input = <M>(
  h: Html.H<M>,
  options: { readonly class?: string | undefined } = {},
) => h.input.attr("data-slot", "input").class(cn(inputClass, options.class));
