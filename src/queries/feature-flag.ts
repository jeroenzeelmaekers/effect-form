import { Query } from "@effect/ui";
import { Effect, Schema } from "effect";

import { Analytics } from "@/features/analytics/services/analytics";

export const FeatureFlagKey = {
  allowUserCreation: "allow-user-creation",
} as const;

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
