import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QAT_CATALOG,
  createDefaultQatConfig,
  moveQatItem,
  toggleQatItem,
} from '../src/engine/qatConfig';
import {
  cloneDockLayout,
  createDefaultDockLayout,
  deleteCustomDockLayout,
  renameCustomDockLayout,
  upsertCustomDockLayout,
} from '../src/engine/studioDocking';
import {
  detectShortcutConflicts,
  normalizeShortcutCombo,
} from '../src/engine/macroShortcuts';

test('qatConfig toggles visibility and reorders items safely within bounds', () => {
  const def = createDefaultQatConfig();
  assert.equal(def.order.length, QAT_CATALOG.length);
  assert.equal(def.visible.new, true);
  assert.equal(def.visible.save_as, false);

  const toggled = toggleQatItem(def, 'save_as');
  assert.equal(toggled.visible.save_as, true);
  assert.equal(def.visible.save_as, false); // immutable

  const movedLeftAtStart = moveQatItem(def, def.order[0], -1);
  assert.deepEqual(movedLeftAtStart.order, def.order);

  const second = def.order[1];
  const movedUp = moveQatItem(def, second, -1);
  assert.equal(movedUp.order[0], second);
  assert.equal(movedUp.order[1], def.order[0]);
});

test('custom dock layouts support save, overwrite, rename, delete, and deep clone isolation', () => {
  const base = createDefaultDockLayout('default');
  let list = upsertCustomDockLayout([], 'Dual Monitor Civil', base);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Dual Monitor Civil');

  // Mutating original layout must not affect saved snapshot
  base.leftRailWidth = 410;
  assert.notEqual(list[0].layout.leftRailWidth, 410);

  // Overwriting by case-insensitive name updates in place
  list = upsertCustomDockLayout(list, 'dual monitor civil', base);
  assert.equal(list.length, 1);
  assert.equal(list[0].layout.leftRailWidth, 410);

  const id = list[0].id;
  list = renameCustomDockLayout(list, id, 'Field Review');
  assert.equal(list[0].name, 'Field Review');

  const cloned = cloneDockLayout(list[0].layout);
  cloned.items.panel_layers.visible = !cloned.items.panel_layers.visible;
  assert.notEqual(cloned.items.panel_layers.visible, list[0].layout.items.panel_layers.visible);

  list = deleteCustomDockLayout(list, id);
  assert.equal(list.length, 0);
});

test('macroShortcuts normalizes chords and detects duplicate keybinding conflicts', () => {
  assert.equal(normalizeShortcutCombo('ctrl + shift + s'), 'Ctrl+Shift+S');
  assert.equal(normalizeShortcutCombo('  cmd+k '), 'Cmd+K');
  assert.equal(normalizeShortcutCombo('pl'), 'PL');
  assert.equal(normalizeShortcutCombo('   '), '');

  const conflicts = detectShortcutConflicts([
    { actionId: 'a', label: 'Save', command: 'SAVE', shortcut: 'ctrl+s' },
    { actionId: 'b', label: 'Quick Save', command: 'QSAVE', shortcut: 'Ctrl+S' },
    { actionId: 'c', label: 'Line', command: 'LINE', shortcut: 'L' },
  ]);
  assert.equal(conflicts.size, 2);
  assert.deepEqual(conflicts.get('a'), ['Quick Save']);
  assert.deepEqual(conflicts.get('b'), ['Save']);
  assert.equal(conflicts.get('c'), undefined);
});
