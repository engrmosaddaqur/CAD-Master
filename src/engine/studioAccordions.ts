/**
 * CAD MASTER Studio — Persistent Panel Accordion & Collapsible Section State.
 * Stores expanded/collapsed state for grouped sections inside dockable panels
 * and single-open accordion selections in localStorage with safe recovery.
 */

export const STUDIO_ACCORDION_STORAGE_KEY = 'cadmaster_studio_accordions_v1';

export interface StudioAccordionState {
  version: 1;
  sections: Record<string, boolean>;
  activeGroups: Record<string, string>;
}

const DEFAULT_SECTIONS: Record<string, boolean> = {
  // Properties Inspector (no selection)
  'prop.general': true,
  'prop.drawing_info': true,
  // Properties Inspector (with selection)
  'prop.selection_layer': true,
  'prop.appearance': true,
  'prop.transform': false,
  // Layers Palette
  'layers.create': true,
  'layers.list': true,
  // Blocks Library
  'blocks.actions': true,
  'blocks.list': true,
  // Project Manager
  'drawings.actions': true,
  'drawings.tabs': true,
  'drawings.layouts': true,
};

const DEFAULT_ACTIVE_GROUPS: Record<string, string> = {
  // Tool Palette accordion (single open category)
  tool_palette: 'draw',
  // Platform & GIS Tools accordion
  platform_hub: 'core',
};

export function createDefaultAccordionState(): StudioAccordionState {
  return {
    version: 1,
    sections: { ...DEFAULT_SECTIONS },
    activeGroups: { ...DEFAULT_ACTIVE_GROUPS },
  };
}

export function isSectionExpanded(
  state: StudioAccordionState,
  sectionKey: string,
  fallback = true
): boolean {
  const val = state.sections[sectionKey];
  return typeof val === 'boolean' ? val : fallback;
}

export function toggleAccordionSection(
  state: StudioAccordionState,
  sectionKey: string,
  fallback = true
): StudioAccordionState {
  const current = isSectionExpanded(state, sectionKey, fallback);
  return {
    ...state,
    sections: {
      ...state.sections,
      [sectionKey]: !current,
    },
  };
}

export function setAccordionSections(
  state: StudioAccordionState,
  keys: string[],
  expanded: boolean
): StudioAccordionState {
  const nextSections = { ...state.sections };
  for (const key of keys) {
    nextSections[key] = expanded;
  }
  return {
    ...state,
    sections: nextSections,
  };
}

export function getActiveAccordionItem(
  state: StudioAccordionState,
  groupKey: string,
  fallback = ''
): string {
  const val = state.activeGroups[groupKey];
  return typeof val === 'string' ? val : fallback;
}

export function toggleActiveAccordionItem(
  state: StudioAccordionState,
  groupKey: string,
  itemKey: string
): StudioAccordionState {
  const current = state.activeGroups[groupKey];
  return {
    ...state,
    activeGroups: {
      ...state.activeGroups,
      [groupKey]: current === itemKey ? '' : itemKey,
    },
  };
}

export function loadStudioAccordionState(): StudioAccordionState {
  const fallback = createDefaultAccordionState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(STUDIO_ACCORDION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StudioAccordionState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const sections: Record<string, boolean> = { ...fallback.sections };
    if (parsed.sections && typeof parsed.sections === 'object') {
      for (const [k, v] of Object.entries(parsed.sections)) {
        if (typeof v === 'boolean') sections[k] = v;
      }
    }

    const activeGroups: Record<string, string> = { ...fallback.activeGroups };
    if (parsed.activeGroups && typeof parsed.activeGroups === 'object') {
      for (const [k, v] of Object.entries(parsed.activeGroups)) {
        if (typeof v === 'string') activeGroups[k] = v;
      }
    }

    return {
      version: 1,
      sections,
      activeGroups,
    };
  } catch {
    return fallback;
  }
}

export function saveStudioAccordionState(state: StudioAccordionState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STUDIO_ACCORDION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
