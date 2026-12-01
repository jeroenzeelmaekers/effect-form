/**
 * Classes for the parts of `@effect/ui-kit`'s `Select`. The kit owns the
 * behaviour and the consumer draws the markup, so the styling is shared as
 * class names rather than as a wrapper component.
 */
import { focusRing, popupMotion } from "@/shared/lib/utils";

export const selectTriggerClass = `${focusRing} border-input data-placeholder:text-muted-foreground bg-muted/40 dark:hover:bg-muted aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 flex min-h-7 w-fit items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-xs/relaxed whitespace-nowrap transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5`;

export const selectValueClass =
  "line-clamp-1 flex flex-1 items-center gap-1.5 text-left";

/** Resets the browser's popover styles; the popup inside is the surface. */
export const popoverResetClass =
  "m-0 overflow-visible border-0 bg-transparent p-0 text-inherit";

export const selectPopupClass = `${popupMotion} bg-popover text-popover-foreground ring-foreground/10 max-h-(--available-height) w-(--anchor-width) min-w-32 overflow-x-hidden overflow-y-auto rounded-lg shadow-md ring-1 outline-none forced-colors:outline-1 forced-colors:outline-solid`;

export const selectItemClass =
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground relative flex min-h-7 w-full cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs/relaxed outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5";

export const selectItemIndicatorClass =
  "pointer-events-none absolute right-2 flex items-center justify-center";
