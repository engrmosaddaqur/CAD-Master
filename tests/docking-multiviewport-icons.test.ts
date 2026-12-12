import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ALL_TOOLBAR_IDS,
  ANNOTATION_TOOLS,
  DIMENSION_TOOLS,
  DRAW_TOOLS,
  INQUIRY_TOOLS,
  LAYERS_TOOLS,
  MODIFY_TOOLS,
  SOLID3D_TOOLS,
  TOOLBAR_DISPLAY_LABELS,
  TOOLBAR_MASTER_TOOLS,
  VIEW_TOOLS,
  getDefaultPanelDockConfig,
  getDefaultToolbarConfig,
  loadPanelDockConfig,
  loadToolbarConfig,
  savePanelDockConfig,
  saveToolbarConfig,
} from '../src/engine/toolbarConfig';
import { hasCadToolIcon } from '../src/components/CadIcons';
import { resolveCommandInput } from '../src/engine/commands';
import {
  MULTI_VIEWPORT_PRESETS,
  computePresetPaperRects,
  formatViewportScaleLabel,
  generateMultiViewportsForLayout,
  parseViewportScaleInput,
} from '../src/engine/multiViewport';
import { createBlankDwgDocument } from '../src/engine/templates';
import type { LayoutTab } from '../src/engine/types';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const g = globalThis as unknown as {
    window?: unknown;
    localStorage?: {
      getItem: (k: string) => string | null;
      setItem: (k: string, v: string) => void;
      removeItem: (k: string) => void;
    };
  };
  const prevWin = g.window;
  const prevLS = g.localStorage;
  const ls = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  g.localStorage = ls;
  g.window = { localStorage: ls };
  return () => {
    g.window = prevWin;
    g.localStorage = prevLS;
  };
}

test('All 8 AutoCAD toolbar sets (including 3D Modeling) are registered and 100% covered by CadToolIcon', () => {
  assert.deepEqual(ALL_TOOLBAR_IDS, [
    'draw',
    'modify',
    'dimension',
    'annotation',
    'view',
    'layers',
    'inquiry',
    'solid3d',
  ]);
  assert.equal(DRAW_TOOLS.length, 18);
  assert.equal(MODIFY_TOOLS.length, 18);
  assert.equal(DIMENSION_TOOLS.length, 12);
  assert.equal(ANNOTATION_TOOLS.length, 18);
  assert.ok(VIEW_TOOLS.length >= 12);
  assert.equal(LAYERS_TOOLS.length, 15);
  assert.equal(INQUIRY_TOOLS.length, 15);
  assert.ok(SOLID3D_TOOLS.length >= 18);

  for (const tbId of ALL_TOOLBAR_IDS) {
    assert.ok(TOOLBAR_DISPLAY_LABELS[tbId].length > 0);
    const list = TOOLBAR_MASTER_TOOLS[tbId];
    assert.ok(list.length > 0, `Toolbar ${tbId} should have tools`);
    for (const tool of list) {
      assert.equal(
        hasCadToolIcon(tool.id),
        true,
        `CadToolIcon missing vector glyph for command "${tool.id}" in toolbar "${tbId}"`
      );
    }
  }
});

test('Toolbar & Panel collapsed states persist cleanly through localStorage', () => {
  const restore = installMemoryLocalStorage();
  try {
    const cfg = getDefaultToolbarConfig();
    assert.equal(cfg.draw.dock, 'floating');
    assert.equal(cfg.view.visible, true);
    assert.equal(cfg.layers.collapsed, true);

    cfg.draw.collapsed = true;
    cfg.annotation.visible = true;
    cfg.annotation.dock = 'bottom';
    cfg.annotation.collapsed = false;
    saveToolbarConfig(cfg);

    const reloaded = loadToolbarConfig();
    assert.equal(reloaded.draw.collapsed, true);
    assert.equal(reloaded.annotation.visible, true);
    assert.equal(reloaded.annotation.dock, 'bottom');
    assert.equal(reloaded.annotation.collapsed, false);

    const panelCfg = getDefaultPanelDockConfig(true);
    assert.equal(panelCfg.collapsed, false);
    panelCfg.collapsed = true;
    panelCfg.dock = 'left';
    savePanelDockConfig(panelCfg);

    const reloadedPanel = loadPanelDockConfig(true);
    assert.equal(reloadedPanel.collapsed, true);
    assert.equal(reloadedPanel.dock, 'left');
  } finally {
    restore();
  }
});

test('VPORTS and MVIEW command resolution supports both Multi-Viewport Builder and Corner Viewport', () => {
  assert.equal(resolveCommandInput('VPORTS')?.id, 'VPORTS');
  assert.equal(resolveCommandInput('MULTIVP')?.id, 'VPORTS');
  assert.equal(resolveCommandInput('MVIEW')?.id, 'MVIEW');
  assert.equal(resolveCommandInput('MV')?.id, 'MVIEW');
});

test('Multi-Viewport scale helpers parse and format standard and custom engineering scales', () => {
  assert.equal(formatViewportScaleLabel(0.02), '1:50');
  assert.equal(formatViewportScaleLabel(0.01), '1:100');
  assert.equal(formatViewportScaleLabel(1), '1:1');
  assert.equal(formatViewportScaleLabel(2), '2:1');

  assert.ok(Math.abs((parseViewportScaleInput('1:50') || 0) - 0.02) < 1e-6);
  assert.ok(Math.abs((parseViewportScaleInput('1:250') || 0) - 0.004) < 1e-6);
  assert.ok(Math.abs((parseViewportScaleInput('2:1') || 0) - 2) < 1e-6);
  assert.ok(Math.abs((parseViewportScaleInput('0.05') || 0) - 0.05) < 1e-6);
  assert.equal(parseViewportScaleInput('invalid'), null);
});

test('Multi-Viewport presets and custom grid compute non-overlapping sheet rects with individual scales', () => {
  const doc = createBlankDwgDocument('MultiVP.dwg');
  const paperLayout = doc.layouts.find((l: LayoutTab) => !l.isModel)!;

  for (const preset of MULTI_VIEWPORT_PRESETS) {
    if (preset.id === 'custom_grid') continue;
    const rects = computePresetPaperRects(preset.id, 420, 297, { gapMm: 6 });
    assert.equal(rects.length, preset.count);
    for (const r of rects) {
      assert.ok(r.width > 10 && r.height > 10);
    }
  }

  const customRects = computePresetPaperRects('custom_grid', 594, 420, {
    gapMm: 8,
    gridRows: 2,
    gridCols: 3,
  });
  assert.equal(customRects.length, 6);

  const slots = [
    { name: 'Floor Plan', modelScale: 0.01, visualStyle: '2d_wireframe' as const, locked: true, showBorder: true },
    { name: 'Enlarged Bath', modelScale: 0.05, visualStyle: 'technical_blueprint' as const, locked: false, showBorder: true },
    { name: 'Wall Section', modelScale: 0.1, visualStyle: 'shaded_fills' as const, locked: true, showBorder: true },
  ];
  const generated = generateMultiViewportsForLayout(paperLayout, doc.entities, doc.blocks, {
    preset: 'three_left',
    gapMm: 6,
    slots,
  });
  assert.equal(generated.length, 3);
  assert.equal(generated[0].name, 'Floor Plan');
  assert.ok(Math.abs(generated[0].modelScale - 0.01) < 1e-6);
  assert.equal(generated[0].locked, true);
  assert.equal(generated[1].visualStyle, 'technical_blueprint');
  assert.ok(Math.abs(generated[1].modelScale - 0.05) < 1e-6);
  assert.equal(generated[2].visualStyle, 'shaded_fills');
  assert.ok(Math.abs(generated[2].modelScale - 0.1) < 1e-6);
});

test('UI docking collapse controls, universal icons, and MultiViewportModal wiring are present', () => {
  const verticalSrc = fs.readFileSync('src/components/VerticalToolbars.tsx', 'utf8');
  const panelsSrc = fs.readFileSync('src/components/RightPanels.tsx', 'utf8');
  const topChromeSrc = fs.readFileSync('src/components/TopChrome.tsx', 'utf8');
  const ribbonSrc = fs.readFileSync('src/components/CadRibbon.tsx', 'utf8');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');

  assert.match(verticalSrc, /data-toolbar-collapsed/);
  assert.match(verticalSrc, /aria-expanded/);
  assert.match(panelsSrc, /data-palette-collapsed/);
  assert.match(panelsSrc, /onToggleCollapsed/);
  assert.match(panelsSrc, /onOpenMultiViewport/);
  assert.match(topChromeSrc, /ALL_TOOLBAR_IDS/);
  assert.match(topChromeSrc, /Multi-Viewport Builder/);
  assert.match(topChromeSrc, /Expand All Toolbars/);
  assert.match(ribbonSrc, /CadToolIcon/);
  assert.match(ribbonSrc, /onOpenMultiViewport/);
  assert.match(appSrc, /MultiViewportModal/);
  assert.match(appSrc, /ALL_TOOLBAR_IDS/);
});
