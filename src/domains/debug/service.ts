import { Context, Effect, Layer, Schema } from "effect";

const STORAGE_KEYS = {
  simulation: "debug:simulation:v1",
  otel: "debug:otel:v1",
  flags: "debug:flags:v1",
} as const;

/**
 * Effect Schema struct describing the persisted debug settings.
 *
 * Both flags are stored as plain booleans in `localStorage` under versioned
 * keys and read synchronously on application startup.
 *
 * Fields:
 * - `simulationEnabled` — when `true`, all API requests are intercepted by the
 *   simulation layer which randomly injects errors and latency.
 * - `otelEnabled` — when `true`, the OpenTelemetry tracing/logging layer is
 *   included in the application runtime.
 * - `flagsForced` — when `true` in development, every remote feature flag
 *   reads as enabled, so gated features can be used without PostHog.
 */
export const DebugSettings = Schema.Struct({
  simulationEnabled: Schema.Boolean,
  otelEnabled: Schema.Boolean,
  flagsForced: Schema.Boolean,
});

/** TypeScript type inferred from the `DebugSettings` schema. */
export type DebugSettings = typeof DebugSettings.Type;

const readBoolean = (key: string, defaultValue: boolean): boolean => {
  try {
    const stored = localStorage.getItem(key);

    if (stored === "true") return true;

    if (stored === "false") return false;
  } catch {
    // Fall through to default
  }

  return defaultValue;
};

const writeBoolean = (key: string, value: boolean): void => {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors
  }
};

/**
 * Synchronously reads the current debug settings from `localStorage`.
 *
 * Designed to be called during `Layer` composition at module load time (before
 * the Effect runtime is available). Falls back to `false` for both flags if
 * storage is unavailable or the keys are missing.
 *
 * @returns The current `DebugSettings` read from `localStorage`.
 */
export const getDebugSettingsSync = (): DebugSettings => ({
  simulationEnabled: readBoolean(STORAGE_KEYS.simulation, false),
  otelEnabled: readBoolean(STORAGE_KEYS.otel, false),
  flagsForced: readBoolean(STORAGE_KEYS.flags, false),
});

/**
 * Shape of the `DebugService` implementation provided to consumers.
 *
 * - `get` — returns the current debug settings as an `Effect`.
 * - `setSimulationEnabled` — persists the simulation toggle and reloads the page.
 * - `setOtelEnabled` — persists the OTel toggle and reloads the page.
 * - `setFlagsForced` — persists the feature flag override and reloads the page.
 */
export interface DebugServiceInterface {
  readonly get: Effect.Effect<DebugSettings>;
  readonly setSimulationEnabled: (enabled: boolean) => Effect.Effect<void>;
  readonly setOtelEnabled: (enabled: boolean) => Effect.Effect<void>;
  readonly setFlagsForced: (enabled: boolean) => Effect.Effect<void>;
}

/**
 * Effect service that manages debug feature flags backed by `localStorage`.
 *
 * Changing a flag via `setSimulationEnabled`, `setOtelEnabled` or
 * `setFlagsForced` writes the new value to `localStorage` and triggers a full page reload so that the
 * application runtime is reconstructed with the updated settings.
 *
 * @example
 * const settings = yield* DebugService.pipe(Effect.flatMap((service) => service.get));
 */
export class DebugService extends Context.Service<
  DebugService,
  DebugServiceInterface
>()("effect-form/domains/debug/DebugService", {
  make: Effect.sync(() => {
    const get = Effect.sync(getDebugSettingsSync).pipe(
      Effect.withSpan("DebugService.get"),
    );

    const setSimulationEnabled = Effect.fn("DebugService.setSimulationEnabled")(
      function* (enabled: boolean) {
        yield* Effect.sync(() => {
          writeBoolean(STORAGE_KEYS.simulation, enabled);
          window.location.reload();
        });
      },
    );

    const setOtelEnabled = Effect.fn("DebugService.setOtelEnabled")(function* (
      enabled: boolean,
    ) {
      yield* Effect.sync(() => {
        writeBoolean(STORAGE_KEYS.otel, enabled);
        window.location.reload();
      });
    });

    const setFlagsForced = Effect.fn("DebugService.setFlagsForced")(function* (
      enabled: boolean,
    ) {
      yield* Effect.sync(() => {
        writeBoolean(STORAGE_KEYS.flags, enabled);
        window.location.reload();
      });
    });

    return {
      get,
      setSimulationEnabled,
      setOtelEnabled,
      setFlagsForced,
    } as const;
  }),
}) {
  /** Live `Layer` that constructs `DebugService` (no external dependencies). */
  static readonly layer = Layer.effect(this)(this.make);
}
