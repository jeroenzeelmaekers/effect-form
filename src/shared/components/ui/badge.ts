import type { Html } from "@effect/ui/html";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { focusRing } from "@/shared/lib/utils";

const badgeVariants = cva(
  [
    focusRing,
    "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive group/badge inline-flex min-h-5 w-fit shrink-0 items-center justify-center gap-1 rounded-full border border-transparent px-2 py-0 text-xs font-medium whitespace-nowrap transition-colors has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-2.5!",
  ],
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground [a]:hover:bg-primary-hover",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 [a]:hover:bg-destructive/20 focus-visible:outline-destructive text-destructive dark:bg-destructive/20",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground bg-muted/40",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export const Badge = <M>(
  h: Html.H<M>,
  {
    class: className,
    variant = "default",
  }: VariantProps<typeof badgeVariants> & {
    readonly class?: string | undefined;
  } = {},
) =>
  h.span
    .attrs({ "data-slot": "badge", "data-variant": variant ?? "default" })
    .class(cn(badgeVariants({ className, variant })));

export { badgeVariants };
