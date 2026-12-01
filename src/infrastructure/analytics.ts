import { Context, Effect, Layer, Queue, Schema, Stream } from "effect";
import type { PostHog } from "posthog-js";

import { getDebugSettingsSync } from "@/domains/debug/service";

/** Whether the user answered the cookie banner, and how. */
export const Consent = Schema.Literals(["pending", "granted", "denied"]);

export type Consent = typeof Consent.Type;

interface AnalyticsService {
  /** The user's answer to the cookie banner, `pending` until they give one. */
  readonly consent: Effect.Effect<Consent>;
  /** Starts capturing events and remembers the user accepted. */
  readonly optIn: Effect.Effect<void>;
  /** Keeps capturing off and remembers the user declined. */
  readonly optOut: Effect.Effect<void>;
  /**
   * Whether a feature flag is enabled: the cached value first, then every
   * value PostHog loads. A flag PostHog doesn't know is `false`.
   */
  readonly featureFlag: (flag: string) => Stream.Stream<boolean>;
}

/**
 * What the service does during a server render: nothing is tracked, no
 * consent is known and every feature flag is off. The browser takes over
 * after hydration.
 */
const serverAnalytics: AnalyticsService = {
  consent: Effect.succeed("pending"),
  optIn: Effect.void,
  optOut: Effect.void,
  featureFlag: () => Stream.succeed(false),
};

/**
 * Product analytics and remote feature flags, backed by PostHog.
 *
 * PostHog is loaded and initialized on first use. It captures and stores
 * nothing until the user opts in through the cookie banner.
 */
export class Analytics extends Context.Service<Analytics, AnalyticsService>()(
  "effect-form/infrastructure/Analytics",
) {
  static readonly layer = Layer.sync(this, () => {
    // There is no browser to track while the page is rendered on the
    // server, and PostHog must not start there.
    if (typeof window === "undefined") return serverAnalytics;

    // PostHog is downloaded on first use (the cookie banner reads the
    // consent right after hydration), so the page never waits for it.
    const posthog = Effect.promise(loadPostHog);

    // The "Force Feature Flags" debug setting turns every flag on, so gated
    // features can be used locally. A production build ignores it.
    const flagsForced =
      import.meta.env.DEV && getDebugSettingsSync().flagsForced;

    return Analytics.of({
      consent: Effect.map(posthog, (client) =>
        client.get_explicit_consent_status(),
      ),
      optIn: Effect.map(posthog, (client) => client.opt_in_capturing()),
      optOut: Effect.map(posthog, (client) => client.opt_out_capturing()),
      featureFlag: (flag) => {
        if (flagsForced) return Stream.succeed(true);

        return posthogFeatureFlag(flag);
      },
    });
  });
}

let posthogClient: Promise<PostHog> | undefined;

/**
 * Loads and initializes PostHog once. It is imported lazily so its bundle
 * is not preloaded with the page.
 */
const loadPostHog = () => {
  posthogClient ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_KEY, {
      api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
      ui_host: "https://eu.posthog.com",
      defaults: "2025-11-30",
      // Until the user opts in through the cookie banner, capture nothing
      // and store no identifier in cookies or localStorage.
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
    });

    return posthog;
  });

  return posthogClient;
};

/** Every value PostHog loads for `flag`, starting with the cached one. */
const posthogFeatureFlag = (flag: string) =>
  Stream.callback<boolean>((queue) =>
    Effect.acquireRelease(
      Effect.promise(loadPostHog).pipe(
        Effect.map((posthog) => {
          const read = () =>
            Queue.offerUnsafe(queue, posthog.isFeatureEnabled(flag) === true);

          read();

          return posthog.onFeatureFlags(read);
        }),
      ),
      (unsubscribe) => Effect.sync(unsubscribe),
    ),
  ).pipe(Stream.changes);
