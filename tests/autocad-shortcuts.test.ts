import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
  DEFAULT_SHORTCUTS,
  VIEWER_SHORTCUTS,
  detectShortcutConflicts,
  matchAliasToShortcut,
  matchKeyboardEventToShortcut,
  mergeWithDefaultShortcuts,
  type CustomShortcutEntry,
} from '../src/engine/macroShortcuts';

test('DEFAULT_SHORTCUTS covers all 9 AutoCAD categories with zero default conflicts', () => {
  const categories = new Set(DEFAULT_SHORTCUTS.map((e) => e.category));
  for (const required of [
    'panels',
    'draw',
    'modify',
    'annotate',
    'measure',
    'view',
    '3d',
    'aids',
    'file',
  ] as const) {
    assert.equal(categories.has(required), true, `Missing category: ${required}`);
  }

  const conflicts = detectShortcutConflicts(DEFAULT_SHORTCUTS);
  assert.equal(
    conflicts.size,
    0,
    `Expected zero default conflicts, found: ${JSON.stringify(Array.from(conflicts.entries()))}`
  );
  assert.ok(DEFAULT_SHORTCUTS.length >= 90, `Expected >=90 shortcuts, got ${DEFAULT_SHORTCUTS.length}`);
});

test('all right-side panels and Auto-Hide have AutoCAD palette shortcuts', () => {
  const byCmd = new Map(DEFAULT_SHORTCUTS.map((e) => [e.command, e.shortcut]));
  assert.equal(byCmd.get('PANEL_PROPERTIES'), 'Ctrl+1');
  assert.equal(byCmd.get('PANEL_BLOCKS'), 'Ctrl+2');
  assert.equal(byCmd.get('PANEL_ACTIONS'), 'Ctrl+3');
  assert.equal(byCmd.get('PANEL_DRAWINGS'), 'Ctrl+4');
  assert.equal(byCmd.get('PANEL_PLATFORM'), 'Ctrl+5');
  assert.equal(byCmd.get('PANEL_COMMAND'), 'Ctrl+6');
  assert.equal(byCmd.get('PANEL_LAYERS'), 'Ctrl+7');
  assert.equal(byCmd.get('COMMANDLINE'), 'Ctrl+9');
  assert.equal(byCmd.get('TOGGLE_AUTOHIDE'), 'Ctrl+Shift+H');
  assert.equal(byCmd.get('SHORTCUTS'), 'Ctrl+/');
});

test('mergeWithDefaultShortcuts preserves user customizations and appends new defaults', () => {
  const legacySaved: CustomShortcutEntry[] = [
    { actionId: 'line', label: 'Draw Line', command: 'LINE', shortcut: 'Q' },
  ];
  const merged = mergeWithDefaultShortcuts(legacySaved);
  const line = merged.find((e) => e.actionId === 'line');
  assert.equal(line?.shortcut, 'Q');
  assert.equal(line?.category, 'draw');
  assert.ok(merged.some((e) => e.actionId === 'panel_layers' && e.shortcut === 'Ctrl+7'));
  assert.ok(merged.some((e) => e.actionId === 'trim' && e.shortcut === 'TR'));
});

test('matchKeyboardEventToShortcut handles Ctrl panel combos, F-keys in inputs, and alias resolution', () => {
  const panelHit = matchKeyboardEventToShortcut(
    { key: '1', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false },
    DEFAULT_SHORTCUTS,
    true
  );
  assert.equal(panelHit?.command, 'PANEL_PROPERTIES');

  const autoHideHit = matchKeyboardEventToShortcut(
    { key: 'h', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true },
    DEFAULT_SHORTCUTS,
    true
  );
  assert.equal(autoHideHit?.command, 'TOGGLE_AUTOHIDE');

  const f8Hit = matchKeyboardEventToShortcut(
    { key: 'F8', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false },
    DEFAULT_SHORTCUTS,
    true
  );
  assert.equal(f8Hit?.command, 'ORTHO');

  const blockedInInput = matchKeyboardEventToShortcut(
    { key: 'l', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false },
    DEFAULT_SHORTCUTS,
    true
  );
  assert.equal(blockedInInput, null);

  assert.equal(matchAliasToShortcut('PL', DEFAULT_SHORTCUTS)?.command, 'PLINE');
  assert.equal(matchAliasToShortcut('TR', DEFAULT_SHORTCUTS)?.command, 'TRIM');
  assert.equal(matchAliasToShortcut('LA', DEFAULT_SHORTCUTS)?.command, 'LAYER');
  assert.equal(matchAliasToShortcut('PR', DEFAULT_SHORTCUTS)?.command, 'PROPERTIES');
  assert.equal(matchAliasToShortcut('ZE', DEFAULT_SHORTCUTS)?.command, 'ZOOM_EXTENTS');
});

test('Viewer shortcuts cover all panels and tools without lucide-react', () => {
  const labels = VIEWER_SHORTCUTS.map((s) => s.label);
  assert.ok(labels.includes('Layers Panel'));
  assert.ok(labels.includes('Properties Panel'));
  assert.ok(labels.includes('Measurements Panel'));
  assert.ok(labels.includes('Toggle Auto-Hide ON/OFF'));
  assert.ok(labels.includes('Distance Measurement'));
  assert.ok(labels.includes('Area & Perimeter'));

  const modalSrc = readFileSync(
    resolve(process.cwd(), 'src/components/studio/StudioShortcutsModal.tsx'),
    'utf8'
  );
  const viewerSrc = readFileSync(
    resolve(process.cwd(), 'src/viewer/ui/CadMasterViewer.tsx'),
    'utf8'
  );
  assert.equal(modalSrc.includes('lucide-react'), false);
  assert.equal(viewerSrc.includes('lucide-react'), false);
  assert.equal(viewerSrc.includes('VIEWER_SHORTCUTS'), true);
});
