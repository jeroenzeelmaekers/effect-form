import { Command } from "@effect/ui";
import { Effect, Schema, Stream } from "effect";

export const Theme = Schema.Literals(["light", "dark", "system"]);

export type Theme = typeof Theme.Type;

const STORAGE_KEY = "theme-preference";

const THEME_COLORS = { light: "#ffffff", dark: "#0c0a09" } as const;

const isTheme = Schema.is(Theme);

export const readStoredTheme = (): Theme => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (isTheme(stored)) return stored;

    return "system";
  } catch {
    return "system";
  }
};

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
    Effect.sync(() => {
      try {
        if (theme === "system") {
          localStorage.removeItem(STORAGE_KEY);

          return;
        }

        localStorage.setItem(STORAGE_KEY, theme);
      } catch {}
    }),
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
