import { Effect, Random } from "effect";
import {
  HttpClient,
  HttpClientError,
  HttpClientRequest,
  HttpClientResponse,
  ProblemDetails,
} from "effect/http";

import { ProblemType } from "./errors";

const mockProblemDetails = {
  notFound: {
    type: ProblemType.notFound,
    title: "Resource Not Found",
    status: 404,
    detail: "The requested users collection could not be found.",
    instance: "/users",
  },
  validation: {
    type: ProblemType.validation,
    title: "Validation Failed",
    status: 422,
    detail: "The request payload contains invalid data.",
    instance: "/users",
  },
  serverError: {
    type: "https://api.example.com/problems/internal-error",
    title: "Internal Server Error",
    status: 500,
    detail: "An unexpected error occurred while processing your request.",
    instance: "/users",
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

    if (random < 0.2) {
      return yield* new HttpClientError.HttpClientError({
        reason: new HttpClientError.TransportError({
          request,
          description: "Connection timed out - server unreachable",
        }),
      });
    }

    if (random < 0.35) {
      return createMockResponse(request, 404, mockProblemDetails.notFound);
    }

    if (random < 0.45) {
      return createMockResponse(request, 422, mockProblemDetails.validation);
    }

    return yield* execute(request);
  }).pipe(Effect.delay("3 seconds"));

export const withSimulation = (
  client: HttpClient.HttpClient,
): HttpClient.HttpClient =>
  HttpClient.make((request, _url, _signal, _fiber) =>
    simulateRequest(request, client.execute),
  ).pipe(HttpClient.filterStatusOk);
