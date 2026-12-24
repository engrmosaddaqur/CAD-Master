/**
 * CAD MASTER Studio — Light / Dark / System Default Theme Manager.
 */
export type UiThemePreference = 'light' | 'dark' | 'system';
export type ResolvedUiTheme = 'light' | 'dark';

export const UI_THEME_STORAGE_KEY = 'cadmaster_ui_theme_v1';

export const STUDIO_CANVAS_BG: Record<ResolvedUiTheme, string> = {
  dark: '#02060c',
  light: '#f8fafc',
};

export const STUDIO_PAPER_BACKDROP: Record<ResolvedUiTheme, string> = {
  dark: '#040a12',
  light: '#dde5ef',
};

export function loadThemePreference(): UiThemePreference {
  if (typeof window === 'undefined') return 'dark';
  try {
    const raw = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore storage errors
  }
  return 'dark';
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
    meta.setAttribute('content', resolved === 'dark' ? '#0a1728' : '#eef2f7');
  }
}

export function nextThemePreference(pref: UiThemePreference): UiThemePreference {
  if (pref === 'system') return 'light';
  if (pref === 'light') return 'dark';
  return 'system';
}

/**
 * Model Workspace Canvas Background Color — Dark by default, independently customizable.
 */
export const MODEL_WORKSPACE_BG_STORAGE_KEY = 'cadmaster_model_bg_v1';
export const DEFAULT_MODEL_WORKSPACE_BG = '#02060c';

export interface WorkspaceBgPreset {
  id: string;
  label: string;
  color: string;
}

export const MODEL_WORKSPACE_BG_PRESETS: readonly WorkspaceBgPreset[] = [
  { id: 'obsidian', label: 'Obsidian Dark (Default)', color: '#02060c' },
  { id: 'black', label: 'AutoCAD Black', color: '#000000' },
  { id: 'slate', label: 'Midnight Slate', color: '#1b2029' },
  { id: 'charcoal', label: 'CAD Charcoal', color: '#212830' },
  { id: 'blueprint', label: 'Blueprint Navy', color: '#0b2545' },
  { id: 'paper', label: 'White Paper', color: '#f8fafc' },
];

export function isValidHexColor(hex: string | null | undefined): hex is string {
  if (!hex || typeof hex !== 'string') return false;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

export function normalizeHexColor(hex: string): string {
  const trimmed = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return trimmed;
}

export function isLightWorkspaceColor(hex: string): boolean {
  if (!isValidHexColor(hex)) return false;
  const n = normalizeHexColor(hex);
  const r = parseInt(n.slice(1, 3), 16);
  const g = parseInt(n.slice(3, 5), 16);
  const b = parseInt(n.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

export function loadModelWorkspaceBg(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MODEL_WORKSPACE_BG_STORAGE_KEY);
    if (isValidHexColor(raw)) return normalizeHexColor(raw);
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveModelWorkspaceBg(hex: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!hex || !isValidHexColor(hex)) {
      window.localStorage.removeItem(MODEL_WORKSPACE_BG_STORAGE_KEY);
    } else {
      window.localStorage.setItem(MODEL_WORKSPACE_BG_STORAGE_KEY, normalizeHexColor(hex));
    }
  } catch {
    // ignore storage errors
  }
}

export function resolveModelWorkspaceBg(customBg: string | null | undefined): string {
  return isValidHexColor(customBg) ? normalizeHexColor(customBg) : DEFAULT_MODEL_WORKSPACE_BG;
}

