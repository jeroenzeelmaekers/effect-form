import { Command } from "@effect/ui";
import { Effect, Schema, Stream } from "effect";

/** The theme the user chose. `system` follows the OS color scheme. */
export const Theme = Schema.Literals(["light", "dark", "system"]);

export type Theme = typeof Theme.Type;

/**
 * The key the chosen theme is stored under. The inline script in
 * `index.html` reads the same key before the app mounts, so the first paint
 * already has the right colors.
 */
const STORAGE_KEY = "theme-preference";

/**
 * The `theme-color` of each scheme: the `--background` token of that scheme
 * in `index.css`, written as hex. `index.html` repeats both values.
 */
const THEME_COLORS = { light: "#ffffff", dark: "#0c0a09" } as const;

const isTheme = Schema.is(Theme);

/**
 * Reads the stored theme, `system` when nothing valid is stored or storage
 * is unavailable (private browsing, for example).
 */
export const readStoredTheme = (): Theme => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (isTheme(stored)) return stored;

    return "system";
  } catch {
    return "system";
  }
};

/** Whether a `storage` event may have changed the stored theme. */
const touchesTheme = (event: StorageEvent) =>
  event.key === STORAGE_KEY || event.key === null;

/**
 * The stored theme now and after every change another tab makes to it. The
 * browser fires `storage` only in the other tabs of the origin, so the tab
 * that stored the theme doesn't hear its own change.
 */
export const storedThemeChanges = (): Stream.Stream<Theme> =>
  Stream.concat(
    Stream.fromEffect(Effect.sync(readStoredTheme)),
    Stream.fromEventListener<StorageEvent>(window, "storage").pipe(
      Stream.filter(touchesTheme),
      Stream.map(readStoredTheme),
    ),
  );

/**
 * The class tokens `<html>` carries for a theme. `system` carries none: the
 * stylesheet follows the OS through `prefers-color-scheme` then, which also
 * holds before JavaScript runs and on the server-rendered page.
 */
export const themeClass = (theme: Theme): ReadonlyArray<string> => {
  if (theme === "system") return [];

  return [theme];
};

/**
 * The `theme-color` a `<meta>` should hold for a theme. On `system` each
 * meta keeps the color of the scheme its `media` query names.
 */
export const themeColor = (theme: Theme, media: string) => {
  if (theme !== "system") return THEME_COLORS[theme];

  if (media.includes("dark")) return THEME_COLORS.dark;

  return THEME_COLORS.light;
};

/**
 * Remembers the chosen theme across visits. Choosing `system` removes the
 * stored value instead of storing it, so the page keeps following the OS.
 */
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
      } catch {
        // Storage unavailable: the choice lasts for this visit only.
      }
    }),
);

/**
 * Points the browser UI (the address bar, for example) at the theme's
 * background by rewriting the `theme-color` metas in `index.html`. They
 * belong to the document shell, not to the framework's head entries, so a
 * Command writes them.
 */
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
