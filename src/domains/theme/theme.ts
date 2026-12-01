import { Command } from "@effect/ui";
import { Effect, Option, Schema, Stream } from "effect";

import { readStorage, writeStorage } from "@/shared/lib/storage";

export const Theme = Schema.Literals(["light", "dark", "system"]);

export type Theme = typeof Theme.Type;

const STORAGE_KEY = "theme-preference";

const THEME_COLORS = { light: "#ffffff", dark: "#0c0a09" } as const;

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

export const themeClass = (theme: Theme): ReadonlyArray<string> => {
  if (theme === "system") return [];

  return [theme];
};

export const themeColor = (theme: Theme, media: string) => {
  if (theme !== "system") return THEME_COLORS[theme];

  if (media.includes("dark")) return THEME_COLORS.dark;

  return THEME_COLORS.light;
};

export const StoreTheme = Command.make(
  "theme/StoreTheme",
  { args: { theme: Theme } },
  ({ theme }) =>
    Effect.sync(() => writeStorage(STORAGE_KEY, storedValue(theme))),
);

export const ApplyThemeColor = Command.make(
  "theme/ApplyThemeColor",
  { args: { theme: Theme } },
  ({ theme }) =>
    Effect.sync(() => {
      for (const meta of document.querySelectorAll<HTMLMetaElement>(
        'meta[name="theme-color"]',
      )) {
        meta.content = themeColor(theme, meta.media);
      }
    }),
);
