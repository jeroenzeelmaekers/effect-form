import { type Renderer, Router } from "@effect/ui";
import { BrowserRouter, HtmlHydrate } from "@effect/ui/html";
import { Effect, Layer } from "effect";

import { App } from "@/app";
import { getDebugSettingsSync } from "@/domains/debug/service";
import { TelemetryLive } from "@/infrastructure/telemetry";
import { AppRoute } from "@/routes";

// The entry module provides platform Layers only: the Router here, and
// telemetry when the `otelEnabled` debug flag is set. Components provide the
// domain Layers they use themselves.
const RouterLive = BrowserRouter.layer({
  routes: AppRoute,
  base: import.meta.env.BASE_URL,
});

const PlatformLive = (() => {
  if (!getDebugSettingsSync().otelEnabled) return RouterLive;

  // A missing OTLP config is a deployment mistake, not a UI state.
  return Layer.merge(RouterLive, Layer.orDie(TelemetryLive));
})();

// The page arrives rendered (see `src/entry.server.ts`), with the state it
// was rendered from in a script tag. Hydrating adopts that markup and state
// instead of rebuilding them.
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
