import { Context, Effect, Layer, Queue, Schema, Stream } from "effect";
import type { PostHog } from "posthog-js";

import { getDebugSettingsSync } from "@/domains/debug/service";

export const Consent = Schema.Literals(["pending", "granted", "denied"]);

export type Consent = typeof Consent.Type;

interface AnalyticsService {
  readonly consent: Effect.Effect<Consent>;
  readonly optIn: Effect.Effect<void>;
  readonly optOut: Effect.Effect<void>;
  readonly featureFlag: (flag: string) => Stream.Stream<boolean>;
}

class PostHogLoadError extends Schema.TaggedError<PostHogLoadError>()(
  "PostHogLoadError",
  { cause: Schema.Defect() },
) {}

const serverAnalytics: AnalyticsService = {
  consent: Effect.succeed("pending"),
  optIn: Effect.void,
  optOut: Effect.void,
  featureFlag: () => Stream.succeed(false),
};

const loadPostHog = () =>
  import("posthog-js").then(({ default: posthog }) => {
    posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_KEY, {
      api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
      ui_host: "https://eu.posthog.com",
      defaults: "2025-11-30",
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
    });

    return posthog;
  });

const posthogFeatureFlag = (
  posthog: Effect.Effect<PostHog, PostHogLoadError>,
  flag: string,
) =>
  Stream.callback<boolean, PostHogLoadError>((queue) =>
    Effect.acquireRelease(
      posthog.pipe(
        Effect.map((client) => {
          const read = () =>
            Queue.offerUnsafe(queue, client.isFeatureEnabled(flag) === true);

          read();

          return client.onFeatureFlags(read);
        }),
      ),
      (unsubscribe) => Effect.sync(unsubscribe),
    ),
  ).pipe(
    Stream.changes,
    Stream.orElseSucceed(() => false),
  );

export class Analytics extends Context.Service<Analytics, AnalyticsService>()(
  "effect-form/infrastructure/Analytics",
) {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      if (typeof window === "undefined") return serverAnalytics;

      const posthog = yield* Effect.cached(
        Effect.tryPromise({
          try: loadPostHog,
          catch: (cause) => new PostHogLoadError({ cause }),
        }).pipe(
          Effect.tapError((error) =>
            Effect.logWarning("PostHog failed to load").pipe(
              Effect.annotateLogs({ error: String(error.cause) }),
            ),
          ),
        ),
      );

      const flagsForced =
        import.meta.env.DEV && getDebugSettingsSync().flagsForced;

      return Analytics.of({
        consent: posthog.pipe(
          Effect.map((client) => client.get_explicit_consent_status()),
          Effect.orElseSucceed((): Consent => "pending"),
        ),
        optIn: posthog.pipe(
          Effect.map((client) => client.opt_in_capturing()),
          Effect.ignore,
        ),
        optOut: posthog.pipe(
          Effect.map((client) => client.opt_out_capturing()),
          Effect.ignore,
        ),
        featureFlag: (flag) => {
          if (flagsForced) return Stream.succeed(true);

          return posthogFeatureFlag(posthog, flag);
        },
      });
    }),
  );
}
