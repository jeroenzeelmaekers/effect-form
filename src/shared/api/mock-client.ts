import { Effect, Layer } from "effect";
import {
  HttpClient,
  HttpClientError,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";

import { DebugService } from "@/features/debug/services/debug-service";
import { AppConfig } from "@/infrastructure/config";
import { ApiClient } from "@/shared/api/client";

export type MockHandler = (
  request: HttpClientRequest.HttpClientRequest,
) => Effect.Effect<
  HttpClientResponse.HttpClientResponse,
  HttpClientError.HttpClientError
>;

const TestConfig = Layer.succeed(AppConfig)(
  AppConfig.of({
    apiBaseUrl: "http://test",
    otlpBaseUrl: "/otlp",
    appVersion: "0.0.0",
  }),
);

const TestDebug = Layer.succeed(DebugService)(
  DebugService.of({
    get: Effect.succeed({
      simulationEnabled: false,
      otelEnabled: false,
      flagsForced: false,
    }),
    setSimulationEnabled: () => Effect.void,
    setOtelEnabled: () => Effect.void,
    setFlagsForced: () => Effect.void,
  }),
);

export const createMockApiClient = (
  handler: MockHandler,
): Layer.Layer<ApiClient> =>
  ApiClient.layer.pipe(
    Layer.provide(
      Layer.succeed(HttpClient.HttpClient)(
        HttpClient.make((request) => handler(request)),
      ),
    ),
    Layer.provide(TestConfig),
    Layer.provide(TestDebug),
  );

type JsonValue =
  | null
  | boolean
  | number
  | string
  | ReadonlyArray<JsonValue>
  | { readonly [key: string]: JsonValue };

export const createMockResponse = (
  status: number,
  body: JsonValue,
  request: HttpClientRequest.HttpClientRequest = HttpClientRequest.get(
    "http://test",
  ),
): HttpClientResponse.HttpClientResponse =>
  HttpClientResponse.fromWeb(
    request,
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );

export const transportError = (request: HttpClientRequest.HttpClientRequest) =>
  new HttpClientError.HttpClientError({
    reason: new HttpClientError.TransportError({
      request,
      description: "Connection refused",
    }),
  });
