/**
 * CAD MASTER Studio — Light / Dark / System Default Theme Manager.
 */
export type UiThemePreference = 'light' | 'dark' | 'system';
export type ResolvedUiTheme = 'light' | 'dark';

export const UI_THEME_STORAGE_KEY = 'cadmaster_ui_theme_v1';

export const STUDIO_CANVAS_BG: Record<ResolvedUiTheme, string> = {
  dark: '#0d1117',
  light: '#f8fafc',
};

export const STUDIO_PAPER_BACKDROP: Record<ResolvedUiTheme, string> = {
  dark: '#090d12',
  light: '#dce3ec',
};

export function loadThemePreference(): UiThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function saveThemePreference(pref: UiThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_THEME_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

export function getSystemTheme(): ResolvedUiTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveUiTheme(pref: UiThemePreference): ResolvedUiTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

export function applyThemeToDocument(resolved: ResolvedUiTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0d1117' : '#f1f4f8');
  }
}

export function nextThemePreference(pref: UiThemePreference): UiThemePreference {
  if (pref === 'system') return 'light';
  if (pref === 'light') return 'dark';
  return 'system';
}
