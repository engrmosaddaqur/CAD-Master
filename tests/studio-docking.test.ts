import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_STUDIO_DOCK_IDS,
  STUDIO_DOCK_CATALOG,
  STUDIO_DOCK_META_MAP,
  STUDIO_RAIL_LIMITS,
  bringItemToFront,
  clampFloatingBounds,
  closeDockGroup,
  createDefaultDockLayout,
  detachTabFromGroup,
  detectDockZoneFromPointer,
  getAutoHideItemsInDockZone,
  getFloatingSlots,
  getItemsInDockZone,
  getPinnedItemsInDockZone,
  getPinnedSlotsInDockZone,
  groupPanelAsTab,
  loadStudioDockLayout,
  moveDockGroup,
  moveDockItem,
  reorderTabInGroup,
  resetAllDockDimensions,
  resizeDockPairWeights,
  saveStudioDockLayout,
  setActiveTabInGroup,
  setDockItemDimensions,
  setDockRailSize,
  toggleDockAutoHide,
  toggleDockFloat,
  toggleDockItemVisibility,
  updateGroupBounds,
} from '../src/engine/studioDocking';
import {
  STUDIO_ACCORDION_STORAGE_KEY,
  createDefaultAccordionState,
  getActiveAccordionItem,
  isSectionExpanded,
  loadStudioAccordionState,
  saveStudioAccordionState,
  setAccordionSections,
  toggleAccordionSection,
  toggleActiveAccordionItem,
} from '../src/engine/studioAccordions';

test('studioDocking catalog defines 12 universal toolbars and 18 panels/palettes supporting all 4 sides', () => {
  const toolbars = STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar');
  const panels = STUDIO_DOCK_CATALOG.filter((m) => m.kind !== 'toolbar');
  assert.equal(toolbars.length, 12);
  assert.equal(panels.length, 18);
  assert.equal(ALL_STUDIO_DOCK_IDS.length, 30);

  for (const id of ALL_STUDIO_DOCK_IDS) {
    const docks = STUDIO_DOCK_META_MAP[id].allowedDocks;
    assert.ok(docks.includes('top'), `${id} should dock top`);
    assert.ok(docks.includes('bottom'), `${id} should dock bottom`);
    assert.ok(docks.includes('left'), `${id} should dock left`);
    assert.ok(docks.includes('right'), `${id} should dock right`);
    assert.ok(docks.includes('float'), `${id} should support floating`);
  }
});

test('studioDocking presets configure expected zones and visibility', () => {
  const def = createDefaultDockLayout('default');
  assert.equal(def.items.tb_standard.visible, true);
  assert.equal(def.items.tb_standard.dock, 'top');
  assert.equal(def.items.panel_properties.dock, 'right');
  assert.equal(def.items.panel_layers.dock, 'right');
  assert.equal(def.items.panel_command.dock, 'bottom');

  const minimal = createDefaultDockLayout('minimal');
  assert.equal(minimal.items.panel_properties.visible, false);
  assert.equal(minimal.items.panel_layers.visible, false);
  assert.equal(minimal.items.tb_standard.visible, true);

  const eng = createDefaultDockLayout('engineering');
  assert.equal(eng.items.tb_engineering.visible, true);
  assert.equal(eng.items.panel_actions.visible, true);
  assert.equal(eng.items.panel_platform.visible, true);

  const flt = createDefaultDockLayout('floating');
  assert.equal(flt.items.tb_draw.dock, 'float');
  assert.equal(flt.items.panel_properties.dock, 'float');
  assert.equal(flt.items.panel_layers.dock, 'float');
});

test('studioDocking supports 4-side docking, reordering, float memory, pair resizing, z-order, and compass detection', () => {
  let layout = createDefaultDockLayout('default');

  // Toggle visibility
  layout = toggleDockItemVisibility(layout, 'panel_blocks');
  assert.equal(layout.items.panel_blocks.visible, true);
  assert.equal(layout.items.panel_blocks.collapsed, false);

  // Move panel_layers to left dock at index 0 (reordering)
  layout = moveDockItem(layout, 'panel_layers', 'left', undefined, 0);
  assert.equal(layout.items.panel_layers.dock, 'left');
  assert.equal(getItemsInDockZone(layout, 'left', ['panel', 'palette'])[0], 'panel_layers');

  // Move panel_properties to all four sides
  for (const side of ['top', 'bottom', 'left', 'right'] as const) {
    layout = moveDockItem(layout, 'panel_properties', side);
    assert.equal(layout.items.panel_properties.dock, side);
    assert.equal(layout.items.panel_properties.lastDock, side);
  }

  // Float panel_properties then double-click toggle back to last docked edge
  layout = toggleDockFloat(layout, 'panel_properties', { x: 420, y: 120 });
  assert.equal(layout.items.panel_properties.dock, 'float');
  assert.equal(layout.items.panel_properties.floatX, 420);
  assert.equal(layout.items.panel_properties.floatY, 120);
  layout = toggleDockFloat(layout, 'panel_properties');
  assert.equal(layout.items.panel_properties.dock, 'right');

  // Rebalance pair flex weights
  layout = resizeDockPairWeights(layout, 'panel_properties', 'panel_blocks', 1.6, 0.4);
  assert.equal(layout.items.panel_properties.sizeWeight, 1.6);
  assert.equal(layout.items.panel_blocks.sizeWeight, 0.4);

  // Bring another item to front
  const prevZ = layout.items.panel_properties.zIndex;
  layout = bringItemToFront(layout, 'panel_blocks');
  assert.ok(layout.items.panel_blocks.zIndex > prevZ);

  // Clamp floating coordinates inside viewport
  const clamped = clampFloatingBounds(5000, -100, 280, 320, 1280, 720);
  assert.ok(clamped.x <= 1280 - 280 - 8);
  assert.ok(clamped.y >= 8);

  // Detect dock zone from outer edge strips
  const rect = { left: 0, top: 0, right: 1200, bottom: 700, width: 1200, height: 700 };
  const all = ['top', 'bottom', 'left', 'right', 'float'] as const;
  assert.equal(detectDockZoneFromPointer(10, 350, rect, [...all]), 'left');
  assert.equal(detectDockZoneFromPointer(1190, 350, rect, [...all]), 'right');
  assert.equal(detectDockZoneFromPointer(600, 12, rect, [...all]), 'top');
  assert.equal(detectDockZoneFromPointer(600, 690, rect, [...all]), 'bottom');
  assert.equal(detectDockZoneFromPointer(600, 350, rect, [...all]), 'float');

  // Detect dock zone from center 4-way Docking Compass arms
  assert.equal(detectDockZoneFromPointer(600, 350 - 46, rect, [...all]), 'top');
  assert.equal(detectDockZoneFromPointer(600, 350 + 46, rect, [...all]), 'bottom');
  assert.equal(detectDockZoneFromPointer(600 - 46, 350, rect, [...all]), 'left');
  assert.equal(detectDockZoneFromPointer(600 + 46, 350, rect, [...all]), 'right');
});

test('studioDocking gracefully persists and recovers from corrupt storage', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  try {
    const custom = moveDockItem(createDefaultDockLayout('default'), 'panel_blocks', 'left');
    saveStudioDockLayout(custom);
    const loaded = loadStudioDockLayout();
    assert.equal(loaded.items.panel_blocks.dock, 'left');
    assert.equal(loaded.items.panel_blocks.visible, true);

    store.set('cadmaster_studio_dock_layout_v1', '{broken-json');
    const recovered = loadStudioDockLayout();
    assert.equal(recovered.activePreset, 'default');
    assert.equal(recovered.items.tb_standard.visible, true);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('all CAD MASTER Studio UI components use custom SVG icons (zero lucide-react imports)', () => {
  const studioDir = path.resolve(process.cwd(), 'src/components/studio');
  const files = fs.readdirSync(studioDir).filter((f) => f.endsWith('.tsx'));
  assert.ok(files.length >= 10);
  for (const file of files) {
    const src = fs.readFileSync(path.join(studioDir, file), 'utf8');
    assert.equal(
      src.includes('lucide-react'),
      false,
      `${file} must use CAD MASTER custom SVG icons instead of lucide-react`
    );
  }
});

test('studioDocking auto-hide separates pinned panels from edge tabs, ignores toolbars/float, clears on float, and persists', () => {
  let layout = createDefaultDockLayout('default');
  assert.ok(getPinnedItemsInDockZone(layout, 'right', ['panel', 'palette']).includes('panel_properties'));
  const baselineAutoHide = getAutoHideItemsInDockZone(layout, 'right');
  assert.ok(!baselineAutoHide.includes('panel_properties'));

  // Toggle auto-hide on a docked panel
  layout = toggleDockAutoHide(layout, 'panel_properties');
  assert.equal(layout.items.panel_properties.autoHide, true);
  assert.equal(layout.items.panel_properties.collapsed, false);
  assert.ok(!getPinnedItemsInDockZone(layout, 'right', ['panel', 'palette']).includes('panel_properties'));
  const afterToggle = getAutoHideItemsInDockZone(layout, 'right');
  assert.ok(afterToggle.includes('panel_properties'));
  assert.equal(afterToggle.length, baselineAutoHide.length + 1);

  // Toolbars ignore auto-hide
  const tbUnchanged = toggleDockAutoHide(layout, 'tb_standard');
  assert.equal(Boolean(tbUnchanged.items.tb_standard.autoHide), false);
  assert.deepEqual(getAutoHideItemsInDockZone(tbUnchanged, 'top'), []);

  // Moving an auto-hidden panel to float clears autoHide
  const floated = moveDockItem(layout, 'panel_properties', 'float', { x: 100, y: 80 });
  assert.equal(floated.items.panel_properties.autoHide, false);
  assert.equal(Boolean(toggleDockAutoHide(floated, 'panel_properties').items.panel_properties.autoHide), false);

  // Persistence preserves autoHide for docked panels and ignores it on float/toolbar
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  try {
    saveStudioDockLayout(layout);
    const loaded = loadStudioDockLayout();
    assert.equal(loaded.items.panel_properties.autoHide, true);
    const loadedAutoHide = getAutoHideItemsInDockZone(loaded, 'right');
    assert.ok(loadedAutoHide.includes('panel_properties'));
    assert.equal(loadedAutoHide.length, baselineAutoHide.length + 1);

    // Pin back returns panel to pinned list
    const pinnedBack = toggleDockAutoHide(loaded, 'panel_properties');
    assert.equal(pinnedBack.items.panel_properties.autoHide, false);
    assert.ok(getPinnedItemsInDockZone(pinnedBack, 'right', ['panel', 'palette']).includes('panel_properties'));
    assert.deepEqual(getAutoHideItemsInDockZone(pinnedBack, 'right'), baselineAutoHide);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('studioDocking supports tabbed panel groups, reordering, detaching to float, moving groups, and persistence', () => {
  let layout = createDefaultDockLayout('default');

  // Default layout groups Properties and Layers on the right
  let rightSlots = getPinnedSlotsInDockZone(layout, 'right', ['panel', 'palette']);
  assert.equal(rightSlots.length, 1);
  assert.equal(rightSlots[0].isGroup, true);
  assert.deepEqual(rightSlots[0].itemIds, ['panel_properties', 'panel_layers']);
  assert.equal(rightSlots[0].activeId, 'panel_properties');
  const grpId = rightSlots[0].groupId!;

  // Switch active tab
  layout = setActiveTabInGroup(layout, grpId, 'panel_layers');
  rightSlots = getPinnedSlotsInDockZone(layout, 'right', ['panel', 'palette']);
  assert.equal(rightSlots[0].activeId, 'panel_layers');

  // Add panel_blocks as a third tab at index 0
  layout = groupPanelAsTab(layout, 'panel_blocks', 'panel_properties', 0);
  rightSlots = getPinnedSlotsInDockZone(layout, 'right', ['panel', 'palette']);
  assert.deepEqual(rightSlots[0].itemIds, ['panel_blocks', 'panel_properties', 'panel_layers']);
  assert.equal(rightSlots[0].activeId, 'panel_blocks');

  // Toolbars cannot be grouped into tab groups
  const tbNoGroup = groupPanelAsTab(layout, 'tb_standard', 'panel_properties');
  assert.equal(tbNoGroup.items.tb_standard.tabGroupId, undefined);

  // Reorder tabs within the group
  layout = reorderTabInGroup(layout, 'panel_blocks', grpId, 2);
  rightSlots = getPinnedSlotsInDockZone(layout, 'right', ['panel', 'palette']);
  assert.deepEqual(rightSlots[0].itemIds, ['panel_properties', 'panel_layers', 'panel_blocks']);

  // Move whole tab group to floating window and resize in sync
  layout = moveDockGroup(layout, rightSlots[0].itemIds, 'float', { x: 240, y: 110 });
  const floatSlots = getFloatingSlots(layout);
  assert.equal(floatSlots.length, 1);
  assert.equal(floatSlots[0].isGroup, true);
  layout = updateGroupBounds(layout, floatSlots[0].itemIds, { width: 340, height: 410 });
  assert.equal(layout.items.panel_properties.width, 340);
  assert.equal(layout.items.panel_layers.width, 340);
  assert.equal(layout.items.panel_blocks.height, 410);

  // Detach a single tab from the floating group to dock on left
  layout = detachTabFromGroup(layout, 'panel_blocks', 'left');
  assert.equal(layout.items.panel_blocks.dock, 'left');
  assert.equal(layout.items.panel_blocks.tabGroupId, undefined);
  assert.equal(getFloatingSlots(layout)[0].itemIds.length, 2);

  // Detach one more tab -> remaining tab cleans up its singleton tabGroupId
  layout = detachTabFromGroup(layout, 'panel_layers', 'float', { x: 520, y: 160 });
  assert.equal(layout.items.panel_layers.tabGroupId, undefined);
  assert.equal(layout.items.panel_properties.tabGroupId, undefined);
  assert.equal(getFloatingSlots(layout).filter((s) => s.isGroup).length, 0);

  // Persistence preserves tab grouping across reload
  const grouped = groupPanelAsTab(layout, 'panel_layers', 'panel_properties');
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  try {
    saveStudioDockLayout(grouped);
    const loaded = loadStudioDockLayout();
    const loadedFloatSlots = getFloatingSlots(loaded);
    assert.equal(loadedFloatSlots.length, 1);
    assert.equal(loadedFloatSlots[0].isGroup, true);
    assert.deepEqual(loadedFloatSlots[0].itemIds, ['panel_properties', 'panel_layers']);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }

  // Closing an entire tab group hides all members cleanly
  const closed = closeDockGroup(grouped, ['panel_properties', 'panel_layers']);
  assert.equal(closed.items.panel_properties.visible, false);
  assert.equal(closed.items.panel_layers.visible, false);
});

test('studioAccordions persists collapsible sections, bulk expand/collapse, single-open accordions, and recovers from corrupt storage', () => {
  let state = createDefaultAccordionState();
  assert.equal(isSectionExpanded(state, 'prop.general'), true);
  assert.equal(isSectionExpanded(state, 'prop.transform', false), false);
  assert.equal(getActiveAccordionItem(state, 'tool_palette'), 'draw');

  // Toggle individual section
  state = toggleAccordionSection(state, 'prop.general');
  assert.equal(isSectionExpanded(state, 'prop.general'), false);

  // Bulk expand/collapse
  state = setAccordionSections(state, ['prop.general', 'prop.drawing_info'], false);
  assert.equal(isSectionExpanded(state, 'prop.general'), false);
  assert.equal(isSectionExpanded(state, 'prop.drawing_info'), false);
  state = setAccordionSections(state, ['prop.general', 'prop.drawing_info'], true);
  assert.equal(isSectionExpanded(state, 'prop.general'), true);

  // Single-open accordion switching & closing active item
  state = toggleActiveAccordionItem(state, 'tool_palette', 'modify');
  assert.equal(getActiveAccordionItem(state, 'tool_palette'), 'modify');
  state = toggleActiveAccordionItem(state, 'tool_palette', 'modify');
  assert.equal(getActiveAccordionItem(state, 'tool_palette'), '');
  state = toggleActiveAccordionItem(state, 'platform_hub', 'civil');
  assert.equal(getActiveAccordionItem(state, 'platform_hub'), 'civil');

  // Persistence & corrupt JSON recovery
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  try {
    saveStudioAccordionState(state);
    const loaded = loadStudioAccordionState();
    assert.equal(getActiveAccordionItem(loaded, 'platform_hub'), 'civil');
    assert.equal(getActiveAccordionItem(loaded, 'tool_palette'), '');
    assert.equal(isSectionExpanded(loaded, 'prop.general'), true);

    store.set(STUDIO_ACCORDION_STORAGE_KEY, '{corrupt');
    const recovered = loadStudioAccordionState();
    assert.equal(getActiveAccordionItem(recovered, 'tool_palette'), 'draw');
    assert.equal(getActiveAccordionItem(recovered, 'platform_hub'), 'core');
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('studioDocking rail limits, exact item dimensions, tab-group sync, and resetAllDockDimensions work cleanly', () => {
  const def = createDefaultDockLayout('default');
  let layout = setDockRailSize(def, 'left', 9999);
  assert.equal(layout.leftRailWidth, STUDIO_RAIL_LIMITS.left.max);
  layout = setDockRailSize(layout, 'right', 10);
  assert.equal(layout.rightRailWidth, STUDIO_RAIL_LIMITS.right.min);
  layout = setDockRailSize(layout, 'top', 155.4);
  assert.equal(layout.topRailHeight, 155);
  layout = setDockRailSize(layout, 'bottom', 999);
  assert.equal(layout.bottomRailHeight, STUDIO_RAIL_LIMITS.bottom.max);
  layout = setDockRailSize(layout, 'bottom', Number.NaN);
  assert.equal(layout.bottomRailHeight, STUDIO_RAIL_LIMITS.bottom.max);

  // Move Properties+Layers tab group to float and resize via setDockItemDimensions
  layout = moveDockGroup(layout, ['panel_properties', 'panel_layers'], 'float', { x: 100, y: 80 });
  layout = setDockItemDimensions(
    layout,
    'panel_properties',
    { width: 412, height: 390, floatX: -20, floatY: 140, sizeWeight: 9 },
    ['panel_properties', 'panel_layers']
  );
  assert.equal(layout.items.panel_properties.width, 412);
  assert.equal(layout.items.panel_layers.width, 412);
  assert.equal(layout.items.panel_properties.height, 390);
  assert.equal(layout.items.panel_layers.height, 390);
  assert.equal(layout.items.panel_properties.floatX, 8);
  assert.equal(layout.items.panel_layers.floatY, 140);
  assert.equal(layout.items.panel_properties.sizeWeight, 4.5);

  // Also test minimum clamping on panel_command
  layout = setDockItemDimensions(layout, 'panel_command', { sizeWeight: 0.01 });
  assert.equal(layout.items.panel_command.sizeWeight, 0.25);

  // resetAllDockDimensions restores sizes/weights while keeping dock positions & visibility
  const reset = resetAllDockDimensions(layout);
  assert.equal(reset.leftRailWidth, def.leftRailWidth);
  assert.equal(reset.rightRailWidth, def.rightRailWidth);
  assert.equal(reset.topRailHeight, def.topRailHeight);
  assert.equal(reset.bottomRailHeight, def.bottomRailHeight);
  assert.equal(reset.items.panel_properties.width, def.items.panel_properties.width);
  assert.equal(reset.items.panel_properties.sizeWeight, 1);
  assert.equal(reset.items.panel_command.sizeWeight, 1);
  assert.equal(reset.items.panel_properties.dock, 'float');
  assert.equal(reset.items.panel_layers.dock, 'float');
});



