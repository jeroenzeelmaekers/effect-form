import { Head } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Schema } from "effect";

/** The about route (`/about`). */
export const AboutPage = Html.component({
  name: "AboutPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [
    Head.title("About"),
    HtmlHead.meta({
      name: "description",
      content: "What the Effect Form demo is and how it is built.",
    }),
  ],
  view: (h) =>
    h.div
      .class("p-3")
      .children(
        h.h1
          .class("text-2xl leading-loose font-semibold text-balance")
          .children("About"),
        h.p.class("text-sm").children("Hello from About!!!"),
      ),
});
