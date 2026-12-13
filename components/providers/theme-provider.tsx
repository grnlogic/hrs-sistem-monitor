"use client";

import * as React from "react";

export type HrdTheme = "light" | "dark";

interface ThemeContextValue {
  theme: HrdTheme;
  setTheme: (theme: HrdTheme) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = "hrd-theme";

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function applyThemeClass(theme: HrdTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.setAttribute("data-theme", theme);
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
}: {
  children: React.ReactNode;
  defaultTheme?: HrdTheme;
}) {
  const [theme, setThemeState] = React.useState<HrdTheme>(defaultTheme);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial: HrdTheme = saved === "dark" ? "dark" : defaultTheme;
      setThemeState(initial);
      applyThemeClass(initial);
    } catch {
      applyThemeClass(defaultTheme);
    }
  }, [defaultTheme]);

  const setTheme = React.useCallback((next: HrdTheme) => {
    setThemeState(next);
    applyThemeClass(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const value = React.useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
