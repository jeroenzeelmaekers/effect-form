import { Effect, Random } from "effect";
import {
  HttpClient,
  HttpClientError,
  HttpClientRequest,
  HttpClientResponse,
  ProblemDetails,
} from "effect/http";

import { HttpStatus, Problem } from "./errors";

const SIMULATED_LATENCY = "3 seconds";

const SIMULATED_INSTANCE = "/users";

const FailureRate = {
  network: 0.2,
  notFound: 0.15,
  validation: 0.1,
} as const;

const mockProblemDetails = {
  notFound: {
    ...Problem.notFound,
    detail: "The requested users collection could not be found.",
    instance: SIMULATED_INSTANCE,
  },
  validation: {
    ...Problem.validation,
    detail: "The request payload contains invalid data.",
    instance: SIMULATED_INSTANCE,
  },
  serverError: {
    ...Problem.internalError,
    detail: "An unexpected error occurred while processing your request.",
    instance: SIMULATED_INSTANCE,
  },
} satisfies Record<string, ProblemDetails.ProblemDetails>;

const createMockResponse = (
  request: HttpClientRequest.HttpClientRequest,
  status: number,
  body: ProblemDetails.ProblemDetails,
) =>
  HttpClientResponse.fromWeb(
    request,
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": ProblemDetails.contentType },
    }),
  );

export const simulateRequest = (
  request: HttpClientRequest.HttpClientRequest,
  execute: (
    req: HttpClientRequest.HttpClientRequest,
  ) => Effect.Effect<
    HttpClientResponse.HttpClientResponse,
    HttpClientError.HttpClientError
  >,
): Effect.Effect<
  HttpClientResponse.HttpClientResponse,
  HttpClientError.HttpClientError
> =>
  Effect.gen(function* () {
    const random = yield* Random.next;

    if (random < FailureRate.network) {
      return yield* new HttpClientError.HttpClientError({
        reason: new HttpClientError.TransportError({
          request,
          description: "Connection timed out - server unreachable",
        }),
      });
    }

    if (random < FailureRate.network + FailureRate.notFound) {
      return createMockResponse(
        request,
        HttpStatus.notFound,
        mockProblemDetails.notFound,
      );
    }

    if (
      random <
      FailureRate.network + FailureRate.notFound + FailureRate.validation
    ) {
      return createMockResponse(
        request,
        HttpStatus.unprocessableEntity,
        mockProblemDetails.validation,
      );
    }

    return yield* execute(request);
  }).pipe(Effect.delay(SIMULATED_LATENCY));

export const withSimulation = (
  client: HttpClient.HttpClient,
): HttpClient.HttpClient =>
  HttpClient.make((request, _url, _signal, _fiber) =>
    simulateRequest(request, client.execute),
  ).pipe(HttpClient.filterStatusOk);
