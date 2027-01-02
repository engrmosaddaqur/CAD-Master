import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DRAW_TOOLS,
  DIMENSION_TOOLS,
  MODIFY_TOOLS,
  ESSENTIAL_TOOLBAR_TOOL_IDS,
  computeCollapsedRibbonPanelIds,
  computeRibbonOverflowLayout,
  getDefaultPanelDockConfig,
  getDefaultSingleToolbarConfig,
  getDefaultToolbarConfig,
  getOrderedToolbarTools,
  getVisibleToolsForToolbar,
  loadPanelDockConfig,
  loadToolbarConfig,
  savePanelDockConfig,
  saveToolbarConfig,
} from '../src/engine/toolbarConfig';
import {
  computeDimensionMeasurement,
  formatDimensionText,
  resolveEffectiveDimStyle,
} from '../src/engine/math';
import { resolveCommandInput } from '../src/engine/commands';
import { DEFAULT_SETTINGS } from '../src/engine/templates';
import type { DimensionEntity, DimensionStyle } from '../src/engine/types';

const BASE_DIM_STYLE: DimensionStyle = {
  id: 'standard',
  name: 'Standard',
  textHeight: 12,
  arrowSize: 10,
  extLineOffset: 5,
  extLineExtend: 6,
  dimLineGap: 4,
  precision: 2,
  decimalSeparator: '.',
  unitFormat: 'Decimal',
  unitSuffix: '',
  scaleFactor: 1,
  color: '#22d3ee',
  textPlacement: 'centered',
};

function makeLinearDim(overrides: Partial<DimensionEntity> = {}): DimensionEntity {
  return {
    id: 'dim-test-1',
    type: 'dimension',
    subtype: 'linear',
    layerId: '0',
    color: 'BYLAYER',
    lineweight: 0.25,
    linetype: 'Continuous',
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 40 },
    textPos: { x: 50, y: 60 },
    styleId: 'standard',
    ...overrides,
  };
}

test('Toolbar default configuration exposes all Draw, Modify, and Dimension tools as undocked horizontal strips', () => {
  const defaults = getDefaultToolbarConfig();
  assert.equal(defaults.draw.dock, 'floating');
  assert.equal(defaults.modify.dock, 'floating');
  assert.equal(defaults.dimension.dock, 'floating');
  assert.equal(defaults.draw.floatOrientation, 'horizontal');
  assert.equal(defaults.modify.floatOrientation, 'horizontal');
  assert.equal(defaults.dimension.floatOrientation, 'horizontal');
  assert.equal(defaults.draw.visible, true);
  assert.equal(defaults.draw.columns, 1);

  const visibleDraw = getVisibleToolsForToolbar(defaults.draw, DRAW_TOOLS);
  const visibleMod = getVisibleToolsForToolbar(defaults.modify, MODIFY_TOOLS);
  const visibleDim = getVisibleToolsForToolbar(defaults.dimension, DIMENSION_TOOLS);

  assert.equal(visibleDraw.length, DRAW_TOOLS.length);
  assert.equal(visibleMod.length, MODIFY_TOOLS.length);
  assert.equal(visibleDim.length, DIMENSION_TOOLS.length);
  assert.ok(ESSENTIAL_TOOLBAR_TOOL_IDS.draw.includes('LINE'));
  assert.ok(ESSENTIAL_TOOLBAR_TOOL_IDS.dimension.includes('DIMLINEAR'));
});

test('Toolbar customization supports tool reordering, hiding, and missing-tool fallback', () => {
  const cfg = getDefaultSingleToolbarConfig('dimension');
  cfg.toolOrder = ['DIMSTYLE', 'DIMRADIUS', 'DIMLINEAR'];
  cfg.hiddenToolIds = ['DIMARC', 'LEADER'];

  const ordered = getOrderedToolbarTools(cfg, DIMENSION_TOOLS);
  assert.equal(ordered[0].id, 'DIMSTYLE');
  assert.equal(ordered[1].id, 'DIMRADIUS');
  assert.equal(ordered[2].id, 'DIMLINEAR');
  // Unlisted master tools are appended in master order
  assert.equal(ordered.length, DIMENSION_TOOLS.length);

  const visible = getVisibleToolsForToolbar(cfg, DIMENSION_TOOLS);
  assert.equal(visible.length, DIMENSION_TOOLS.length - 2);
  assert.equal(visible.some((t) => t.id === 'DIMARC'), false);
  assert.equal(visible.some((t) => t.id === 'LEADER'), false);
});

test('Toolbar configuration persists to localStorage and sanitizes corrupted values', () => {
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
    const cfg = getDefaultToolbarConfig();
    cfg.draw.dock = 'top';
    cfg.draw.columns = 2;
    cfg.draw.iconSize = 'large';
    cfg.draw.showLabels = true;
    cfg.modify.visible = false;
    cfg.dimension.hiddenToolIds = ['MLEADER'];

    const res = saveToolbarConfig(cfg);
    assert.equal(res.ok, true);

    const loaded = loadToolbarConfig();
    assert.equal(loaded.draw.dock, 'top');
    assert.equal(loaded.draw.columns, 2);
    assert.equal(loaded.draw.iconSize, 'large');
    assert.equal(loaded.draw.showLabels, true);
    assert.equal(loaded.modify.visible, false);
    assert.deepEqual(loaded.dimension.hiddenToolIds, ['MLEADER']);
    assert.equal(loaded.draw.toolOrder.length, DRAW_TOOLS.length);

    // Corrupted JSON falls back cleanly to floating horizontal defaults
    store.set('cadmaster_toolbar_config_v1', '{not-valid-json');
    const fallback = loadToolbarConfig();
    assert.equal(fallback.draw.dock, 'floating');
    assert.equal(fallback.draw.floatOrientation, 'horizontal');
    assert.equal(fallback.modify.visible, true);

    // Legacy v1 cached configs without layoutVersion: 2 migrate cleanly to floating horizontal strips
    store.set(
      'cadmaster_toolbar_config_v1',
      JSON.stringify({ draw: { id: 'draw', dock: 'left', visible: true } })
    );
    const migrated = loadToolbarConfig();
    assert.equal(migrated.draw.dock, 'floating');
    assert.equal(migrated.draw.floatOrientation, 'horizontal');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('Linear Dimension linearAxis forces horizontal or vertical measurement regardless of textPos', () => {
  const autoDim = makeLinearDim({ p1: { x: 0, y: 0 }, p2: { x: 125, y: 40 }, textPos: { x: 62.5, y: 80 } });
  assert.equal(computeDimensionMeasurement(autoDim), 125);

  const forcedVert = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 125, y: 40 },
    textPos: { x: 62.5, y: 80 },
    linearAxis: 'vertical',
  });
  assert.equal(computeDimensionMeasurement(forcedVert), 40);

  const forcedHoriz = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 125, y: 40 },
    textPos: { x: 200, y: 20 },
    linearAxis: 'horizontal',
  });
  assert.equal(computeDimensionMeasurement(forcedHoriz), 125);
});

test('resolveEffectiveDimStyle inherits style defaults and applies per-entity overrides', () => {
  const baseDim = makeLinearDim();
  const inherited = resolveEffectiveDimStyle(baseDim, BASE_DIM_STYLE);
  assert.equal(inherited.textHeight, 12);
  assert.equal(inherited.arrowSize, 10);
  assert.equal(inherited.arrowStyle, 'closed');
  assert.equal(inherited.textPlacement, 'centered');
  assert.equal(inherited.textRotation, 'aligned');
  assert.equal(inherited.dimLineColor, '#22d3ee');

  const customized = resolveEffectiveDimStyle(
    makeLinearDim({
      color: '#f59e0b',
      textHeight: 24,
      arrowSize: 18,
      arrowStyle: 'tick',
      dimLineColor: '#ef4444',
      extLineColor: '#10b981',
      textColor: '#ffffff',
      textPlacement: 'above',
      textRotation: 'custom',
      textRotationDeg: 35,
      textOffset: 8,
      textBackgroundMask: true,
      suppressDimLine1: true,
      suppressExtLine2: true,
      flipArrows: true,
      toleranceMode: 'deviation',
      toleranceUpper: 0.15,
      toleranceLower: 0.05,
    }),
    BASE_DIM_STYLE
  );

  assert.equal(customized.textHeight, 24);
  assert.equal(customized.arrowSize, 18);
  assert.equal(customized.arrowStyle, 'tick');
  assert.equal(customized.dimLineColor, '#ef4444');
  assert.equal(customized.extLineColor, '#10b981');
  assert.equal(customized.textColor, '#ffffff');
  assert.equal(customized.textPlacement, 'above');
  assert.equal(customized.textRotation, 'custom');
  assert.equal(customized.textRotationDeg, 35);
  assert.equal(customized.textOffset, 8);
  assert.equal(customized.textBackgroundMask, true);
  assert.equal(customized.suppressDimLine1, true);
  assert.equal(customized.suppressExtLine2, true);
  assert.equal(customized.flipArrows, true);
  assert.equal(customized.toleranceMode, 'deviation');
  assert.equal(customized.toleranceUpper, 0.15);
  assert.equal(customized.toleranceLower, 0.05);
});

test('formatDimensionText handles <> token, prefix/suffix, scaleFactor, precision, and tolerances', () => {
  // Prefix, suffix, scaleFactor, precision & comma decimal separator
  const scaled = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 50, y: 0 },
    textPos: { x: 25, y: 20 },
    scaleFactor: 2,
    precision: 1,
    decimalSeparator: ',',
    textPrefix: 'W=',
    textSuffix: ' TYP',
  });
  assert.equal(formatDimensionText(scaled, BASE_DIM_STYLE, 'mm'), 'W=100,0 TYP');

  // <> token substitution inside overrideText
  const tokenDim = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 250, y: 0 },
    textPos: { x: 125, y: 30 },
    precision: 0,
    overrideText: 'CLR <> MIN',
  });
  assert.equal(formatDimensionText(tokenDim, BASE_DIM_STYLE, 'mm'), 'CLR 250 MIN');

  // Symmetrical, deviation, and limits tolerances
  const sym = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 80, y: 0 },
    textPos: { x: 40, y: 20 },
    precision: 2,
    toleranceMode: 'symmetrical',
    toleranceUpper: 0.25,
  });
  assert.equal(formatDimensionText(sym, BASE_DIM_STYLE, 'mm'), '80.00 ±0.25');

  const dev = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 80, y: 0 },
    textPos: { x: 40, y: 20 },
    precision: 2,
    toleranceMode: 'deviation',
    toleranceUpper: 0.2,
    toleranceLower: 0.1,
  });
  assert.equal(formatDimensionText(dev, BASE_DIM_STYLE, 'mm'), '80.00 +0.20/-0.10');

  const lim = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 80, y: 0 },
    textPos: { x: 40, y: 20 },
    precision: 2,
    toleranceMode: 'limits',
    toleranceUpper: 0.5,
    toleranceLower: 0.25,
  });
  assert.equal(formatDimensionText(lim, BASE_DIM_STYLE, 'mm'), '79.75–80.50');

  // Dual / alternate units override
  const dual = makeLinearDim({
    p1: { x: 0, y: 0 },
    p2: { x: 25.4, y: 0 },
    textPos: { x: 12.7, y: 20 },
    precision: 1,
    alternateUnits: true,
    alternateMultiplier: 0.0393700787,
    alternatePrecision: 2,
    alternateSuffix: '"',
  });
  assert.equal(formatDimensionText(dual, BASE_DIM_STYLE, 'mm'), '25.4 [1.00"]');
});

test('OPTIONS / OP command resolves cleanly and DEFAULT_SETTINGS includes AutoCAD selection & display defaults', () => {
  assert.equal(resolveCommandInput('OP')?.id, 'OPTIONS');
  assert.equal(resolveCommandInput('OPTIONS')?.id, 'OPTIONS');
  assert.equal(resolveCommandInput('PREFERENCES')?.id, 'OPTIONS');
  assert.equal(DEFAULT_SETTINGS.pickboxSize, 12);
  assert.equal(DEFAULT_SETTINGS.gripSize, 10);
  assert.equal(DEFAULT_SETTINGS.showGrips, true);
  assert.equal(DEFAULT_SETTINGS.applySolidFill, true);
});

test('Toolbars and Docking Palettes support all dock sides including bottom, left, right, and floating persistence', () => {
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
    const cfg = getDefaultToolbarConfig();
    cfg.draw.dock = 'bottom';
    cfg.modify.dock = 'floating';
    cfg.modify.floatX = 120;
    cfg.modify.floatY = 85;
    cfg.modify.floatOrientation = 'horizontal';
    cfg.dimension.dock = 'top';

    assert.equal(saveToolbarConfig(cfg).ok, true);
    const loadedTb = loadToolbarConfig();
    assert.equal(loadedTb.draw.dock, 'bottom');
    assert.equal(loadedTb.modify.dock, 'floating');
    assert.equal(loadedTb.modify.floatX, 120);
    assert.equal(loadedTb.modify.floatY, 85);
    assert.equal(loadedTb.modify.floatOrientation, 'horizontal');
    assert.equal(loadedTb.dimension.dock, 'top');

    const panelDef = getDefaultPanelDockConfig();
    assert.equal(panelDef.dock, 'right');
    assert.equal(panelDef.activeTab, 'layers');

    assert.equal(
      savePanelDockConfig({
        ...panelDef,
        dock: 'left',
        activeTab: 'properties',
        width: 312,
      }).ok,
      true
    );
    const loadedLeft = loadPanelDockConfig();
    assert.equal(loadedLeft.dock, 'left');
    assert.equal(loadedLeft.activeTab, 'properties');
    assert.equal(loadedLeft.width, 312);

    assert.equal(
      savePanelDockConfig({
        ...loadedLeft,
        dock: 'floating',
        floatX: 64,
        floatY: 44,
        floatHeight: 520,
      }).ok,
      true
    );
    const loadedFloat = loadPanelDockConfig();
    assert.equal(loadedFloat.dock, 'floating');
    assert.equal(loadedFloat.floatX, 64);
    assert.equal(loadedFloat.floatY, 44);
    assert.equal(loadedFloat.floatHeight, 520);

    // Corrupted panel dock JSON falls back safely
    store.set('cadmaster_panel_dock_v1', 'invalid-json');
    const fallbackPanel = loadPanelDockConfig();
    assert.equal(fallbackPanel.dock, 'right');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('Right vertical rotated strip is removed, Ribbon fits horizontally on one row with progressive collapse, and RightPanels exposes dock controls', () => {
  const appSource = fs.readFileSync('src/App.tsx', 'utf8');
  assert.equal(appSource.includes('aria-label="Docking Palette Tabs"'), false);
  assert.equal(appSource.includes("writingMode: 'vertical-rl'"), false);

  const ribbonSource = fs.readFileSync('src/components/CadRibbon.tsx', 'utf8');
  assert.equal(ribbonSource.includes('h-[78px]'), false);
  assert.equal(ribbonSource.includes('flex-nowrap items-stretch h-[82px]'), true);
  assert.equal(ribbonSource.includes('computeCollapsedRibbonPanelIds'), true);
  assert.equal(ribbonSource.includes('computeRibbonOverflowLayout'), true);
  assert.equal(ribbonSource.includes('CollapsedPanelTile'), true);
  assert.equal(ribbonSource.includes('aria-label="More Ribbon Panels"'), true);
  assert.equal(ribbonSource.includes('&gt;&gt;'), true);
  assert.equal(ribbonSource.includes('overflow-hidden'), true);

  const toolbarsSource = fs.readFileSync('src/components/VerticalToolbars.tsx', 'utf8');
  assert.equal(toolbarsSource.includes('<span>{config.title}</span>'), false);
  assert.equal(toolbarsSource.includes('<span className="truncate">{title}</span>'), false);

  const homePanels = [
    { id: 'home-draw', expandedWidth: 268, collapsedWidth: 54 },
    { id: 'home-modify', expandedWidth: 224, collapsedWidth: 58 },
    { id: 'home-layers', expandedWidth: 184, collapsedWidth: 58 },
    { id: 'home-annotation', expandedWidth: 162, collapsedWidth: 66 },
    { id: 'home-block', expandedWidth: 118, collapsedWidth: 54 },
    { id: 'home-properties', expandedWidth: 148, collapsedWidth: 64 },
    { id: 'home-groups', expandedWidth: 122, collapsedWidth: 56 },
    { id: 'home-utilities', expandedWidth: 124, collapsedWidth: 58 },
    { id: 'home-clipboard', expandedWidth: 112, collapsedWidth: 62 },
  ];

  // Wide desktop expands all 9 panels with zero overflow
  assert.equal(computeCollapsedRibbonPanelIds(homePanels, 1500).size, 0);
  assert.equal(computeRibbonOverflowLayout(homePanels, 1500).overflowIds.size, 0);

  // Typical 1280px window (1270px inner width) collapses Properties, Groups, Utilities, Clipboard on the right
  const at1280 = computeCollapsedRibbonPanelIds(homePanels, 1270);
  assert.deepEqual([...at1280], ['home-clipboard', 'home-utilities', 'home-groups', 'home-properties']);

  // Narrower 900px viewport collapses Block & Annotation too so everything fits horizontally in 1 row
  const at900 = computeCollapsedRibbonPanelIds(homePanels, 900);
  assert.equal(at900.has('home-block'), true);
  assert.equal(at900.has('home-annotation'), true);
  assert.equal(at900.has('home-draw'), false);

  // Very narrow 420px viewport cannot fit all collapsed panels horizontally and places excess panels into ">>" overflow
  const at420 = computeRibbonOverflowLayout(homePanels, 420, 28);
  assert.ok(at420.overflowIds.size >= 2);
  assert.equal(at420.overflowIds.has('home-clipboard'), true);
  assert.equal(at420.overflowIds.has('home-draw'), false);

  const panelsSource = fs.readFileSync('src/components/RightPanels.tsx', 'utf8');
  assert.equal(panelsSource.includes('Dock Palette Left'), true);
  assert.equal(panelsSource.includes('Dock Palette Right'), true);
  assert.equal(panelsSource.includes('Float Palette'), true);
});


