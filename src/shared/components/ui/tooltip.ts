/**
 * Classes for the parts of `@effect/ui-kit`'s `Tooltip`.
 */
import { popupMotion } from "@/shared/lib/utils";

export const tooltipPopupClass = `${popupMotion} bg-foreground text-background relative w-fit max-w-xs cursor-default rounded-md px-3 py-1.5 text-xs font-normal subpixel-antialiased forced-colors:outline-1 forced-colors:outline-solid **:data-[slot=kbd]:rounded-md`;

/** The kit places the arrow along the edge; this is its size and offset. */
export const tooltipArrowClass =
  "bg-foreground size-2.5 rotate-45 rounded-[2px] data-[side=bottom]:-top-[3px] data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-[3px]";
