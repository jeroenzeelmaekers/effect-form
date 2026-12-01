export const focusRing =
  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid";

export const popupSideOffset = 4;

export const popupMotion =
  "origin-(--transform-origin) transition-[opacity,scale,translate] duration-100 data-instant:transition-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:data-ending-style:scale-95 motion-safe:data-starting-style:scale-95 motion-safe:data-[side=bottom]:data-starting-style:-translate-y-2 motion-safe:data-[side=left]:data-starting-style:translate-x-2 motion-safe:data-[side=right]:data-starting-style:-translate-x-2 motion-safe:data-[side=top]:data-starting-style:translate-y-2";

export const overlayMotion =
  "transition-[opacity,scale] duration-100 motion-reduce:transition-opacity data-instant:transition-none data-ending-style:opacity-0 data-starting-style:opacity-0";

export function booleanAttribute(value: boolean): "true" | "false" {
  if (value) return "true";

  return "false";
}

export function trueAttribute(value: boolean): "true" | undefined {
  if (value) return "true";

  return undefined;
}
