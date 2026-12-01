import type { Html } from "@effect/ui/html";

import { cn } from "@/shared/lib/utils";

export const Kbd = <M>(
  h: Html.H<M>,
  options: { readonly class?: string | undefined } = {},
) =>
  h.kbd
    .attr("data-slot", "kbd")
    .class(
      cn(
        "bg-muted text-muted-foreground in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 pointer-events-none inline-flex min-h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-xs px-1 font-sans text-xs font-medium select-none [&_svg:not([class*='size-'])]:size-3",
        options.class,
      ),
    );
