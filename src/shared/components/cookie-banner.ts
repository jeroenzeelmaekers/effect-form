import { Command, Component, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Effect, Layer, Schema } from "effect";

import { Analytics, Consent } from "@/infrastructure/analytics";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";

export const CookieBannerMessage = UiSchema.TaggedEnum({
  CompletedReadConsent: { consent: Consent },
  ClickedAccept: {},
  ClickedDecline: {},
});

export class ReadConsent extends Command.Service<ReadConsent>()(
  "analytics/ReadConsent",
  { success: CookieBannerMessage },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const analytics = yield* Analytics;

      return () =>
        Effect.map(analytics.consent, (consent) =>
          CookieBannerMessage.CompletedReadConsent({ consent }),
        );
    }),
  );
}

export class AnswerConsent extends Command.Service<AnswerConsent>()(
  "analytics/AnswerConsent",
  { args: { granted: Schema.Boolean } },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const analytics = yield* Analytics;

      return ({ granted }) => {
        if (granted) return analytics.optIn;

        return analytics.optOut;
      };
    }),
  );
}

const TITLE_ID = "cookie-banner-title";

export const CookieBannerNoDeps = Html.component({
  name: "CookieBanner",
  model: Schema.Struct({ consent: Schema.NullOr(Consent) }),
  message: CookieBannerMessage,
  restore: false,
}).make({
  init: ($) => $.set({ consent: null }).run(ReadConsent.make()),
  update: {
    CompletedReadConsent: ($, { consent }) => $.evolve({ consent }),
    ClickedAccept: ($) =>
      $.evolve({ consent: "granted" }).run(
        AnswerConsent.make({ granted: true }),
      ),
    ClickedDecline: ($) =>
      $.evolve({ consent: "denied" }).run(
        AnswerConsent.make({ granted: false }),
      ),
  },
  view: (h, model) =>
    h.div.children(
      model.consent === "pending" &&
        Card(h, { class: "fixed bottom-0 left-0 z-40 m-3 md:w-1/2 lg:w-1/3" })
          .attrs({
            role: "region",
            "aria-labelledby": TITLE_ID,
            "aria-describedby": "cookie-banner-description",
          })
          .children(
            CardHeader(h).children(
              CardTitle(h)
                .attr("id", TITLE_ID)
                .children("Can we store some cookies?"),
            ),
            CardContent(h)
              .attr("id", "cookie-banner-description")
              .children(
                "We use tracking cookies to understand how you use the product and help us improve it. Please accept cookies to help us improve.",
              ),
            CardFooter(h, { class: "justify-end space-x-2" }).children(
              Button(h, { variant: "outline" })
                .on("click", CookieBannerMessage.ClickedDecline())
                .children("Decline"),
              Button(h)
                .on("click", CookieBannerMessage.ClickedAccept())
                .children("Accept"),
            ),
          ),
    ),
});

export const CookieBanner = CookieBannerNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(ReadConsent.layer, AnswerConsent.layer).pipe(
      Layer.provide(Analytics.layer),
    ),
  ),
);
