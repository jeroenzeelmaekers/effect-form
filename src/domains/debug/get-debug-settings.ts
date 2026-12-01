import { Query } from "@effect/ui";
import { Effect, Layer } from "effect";

import { DebugService, DebugSettings } from "@/domains/debug/service";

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
