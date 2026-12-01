import { Head } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Schema } from "effect";

import { AppRoute } from "@/routes";

export const NotFoundPage = Html.component({
  name: "NotFoundPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [
    Head.title("Page not found"),
    HtmlHead.meta({
      name: "description",
      content: "This page does not exist.",
    }),
  ],
  view: (h) =>
    h.div
      .class("p-3")
      .children(
        h.h1
          .class("text-2xl leading-loose font-semibold text-balance")
          .children("Page not found"),
        h.a
          .attr("href", AppRoute.Home.href())
          .class("text-sm underline underline-offset-2")
          .children("Back to the users"),
      ),
});
