/**
 * Window bounds persistence, viewport clamping, and multi-monitor display management.
 * Keeps all operations safe inside sandboxed web iframes and desktop shells.
 */
import type { StudioDockItemId, StudioDockLayoutState } from './studioDocking';

export interface DisplayInfo {
  id: string;
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
  availWidth: number;
  availHeight: number;
  devicePixelRatio: number;
  isPrimary: boolean;
  isCurrent: boolean;
}

export interface PersistedWindowBounds {
  screenX: number;
  screenY: number;
  width: number;
  height: number;
  devicePixelRatio: number;
  fullscreen: boolean;
  displayLabel: string;
  updatedAt: string;
}

export const WINDOW_BOUNDS_STORAGE_KEY = 'cadmaster_window_bounds_v1';

interface ScreenDetailLike {
  label?: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  availWidth?: number;
  availHeight?: number;
  devicePixelRatio?: number;
  isPrimary?: boolean;
  isInternal?: boolean;
}

interface ScreenDetailsApiLike {
  screens?: ScreenDetailLike[];
  currentScreen?: ScreenDetailLike;
}

function finiteOr(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
}

/**
 * Capture the current browser or desktop window bounds safely.
 */
export function captureCurrentWindowBounds(): PersistedWindowBounds {
  if (typeof window === 'undefined') {
    return {
      screenX: 0,
      screenY: 0,
      width: 1440,
      height: 900,
      devicePixelRatio: 1,
      fullscreen: false,
      displayLabel: 'Primary Display',
      updatedAt: new Date().toISOString(),
    };
  }
  const scr = window.screen;
  const dpr = Number((window.devicePixelRatio || 1).toFixed(2));
  const isFullscreen =
    typeof document !== 'undefined' && Boolean(document.fullscreenElement);
  const label = `${finiteOr(scr?.width, window.innerWidth)}×${finiteOr(scr?.height, window.innerHeight)} (${dpr}x)`;
  return {
    screenX: finiteOr(window.screenX, 0),
    screenY: finiteOr(window.screenY, 0),
    width: Math.max(320, finiteOr(window.innerWidth, 1440)),
    height: Math.max(240, finiteOr(window.innerHeight, 900)),
    devicePixelRatio: dpr,
    fullscreen: isFullscreen,
    displayLabel: label,
    updatedAt: new Date().toISOString(),
  };
}

export function loadPersistedWindowBounds(): PersistedWindowBounds | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(WINDOW_BOUNDS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedWindowBounds>;
    if (typeof parsed.width !== 'number' || typeof parsed.height !== 'number') return null;
    return {
      screenX: finiteOr(parsed.screenX, 0),
      screenY: finiteOr(parsed.screenY, 0),
      width: Math.max(320, finiteOr(parsed.width, 1440)),
      height: Math.max(240, finiteOr(parsed.height, 900)),
      devicePixelRatio:
        typeof parsed.devicePixelRatio === 'number' && Number.isFinite(parsed.devicePixelRatio)
          ? Math.max(0.5, Math.min(4, Number(parsed.devicePixelRatio.toFixed(2))))
          : 1,
      fullscreen: Boolean(parsed.fullscreen),
      displayLabel:
        typeof parsed.displayLabel === 'string' && parsed.displayLabel.trim()
          ? parsed.displayLabel.trim()
          : 'Primary Display',
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePersistedWindowBounds(bounds: PersistedWindowBounds): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(WINDOW_BOUNDS_STORAGE_KEY, JSON.stringify(bounds));
    return true;
  } catch {
    return false;
  }
}

/**
 * Synchronously detect the current display from window.screen.
 */
export function getBasicDisplayList(): DisplayInfo[] {
  if (typeof window === 'undefined') {
    return [
      {
        id: 'display-primary',
        label: 'Primary Display',
        left: 0,
        top: 0,
        width: 1440,
        height: 900,
        availWidth: 1440,
        availHeight: 860,
        devicePixelRatio: 1,
        isPrimary: true,
        isCurrent: true,
      },
    ];
  }
  const scr = window.screen;
  const dpr = Number((window.devicePixelRatio || 1).toFixed(2));
  const w = Math.max(320, finiteOr(scr?.width, window.innerWidth));
  const h = Math.max(240, finiteOr(scr?.height, window.innerHeight));
  const aw = Math.max(320, finiteOr(scr?.availWidth, window.innerWidth));
  const ah = Math.max(240, finiteOr(scr?.availHeight, window.innerHeight));
  const isExtended = Boolean((scr as Screen & { isExtended?: boolean })?.isExtended);

  return [
    {
      id: 'display-primary',
      label: isExtended ? 'Current Display (Extended Desktop)' : 'Primary Display',
      left: 0,
      top: 0,
      width: w,
      height: h,
      availWidth: aw,
      availHeight: ah,
      devicePixelRatio: dpr,
      isPrimary: true,
      isCurrent: true,
    },
  ];
}

/**
 * Feature-detect the Window Management API (getScreenDetails) for multi-monitor enumeration.
 * Falls back cleanly to window.screen when unavailable or permission is denied.
 */
export async function detectAvailableDisplays(): Promise<{
  displays: DisplayInfo[];
  source: 'screen-details' | 'basic';
}> {
  if (typeof window === 'undefined') {
    return { displays: getBasicDisplayList(), source: 'basic' };
  }
  const winWithDetails = window as unknown as {
    getScreenDetails?: () => Promise<ScreenDetailsApiLike>;
  };
  if (typeof winWithDetails.getScreenDetails === 'function') {
    try {
      const details = await winWithDetails.getScreenDetails();
      const screens = Array.isArray(details?.screens) ? details.screens : [];
      if (screens.length > 0) {
        const current = details?.currentScreen;
        const mapped: DisplayInfo[] = screens.map((s, idx) => ({
          id: `display-${idx + 1}`,
          label:
            (typeof s.label === 'string' && s.label.trim()) ||
            (s.isPrimary ? `Display ${idx + 1} (Primary)` : `Display ${idx + 1}`),
          left: finiteOr(s.left, 0),
          top: finiteOr(s.top, 0),
          width: Math.max(320, finiteOr(s.width, 1440)),
          height: Math.max(240, finiteOr(s.height, 900)),
          availWidth: Math.max(320, finiteOr(s.availWidth, finiteOr(s.width, 1440))),
          availHeight: Math.max(240, finiteOr(s.availHeight, finiteOr(s.height, 900))),
          devicePixelRatio:
            typeof s.devicePixelRatio === 'number' && Number.isFinite(s.devicePixelRatio)
              ? Number(s.devicePixelRatio.toFixed(2))
              : Number((window.devicePixelRatio || 1).toFixed(2)),
          isPrimary: Boolean(s.isPrimary),
          isCurrent: current ? s === current : idx === 0,
        }));
        return { displays: mapped, source: 'screen-details' };
      }
    } catch {
      // Permission declined or unsupported inside sandboxed iframe; fall back gracefully.
    }
  }
  return { displays: getBasicDisplayList(), source: 'basic' };
}

/**
 * Clamp all floating dock items inside the visible viewport so no panel or toolbar
 * can ever be stranded off-screen after a display disconnect or window resize.
 */
export function clampDockLayoutToViewport(
  layout: StudioDockLayoutState,
  viewportWidth: number,
  viewportHeight: number,
  margin = 12
): { layout: StudioDockLayoutState; adjustedCount: number } {
  const safeW = Math.max(360, Math.round(viewportWidth));
  const safeH = Math.max(260, Math.round(viewportHeight));
  const minTop = 88; // keep below title/menu/ribbon chrome
  const minBottomReserve = 42; // keep above status bar

  let adjustedCount = 0;
  const nextItems = { ...layout.items };

  (Object.keys(nextItems) as StudioDockItemId[]).forEach((id) => {
    const item = nextItems[id];
    if (!item || item.dock !== 'float') return;

    const maxWidth = Math.max(180, safeW - margin * 2);
    const maxHeight = Math.max(100, safeH - minTop - minBottomReserve);
    const nextWidth = Math.min(item.width, maxWidth);
    const nextHeight = Math.min(item.height, maxHeight);

    const maxX = Math.max(margin, safeW - Math.min(nextWidth, safeW - margin * 2) - margin);
    const maxY = Math.max(minTop, safeH - minBottomReserve - Math.min(84, nextHeight));

    const nextX = Math.max(margin, Math.min(Math.round(item.floatX), maxX));
    const nextY = Math.max(minTop, Math.min(Math.round(item.floatY), maxY));

    if (
      nextX !== item.floatX ||
      nextY !== item.floatY ||
      nextWidth !== item.width ||
      nextHeight !== item.height
    ) {
      adjustedCount += 1;
      nextItems[id] = {
        ...item,
        floatX: nextX,
        floatY: nextY,
        width: nextWidth,
        height: nextHeight,
      };
    }
  });

  if (adjustedCount === 0) {
    return { layout, adjustedCount: 0 };
  }
  return {
    layout: {
      ...layout,
      items: nextItems,
    },
    adjustedCount,
  };
}

/**
 * Cascade all currently visible floating windows neatly inside the current screen
 * starting from a clear offset so users can quickly locate and organize them.
 */
export function arrangeFloatingItemsOnScreen(
  layout: StudioDockLayoutState,
  viewportWidth: number,
  viewportHeight: number
): { layout: StudioDockLayoutState; arrangedCount: number } {
  const safeW = Math.max(420, Math.round(viewportWidth));
  const safeH = Math.max(320, Math.round(viewportHeight));
  const floatingIds = (Object.keys(layout.items) as StudioDockItemId[]).filter((id) => {
    const item = layout.items[id];
    return item && item.visible && item.dock === 'float';
  });

  if (floatingIds.length === 0) {
    return { layout, arrangedCount: 0 };
  }

  const nextItems = { ...layout.items };
  const startX = 48;
  const startY = 128;
  const stepX = 28;
  const stepY = 30;
  let maxZ = (Object.keys(nextItems) as StudioDockItemId[]).reduce(
    (acc, id) => Math.max(acc, nextItems[id]?.zIndex || 0),
    0
  );

  floatingIds.forEach((id, idx) => {
    const item = nextItems[id];
    const width = Math.min(item.width, safeW - 64);
    const height = Math.min(item.height, safeH - 180);
    const maxX = Math.max(16, safeW - width - 16);
    const maxY = Math.max(startY, safeH - 120);
    const rawX = startX + (idx % 6) * stepX + Math.floor(idx / 6) * 20;
    const rawY = startY + (idx % 6) * stepY;

    maxZ += 1;
    nextItems[id] = {
      ...item,
      floatX: Math.max(16, Math.min(rawX, maxX)),
      floatY: Math.max(startY, Math.min(rawY, maxY)),
      width,
      height,
      zIndex: maxZ,
    };
  });

  return {
    layout: {
      ...layout,
      items: nextItems,
    },
    arrangedCount: floatingIds.length,
  };
}
