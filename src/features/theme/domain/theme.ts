import { Schema } from "effect";

export const Theme = Schema.Literals(["light", "dark", "system"]);

export type Theme = typeof Theme.Type;

const THEME_COLORS = { light: "#ffffff", dark: "#0c0a09" } as const;

export const themeClass = (theme: Theme): ReadonlyArray<string> => {
  if (theme === "system") return [];

  return [theme];
};

export const themeColor = (theme: Theme, media: string) => {
  if (theme !== "system") return THEME_COLORS[theme];

  if (media.includes("dark")) return THEME_COLORS.dark;

  return THEME_COLORS.light;
};
