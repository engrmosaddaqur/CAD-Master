import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { createDefaultDockLayout } from '../src/engine/studioDocking';
import {
  RIGHT_STRIP_PANEL_ORDER,
  activateSingleRightPanel,
  applyRightStripLayout,
  ensureOneRightPanelExpanded,
  setAllRightPanelsAutoHide,
} from '../src/components/studio/StudioRightPanelStrip';
import { sanitizeViewerLayout, createDefaultViewerLayout } from '../src/viewer/ui/viewerLayout';

test('applyRightStripLayout pins Layers open on right and sets other side panels to auto-hide', () => {
  const base = createDefaultDockLayout('default');
  const next = applyRightStripLayout(base);

  assert.equal(next.items.panel_layers.visible, true);
  assert.equal(next.items.panel_layers.dock, 'right');
  assert.equal(next.items.panel_layers.autoHide, false);
  assert.equal(next.items.panel_layers.collapsed, false);

  for (const id of [
    'panel_properties',
    'panel_blocks',
    'panel_actions',
    'panel_drawings',
    'panel_platform',
  ] as const) {
    assert.equal(next.items[id].visible, true, `${id} should be visible`);
    assert.equal(next.items[id].dock, 'right', `${id} should be docked right`);
    assert.equal(next.items[id].autoHide, true, `${id} should be autoHide`);
  }

  // Command console stays accessible in strip order
  assert.ok(RIGHT_STRIP_PANEL_ORDER.includes('panel_command'));
  // Original default layout factory remains unchanged
  assert.equal(Boolean(base.items.panel_properties.autoHide), false);
});

test('activateSingleRightPanel keeps strictly one right panel expanded and auto-hides others', () => {
  const base = applyRightStripLayout(createDefaultDockLayout('default'));
  const switched = activateSingleRightPanel(base, 'panel_properties');

  assert.equal(switched.items.panel_properties.visible, true);
  assert.equal(switched.items.panel_properties.dock, 'right');
  assert.equal(switched.items.panel_properties.autoHide, false);
  assert.equal(switched.items.panel_layers.autoHide, true);
  assert.equal(switched.items.panel_blocks.autoHide, true);
});

test('setAllRightPanelsAutoHide toggles between Auto-Hide ON (0 pinned) and OFF (1 pinned)', () => {
  const base = applyRightStripLayout(createDefaultDockLayout('default'));
  const autoOn = setAllRightPanelsAutoHide(base, true);
  for (const id of RIGHT_STRIP_PANEL_ORDER) {
    const st = autoOn.items[id];
    if (st.visible && st.dock === 'right') {
      assert.equal(st.autoHide, true, `${id} should be auto-hidden when Auto-Hide is ON`);
    }
  }

  const autoOff = setAllRightPanelsAutoHide(autoOn, false, 'panel_blocks');
  assert.equal(autoOff.items.panel_blocks.autoHide, false);
  assert.equal(autoOff.items.panel_layers.autoHide, true);
  assert.equal(autoOff.items.panel_properties.autoHide, true);
});

test('ensureOneRightPanelExpanded prevents multiple expanded panels and promotes when none are open', () => {
  const base = applyRightStripLayout(createDefaultDockLayout('default'));
  const allAutoHidden = {
    ...base,
    items: {
      ...base.items,
      panel_layers: { ...base.items.panel_layers, autoHide: true },
    },
  };
  const restored = ensureOneRightPanelExpanded(allAutoHidden, 'panel_layers', 'panel_layers');
  assert.equal(restored.items.panel_properties.visible, true);
  assert.equal(restored.items.panel_properties.dock, 'right');
  assert.equal(restored.items.panel_properties.autoHide, false);

  const twoPinned = {
    ...base,
    items: {
      ...base.items,
      panel_layers: { ...base.items.panel_layers, autoHide: false },
      panel_properties: { ...base.items.panel_properties, autoHide: false },
    },
  };
  const collapsedToOne = ensureOneRightPanelExpanded(twoPinned);
  const pinnedCount = RIGHT_STRIP_PANEL_ORDER.filter((id) => {
    const st = collapsedToOne.items[id];
    return st && st.visible && st.dock === 'right' && !st.autoHide;
  }).length;
  assert.equal(pinnedCount, 1);
});

test('sanitizeViewerLayout preserves autoHide flag on viewer panels', () => {
  const def = createDefaultViewerLayout();
  const sanitized = sanitizeViewerLayout({
    panels: {
      ...def.panels,
      layers: { ...def.panels.layers, dock: 'right', autoHide: true },
    },
  });
  assert.equal(sanitized.panels.layers.autoHide, true);
  assert.equal(Boolean(sanitized.panels.properties.autoHide), false);
});

test('Studio and Viewer strips match video workflow with single active vertical tab, collapse chevron, slashed pin, and smooth exit slide', () => {
  const stripSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioRightPanelStrip.tsx'),
    'utf8'
  );
  const lanesSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioDockLanes.tsx'),
    'utf8'
  );
  const viewerSource = readFileSync(
    resolve(process.cwd(), 'src/viewer/ui/CadMasterViewer.tsx'),
    'utf8'
  );

  const surfaceSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioDockSurface.tsx'),
    'utf8'
  );
  assert.equal(stripSource.includes('lucide-react'), false);
  assert.equal(stripSource.includes('data-panel-strip-toggle'), false);
  assert.equal(stripSource.includes('data-panel-autohide-toggle="right"'), false);
  assert.equal(surfaceSource.includes('CmPinOffIcon'), true);
  assert.equal(stripSource.includes('data-panel-strip-collapse-btn'), false);
  assert.equal(stripSource.includes('data-panel-strip-separator'), true);
  assert.equal(stripSource.includes('data-right-panel-mode={panelMode}'), true);
  assert.equal(stripSource.includes('!isNoneSelected'), true);
  assert.equal(lanesSource.includes('RightAutoHideTitleStrip'), false);
  assert.equal(lanesSource.includes('data-autohide-strip="right"'), false);
  assert.equal(lanesSource.includes('data-single-active-tab="right"'), true);
  assert.equal(lanesSource.includes('isAutoHideCondition'), true);
  assert.equal(lanesSource.includes('cad-drawer-slide-out-right'), true);
  assert.equal(lanesSource.includes('cad-panel-rail-animate'), true);
  assert.equal(viewerSource.includes('lucide-react'), false);
  assert.equal(viewerSource.includes('data-viewer-autohide-strip="right"'), false);
  assert.equal(viewerSource.includes('ViewerPinOffIcon'), true);
  assert.equal(viewerSource.includes('data-viewer-strip-collapse-btn'), true);
  assert.equal(viewerSource.includes('data-viewer-single-active-tab="right"'), true);
  assert.equal(viewerSource.includes('data-viewer-panel-mode={viewerPanelMode}'), true);
  assert.equal(viewerSource.includes("viewerPanelMode === 'autohide'"), true);
  assert.equal(viewerSource.includes("viewerPanelMode !== 'none'"), true);
  assert.equal(viewerSource.includes('data-viewer-autohide-toggle="right"'), true);
  assert.equal(viewerSource.includes('data-viewer-strip-separator'), true);
  assert.equal(stripSource.includes('id === effectiveSelectedId'), true);
  assert.equal(viewerSource.includes('id !== viewerSelectedRightId'), true);
  assert.equal(viewerSource.includes('cad-panel-rail-animate'), true);
});

test('Right panels overlay Model Space without shifting canvas and prevent Marked 1 / Marked 2 hover jitter', () => {
  const stripSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioRightPanelStrip.tsx'),
    'utf8'
  );
  const lanesSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioDockLanes.tsx'),
    'utf8'
  );
  const viewerSource = readFileSync(
    resolve(process.cwd(), 'src/viewer/ui/CadMasterViewer.tsx'),
    'utf8'
  );
  const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  // 1. Studio & Viewer expand/collapse as zero-width-anchored absolute overlays (zero canvas shift)
  assert.equal(lanesSource.includes('relative w-0 h-full shrink-0'), true);
  assert.equal(lanesSource.includes('width: isRightExpanded ? layout.rightRailWidth : 0'), false);
  assert.equal(viewerSource.includes('relative w-0 h-full shrink-0'), true);
  assert.equal(viewerSource.includes('width: isViewerRightExpanded ? 280 : 0'), false);

  // 2. Vertical active tab (Marked 2) stays mounted while auto-hide drawer is open (zero unmount jitter)
  assert.equal(lanesSource.includes('!isRightExpanded && !activeAutoHide'), false);
  assert.equal(viewerSource.includes('!isViewerRightExpanded && !viewerAutoHideId'), false);

  // 3. Deterministic 64px offset for right auto-hide drawer flush to 40px strip + 24px vertical tab
  assert.equal(lanesSource.includes('40 + rightToolbarCount * 44 + 24'), true);
  assert.equal(viewerSource.includes("right: viewerPanelMode === 'autohide' ? 64 : 40"), true);

  // 4. Full right icon strip nav container handles hover for Marked 1 (empty strip area)
  assert.equal(stripSource.includes('onStripHoverEnter'), true);
  assert.equal(stripSource.includes('onStripHoverLeave'), true);
  assert.equal(viewerSource.includes('data-viewer-panel-strip="right"'), true);

  // 5. Neither Studio nor Viewer forces a panel expanded on startup
  assert.equal(appSource.includes('ensureOneRightPanelExpanded(hasSaved'), false);
});

