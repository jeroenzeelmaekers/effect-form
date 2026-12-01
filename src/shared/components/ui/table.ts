import type { Html } from "@effect/ui/html";

import { cn } from "@/shared/lib/utils";

type ClassOption = { readonly class?: string | undefined };

type TableOptions = ClassOption & {
  /** Classes for the scroll container around the table. */
  readonly containerClass?: string | undefined;
  /**
   * The id of the element that names the table, usually its caption. With
   * it, the scroll container is a named, keyboard-focusable region, so
   * keyboard users can scroll a table wider than its container.
   */
  readonly labelledBy?: string | undefined;
};

const regionAttrs = (labelledBy: string | undefined) => {
  if (labelledBy === undefined) return {};

  return {
    tabindex: "0",
    role: "region",
    "aria-labelledby": labelledBy,
  } as const;
};

/**
 * A `<table>` inside one horizontally scrollable container. The returned
 * builder is the table: classes and children chain onto it.
 */
export const Table = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.table
    .attr("data-slot", "table")
    .class(cn("w-full caption-bottom text-xs", options.class))
    .forward((table) =>
      h.div
        .attrs({
          "data-slot": "table-container",
          ...regionAttrs(options.labelledBy),
        })
        .class(
          cn(
            "focus-visible:ring-ring/50 relative w-full overflow-x-auto outline-none focus-visible:ring-2",
            options.containerClass,
          ),
        )
        .children(table),
    );

export const TableHeader = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.thead
    .attr("data-slot", "table-header")
    .class(cn("[&_tr]:border-b", options.class));

export const TableBody = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.tbody
    .attr("data-slot", "table-body")
    .class(cn("[&_tr:last-child]:border-0", options.class));

export const TableRow = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.tr
    .attr("data-slot", "table-row")
    .class(
      cn(
        "hover:bg-muted/50 data-[state=selected]:bg-muted border-b transition-colors",
        options.class,
      ),
    );

/** A column header cell. */
export const TableHead = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.th
    .attrs({ "data-slot": "table-head", scope: "col" })
    .class(
      cn(
        "text-foreground h-10 px-2 text-left align-middle font-medium whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        options.class,
      ),
    );

const cellClass =
  "max-w-0 truncate p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0";

/**
 * A data cell. Long text is truncated, so pass the full text as `title` to
 * keep it available on hover.
 */
export const TableCell = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.td.attr("data-slot", "table-cell").class(cn(cellClass, options.class));

/**
 * The header cell of a row, such as its first column: it names the data
 * cells beside it for assistive technology.
 */
export const TableRowHead = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.th
    .attrs({ "data-slot": "table-row-head", scope: "row" })
    .class(cn(cellClass, "text-left font-normal", options.class));

export const TableCaption = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.caption
    .attr("data-slot", "table-caption")
    .class(cn("text-muted-foreground mt-4 text-xs", options.class));
