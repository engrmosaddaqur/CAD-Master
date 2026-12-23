import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  VIEWER_LAYOUT_STORAGE_KEY,
  bringViewerPanelToFront,
  createDefaultViewerLayout,
  loadViewerLayout,
  saveViewerLayout,
  updateViewerPanel,
} from '../src/viewer/ui/viewerLayout';
import { getEntityPropertyRows, pickViewerEntity } from '../src/viewer/ui/viewerHitTest';
import type { ViewerEntity, ViewerLayer } from '../src/viewer/types';

test('viewerLayout defaults, dock/float/close updates, persistence, and corrupt storage recovery', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  const def = createDefaultViewerLayout();
  assert.equal(def.panels.layers.open, true);
  assert.equal(def.panels.layers.dock, 'right');
  assert.equal(def.panels.properties.open, true);
  assert.equal(def.panels.properties.dock, 'right');

  let next = updateViewerPanel(def, 'layers', { dock: 'left' });
  next = updateViewerPanel(next, 'properties', { dock: 'float', floatX: 250, floatY: 180 });
  next = updateViewerPanel(next, 'measurements', { open: true });
  next = bringViewerPanelToFront(next, 'properties');
  next = { ...next, activeRibbonTab: 'view', ribbonCollapsed: true };

  saveViewerLayout(next, mockStorage);
  const loaded = loadViewerLayout(mockStorage);
  assert.equal(loaded.panels.layers.dock, 'left');
  assert.equal(loaded.panels.properties.dock, 'float');
  assert.equal(loaded.panels.properties.floatX, 250);
  assert.equal(loaded.panels.measurements.open, true);
  assert.equal(loaded.activeRibbonTab, 'view');
  assert.equal(loaded.ribbonCollapsed, true);

  // Corrupt JSON recovers safely
  store.set(VIEWER_LAYOUT_STORAGE_KEY, '{invalid-json');
  const recovered = loadViewerLayout(mockStorage);
  assert.equal(recovered.panels.layers.dock, 'right');
  assert.equal(recovered.panels.properties.open, true);
});

test('viewerHitTest picks visible lines, circles, polylines, and respects hidden layers', () => {
  const entities: ViewerEntity[] = [
    { id: 'l1', type: 'line', layerId: 'A-WALL', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } },
    { id: 'c1', type: 'circle', layerId: 'S-COLS', center: { x: 50, y: 50 }, radius: 10 },
    {
      id: 'p1',
      type: 'polyline',
      layerId: 'A-WALL',
      points: [
        { x: 200, y: 0 },
        { x: 220, y: 0 },
        { x: 220, y: 30 },
        { x: 200, y: 30 },
      ],
      closed: true,
    },
  ];

  const allVis = new Set(['A-WALL', 'S-COLS']);
  assert.equal(pickViewerEntity({ x: 50, y: 0.4 }, entities, allVis, 2)?.id, 'l1');
  assert.equal(pickViewerEntity({ x: 60, y: 50 }, entities, allVis, 2)?.id, 'c1');
  assert.equal(pickViewerEntity({ x: 220, y: 15 }, entities, allVis, 2)?.id, 'p1');
  assert.equal(pickViewerEntity({ x: 50, y: 50 }, entities, allVis, 2), null); // inside ring, not on edge

  // Hidden layer ignored
  const hideWalls = new Set(['S-COLS']);
  assert.equal(pickViewerEntity({ x: 50, y: 0 }, entities, hideWalls, 5), null);
});

test('getEntityPropertyRows computes accurate geometry summaries for Properties panel', () => {
  const layer: ViewerLayer = { id: 'A-WALL', name: 'A-WALL', color: '#38bdf8', visible: true, entityCount: 2 };
  const line: ViewerEntity = {
    id: 'E1',
    type: 'line',
    layerId: 'A-WALL',
    p1: { x: 0, y: 0 },
    p2: { x: 30, y: 40 },
  };
  const lineProps = getEntityPropertyRows(line, layer, 'm');
  assert.equal(lineProps.general.find((r) => r.label === 'Layer')?.value, 'A-WALL');
  assert.equal(lineProps.geometry.find((r) => r.label === 'Length')?.value, '50.00 m');

  const circle: ViewerEntity = {
    id: 'C1',
    type: 'circle',
    layerId: 'A-WALL',
    center: { x: 10, y: 20 },
    radius: 10,
  };
  const circleProps = getEntityPropertyRows(circle, layer, 'm');
  assert.equal(circleProps.geometry.find((r) => r.label === 'Diameter')?.value, '20.00 m');
  assert.equal(circleProps.geometry.find((r) => r.label === 'Area')?.value, '314.16 m²');
});

test('all Step 2 viewer UI modules use original SVG icons (zero lucide-react imports)', () => {
  const uiDir = path.resolve(process.cwd(), 'src/viewer/ui');
  const files = fs.readdirSync(uiDir).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'));
  assert.ok(files.length >= 6);
  for (const file of files) {
    const src = fs.readFileSync(path.join(uiDir, file), 'utf8');
    assert.equal(src.includes('lucide-react'), false, `Unexpected lucide-react import in ${file}`);
  }
});
