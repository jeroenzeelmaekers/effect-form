import type { Html } from "@effect/ui/html";

import { cn } from "@/shared/lib/utils";

type ClassOption = { readonly class?: string | undefined };

export const Card = <M>(
  h: Html.H<M>,
  {
    class: className,
    size = "default",
  }: ClassOption & { readonly size?: "default" | "sm" } = {},
) =>
  h.div
    .attrs({ "data-slot": "card", "data-size": size })
    .class(
      cn(
        "ring-foreground/10 bg-card text-card-foreground group/card flex flex-col gap-4 overflow-hidden rounded-lg py-4 text-xs/relaxed ring-1 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 *:[img:first-child]:rounded-t-lg *:[img:last-child]:rounded-b-lg",
        className,
      ),
    );

export const CardHeader = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div
    .attr("data-slot", "card-header")
    .class(
      cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-t-lg px-4 group-data-[size=sm]/card:px-3 has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-4 group-data-[size=sm]/card:[.border-b]:pb-3",
        options.class,
      ),
    );

const headingOf = <M>(h: Html.H<M>, level: 2 | 3 | 4 | 5 | 6) => {
  if (level === 3) return h.h3;

  if (level === 4) return h.h4;

  if (level === 5) return h.h5;

  if (level === 6) return h.h6;

  return h.h2;
};

/**
 * The card's heading, an `<h2>` unless `level` names another rank to fit
 * the outline of the page the card sits in.
 */
export const CardTitle = <M>(
  h: Html.H<M>,
  {
    class: className,
    level = 2,
  }: ClassOption & { readonly level?: 2 | 3 | 4 | 5 | 6 } = {},
) =>
  headingOf(h, level)
    .attr("data-slot", "card-title")
    .class(cn("text-sm font-medium text-balance", className));

export const CardDescription = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div
    .attr("data-slot", "card-description")
    .class(cn("text-muted-foreground text-xs/relaxed", options.class));

export const CardContent = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div
    .attr("data-slot", "card-content")
    .class(cn("px-4 group-data-[size=sm]/card:px-3", options.class));

export const CardFooter = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div
    .attr("data-slot", "card-footer")
    .class(
      cn(
        "flex items-center rounded-b-lg px-4 group-data-[size=sm]/card:px-3 [.border-t]:pt-4 group-data-[size=sm]/card:[.border-t]:pt-3",
        options.class,
      ),
    );
