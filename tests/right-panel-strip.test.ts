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

test('Panels Strip docks strictly left/right (plus full-screen float), links panels to its side, supports reorder/add/remove, and toolbars float fixed with glowing drop lines', async () => {
  const docking = await import('../src/engine/studioDocking');
  const stripMod = await import('../src/components/studio/StudioRightPanelStrip');
  const def = docking.createDefaultDockLayout('default');
  assert.equal(docking.getPanelStripState(def).dock, 'right');
  assert.equal(docking.getPanelStripOrientation(docking.getPanelStripState(def)), 'vertical');
  assert.equal(docking.getPanelStripLinkedSide(docking.getPanelStripState(def)), 'right');

  // Dock strictly to left or right (top/bottom rejected back to safe vertical side)
  const left = docking.updatePanelStripState(def, { dock: 'left' });
  assert.equal(docking.getPanelStripState(left).dock, 'left');
  assert.equal(docking.getPanelStripOrientation(docking.getPanelStripState(left)), 'vertical');
  assert.equal(docking.getPanelStripLinkedSide(docking.getPanelStripState(left)), 'left');

  const topRejected = docking.updatePanelStripState(left, { dock: 'top' as never });
  assert.equal(docking.getPanelStripState(topRejected).dock, 'left');

  const bottomRejected = docking.updatePanelStripState(def, { dock: 'bottom' as never });
  assert.equal(docking.getPanelStripState(bottomRejected).dock, 'right');

  // Float from left preserves lastDock='left' & linked side='left'
  const floated = docking.togglePanelStripFloat(left, { x: 400, y: 260 });
  assert.equal(docking.getPanelStripState(floated).dock, 'float');
  assert.equal(docking.getPanelStripState(floated).lastDock, 'left');
  assert.equal(docking.getPanelStripLinkedSide(docking.getPanelStripState(floated)), 'left');
  assert.equal(docking.getPanelStripState(floated).floatX, 400);
  assert.equal(docking.getPanelStripState(floated).floatY, 260);

  // Toggle floating orientation
  const rotated = docking.togglePanelStripOrientation(floated);
  assert.equal(docking.getPanelStripOrientation(docking.getPanelStripState(rotated)), 'horizontal');

  // Re-dock returns to lastDock ('left') and vertical orientation
  const redocked = docking.togglePanelStripFloat(rotated);
  assert.equal(docking.getPanelStripState(redocked).dock, 'left');
  assert.equal(docking.getPanelStripOrientation(docking.getPanelStripState(redocked)), 'vertical');

  // Full-screen clamp keeps strip inside viewport bounds (margin = 4)
  const clampedHigh = docking.clampPanelStripScreenPos(2000, 1500, 'vertical', 1280, 720, 40, 336);
  assert.equal(clampedHigh.x, 1280 - 40 - 4);
  assert.equal(clampedHigh.y, 720 - 336 - 4);
  const clampedLow = docking.clampPanelStripScreenPos(-50, -30, 'horizontal', 1280, 720, 336, 40);
  assert.equal(clampedLow.x, 4);
  assert.equal(clampedLow.y, 4);

  // Linked side migration & single-panel activation
  const pinnedRight = stripMod.activateSingleSidePanel(def, 'panel_properties', 'right');
  assert.equal(pinnedRight.items.panel_properties.dock, 'right');
  assert.equal(pinnedRight.items.panel_properties.autoHide, false);
  const migratedLeft = stripMod.migrateStripPanelsToSide(pinnedRight, 'left');
  assert.equal(migratedLeft.items.panel_properties.dock, 'left');
  assert.equal(migratedLeft.items.panel_layers.dock, 'left');

  const autoLeft = stripMod.setAllSidePanelsAutoHide(migratedLeft, true, 'left', 'panel_properties');
  assert.equal(autoLeft.items.panel_properties.autoHide, true);
  assert.equal(autoLeft.items.panel_properties.dock, 'left');

  // Reorder, remove, add, reset panel icons in strip (using default & optional panels)
  const reordered = docking.reorderPanelStripItem(def, 'panel_print_manager', 0);
  assert.equal(docking.getPanelStripState(reordered).panelOrder[0], 'panel_print_manager');
  const removed = docking.removePanelFromStrip(reordered, 'panel_blocks');
  assert.equal(docking.getPanelStripState(removed).panelOrder.includes('panel_blocks'), false);
  const readded = docking.addPanelToStrip(removed, 'panel_blocks', 2);
  assert.equal(docking.getPanelStripState(readded).panelOrder[2], 'panel_blocks');

  // Optional panels (3D Engineering, Attributes, Dynamic Blocks) can be added, persisted, and removed
  const withCivil = docking.addPanelToStrip(readded, 'panel_civil_3d', 0);
  const withAttrs = docking.addPanelToStrip(withCivil, 'panel_attributes', 1);
  const withDyn = docking.addPanelToStrip(withAttrs, 'panel_dynamic_blocks', 2);
  const sanitizedWithOpt = docking.sanitizePanelStripState(docking.getPanelStripState(withDyn));
  assert.equal(sanitizedWithOpt.panelOrder.includes('panel_civil_3d'), true);
  assert.equal(sanitizedWithOpt.panelOrder.includes('panel_attributes'), true);
  assert.equal(sanitizedWithOpt.panelOrder.includes('panel_dynamic_blocks'), true);
  const withoutCivil = docking.removePanelFromStrip(withDyn, 'panel_civil_3d');
  assert.equal(docking.getPanelStripState(withoutCivil).panelOrder.includes('panel_civil_3d'), false);

  const resetOrder = docking.resetPanelStripOrder(withoutCivil);
  assert.deepEqual(
    docking.getPanelStripState(resetOrder).panelOrder,
    docking.DEFAULT_PANEL_STRIP_STATE.panelOrder
  );

  // Verify exact 11 default strip panels in requested order
  assert.deepEqual(docking.DEFAULT_PANEL_STRIP_ORDER, [
    'panel_properties',
    'panel_layers',
    'panel_blocks',
    'panel_groups',
    'panel_xrefs',
    'panel_textstyle',
    'panel_dimstyle',
    'panel_pointstyle',
    'panel_hatch',
    'panel_drawing_settings',
    'panel_print_manager',
  ]);
  for (const optId of ['panel_civil_3d', 'panel_attributes', 'panel_dynamic_blocks'] as const) {
    assert.equal(docking.DEFAULT_PANEL_STRIP_ORDER.includes(optId), false);
    assert.equal(docking.OPTIONAL_PANEL_STRIP_IDS.includes(optId), true);
  }

  // Legacy v1 strip upgrades to new 11 default panels while keeping dock side
  const upgraded = docking.sanitizePanelStripState({
    dock: 'left',
    lastDock: 'left',
    panelOrder: ['panel_layers', 'panel_properties'],
  });
  assert.equal(upgraded.dock, 'left');
  assert.deepEqual(upgraded.panelOrder, docking.DEFAULT_PANEL_STRIP_ORDER);
  assert.equal(upgraded.stripPresetVersion, docking.PANEL_STRIP_PRESET_VERSION);

  // cloneDockLayout preserves panelStrip
  const cloned = docking.cloneDockLayout(rotated);
  assert.deepEqual(cloned.panelStrip, rotated.panelStrip);

  // Corrupt strip values (including 'top'/'bottom') fall back safely
  const sanitized = docking.sanitizePanelStripState({
    dock: 'top' as never,
    lastDock: 'bottom' as never,
    orientation: 'diag' as never,
    floatX: Number.NaN,
    floatY: -99,
  });
  assert.equal(sanitized.dock, 'right');
  assert.equal(sanitized.lastDock, 'right');
  assert.equal(sanitized.orientation, 'vertical');
  assert.equal(sanitized.floatX, docking.DEFAULT_PANEL_STRIP_STATE.floatX);
  assert.equal(sanitized.floatY, 0);

  // UI assertions: glowing solid line drop bars, reorder/manage/add controls, left linked anchor, fixed floating toolbars, zero lucide
  const stripSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioRightPanelStrip.tsx'),
    'utf8'
  );
  const lanesSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioDockLanes.tsx'),
    'utf8'
  );
  const surfaceSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioDockSurface.tsx'),
    'utf8'
  );
  const extendedSource = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioExtendedPanels.tsx'),
    'utf8'
  );
  assert.equal(stripSource.includes('CmGripLineIcon'), true);
  assert.equal(stripSource.includes('data-panel-strip-grip="true"'), true);
  assert.equal(stripSource.includes('data-panel-strip-menu-btn="true"'), true);
  assert.equal(stripSource.includes('data-panel-strip-drop-line'), true);
  assert.equal(stripSource.includes('data-panel-strip-add-btn="true"'), true);
  assert.equal(stripSource.includes('data-panel-strip-manage'), true);
  assert.equal(stripSource.includes('Optional Engineering & Tools'), true);
  assert.equal(stripSource.includes("position: 'fixed'"), true);
  assert.equal(stripSource.includes('lucide-react'), false);
  assert.equal(extendedSource.includes('lucide-react'), false);
  assert.equal(lanesSource.includes('isStripLeft'), true);
  assert.equal(lanesSource.includes('isStripRight'), true);
  assert.equal(lanesSource.includes('isStripFloating'), true);
  assert.equal(lanesSource.includes('isStripTop'), false);
  assert.equal(lanesSource.includes('isStripBottom'), false);
  assert.equal(lanesSource.includes('data-single-active-tab="left"'), true);
  assert.equal(lanesSource.includes('data-dock-drop-line'), true);
  assert.equal(surfaceSource.includes("position: 'fixed'"), true);
});


