import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import {
  HttpClientRequest,
  HttpClientResponse,
  ProblemDetails,
} from "effect/http";
import { StatusCodeError } from "effect/http/HttpClientError";

import {
  getResponseError,
  NetworkError,
  NotFoundError,
  Problem,
  ValidationError,
} from "./errors";

describe("Error types", () => {
  const testProblemDetail: ProblemDetails.ProblemDetails = {
    type: "https://example.com/error",
    title: "Test Error",
    status: 500,
    detail: "test",
    instance: "/test/123",
  };

  it.each([
    [
      "NetworkError should have correct tag",
      new NetworkError({ traceId: "test-trace-id" }),
    ],
    [
      "ValidationError should have correct tag",
      new ValidationError({ problemDetail: testProblemDetail }),
    ],
    [
      "NotFoundError should have correct tag",
      new NotFoundError({ problemDetail: testProblemDetail }),
    ],
  ])("%s", (_, error) => {
    expect(error._tag).toBe(error.constructor.name);
  });

  it("should allow access to all problemDetail fields", () => {
    const error = new ValidationError({ problemDetail: testProblemDetail });
    expect(error.problemDetail?.type).toBe("https://example.com/error");
    expect(error.problemDetail?.title).toBe("Test Error");
    expect(error.problemDetail?.status).toBe(500);
    expect(error.problemDetail?.detail).toBe("test");
    expect(error.problemDetail?.instance).toBe("/test/123");
  });
});

describe("getResponseError", () => {
  function createMockResponseError(status: number, bodyText: string) {
    const request = HttpClientRequest.get("https://test.com");

    const response = HttpClientResponse.fromWeb(
      request,
      new Response(bodyText, {
        status,
      }),
    );

    return new StatusCodeError({
      request,
      response,
    });
  }

  const problemDetail: ProblemDetails.ProblemDetails = {
    type: "https://example.com/error",
    title: "Error",
    detail: "Something went wrong",
  };

  it.effect.each([
    ["should return NotFoundError for 404 status", 404, "NotFoundError"],
    ["should return ValidationError for 422 status", 422, "ValidationError"],
    [
      "should return UnexpectedStatusError for other statuses",
      500,
      "UnexpectedStatusError",
    ],
    [
      "should return ValidationError for an unreadable OK body",
      200,
      "ValidationError",
    ],
  ] as const)("%s", ([, status, expectedTag]) =>
    Effect.gen(function* () {
      const error = createMockResponseError(
        status,
        JSON.stringify(problemDetail),
      );

      const result = yield* Effect.flip(getResponseError(error, "trace-1"));

      expect(result._tag).toBe(expectedTag);
    }),
  );

  it.effect("decodes RFC 9457 defaults and preserves extension members", () =>
    Effect.gen(function* () {
      const error = createMockResponseError(
        404,
        JSON.stringify({
          status: "invalid",
          title: 42,
          detail: "The user was not found",
          errorCode: "USER_NOT_FOUND",
        }),
      );

      const result = yield* Effect.flip(getResponseError(error, "trace-1"));

      expect(result).toHaveProperty("type", Problem.notFound.type);
      expect(result).toMatchObject({
        problemDetail: {
          type: "about:blank",
          detail: "The user was not found",
          errorCode: "USER_NOT_FOUND",
        },
      });
      expect(result).not.toHaveProperty("problemDetail.title");
      expect(result).not.toHaveProperty("problemDetail.status");
    }),
  );

  it.effect("decodes known problem types into native problem errors", () =>
    Effect.gen(function* () {
      const notFound = yield* Effect.flip(
        getResponseError(
          createMockResponseError(
            404,
            JSON.stringify({
              type: Problem.notFound.type,
              status: 404,
              title: "Resource Not Found",
              detail: "The user was not found",
              instance: "/users/1",
            }),
          ),
          "trace-404",
        ),
      );

      const validation = yield* Effect.flip(
        getResponseError(
          createMockResponseError(
            422,
            JSON.stringify({
              type: Problem.validation.type,
              status: 422,
              title: "Validation Failed",
              detail: "The name is required",
              instance: "/users",
            }),
          ),
          "trace-422",
        ),
      );

      expect(notFound).toBeInstanceOf(NotFoundError);
      expect(notFound).toMatchObject({
        type: Problem.notFound.type,
        status: 404,
        detail: "The user was not found",
        instance: "/users/1",
        traceId: "trace-404",
      });
      expect(validation).toBeInstanceOf(ValidationError);
      expect(validation).toMatchObject({
        type: Problem.validation.type,
        status: 422,
        detail: "The name is required",
        instance: "/users",
        traceId: "trace-422",
      });
    }),
  );

  it.effect("ignores malformed and non-object response bodies", () =>
    Effect.gen(function* () {
      const malformed = createMockResponseError(404, "Not JSON");
      const scalar = createMockResponseError(404, JSON.stringify("Not Found"));

      const malformedResult = yield* Effect.flip(
        getResponseError(malformed, "trace-1"),
      );

      const scalarResult = yield* Effect.flip(
        getResponseError(scalar, "trace-1"),
      );

      expect(malformedResult._tag).toBe("NotFoundError");
      expect(malformedResult).toHaveProperty("problemDetail", undefined);
      expect(scalarResult._tag).toBe("NotFoundError");
      expect(scalarResult).toHaveProperty("problemDetail", undefined);
    }),
  );
});
