import { Component } from "@effect/ui";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Locator } from "@effect/ui/testing";
import { describe, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  AnswerConsent,
  CookieBannerMessage,
  CookieBannerNoDeps,
  ReadConsent,
} from "./cookie-banner";

const banner = HtmlLocator.role("region", {
  name: "Can we store some cookies?",
});

const button = (name: string) => HtmlLocator.role("button", { name });

/** A banner that has read `pending` and is asking the user. */
const asking = Effect.map(HtmlScene.make(CookieBannerNoDeps, {}), (scene) =>
  scene.resolve(
    ReadConsent,
    CookieBannerMessage.CompletedReadConsent({ consent: "pending" }),
  ),
);

describe("CookieBanner", () => {
  it.effect("shows nothing until the stored answer is known", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CookieBannerNoDeps, {});

      s.expectExact(ReadConsent)
        .expect(banner)
        .toBeAbsent()
        .resolve(
          ReadConsent,
          CookieBannerMessage.CompletedReadConsent({ consent: "granted" }),
        )
        .expect(banner)
        .toBeAbsent();
    }),
  );

  it.effect("asks in a non-modal region, without moving focus", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(CookieBannerNoDeps, {});

      s.resolve(
        ReadConsent,
        CookieBannerMessage.CompletedReadConsent({ consent: "pending" }),
      )
        .expectNone()
        .expect(banner)
        .toExist()
        .expect(HtmlLocator.role("dialog"))
        .toBeAbsent()
        .expect(Locator.attr("aria-modal"))
        .toBeAbsent();
    }),
  );

  it.effect("opts in and hides after Accept", () =>
    Effect.gen(function* () {
      const s = yield* asking;

      s.click(button("Accept"))
        .expectExact(AnswerConsent.make({ granted: true }))
        .resolve(AnswerConsent, Component.noop)
        .expect(banner)
        .toBeAbsent();
    }),
  );

  it.effect("opts out and hides after Decline", () =>
    Effect.gen(function* () {
      const s = yield* asking;

      s.click(button("Decline"))
        .expectExact(AnswerConsent.make({ granted: false }))
        .resolve(AnswerConsent, Component.noop)
        .expect(banner)
        .toBeAbsent();
    }),
  );
});
