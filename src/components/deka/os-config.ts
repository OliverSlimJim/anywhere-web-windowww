export type AppId = "browser" | "notes" | "files" | "terminal" | "calculator" | "settings" | "arcade" | "music" | "calendar" | "gallery" | "html-studio" | "game-library" | "theme-workshop" | "system-monitor";
export type AccentName = "cranberry" | "evergreen" | "gold";
export type WallpaperName = "aurora" | "grid" | "solstice";
export type ThemeName = "classic" | "vaporwave" | "terminal" | "horror" | "pixel";

export type DekaPreferences = {
  userName: string;
  accent: AccentName;
  wallpaper: WallpaperName;
  theme: ThemeName;
  snow: boolean;
  reduceMotion: boolean;
};

export const DEFAULT_PREFERENCES: DekaPreferences = {
  userName: "User",
  accent: "cranberry",
  wallpaper: "aurora",
  theme: "classic",
  snow: true,
  reduceMotion: false,
};

export const PREFERENCES_KEY = "deka-os-preferences-v1";

export function normalizePreferences(value: unknown): DekaPreferences {
  if (!value || typeof value !== "object") return DEFAULT_PREFERENCES;
  const candidate = value as Partial<DekaPreferences>;
  return {
    userName: typeof candidate.userName === "string" && candidate.userName.trim() ? candidate.userName.slice(0, 24) : DEFAULT_PREFERENCES.userName,
    accent: candidate.accent === "evergreen" || candidate.accent === "gold" ? candidate.accent : "cranberry",
    wallpaper: candidate.wallpaper === "grid" || candidate.wallpaper === "solstice" ? candidate.wallpaper : "aurora",
    theme: candidate.theme === "vaporwave" || candidate.theme === "terminal" || candidate.theme === "horror" || candidate.theme === "pixel" ? candidate.theme : "classic",
    snow: typeof candidate.snow === "boolean" ? candidate.snow : true,
    reduceMotion: typeof candidate.reduceMotion === "boolean" ? candidate.reduceMotion : false,
  };
}
