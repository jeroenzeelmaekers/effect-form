import { Html } from "@effect/ui/html";
import { Schema } from "effect";

export const AppShell = Html.component({
  name: "AppShell",
  model: Schema.Struct({}),
  message: Schema.Never,
  slots: ["nav", "actions", "main", "footer"],
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      h.a
        .attr("href", "#main")
        .class(
          "bg-background text-foreground focus-visible:outline-ring fixed top-0 left-1/2 z-50 -translate-x-1/2 -translate-y-full rounded-b-md px-4 py-2 text-sm font-medium focus-visible:translate-y-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid motion-safe:transition-transform",
        )
        .children("Skip to content"),
      h.header
        .class("border-border flex items-center justify-between border-b p-2")
        .children(h.slots.nav, h.slots.actions),
      h.main.attr("id", "main").children(h.slots.main),
      h.slots.footer,
    ),
});
