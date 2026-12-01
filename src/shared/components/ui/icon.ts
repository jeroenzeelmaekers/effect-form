import type { Html } from "@effect/ui/html";
import type { IconNode } from "lucide";

import { cn } from "@/shared/lib/utils";

/**
 * Draws a `lucide` icon as an inline SVG. Icons are decorative by default
 * (`aria-hidden`): name the control that holds one instead.
 *
 * @example
 * import { X } from "lucide";
 * Icon(h, X, { class: "size-3.5" })
 */
export const Icon = <M>(
  h: Html.H<M>,
  icon: IconNode,
  options: { readonly class?: string | undefined } = {},
) =>
  h.svg
    .attrs({
      xmlns: "http://www.w3.org/2000/svg",
      width: "24",
      height: "24",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    })
    .class(cn("lucide", options.class))
    .children(
      icon.map(([tag, attributes]) =>
        h
          .el(tag)
          .attrs(
            Object.fromEntries(
              Object.entries(attributes).map(([name, value]) => [
                name,
                String(value),
              ]),
            ),
          ),
      ),
    );
