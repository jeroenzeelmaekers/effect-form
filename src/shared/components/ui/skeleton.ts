import type { Html } from "@effect/ui/html";

import { cn } from "@/shared/lib/utils";

export const Skeleton = <M>(
  h: Html.H<M>,
  options: { readonly class?: string | undefined } = {},
) =>
  h.div
    .attr("data-slot", "skeleton")
    .class(
      cn(
        "bg-muted rounded-md motion-safe:animate-pulse forced-colors:outline-1 forced-colors:outline-solid",
        options.class,
      ),
    );
