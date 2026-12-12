import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { COMMAND_REGISTRY, resolveCommandInput } from '../src/engine/commands.ts';

const root = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

test('COMMAND_REGISTRY has no self-duplicate aliases and every id resolves unambiguously', () => {
  const seenAliases = new Map<string, string>();
  for (const cmd of COMMAND_REGISTRY) {
    const idUpper = cmd.id.toUpperCase();
    for (const alias of cmd.aliases) {
      const aliasUpper = alias.toUpperCase();
      assert.notEqual(
        aliasUpper,
        idUpper,
        `Command ${cmd.id} should not repeat its own id as an alias`
      );
      assert.ok(
        !seenAliases.has(aliasUpper),
        `Duplicate alias ${aliasUpper} shared by ${seenAliases.get(aliasUpper)} and ${cmd.id}`
      );
      seenAliases.set(aliasUpper, cmd.id);
    }
    const resolved = resolveCommandInput(cmd.id);
    assert.equal(resolved?.id, cmd.id, `Command ${cmd.id} should resolve to itself`);
  }
});

test('UniversalWindow wraps all application dialog shells with no raw fixed inset-0 overlays remaining', () => {
  const universalSrc = readSrc('src/components/UniversalWindow.tsx');
  assert.match(universalSrc, /export const UniversalWindow/);
  assert.match(universalSrc, /export const PortalDropdown/);
  assert.match(universalSrc, /createPortal\(/);

  for (const rel of [
    'src/components/CadModals.tsx',
    'src/components/CadSystemModals.tsx',
    'src/components/LeaderEditorModal.tsx',
    'src/App.tsx',
  ]) {
    const src = readSrc(rel);
    assert.match(src, /UniversalWindow/, `${rel} should use UniversalWindow`);
    assert.doesNotMatch(
      src,
      /fixed inset-0/,
      `${rel} should not contain legacy raw fixed inset-0 dialog backdrops`
    );
  }
});

test('Status bar is aligned right-to-left with upward portal dropdowns and Quick Properties toggle', () => {
  const statusSrc = readSrc('src/components/CommandAndStatus.tsx');
  assert.match(statusSrc, /data-status-align="right-to-left"/);
  assert.match(statusSrc, /flex-row-reverse/);
  assert.match(statusSrc, /PortalDropdown/);
  assert.match(statusSrc, /placement="top-end"/);
  assert.match(statusSrc, /cadmaster_statusbar_vis_v1/);
  assert.match(statusSrc, /onToggleQuickProps/);
});

test('Ribbon uses portal split dropdowns and guards popover dismissal', () => {
  const ribbonSrc = readSrc('src/components/CadRibbon.tsx');
  assert.match(ribbonSrc, /PortalDropdown/);
  assert.match(ribbonSrc, /SplitLargeBtn/);
  assert.match(ribbonSrc, /SplitMiniBtn/);
  assert.match(ribbonSrc, /data-keep-popover="true"/);
  assert.match(ribbonSrc, /data-portal-dropdown="true"/);
});

test('SpotTextEditor and SpotObjectEditor are wired into App viewport with Escape dismissal', () => {
  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /<SpotTextEditor\b/);
  assert.match(appSrc, /<SpotObjectEditor\b/);
  assert.match(appSrc, /cadmaster_qp_enabled_v1/);
  assert.match(appSrc, /setSpotTextEdit\(null\)/);
  assert.match(appSrc, /setSystemModalState\(null\)/);
});
