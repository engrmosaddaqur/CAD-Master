import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
  STUDIO_DOCK_CATALOG,
  STUDIO_DOCK_META_MAP,
  STUDIO_DOCK_STORAGE_KEY,
  createDefaultDockLayout,
  loadStudioDockLayout,
  setToolbarsVisibility,
} from '../src/engine/studioDocking';
import { resolveDynamicToolbarContext } from '../src/engine/dynamicToolbar';
import {
  CORE_UNIVERSAL_TOOLBAR_IDS,
  UNIVERSAL_TOOLBAR_IDS,
  isStudioToolbarId,
} from '../src/components/studio/StudioDockToolbars';

test('All 20 universal CAD toolbars exist, dock to all 4 sides + float, and default core set is visible', () => {
  assert.equal(UNIVERSAL_TOOLBAR_IDS.length, 20);
  for (const id of UNIVERSAL_TOOLBAR_IDS) {
    assert.equal(isStudioToolbarId(id), true, `${id} should be recognized as a toolbar`);
    const meta = STUDIO_DOCK_META_MAP[id];
    assert.ok(meta, `${id} should exist in STUDIO_DOCK_META_MAP`);
    assert.equal(meta.kind, 'toolbar');
    assert.ok(meta.allowedDocks.includes('top'));
    assert.ok(meta.allowedDocks.includes('bottom'));
    assert.ok(meta.allowedDocks.includes('left'));
    assert.ok(meta.allowedDocks.includes('right'));
    assert.ok(meta.allowedDocks.includes('float'));
  }

  const def = createDefaultDockLayout('default');
  for (const id of CORE_UNIVERSAL_TOOLBAR_IDS) {
    assert.equal(def.items[id].visible, true, `${id} should be visible by default`);
  }
  assert.equal(def.items.tb_dimension.visible, true);
  assert.equal(def.items.tb_dynamic.visible, true);
  assert.equal(def.items.tb_draw.dock, 'left');
  assert.equal(def.items.tb_modify.dock, 'left');
});

test('setToolbarsVisibility updates toolbar presets without altering panel state', () => {
  const base = createDefaultDockLayout('default');
  const origLayersVisible = base.items.panel_layers.visible;

  const allShown = setToolbarsVisibility(base, UNIVERSAL_TOOLBAR_IDS);
  for (const meta of STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar')) {
    assert.equal(allShown.items[meta.id].visible, true);
  }
  assert.equal(allShown.items.panel_layers.visible, origLayersVisible);

  const dynOnly = setToolbarsVisibility(allShown, ['tb_standard', 'tb_dynamic']);
  assert.equal(dynOnly.items.tb_standard.visible, true);
  assert.equal(dynOnly.items.tb_dynamic.visible, true);
  assert.equal(dynOnly.items.tb_draw.visible, false);
  assert.equal(dynOnly.items.tb_solid3d.visible, false);
  // Immutable
  assert.equal(allShown.items.tb_draw.visible, true);
});

test('resolveDynamicToolbarContext adapts accurately to idle, active commands, and selected entity types', () => {
  // Idle
  const idle = resolveDynamicToolbarContext(null, []);
  assert.equal(idle.contextId, 'idle');
  assert.equal(idle.showDraftingToggles, false);
  assert.ok(idle.commands.length >= 6);

  // Active commands
  assert.equal(resolveDynamicToolbarContext('LINE', []).contextId, 'command_draw');
  assert.equal(resolveDynamicToolbarContext('LINE', []).showDraftingToggles, true);
  assert.equal(resolveDynamicToolbarContext('MOVE', []).contextId, 'command_modify');
  assert.equal(resolveDynamicToolbarContext('DIMLINEAR', []).contextId, 'command_dim');
  assert.equal(resolveDynamicToolbarContext('MTEXT', []).contextId, 'command_annotate');
  assert.equal(resolveDynamicToolbarContext('PAN', []).contextId, 'command_view');
  assert.equal(resolveDynamicToolbarContext('BOX', []).contextId, 'command_3d');

  // Selected entity types
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'line' }]).contextId,
    'sel_line_curve'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'circle' }]).contextId,
    'sel_circle_arc'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'mtext' }]).contextId,
    'sel_text'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'dimension' }]).contextId,
    'sel_dimension'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'leader' }]).contextId,
    'sel_leader'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'hatch' }]).contextId,
    'sel_hatch'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'blockref' }]).contextId,
    'sel_block'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'table' }]).contextId,
    'sel_table'
  );
  assert.equal(
    resolveDynamicToolbarContext(null, [{ id: '1', type: 'point' }]).contextId,
    'sel_point'
  );
  const mixed = resolveDynamicToolbarContext(null, [
    { id: '1', type: 'line' },
    { id: '2', type: 'mtext' },
  ]);
  assert.equal(mixed.contextId, 'sel_mixed');
  assert.equal(mixed.badgeLabel, 'Selected · 2');
});

test('loadStudioDockLayout upgrades legacy saved layouts missing new universal toolbar IDs', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const store = new Map<string, string>();
  const legacy = {
    version: 1,
    locked: false,
    activePreset: 'default',
    leftRailWidth: 260,
    rightRailWidth: 276,
    topRailHeight: 132,
    bottomRailHeight: 112,
    items: {
      tb_standard: { visible: true, dock: 'top', order: 0, collapsed: false, floatX: 24, floatY: 96, width: 520, height: 40, zIndex: 20 },
    },
  };
  store.set(STUDIO_DOCK_STORAGE_KEY, JSON.stringify(legacy));
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
  };
  try {
    const recovered = loadStudioDockLayout();
    assert.equal(recovered.items.tb_standard.visible, true);
    assert.equal(recovered.items.tb_dimension.visible, true);
    assert.equal(recovered.items.tb_dynamic.visible, true);
    assert.equal(recovered.items.tb_solid3d.dock, 'left');
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('Studio universal toolbars, context menu, and dynamic engine have zero lucide-react imports and expose menu entries', () => {
  const tbSrc = readFileSync(resolve(process.cwd(), 'src/components/studio/StudioDockToolbars.tsx'), 'utf8');
  const dynSrc = readFileSync(resolve(process.cwd(), 'src/engine/dynamicToolbar.ts'), 'utf8');
  const menuSrc = readFileSync(resolve(process.cwd(), 'src/components/studio/StudioMenuBar.tsx'), 'utf8');
  const ctxSrc = readFileSync(resolve(process.cwd(), 'src/components/studio/StudioContextMenu.tsx'), 'utf8');
  const cmdBarSrc = readFileSync(resolve(process.cwd(), 'src/components/studio/StudioCommandBar.tsx'), 'utf8');
  const dockPanelsSrc = readFileSync(resolve(process.cwd(), 'src/components/studio/StudioDockPanels.tsx'), 'utf8');

  assert.equal(tbSrc.includes('lucide-react'), false);
  assert.equal(dynSrc.includes('lucide-react'), false);
  assert.equal(ctxSrc.includes('lucide-react'), false);
  assert.equal(tbSrc.includes('data-dynamic-toolbar-context'), true);
  assert.equal(menuSrc.includes('buildToolbarsChildren'), true);
  assert.equal(menuSrc.includes("id: 'w-toolbars'"), true);
  assert.equal(menuSrc.includes("id: 't-toolbars'"), true);
  assert.equal(ctxSrc.includes('StudioToolbarContextMenu'), true);
  assert.equal(ctxSrc.includes('StudioUniversalContextExtras'), true);
  assert.equal(cmdBarSrc.includes("e.code === 'Space'"), true);
  assert.equal(dockPanelsSrc.includes("e.code === 'Space'"), true);
});
