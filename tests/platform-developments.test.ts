import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SHORTCUTS,
  detectShortcutConflicts,
  formatKeyboardEventCombo,
  getShortcutForCommand,
  matchKeyboardEventToShortcut,
} from '../src/engine/macroShortcuts';
import {
  addRecoverySnapshotToList,
  clampRecoverySettings,
} from '../src/engine/recoveryManager';
import { DEFAULT_UI_PREFERENCES } from '../src/engine/uiPreferences';
import {
  exportToDxf,
  importFromDxf,
  type DxfAcadVersion,
} from '../src/engine/dxf';
import { createBuildingPlanDocument } from '../src/engine/templates';

test('macroShortcuts matches single keys outside inputs and Ctrl/Cmd chords globally', () => {
  const lineKey = { key: 'l', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false };
  assert.equal(matchKeyboardEventToShortcut(lineKey, DEFAULT_SHORTCUTS, false)?.command, 'LINE');
  assert.equal(matchKeyboardEventToShortcut(lineKey, DEFAULT_SHORTCUTS, true), null);

  const saveWin = { key: 's', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false };
  const saveMac = { key: 's', ctrlKey: false, metaKey: true, altKey: false, shiftKey: false };
  assert.equal(matchKeyboardEventToShortcut(saveWin, DEFAULT_SHORTCUTS, true)?.command, 'SAVE');
  assert.equal(matchKeyboardEventToShortcut(saveMac, DEFAULT_SHORTCUTS, true)?.command, 'SAVE');

  assert.equal(
    formatKeyboardEventCombo({ key: ' ', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true }),
    'Ctrl+Shift+SPACE'
  );
  assert.equal(getShortcutForCommand('PALETTE', DEFAULT_SHORTCUTS), 'Ctrl+K');
  assert.equal(getShortcutForCommand('NONEXISTENT', DEFAULT_SHORTCUTS), null);
});

test('recoveryManager clamps settings and prunes snapshots keeping newest first', () => {
  assert.deepEqual(clampRecoverySettings({ intervalMinutes: 0, maxSnapshots: 1 }), {
    enabled: true,
    intervalMinutes: 1,
    maxSnapshots: 2,
  });
  assert.deepEqual(clampRecoverySettings({ intervalMinutes: 999, maxSnapshots: 99 }), {
    enabled: true,
    intervalMinutes: 60,
    maxSnapshots: 25,
  });

  const plan = createBuildingPlanDocument();
  let list = addRecoverySnapshotToList([], plan, 'autosave', 3);
  list = addRecoverySnapshotToList(list, { ...plan, metadata: { ...plan.metadata, filename: 'B.dwg' } }, 'manual', 3);
  list = addRecoverySnapshotToList(list, { ...plan, metadata: { ...plan.metadata, filename: 'C.dwg' } }, 'autosave', 3);
  list = addRecoverySnapshotToList(list, { ...plan, metadata: { ...plan.metadata, filename: 'D.dwg' } }, 'crash_guard', 3);

  assert.equal(list.length, 3);
  assert.equal(list[0].filename, 'D.dwg');
  assert.equal(list[0].reason, 'crash_guard');
  assert.equal(list[2].filename, 'B.dwg');
});

test('uiPreferences defines sensible accessibility defaults', () => {
  assert.equal(DEFAULT_UI_PREFERENCES.density, 'comfortable');
  assert.equal(DEFAULT_UI_PREFERENCES.fontScale, 1);
  assert.equal(DEFAULT_UI_PREFERENCES.reducedMotion, false);
});

test('DXF round-trip preserves layers and entities across AC1015 to AC1032 versions', () => {
  const source = createBuildingPlanDocument();
  const versions: DxfAcadVersion[] = ['AC1032', 'AC1027', 'AC1024', 'AC1021', 'AC1018', 'AC1015'];

  for (const version of versions) {
    const exported = exportToDxf(source, { acadVer: version });
    assert.ok(exported.dxfText && exported.dxfText.includes(version), `Missing header ${version}`);
    const imported = importFromDxf(exported.dxfText, `RoundTrip_${version}.dxf`);
    assert.ok(imported.document, `Expected document back for ${version}`);
    assert.ok(
      imported.document.entities.length >= Math.floor(source.entities.length * 0.8),
      `Entity loss too high for ${version}: ${imported.document.entities.length}/${source.entities.length}`
    );
    assert.ok(
      imported.document.layers.length >= Math.min(source.layers.length, 2),
      `Layers missing for ${version}`
    );
  }
});

test('power-user shortcuts are registered without conflicts', () => {
  const conflicts = detectShortcutConflicts(DEFAULT_SHORTCUTS);
  assert.equal(conflicts.size, 0, `Unexpected shortcut conflicts: ${JSON.stringify([...conflicts.entries()])}`);

  const expected = [
    ['CYCLE_SEL_FILTER', 'Alt+F'],
    ['INVERT_SELECTION', 'Ctrl+Shift+I'],
    ['LAYISO', 'Alt+I'],
    ['LAYUNISO', 'Alt+U'],
    ['DRAWING_DIFF', 'Alt+D'],
  ] as const;

  for (const [cmd, combo] of expected) {
    assert.equal(getShortcutForCommand(cmd, DEFAULT_SHORTCUTS), combo);
  }
});

test('PWA manifest and icons exist and are consistent', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const manifestPath = path.join(publicDir, 'manifest.json');

  assert.ok(fs.existsSync(manifestPath), 'public/manifest.json must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    name?: string;
    display?: string;
    start_url?: string;
    icons?: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };

  assert.ok(manifest.name && manifest.name.length > 0);
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  for (const icon of manifest.icons) {
    const cleanRel = icon.src.replace(/^\.\//, '').replace(/^\//, '');
    assert.ok(
      fs.existsSync(path.join(publicDir, cleanRel)),
      `Manifest icon missing: public/${cleanRel}`
    );
  }
});
