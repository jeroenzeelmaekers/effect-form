import { Effect, Predicate, Schema, Struct } from "effect";
import {
  HttpClientError,
  HttpClientResponse,
  ProblemDetails,
} from "effect/http";
import { HttpApiError } from "effect/http-api";
import type { ResponseError } from "effect/http/HttpClientError";

export const ProblemType = {
  notFound: "https://api.example.com/problems/not-found",
  validation: "https://api.example.com/problems/validation-error",
} as const;

export class NetworkError extends Schema.TaggedError<NetworkError>()(
  "NetworkError",
  {
    traceId: Schema.optional(Schema.String),
    cause: Schema.optional(Schema.Defect()),
  },
) {}

export class NotFoundError extends HttpApiError.Problem<NotFoundError>()(
  "NotFoundError",
  {
    type: ProblemType.notFound,
    status: 404,
    title: "Resource Not Found",
  },
  {
    traceId: Schema.optional(Schema.String),
    problemDetail: Schema.optional(ProblemDetails.Schema),
  },
) {}

export class ValidationError extends HttpApiError.Problem<ValidationError>()(
  "ValidationError",
  {
    type: ProblemType.validation,
    status: 422,
    title: "Validation Failed",
  },
  {
    traceId: Schema.optional(Schema.String),
    problemDetail: Schema.optional(ProblemDetails.Schema),
    cause: Schema.optional(Schema.Defect()),
  },
) {}

const problemMembers = (
  problemDetail: ProblemDetails.ProblemDetails | undefined,
) => {
  if (problemDetail === undefined) return {};

  return Struct.pick(problemDetail, ["detail", "instance"]);
};

export const getCurrentTraceId = Effect.currentSpan.pipe(
  Effect.map((span) => span.traceId),
  Effect.orElseSucceed(() => undefined),
);

export const annotateSpanWithProblemDetail = (
  problemDetail: ProblemDetails.ProblemDetails,
  statusCode?: number,
) =>
  Effect.annotateCurrentSpan({
    "error.type": problemDetail.type,
    "error.title": problemDetail.title ?? "unknown",
    "error.status": problemDetail.status ?? statusCode ?? 0,
    "error.detail": problemDetail.detail ?? "unknown",
    "error.instance": problemDetail.instance ?? "unknown",
  });

export const getResponseError = Effect.fn("getResponseError")(function* (
  error: ResponseError,
  traceId?: string,
) {
  const resolvedTraceId = traceId ?? (yield* getCurrentTraceId);

  const problemDetail = yield* HttpClientResponse.schemaBodyJson(
    ProblemDetails.Schema,
  )(error.response).pipe(Effect.orElseSucceed(() => undefined));

  if (problemDetail !== undefined) {
    yield* annotateSpanWithProblemDetail(problemDetail, error.response.status);
  }

  const fields = {
    traceId: resolvedTraceId,
    problemDetail,
    ...problemMembers(problemDetail),
  };

  switch (error.response.status) {
    case 404:
      return yield* new NotFoundError(fields);

    case 422:
      return yield* new ValidationError(fields);

    default:
      return yield* new NetworkError({
        traceId: resolvedTraceId,
        cause: error,
      });
  }
});

export const catchHttpClientError =
  (traceId?: string) =>
  (
    error: HttpClientError.HttpClientError,
  ): Effect.Effect<never, NetworkError | NotFoundError | ValidationError> => {
    const reason = error.reason;

    if (
      Predicate.isTagged(reason, "StatusCodeError") ||
      Predicate.isTagged(reason, "DecodeError") ||
      Predicate.isTagged(reason, "EmptyBodyError")
    ) {
      return getResponseError(reason, traceId);
    }

    return Effect.fail(new NetworkError({ traceId, cause: error }));
  };
