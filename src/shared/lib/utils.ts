import { cx } from "class-variance-authority";
import type { ClassValue } from "class-variance-authority/types";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS class names, resolving conflicts intelligently.
 *
 * Combines `cx` from class-variance-authority (for conditional class
 * composition) with `tailwind-merge` (for deduplication of conflicting
 * Tailwind utilities, e.g. `p-2` vs `p-4`).
 *
 * @param inputs - Any number of class values: strings, arrays, or objects
 *   supported by `cx`.
 * @returns A single merged class name string with Tailwind conflicts resolved.
 *
 * @example
 * cn("px-2 py-1", "p-4")          // "p-4"  (p-4 wins over px-2/py-1)
 * cn("text-red-500", isError && "text-red-700") // conditional classes
 * cn("base-class", { "active": isActive })
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(cx(inputs));
}

/**
 * The keyboard focus indicator of every control: a 2px outline in `--ring`
 * (≥ 3:1 against the page and cards), drawn outside the control. An
 * outline, unlike a box-shadow ring, stays visible in forced-colors mode.
 */
export const focusRing =
  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid";

/**
 * Enter/exit motion shared by anchored popups (menus, selects, tooltips,
 * comboboxes). Effect UI Kit marks the first frame with `data-starting-style`
 * and the exit with `data-ending-style`, and keeps the popup mounted until
 * the transition ends.
 *
 * Under reduced motion only the fade remains: the zoom and the slide toward
 * the anchor are dropped. The kit sets `data-instant` when a change should
 * skip its transition (opened from the keyboard, dismissed with Escape, moved
 * to another trigger), and the popup then appears and leaves at once.
 */
export const popupMotion =
  "origin-(--transform-origin) transition-[opacity,scale,translate] duration-100 data-instant:transition-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:data-ending-style:scale-95 motion-safe:data-starting-style:scale-95 motion-safe:data-[side=bottom]:data-starting-style:-translate-y-2 motion-safe:data-[side=left]:data-starting-style:translate-x-2 motion-safe:data-[side=right]:data-starting-style:-translate-x-2 motion-safe:data-[side=top]:data-starting-style:translate-y-2";

/**
 * Enter/exit motion for centered overlays (dialogs) and their backdrops. A
 * dialog adds its own zoom (`data-starting-style:scale-95`); under reduced
 * motion only the fade is animated, so the zoom has no visible movement.
 */
export const overlayMotion =
  "transition-[opacity,scale] duration-100 motion-reduce:transition-opacity data-instant:transition-none data-ending-style:opacity-0 data-starting-style:opacity-0";

/**
 * `"true"` or `"false"`, for ARIA and data attributes that spell out both
 * states, such as `aria-expanded`.
 */
export function booleanAttribute(value: boolean): "true" | "false" {
  if (value) return "true";

  return "false";
}

/**
 * `"true"` while `value` holds and no attribute otherwise, for attributes
 * that are simply left out when they don't apply, such as `aria-invalid`.
 */
export function trueAttribute(value: boolean): "true" | undefined {
  if (value) return "true";

  return undefined;
}
