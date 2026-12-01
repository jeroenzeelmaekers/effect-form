import { Html } from "@effect/ui/html";
import {
  paginationRange,
  type PaginationRangeItem,
} from "@ui-sdk/core/pagination";
import { Schema } from "effect";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide";

import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { cn } from "@/shared/lib/utils";

export const PaginationElement = Html.customElement({
  tag: "ui-pagination",
  properties: { page: Schema.Number },
  events: { pagechange: Schema.Struct({ value: Schema.Number }) },
});

const stepClass = "aria-disabled:pointer-events-none aria-disabled:opacity-50";

const linkClass =
  "aria-[current=page]:border-input aria-[current=page]:bg-muted aria-[current=page]:text-foreground";

const steps = {
  previous: { label: "Previous page", icon: ChevronLeft },
  next: { label: "Next page", icon: ChevronRight },
} as const;

type Gap = Exclude<PaginationRangeItem, number>;

const isGap = (item: PaginationRangeItem): item is Gap =>
  item === "ellipsis-start" || item === "ellipsis-end";

export type PaginationOptions<M> = {
  readonly label: string;
  readonly page: number;
  readonly pageCount: number;
  readonly onSelect: (page: number) => M;
  readonly class?: string | undefined;
};

const GapItem = <M>(h: Html.H<M>, gap: Gap) =>
  h
    .el("ui-pagination-item")
    .key(gap)
    .children(
      h
        .el("ui-pagination-ellipsis")
        .attr("class", "flex size-7 items-center justify-center")
        .children(Icon(h, Ellipsis, { class: "size-3.5" })),
    );

const currentAttrs = (isCurrent: boolean) => {
  if (!isCurrent) return {};

  return { "aria-current": "page" } as const;
};

const PageItem = <M>(h: Html.H<M>, item: number, page: number) =>
  h
    .el("ui-pagination-item")
    .key(String(item))
    .children(
      h
        .el("ui-pagination-link")
        .attr("page", String(item))
        .children(
          Button(h, { variant: "ghost", size: "icon", class: linkClass })
            .attrs({
              "data-testid": `pagination-page-${item}`,
              ...currentAttrs(item === page),
            })
            .children(String(item)),
        ),
    );

const RangeItem = <M>(
  h: Html.H<M>,
  item: PaginationRangeItem,
  page: number,
) => {
  if (isGap(item)) return GapItem(h, item);

  return PageItem(h, item, page);
};

const disabledAttrs = (disabled: boolean) => {
  if (!disabled) return {};

  return { "aria-disabled": "true" } as const;
};

const StepItem = <M>(
  h: Html.H<M>,
  part: keyof typeof steps,
  disabled: boolean,
) =>
  h
    .el("ui-pagination-item")
    .key(part)
    .children(
      h.el(`ui-pagination-${part}`).children(
        Button(h, { variant: "ghost", size: "icon", class: stepClass })
          .attrs({
            "aria-label": steps[part].label,
            "data-testid": `pagination-${part}`,
            ...disabledAttrs(disabled),
          })
          .children(Icon(h, steps[part].icon)),
      ),
    );

export const Pagination = <M>(h: Html.H<M>, options: PaginationOptions<M>) => {
  const { page, pageCount } = options;

  return PaginationElement(h)
    .attrs({
      "aria-label": options.label,
      "page-count": String(pageCount),
      "data-testid": "pagination",
    })
    .class(cn("flex", options.class))
    .page(page)
    .on("pagechange", ({ value }) => options.onSelect(value))
    .children(
      h
        .el("ui-pagination-list")
        .attr("class", "flex items-center gap-1")
        .children(
          StepItem(h, "previous", page <= 1),
          paginationRange({ page, pageCount }).map((item) =>
            RangeItem(h, item, page),
          ),
          StepItem(h, "next", page >= pageCount),
        ),
    );
};
