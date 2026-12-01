import { Effect, Option, Schema, Stream } from "effect";

import { Theme } from "@/features/theme/domain/theme";
import { readStorage, writeStorage } from "@/shared/lib/storage";

const STORAGE_KEY = "theme-preference";

const storedValue = (theme: Theme): Option.Option<Theme> => {
  if (theme === "system") return Option.none();

  return Option.some(theme);
};

const decodeTheme = Schema.decodeUnknownOption(Theme);

export const readStoredTheme = (): Theme =>
  readStorage(STORAGE_KEY).pipe(
    Option.flatMap(decodeTheme),
    Option.getOrElse((): Theme => "system"),
  );

export const writeStoredTheme = (theme: Theme) =>
  writeStorage(STORAGE_KEY, storedValue(theme));

const touchesTheme = (event: StorageEvent) =>
  event.key === STORAGE_KEY || event.key === null;

export const storedThemeChanges = (): Stream.Stream<Theme> =>
  Stream.concat(
    Stream.fromEffect(Effect.sync(readStoredTheme)),
    Stream.fromEventListener<StorageEvent>(window, "storage").pipe(
      Stream.filter(touchesTheme),
      Stream.map(readStoredTheme),
    ),
  );
