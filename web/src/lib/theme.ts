export type ThemePreference = "system" | "light" | "dark";

const THEME_KEY = "mantissa:theme";

export function readTheme(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    /* Storage may be unavailable. */
  }
  return "system";
}

export function applyTheme(pref: ThemePreference): void {
  const root = document.documentElement;
  if (pref === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", pref);
  }
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* Ignore storage failures. */
  }
}

export function nextTheme(current: ThemePreference): ThemePreference {
  if (current === "system") return "light";
  if (current === "light") return "dark";
  return "system";
}
