import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

type ThemeMode = "light" | "dark";
export type AppearanceMode = "classic" | "glass";
export type DensityMode = "comfortable" | "compact";
export type MotionMode = "standard" | "reduced";
export type BackgroundMode = "grid" | "clean";

type ThemeSnapshot = {
  theme: ThemeMode;
  appearance: AppearanceMode;
  density: DensityMode;
  motion: MotionMode;
  background: BackgroundMode;
};

interface ThemeContextValue {
  theme: ThemeMode;
  appearance: AppearanceMode;
  density: DensityMode;
  motion: MotionMode;
  background: BackgroundMode;
  setTheme: (theme: ThemeMode) => void;
  setAppearance: (appearance: AppearanceMode) => void;
  setDensity: (density: DensityMode) => void;
  setMotion: (motion: MotionMode) => void;
  setBackground: (background: BackgroundMode) => void;
  toggleTheme: () => void;
  resetAppearance: () => void;
}

const THEME_STORAGE_KEY = "edu_admin_theme_v1";
const APPEARANCE_STORAGE_KEY = "edu_admin_appearance_v2";
const DENSITY_STORAGE_KEY = "edu_admin_density_v1";
const MOTION_STORAGE_KEY = "edu_admin_motion_v1";
const BACKGROUND_STORAGE_KEY = "edu_admin_background_v1";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getInitialAppearance(): AppearanceMode {
  if (typeof window === "undefined") return "glass";
  const stored = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
  if (stored === "classic" || stored === "glass") return stored;
  return "glass";
}

function getInitialDensity(): DensityMode {
  if (typeof window === "undefined") return "comfortable";
  return window.localStorage.getItem(DENSITY_STORAGE_KEY) === "compact" ? "compact" : "comfortable";
}

function getInitialMotion(): MotionMode {
  if (typeof window === "undefined") return "standard";
  const stored = window.localStorage.getItem(MOTION_STORAGE_KEY);
  if (stored === "standard" || stored === "reduced") return stored;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "reduced" : "standard";
}

function getInitialBackground(): BackgroundMode {
  if (typeof window === "undefined") return "grid";
  return window.localStorage.getItem(BACKGROUND_STORAGE_KEY) === "clean" ? "clean" : "grid";
}

function applyThemeAttributes({ theme, appearance, density, motion, background }: ThemeSnapshot) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.appearance = appearance;
  root.dataset.density = density;
  root.dataset.motion = motion;
  root.dataset.background = background;
  root.style.colorScheme = theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => getInitialTheme());
  const [appearance, setAppearanceState] = useState<AppearanceMode>(() => getInitialAppearance());
  const [density, setDensityState] = useState<DensityMode>(() => getInitialDensity());
  const [motion, setMotionState] = useState<MotionMode>(() => getInitialMotion());
  const [background, setBackgroundState] = useState<BackgroundMode>(() => getInitialBackground());
  const snapshot = { theme, appearance, density, motion, background };
  applyThemeAttributes(snapshot);

  const updatePreferences = (next: Partial<ThemeSnapshot>) => {
    const resolved = { ...snapshot, ...next };
    applyThemeAttributes(resolved);

    if (next.theme) {
      setThemeState(next.theme);
      window.localStorage.setItem(THEME_STORAGE_KEY, next.theme);
    }
    if (next.appearance) {
      setAppearanceState(next.appearance);
      window.localStorage.setItem(APPEARANCE_STORAGE_KEY, next.appearance);
    }
    if (next.density) {
      setDensityState(next.density);
      window.localStorage.setItem(DENSITY_STORAGE_KEY, next.density);
    }
    if (next.motion) {
      setMotionState(next.motion);
      window.localStorage.setItem(MOTION_STORAGE_KEY, next.motion);
    }
    if (next.background) {
      setBackgroundState(next.background);
      window.localStorage.setItem(BACKGROUND_STORAGE_KEY, next.background);
    }
  };

  const setTheme = (next: ThemeMode) => updatePreferences({ theme: next });

  const setAppearance = (next: AppearanceMode) => updatePreferences({ appearance: next });

  const setDensity = (next: DensityMode) => updatePreferences({ density: next });

  const setMotion = (next: MotionMode) => updatePreferences({ motion: next });

  const setBackground = (next: BackgroundMode) => updatePreferences({ background: next });

  const resetAppearance = () => {
    updatePreferences({
      theme: "light",
      appearance: "glass",
      density: "comfortable",
      motion: "standard",
      background: "grid"
    });
  };

  useLayoutEffect(() => {
    applyThemeAttributes({ theme, appearance, density, motion, background });
  }, [appearance, background, density, motion, theme]);

  const value = useMemo(
    () => ({
      theme,
      appearance,
      density,
      motion,
      background,
      setTheme,
      setAppearance,
      setDensity,
      setMotion,
      setBackground,
      toggleTheme: () => setTheme(theme === "light" ? "dark" : "light"),
      resetAppearance
    }),
    [appearance, background, density, motion, theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
