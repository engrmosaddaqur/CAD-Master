import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_PANEL_TABS,
  DEFAULT_UI_ARCHITECTURE,
  getOrderedToolbarIds,
  loadUiArchitecture,
  reorderArray,
  reorderById,
  reorderToolbarWithinDock,
  resolveDockTarget,
  sanitizeHiddenPanelTabs,
  sanitizePanelTabOrder,
  sanitizeUiArchitecture,
  saveUiArchitecture,
  setToolbarOrderList,
  toggleHiddenPanelTab,
} from '../src/engine/uiLayoutSystem';
import {
  ALL_TOOLBAR_IDS,
  getDefaultPanelDockConfig,
  getDefaultToolbarConfig,
  loadPanelDockConfig,
  savePanelDockConfig,
} from '../src/engine/toolbarConfig';
import { resolveCommandInput } from '../src/engine/commands';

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

test('uiLayoutSystem sanitizes, persists, and protects last visible palette tab', () => {
  const restore = installMemoryLocalStorage();
  try {
    const clean = sanitizeUiArchitecture({
      lockUi: true,
      showRibbon: false,
      showStatusBar: false,
      commandLineDock: 'top',
      commandLineExpanded: true,
      commandLineHeight: 999,
      commandLineFloatWidth: 100,
      panelTabOrder: ['civil3d', 'layers', 'invalid_tab', 'layers'],
      hiddenPanelTabs: [...ALL_PANEL_TABS],
      realTimePreview: true,
      crossTabSync: false,
    });

    assert.equal(clean.lockUi, true);
    assert.equal(clean.showRibbon, false);
    assert.equal(clean.showStatusBar, false);
    assert.equal(clean.commandLineDock, 'top');
    assert.equal(clean.commandLineExpanded, true);
    assert.equal(clean.commandLineHeight, 360);
    assert.equal(clean.commandLineFloatWidth, 360);
    assert.equal(clean.panelTabOrder[0], 'civil3d');
    assert.equal(clean.panelTabOrder[1], 'layers');
    assert.equal(clean.panelTabOrder.length, ALL_PANEL_TABS.length);
    assert.equal(clean.hiddenPanelTabs.length, ALL_PANEL_TABS.length - 1);
    assert.equal(clean.crossTabSync, false);

    assert.equal(saveUiArchitecture(clean), true);
    const loaded = loadUiArchitecture();
    assert.equal(loaded.commandLineDock, 'top');
    assert.equal(loaded.lockUi, true);
    assert.equal(loaded.panelTabOrder[0], 'civil3d');

    const dedup = sanitizePanelTabOrder(['blocks', 'blocks']);
    assert.equal(new Set(dedup).size, ALL_PANEL_TABS.length);

    let hidden = sanitizeHiddenPanelTabs([]);
    for (const tab of ALL_PANEL_TABS) {
      hidden = toggleHiddenPanelTab(hidden, tab);
    }
    assert.equal(hidden.length, ALL_PANEL_TABS.length - 1);

    const toggledBack = toggleHiddenPanelTab(hidden, hidden[0]);
    assert.equal(toggledBack.length, hidden.length - 1);
    assert.equal(DEFAULT_UI_ARCHITECTURE.realTimePreview, true);
  } finally {
    restore();
  }
});

test('loadPanelDockConfig persists civil3d activeTab cleanly', () => {
  const restore = installMemoryLocalStorage();
  try {
    const def = getDefaultPanelDockConfig();
    def.activeTab = 'civil3d';
    def.dock = 'left';
    def.width = 340;
    const saved = savePanelDockConfig(def);
    assert.equal(saved.ok, true);
    const loaded = loadPanelDockConfig();
    assert.equal(loaded.activeTab, 'civil3d');
    assert.equal(loaded.dock, 'left');
    assert.equal(loaded.width, 340);
  } finally {
    restore();
  }
});

test('reorder helpers and toolbar dock ordering work cleanly without touching ALL_TOOLBAR_IDS', () => {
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

  assert.deepEqual(reorderArray(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(reorderById(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b']);

  const cfg = getDefaultToolbarConfig();
  cfg.draw.dock = 'left';
  cfg.draw.visible = true;
  cfg.modify.dock = 'left';
  cfg.modify.visible = true;
  cfg.view.dock = 'left';
  cfg.view.visible = true;

  const swapped = reorderToolbarWithinDock(cfg, 'view', 'draw', 'left');
  const leftIds = getOrderedToolbarIds(swapped, 'left', true);
  assert.equal(leftIds[0], 'view');
  assert.ok(leftIds.indexOf('draw') > leftIds.indexOf('view'));

  const explicit = setToolbarOrderList(cfg, ['inquiry', 'solid3d', 'draw']);
  assert.equal(explicit.inquiry.order, 0);
  assert.equal(explicit.solid3d.order, 1);
  assert.equal(explicit.draw.order, 2);
});

test('resolveDockTarget snaps edges for toolbar, panel, and command_line', () => {
  const rect = { left: 100, right: 1100, top: 80, bottom: 680, width: 1000, height: 600 };

  assert.equal(resolveDockTarget('toolbar', 110, 300, rect), 'left');
  assert.equal(resolveDockTarget('toolbar', 1090, 300, rect), 'right');
  assert.equal(resolveDockTarget('toolbar', 600, 95, rect), 'top');
  assert.equal(resolveDockTarget('toolbar', 600, 665, rect), 'bottom');
  assert.equal(resolveDockTarget('toolbar', 600, 380, rect), 'floating');

  assert.equal(resolveDockTarget('panel', 600, 90, rect), 'floating');
  assert.equal(resolveDockTarget('panel', 120, 380, rect), 'left');
  assert.equal(resolveDockTarget('panel', 1080, 380, rect), 'right');

  assert.equal(resolveDockTarget('command_line', 600, 90, rect), 'top');
  assert.equal(resolveDockTarget('command_line', 600, 670, rect), 'bottom');
  assert.equal(resolveDockTarget('command_line', 110, 380, rect), 'floating');
});

test('UIMANAGER and LOCKUI commands resolve cleanly and UI Manager uses UniversalWindow', () => {
  assert.equal(resolveCommandInput('UIMANAGER')?.id, 'UIMANAGER');
  assert.equal(resolveCommandInput('UIARCH')?.id, 'UIMANAGER');
  assert.equal(resolveCommandInput('LOCKUI')?.id, 'LOCKUI');
  assert.equal(resolveCommandInput('UILOCK')?.id, 'LOCKUI');

  const root = process.cwd();
  const mgrSrc = fs.readFileSync(path.join(root, 'src/components/UiLayoutManagerPanel.tsx'), 'utf8');
  assert.match(mgrSrc, /UniversalWindow/);
  assert.doesNotMatch(mgrSrc, /fixed inset-0/);
  assert.doesNotMatch(mgrSrc, /window\.(alert|open)\(/);

  const syncSrc = fs.readFileSync(path.join(root, 'src/engine/uiLayoutSystem.ts'), 'utf8');
  assert.match(syncSrc, /BroadcastChannel/);
  assert.match(syncSrc, /addEventListener\('storage'/);
});
