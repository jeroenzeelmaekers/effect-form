import "@ui-sdk/web/pagination";

import { type Renderer, Router } from "@effect/ui";
import { BrowserRouter, HtmlHydrate } from "@effect/ui/html";
import { Effect, Layer } from "effect";

import { App } from "@/app";
import { DebugService } from "@/features/debug/services/debug-service";
import { TelemetryLive } from "@/infrastructure/telemetry";
import { AppRoute } from "@/routes";

const RouterLive = BrowserRouter.layer({
  routes: AppRoute,
  base: import.meta.env.BASE_URL,
});

const TelemetryWhenEnabled = Layer.unwrap(
  Effect.gen(function* () {
    const debug = yield* DebugService;

    const { otelEnabled } = yield* debug.get;

    if (!otelEnabled) return Layer.empty;

    return Layer.orDie(TelemetryLive);
  }),
).pipe(Layer.provide(DebugService.layer));

const PlatformLive = Layer.merge(RouterLive, TelemetryWhenEnabled);

const hydrate = Effect.gen(function* () {
  // SAFETY: the script tag is written by `HtmlServer.document` from the
  // state of the render this page was built from.
  const state = JSON.parse(
    document.getElementById("state")?.textContent ?? "{}",
  ) as Renderer.State;

  const root = yield* HtmlHydrate.hydrateEffect(
    App,
    Router.props(AppRoute),
    document.getElementById("root")!,
    state,
  );

  yield* root.adopted;

  return yield* Effect.never;
}).pipe(Effect.scoped, Effect.provide(PlatformLive));

Effect.runFork(hydrate);
