import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Layer } from "effect";
import { TestClock } from "effect/testing";

import { PostService } from "@/features/post/services/post-service";
import { RequestTimeoutError, ValidationError } from "@/shared/api/errors";
import {
  createMockApiClient,
  createMockResponse,
  type MockHandler,
} from "@/shared/api/mock-client";

const createTestLayer = (handler: MockHandler) =>
  PostService.layer.pipe(Layer.provide(createMockApiClient(handler)));

const mockPosts = [
  {
    id: 1,
    title: "First Post",
    body: "This is the body of the first post.",
    userId: 1,
  },
  {
    id: 2,
    title: "Second Post",
    body: "This is the body of the second post.",
    userId: 1,
  },
];

describe("PostService", () => {
  describe("Get posts", () => {
    it.effect("returns the decoded posts", () =>
      Effect.gen(function* () {
        const service = yield* PostService;

        expect(yield* service.getPosts).toEqual(mockPosts);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(createMockResponse(200, mockPosts)),
          ),
        ),
      ),
    );

    it.effect("fails with ValidationError on an invalid body", () =>
      Effect.gen(function* () {
        const service = yield* PostService;

        const error = yield* Effect.flip(service.getPosts);

        expect(error).toBeInstanceOf(ValidationError);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(createMockResponse(200, [{ invalid: "data" }])),
          ),
        ),
      ),
    );

    it.effect("fails with RequestTimeoutError when the request times out", () =>
      Effect.gen(function* () {
        const service = yield* PostService;

        const fiber = yield* service.getPosts.pipe(
          Effect.flip,
          Effect.forkChild,
        );

        yield* TestClock.adjust("15 seconds");

        expect(yield* Fiber.join(fiber)).toBeInstanceOf(RequestTimeoutError);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.sleep("15 seconds").pipe(
              Effect.as(createMockResponse(200, [])),
            ),
          ),
        ),
      ),
    );
  });
});
