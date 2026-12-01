import { Query } from "@effect/ui";
import { Effect, Schema } from "effect";

import { Analytics } from "@/infrastructure/analytics";

/**
 * Whether a remote feature flag is enabled.
 *
 * It is a stream query: every component that watches a flag shares one
 * subscription, and a flag that changes while the page is open re-renders
 * them.
 */
export class FeatureFlag extends Query.StreamService<FeatureFlag>()(
  "analytics/FeatureFlag",
  {
    args: { flag: Schema.String },
    success: Schema.Boolean,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const analytics = yield* Analytics;

      return ({ flag }) => analytics.featureFlag(flag);
    }),
  );
}
