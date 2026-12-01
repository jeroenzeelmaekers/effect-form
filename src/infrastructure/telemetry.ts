import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import {
  OtlpLogger,
  OtlpSerialization,
  OtlpTracer,
} from "effect/observability";

import { AppConfig } from "@/infrastructure/config";

const TelemetryLayer = Effect.gen(function* () {
  const appConfig = yield* AppConfig;

  const resource = {
    serviceName: "effect-form",
    serviceVersion: appConfig.appVersion,
  };

  const tracerLive = OtlpTracer.layer({
    url: `${appConfig.otlpBaseUrl}/v1/traces`,
    resource,
  });

  const loggerLive = OtlpLogger.layer({
    url: `${appConfig.otlpBaseUrl}/v1/logs`,
    resource,
  });

  return Layer.mergeAll(tracerLive, loggerLive).pipe(
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(OtlpSerialization.layerJson),
  );
});

export const TelemetryLive = Layer.unwrap(TelemetryLayer).pipe(
  Layer.provide(AppConfig.layer),
);
