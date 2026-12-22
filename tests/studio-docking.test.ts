import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_STUDIO_DOCK_IDS,
  STUDIO_DOCK_CATALOG,
  STUDIO_DOCK_META_MAP,
  bringItemToFront,
  clampFloatingBounds,
  createDefaultDockLayout,
  detectDockZoneFromPointer,
  getItemsInDockZone,
  loadStudioDockLayout,
  moveDockItem,
  saveStudioDockLayout,
  toggleDockItemVisibility,
} from '../src/engine/studioDocking';

test('studioDocking catalog defines 5 individual toolbars and 7 panels/palettes', () => {
  const toolbars = STUDIO_DOCK_CATALOG.filter((m) => m.kind === 'toolbar');
  const panels = STUDIO_DOCK_CATALOG.filter((m) => m.kind !== 'toolbar');
  assert.equal(toolbars.length, 5);
  assert.equal(panels.length, 7);
  assert.equal(ALL_STUDIO_DOCK_IDS.length, 12);

  for (const id of ALL_STUDIO_DOCK_IDS) {
    assert.ok(STUDIO_DOCK_META_MAP[id].allowedDocks.includes('float'), `${id} should support floating`);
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

test('studioDocking supports docking, floating, toggling, z-order, and edge detection', () => {
  let layout = createDefaultDockLayout('default');

  // Toggle visibility
  layout = toggleDockItemVisibility(layout, 'panel_blocks');
  assert.equal(layout.items.panel_blocks.visible, true);
  assert.equal(layout.items.panel_blocks.collapsed, false);

  // Move panel_layers to left dock
  layout = moveDockItem(layout, 'panel_layers', 'left');
  assert.equal(layout.items.panel_layers.dock, 'left');
  assert.ok(getItemsInDockZone(layout, 'left', 'palette').includes('panel_layers'));

  // Float panel_properties with coordinates
  layout = moveDockItem(layout, 'panel_properties', 'float', { x: 420, y: 120 });
  assert.equal(layout.items.panel_properties.dock, 'float');
  assert.equal(layout.items.panel_properties.floatX, 420);
  assert.equal(layout.items.panel_properties.floatY, 120);

  // Respect allowedDocks (panel_properties cannot dock top)
  const unchanged = moveDockItem(layout, 'panel_properties', 'top');
  assert.equal(unchanged.items.panel_properties.dock, 'float');

  // Bring another item to front
  const prevZ = layout.items.panel_properties.zIndex;
  layout = bringItemToFront(layout, 'panel_blocks');
  assert.ok(layout.items.panel_blocks.zIndex > prevZ);

  // Clamp floating coordinates inside viewport
  const clamped = clampFloatingBounds(5000, -100, 280, 320, 1280, 720);
  assert.ok(clamped.x <= 1280 - 280 - 8);
  assert.ok(clamped.y >= 8);

  // Detect dock zone from pointer position
  const rect = { left: 0, top: 0, right: 1200, bottom: 700, width: 1200, height: 700 };
  assert.equal(detectDockZoneFromPointer(10, 350, rect, ['left', 'right', 'float']), 'left');
  assert.equal(detectDockZoneFromPointer(1190, 350, rect, ['left', 'right', 'float']), 'right');
  assert.equal(detectDockZoneFromPointer(600, 12, rect, ['top', 'bottom', 'float']), 'top');
  assert.equal(detectDockZoneFromPointer(600, 690, rect, ['top', 'bottom', 'float']), 'bottom');
  assert.equal(detectDockZoneFromPointer(600, 350, rect, ['left', 'right', 'top', 'bottom', 'float']), 'float');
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
