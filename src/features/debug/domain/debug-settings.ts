import { Schema } from "effect";

export const DebugSettings = Schema.Struct({
  simulationEnabled: Schema.Boolean,
  otelEnabled: Schema.Boolean,
  flagsForced: Schema.Boolean,
});

export interface DebugSettings extends Schema.Schema.Type<
  typeof DebugSettings
> {}

export const DebugFlag = Schema.Literals(["simulation", "otel", "flags"]);

export type DebugFlag = typeof DebugFlag.Type;
