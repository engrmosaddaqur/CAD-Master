/**
 * Persistent UI density, font scale, and accessibility preferences.
 */

export type UiDensity = 'compact' | 'comfortable';
export type UiFontScale = 0.9 | 1 | 1.1;

export interface UiPreferencesState {
  density: UiDensity;
  fontScale: UiFontScale;
  reducedMotion: boolean;
}

export const UI_PREFERENCES_STORAGE_KEY = 'cadmaster_ui_preferences_v1';

export const DEFAULT_UI_PREFERENCES: UiPreferencesState = {
  density: 'comfortable',
  fontScale: 1,
  reducedMotion: false,
};

export function loadUiPreferences(): UiPreferencesState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_UI_PREFERENCES;
    const raw = window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_UI_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UiPreferencesState>;
    const density: UiDensity =
      parsed.density === 'compact' || parsed.density === 'comfortable'
        ? parsed.density
        : DEFAULT_UI_PREFERENCES.density;
    const fontScale: UiFontScale =
      parsed.fontScale === 0.9 || parsed.fontScale === 1 || parsed.fontScale === 1.1
        ? parsed.fontScale
        : DEFAULT_UI_PREFERENCES.fontScale;
    const reducedMotion =
      typeof parsed.reducedMotion === 'boolean'
        ? parsed.reducedMotion
        : DEFAULT_UI_PREFERENCES.reducedMotion;
    return { density, fontScale, reducedMotion };
  } catch {
    return DEFAULT_UI_PREFERENCES;
  }
}

export function saveUiPreferences(prefs: UiPreferencesState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function applyUiPreferencesToDocument(prefs: UiPreferencesState): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-cm-density', prefs.density);
  root.style.setProperty('--cm-ui-scale', String(prefs.fontScale));
  root.style.fontSize = `${Math.round(prefs.fontScale * 100)}%`;
  if (prefs.reducedMotion) {
    root.classList.add('cm-reduced-motion');
  } else {
    root.classList.remove('cm-reduced-motion');
  }
}
