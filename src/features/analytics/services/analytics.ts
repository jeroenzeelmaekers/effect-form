import { Config, Context, Effect, Layer, Queue, Schema, Stream } from "effect";
import type { PostHog } from "posthog-js";

import { DebugService } from "@/features/debug/services/debug-service";

export const Consent = Schema.Literals(["pending", "granted", "denied"]);

export type Consent = typeof Consent.Type;

interface AnalyticsService {
  readonly consent: Effect.Effect<Consent>;
  readonly optIn: Effect.Effect<void>;
  readonly optOut: Effect.Effect<void>;
  readonly featureFlag: (flag: string) => Stream.Stream<boolean>;
}

class PostHogError extends Schema.TaggedError<PostHogError>()("PostHogError", {
  cause: Schema.Defect(),
}) {}

interface PostHogConfig {
  readonly key: string;
  readonly host: string;
}

const PostHogConfig = Config.all({
  key: Config.String("VITE_PUBLIC_POSTHOG_KEY").pipe(Config.withDefault("")),
  host: Config.String("VITE_PUBLIC_POSTHOG_HOST").pipe(
    Config.withDefault("/ingest"),
  ),
});

const serverAnalytics: AnalyticsService = {
  consent: Effect.succeed("pending"),
  optIn: Effect.void,
  optOut: Effect.void,
  featureFlag: () => Stream.succeed(false),
};

const loadPostHog = (config: PostHogConfig) =>
  import("posthog-js").then(({ default: posthog }) => {
    posthog.init(config.key, {
      api_host: config.host,
      ui_host: "https://eu.posthog.com",
      defaults: "2025-11-30",
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
    });

    return posthog;
  });

const posthogFeatureFlag = (
  posthog: Effect.Effect<PostHog, PostHogError>,
  flag: string,
) =>
  Stream.callback<boolean, PostHogError>((queue) =>
    Effect.acquireRelease(
      Effect.flatMap(posthog, (client) =>
        Effect.try({
          try: () => {
            const read = () =>
              Queue.offerUnsafe(queue, client.isFeatureEnabled(flag) === true);

            read();

            return client.onFeatureFlags(read);
          },
          catch: (cause) => new PostHogError({ cause }),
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

      const config = yield* PostHogConfig;

      const debug = yield* DebugService;

      const { flagsForced } = yield* debug.get;

      const posthog = yield* Effect.cached(
        Effect.tryPromise({
          try: () => loadPostHog(config),
          catch: (cause) => new PostHogError({ cause }),
        }).pipe(
          Effect.tapError((error) =>
            Effect.logWarning("PostHog failed to load").pipe(
              Effect.annotateLogs({ error: String(error.cause) }),
            ),
          ),
        ),
      );

      const usePostHog = <A>(use: (client: PostHog) => A) =>
        Effect.flatMap(posthog, (client) =>
          Effect.try({
            try: () => use(client),
            catch: (cause) => new PostHogError({ cause }),
          }),
        );

      return Analytics.of({
        consent: usePostHog((client) =>
          client.get_explicit_consent_status(),
        ).pipe(Effect.orElseSucceed((): Consent => "pending")),
        optIn: usePostHog((client) => client.opt_in_capturing()).pipe(
          Effect.ignore,
        ),
        optOut: usePostHog((client) => client.opt_out_capturing()).pipe(
          Effect.ignore,
        ),
        featureFlag: (flag) => {
          if (import.meta.env.DEV && flagsForced) return Stream.succeed(true);

          return posthogFeatureFlag(posthog, flag);
        },
      });
    }),
  ).pipe(Layer.provide(DebugService.layer), Layer.orDie);
}
