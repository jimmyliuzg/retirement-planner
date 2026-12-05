import { useEffect, useState } from "preact/hooks";
import { type ThemePreference, applyTheme, nextTheme, readTheme } from "../lib/theme";

interface TopBarProps {
  route?: "landing" | "viewer" | "wizard";
  hasDraft?: boolean;
}

const THEME_LABELS: Record<ThemePreference, string> = {
  system: "Theme: Auto",
  light: "Theme: Light",
  dark: "Theme: Dark",
};

export function TopBar({ route = "landing", hasDraft = false }: TopBarProps) {
  const [theme, setTheme] = useState<ThemePreference>(readTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return (
    <header class="topbar">
      {/* Hash route, not "/": on GitHub Pages (base /mantissa/) a root
          href would leave the app. */}
      <a href="#/" class="brand">
        <span class="logo" aria-hidden="true">
          M
        </span>
        <span class="brand-text">Mantissa</span>
        <span class="brand-sub">Retirement Lab</span>
      </a>
      <nav class="topbar-nav" aria-label="Primary">
        <a href="#/" class={`nav-link ${route === "landing" ? "nav-link--active" : ""}`}>
          Home
        </a>
        <a href="#/wizard" class={`nav-link ${route === "wizard" ? "nav-link--active" : ""}`}>
          Guided setup
        </a>
        {(hasDraft || route === "viewer") && (
          <a href="#/review" class={`nav-link ${route === "viewer" ? "nav-link--active" : ""}`}>
            Active plan
          </a>
        )}
        <button
          type="button"
          class="btn btn--sm btn--ghost"
          aria-label={`Switch color theme (${THEME_LABELS[theme]})`}
          onClick={() => setTheme((prev) => nextTheme(prev))}
        >
          {THEME_LABELS[theme]}
        </button>
        <a
          href="https://github.com/jimmyliuzg/mantissa"
          class="nav-link"
          rel="noopener noreferrer"
          target="_blank"
        >
          GitHub
        </a>
      </nav>
    </header>
  );
}
