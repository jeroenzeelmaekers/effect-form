import type { View } from "@effect/ui";
import type { Html } from "@effect/ui/html";

/**
 * An error block: a title, a description and a row of actions.
 *
 * `description` and `actions` are the caller's markup, so links and buttons
 * in them send the caller's messages.
 */
export const ErrorBlock = <
  M,
  D extends View.Children<M>,
  A extends View.Children<M>,
>(
  h: Html.H<M>,
  options: {
    readonly title: string;
    readonly description: D;
    readonly actions: A;
  },
) =>
  h.article
    .attr("data-testid", "error")
    .class("m-auto max-w-2/3 space-y-3")
    .children(
      h.div
        .class("space-y-2")
        .children(
          h.h2
            .attr("data-testid", "error-title")
            .class("text-xl font-bold")
            .children(options.title),
          h.p.class("text-sm").children(options.description),
        ),
      h.div.class("flex flex-row justify-end gap-2").children(options.actions),
    );
