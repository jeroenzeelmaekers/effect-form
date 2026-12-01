/**
 * Classes for the parts of `@effect/ui-kit`'s `Menu`.
 */
import { popupMotion } from "@/shared/lib/utils";

/** Resets the browser's popover styles; the popup inside is the surface. */
export const menuPositionerClass =
  "m-0 overflow-visible border-0 bg-transparent p-0 text-inherit outline-none";

export const menuPopupClass = `${popupMotion} ring-foreground/10 bg-popover text-popover-foreground max-h-(--available-height) min-w-32 overflow-x-hidden overflow-y-auto rounded-lg p-1 shadow-md ring-1 outline-none forced-colors:outline-1 forced-colors:outline-solid`;

export const menuItemClass =
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:data-highlighted:bg-destructive/10 dark:data-[variant=destructive]:data-highlighted:bg-destructive/20 data-[variant=destructive]:data-highlighted:text-destructive data-[variant=destructive]:*:[svg]:text-destructive not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground relative flex min-h-7 cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs/relaxed outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5";

export const menuSubTriggerClass =
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground data-highlighted:**:text-accent-foreground data-popup-open:**:text-accent-foreground flex min-h-7 cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs outline-hidden select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5";

/** A checkbox or radio item: room on the right for its indicator. */
export const menuCheckableItemClass =
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground relative flex min-h-7 cursor-default items-center gap-2 rounded-md py-1.5 pr-8 pl-2 text-xs outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5";

export const menuIndicatorClass =
  "pointer-events-none absolute right-2 flex items-center justify-center";

export const menuLabelClass = "text-muted-foreground px-2 py-1.5 text-xs";

export const menuSeparatorClass = "bg-border/50 -mx-1 my-1 h-px";
