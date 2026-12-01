import type { Html } from "@effect/ui/html";
import { cva, type VariantProps } from "class-variance-authority";

import { Button, type ButtonOptions } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";

type ClassOption = { readonly class?: string | undefined };

/**
 * Frames an input with addons (icons, text, buttons) so they read as one
 * control. The focus ring follows the {@link InputGroupInput} inside.
 */
export const InputGroup = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div
    .attrs({ "data-slot": "input-group", role: "group" })
    .class(
      cn(
        "border-input bg-muted/40 has-[[data-input-group-control]:focus-visible]:outline-ring has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[[data-slot][aria-invalid=true]]:border-destructive dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 group/input-group relative flex min-h-7 w-full min-w-0 items-center rounded-md border transition-colors outline-none has-data-[align=block-end]:rounded-md has-data-[align=block-start]:rounded-md has-[[data-input-group-control]:focus-visible]:outline-2 has-[[data-input-group-control]:focus-visible]:outline-offset-2 has-[[data-input-group-control]:focus-visible]:outline-solid has-[[data-slot][aria-invalid=true]]:ring-2 has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3 has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
        options.class,
      ),
    );

const inputGroupAddonVariants = cva(
  "text-muted-foreground **:data-[slot=kbd]:bg-muted-foreground/10 flex h-auto cursor-text items-center justify-center gap-1 py-2 text-xs/relaxed font-medium select-none group-data-disabled/input-group:opacity-50 **:data-[slot=kbd]:rounded-[calc(var(--radius-sm)-2px)] **:data-[slot=kbd]:px-1 **:data-[slot=kbd]:text-xs [&>svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      align: {
        "inline-start":
          "order-first pl-2 has-[>button]:ml-[-0.275rem] has-[>kbd]:ml-[-0.275rem]",
        "inline-end":
          "order-last pr-2 has-[>button]:mr-[-0.275rem] has-[>kbd]:mr-[-0.275rem]",
        "block-start":
          "order-first w-full justify-start px-2 pt-2 group-has-[>input]/input-group:pt-2 [.border-b]:pb-2",
        "block-end":
          "order-last w-full justify-start px-2 pb-2 group-has-[>input]/input-group:pb-2 [.border-t]:pt-2",
      },
    },
    defaultVariants: {
      align: "inline-start",
    },
  },
);

export const InputGroupAddon = <M>(
  h: Html.H<M>,
  {
    align = "inline-start",
    class: className,
  }: ClassOption & VariantProps<typeof inputGroupAddonVariants> = {},
) =>
  h.div
    .attrs({
      "data-slot": "input-group-addon",
      "data-align": align ?? "inline-start",
    })
    .class(cn(inputGroupAddonVariants({ align }), className));

const inputGroupButtonVariants = cva(
  "flex items-center gap-2 rounded-md text-xs/relaxed shadow-none",
  {
    variants: {
      size: {
        xs: "min-h-5 gap-1 rounded-[calc(var(--radius-sm)-2px)] px-1 [&>svg:not([class*='size-'])]:size-3",
        sm: "",
        "icon-xs": "size-6 min-h-0 p-0 has-[>svg]:p-0",
        "icon-sm": "size-8 min-h-0 p-0 has-[>svg]:p-0",
      },
    },
    defaultVariants: {
      size: "xs",
    },
  },
);

export const InputGroupButton = <M>(
  h: Html.H<M>,
  {
    class: className,
    size = "xs",
    variant = "ghost",
  }: ClassOption &
    Pick<ButtonOptions, "variant"> &
    VariantProps<typeof inputGroupButtonVariants> = {},
) =>
  Button(h, {
    variant,
    class: cn(inputGroupButtonVariants({ size }), className),
  }).attr("data-size", size ?? "xs");

export const InputGroupInput = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  Input(h, {
    class: cn(
      "min-h-0 flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:outline-0 aria-invalid:ring-0",
      options.class,
    ),
  }).attr("data-input-group-control", "");
