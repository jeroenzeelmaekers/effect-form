import {
  type Duration,
  Context,
  Effect,
  flow,
  Layer,
  Schedule,
  Schema,
} from "effect";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";

import { DebugService } from "@/features/debug/services/debug-service";
import { AppConfig } from "@/infrastructure/config";

import {
  type ApiError,
  catchHttpClientError,
  getCurrentTraceId,
  RequestTimeoutError,
  ValidationError,
} from "./errors";
import { withSimulation } from "./simulation";

export type { ApiError } from "./errors";

export interface JsonRequestOptions {
  readonly timeout: Duration.Input;
}

interface ApiClientService {
  readonly json: <A>(
    request: HttpClientRequest.HttpClientRequest,
    schema: Schema.ConstraintDecoder<A>,
    options: JsonRequestOptions,
  ) => Effect.Effect<A, ApiError>;
}

const idempotentMethods: ReadonlySet<string> = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
  "PUT",
  "DELETE",
]);

export const RequestTimeout = {
  read: "10 seconds",
  write: "15 seconds",
} as const satisfies Record<string, Duration.Input>;

const MAX_RETRIES = 3;

const RETRY_BASE_DELAY = "100 millis";

const retrySchedule = Schedule.exponential(RETRY_BASE_DELAY).pipe(
  Schedule.jittered,
);

export class ApiClient extends Context.Service<ApiClient, ApiClientService>()(
  "effect-form/shared/api/ApiClient",
) {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const appConfig = yield* AppConfig;
      const httpClient = yield* HttpClient.HttpClient;
      const debugService = yield* DebugService;

      const { simulationEnabled } = yield* debugService.get;

      const baseClient = httpClient.pipe(
        HttpClient.mapRequest(
          flow(
            HttpClientRequest.prependUrl(appConfig.apiBaseUrl),
            HttpClientRequest.acceptJson,
          ),
        ),
        HttpClient.filterStatusOk,
      );

      const retryingClient = baseClient.pipe(
        HttpClient.retryTransient({
          times: MAX_RETRIES,
          schedule: retrySchedule,
        }),
      );

      const transportFor = (request: HttpClientRequest.HttpClientRequest) => {
        if (idempotentMethods.has(request.method)) return retryingClient;

        return baseClient;
      };

      const clientFor = (request: HttpClientRequest.HttpClientRequest) => {
        const client = transportFor(request);

        if (!simulationEnabled) return client;

        return withSimulation(client);
      };

      const json = Effect.fn("ApiClient.json")(function* <A>(
        request: HttpClientRequest.HttpClientRequest,
        schema: Schema.ConstraintDecoder<A>,
        options: JsonRequestOptions,
      ) {
        const traceId = yield* getCurrentTraceId;

        return yield* clientFor(request)
          .execute(request)
          .pipe(
            Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
            Effect.timeout(options.timeout),
            Effect.catchTags({
              HttpClientError: catchHttpClientError(traceId),
              SchemaError: (cause) =>
                Effect.fail(new ValidationError({ traceId, cause })),
              TimeoutError: (cause) =>
                Effect.fail(new RequestTimeoutError({ traceId, cause })),
            }),
          );
      });

      return ApiClient.of({ json });
    }),
  );
}

export const ApiLive = ApiClient.layer.pipe(
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(AppConfig.layer),
  Layer.provide(DebugService.layer),
);
