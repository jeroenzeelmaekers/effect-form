import { Effect, Layer } from "effect";
import { Query } from "effect/ui";

import { DebugSettings } from "@/features/debug/domain/debug-settings";
import { DebugService } from "@/features/debug/services/debug-service";

export class GetDebugSettings extends Query.Service<GetDebugSettings>()(
  "debug/GetDebugSettings",
  { success: DebugSettings, staleTime: "Infinity" },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const debug = yield* DebugService;

      return () => debug.get;
    }),
  ).pipe(Layer.provide(DebugService.layer));
}
