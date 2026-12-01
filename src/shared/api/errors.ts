import { Effect, Option, Predicate, Schema, Struct } from "effect";
import {
  HttpClientError,
  HttpClientResponse,
  ProblemDetails,
} from "effect/http";
import { HttpApiError } from "effect/http-api";
import type { ResponseError } from "effect/http/HttpClientError";

export type ApiError =
  | NetworkError
  | RequestTimeoutError
  | UnexpectedStatusError
  | NotFoundError
  | ValidationError;

export const HttpStatus = {
  badRequest: 400,
  notFound: 404,
  unprocessableEntity: 422,
  internalServerError: 500,
} as const;

export const Problem = {
  notFound: {
    type: "https://api.example.com/problems/not-found",
    status: HttpStatus.notFound,
    title: "Resource Not Found",
  },
  validation: {
    type: "https://api.example.com/problems/validation-error",
    status: HttpStatus.unprocessableEntity,
    title: "Validation Failed",
  },
  internalError: {
    type: "https://api.example.com/problems/internal-error",
    status: HttpStatus.internalServerError,
    title: "Internal Server Error",
  },
} as const;

export class NetworkError extends Schema.TaggedError<NetworkError>()(
  "NetworkError",
  {
    traceId: Schema.optional(Schema.String),
    cause: Schema.optional(Schema.Defect()),
  },
) {}

export class RequestTimeoutError extends Schema.TaggedError<RequestTimeoutError>()(
  "RequestTimeoutError",
  {
    traceId: Schema.optional(Schema.String),
    cause: Schema.optional(Schema.Defect()),
  },
) {}

export class UnexpectedStatusError extends Schema.TaggedError<UnexpectedStatusError>()(
  "UnexpectedStatusError",
  {
    status: Schema.Number,
    traceId: Schema.optional(Schema.String),
    problemDetail: Schema.optional(ProblemDetails.Schema),
  },
) {}

export class NotFoundError extends HttpApiError.Problem<NotFoundError>()(
  "NotFoundError",
  Problem.notFound,
  {
    traceId: Schema.optional(Schema.String),
    problemDetail: Schema.optional(ProblemDetails.Schema),
  },
) {}

export class ValidationError extends HttpApiError.Problem<ValidationError>()(
  "ValidationError",
  Problem.validation,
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

  if (error.response.status < HttpStatus.badRequest) {
    return yield* new ValidationError({
      traceId: resolvedTraceId,
      cause: error,
    });
  }

  const problemDetail = yield* HttpClientResponse.schemaBodyJson(
    ProblemDetails.Schema,
  )(error.response).pipe(Effect.option, Effect.map(Option.getOrUndefined));

  if (problemDetail !== undefined) {
    yield* annotateSpanWithProblemDetail(problemDetail, error.response.status);
  }

  const fields = {
    traceId: resolvedTraceId,
    problemDetail,
    ...problemMembers(problemDetail),
  };

  switch (error.response.status) {
    case HttpStatus.notFound:
      return yield* new NotFoundError(fields);

    case HttpStatus.unprocessableEntity:
      return yield* new ValidationError(fields);

    default:
      return yield* new UnexpectedStatusError({
        status: error.response.status,
        traceId: resolvedTraceId,
        problemDetail,
      });
  }
});

export const catchHttpClientError =
  (traceId?: string) =>
  (error: HttpClientError.HttpClientError): Effect.Effect<never, ApiError> => {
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
