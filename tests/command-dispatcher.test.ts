import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMAND_DISPATCHER_CONFIG,
  advancePromptFsm,
  createPromptFsm,
  dispatchCommandRequest,
  getActivePromptText,
  resolveDispatcherAlias,
  validateDispatcherConfig,
} from '../src/engine/commandDispatcher';

test('validateDispatcherConfig passes with zero alias or shortcut collisions', () => {
  const report = validateDispatcherConfig(COMMAND_DISPATCHER_CONFIG);
  assert.equal(report.valid, true, `Expected valid config, got: ${report.errors.join('; ')}`);
  assert.equal(report.errors.length, 0);
  assert.ok(report.aliasCount >= 24);
  assert.ok(report.shortcutCount >= 18);
});

test('validateDispatcherConfig catches alias collision, shortcut collision, and orphan commandId', () => {
  const broken = {
    ...COMMAND_DISPATCHER_CONFIG,
    aliases: {
      ...COMMAND_DISPATCHER_CONFIG.aliases,
      l: 'CIRCLE_MISSING',
    },
    shortcuts: [
      ...COMMAND_DISPATCHER_CONFIG.shortcuts,
      { keys: 'ctrl+shift+p', commandId: 'TOOLSPACE_TOGGLE', context: 'all' as const, description: 'dup' },
    ],
  };
  const report = validateDispatcherConfig(broken);
  assert.equal(report.valid, false);
  assert.ok(report.errors.some((e) => e.includes('Duplicate alias')));
  assert.ok(report.errors.some((e) => e.includes('unknown commandId')));
  assert.ok(report.errors.some((e) => e.includes('Shortcut collision')));
});

test('case-insensitive alias lookup resolves all Drafting and Civil 3D aliases', () => {
  const cases: Array<[string, string]> = [
    ['l', 'LINE_CREATE'],
    ['PL', 'PLINE_CREATE'],
    ['m', 'MOVE_OBJ'],
    ['co', 'COPY_OBJ'],
    ['CP', 'COPY_OBJ'],
    ['ro', 'ROTATE_OBJ'],
    ['tr', 'TRIM_OBJ'],
    ['ex', 'EXTEND_OBJ'],
    ['o', 'OFFSET_OBJ'],
    ['la', 'LAYER_PROPS'],
    ['ts', 'TOOLSPACE_TOGGLE'],
    ['pr', 'PALETTE_TOGGLE'],
    ['ch', 'PALETTE_TOGGLE'],
    ['aln', 'ALIGN_FROM_LAYOUT'],
    ['CREATEALIGN', 'ALIGN_FROM_LAYOUT'],
    ['alnpl', 'ALIGN_FROM_POLYLINE'],
    ['prof', 'PROF_SURFACE_CREATE'],
    ['CREATEPROF', 'PROF_SURFACE_CREATE'],
    ['pview', 'PROF_VIEW_CREATE'],
    ['cant', 'CANT_DESIGN_CALC'],
    ['SUPERELEV', 'CANT_DESIGN_CALC'],
    ['corr', 'CORRIDOR_CREATE'],
    ['sl', 'SAMPLE_LINES_CREATE'],
    ['qvol', 'VOLUME_DASHBOARD'],
    ['railgauge 1676', 'RAIL_GAUGE_SET'],
  ];

  for (const [input, expectedId] of cases) {
    const res = resolveDispatcherAlias(input);
    assert.ok(res, `Expected "${input}" to resolve`);
    assert.equal(res.commandId, expectedId, `"${input}" should map to ${expectedId}`);
  }
  const withArg = resolveDispatcherAlias('railgauge 1435');
  assert.deepEqual(withArg?.args, ['1435']);
});

test('workspace guard prompts to switch from drafting to civil3d_rail_highway for CANT', () => {
  const inDrafting = dispatchCommandRequest('CANT', {
    activeWorkspace: 'drafting',
    selectedCount: 0,
  });
  assert.equal(inDrafting.status, 'needs_workspace_switch');
  if (inDrafting.status === 'needs_workspace_switch') {
    assert.equal(inDrafting.targetWorkspace, 'civil3d_rail_highway');
    assert.match(inDrafting.prompt, /Civil 3D/i);
    assert.match(inDrafting.prompt, /\[Y\/N\]/);
  }

  const inCivil = dispatchCommandRequest('CANT', {
    activeWorkspace: 'civil3d_rail_highway',
    selectedCount: 0,
  });
  assert.equal(inCivil.status, 'ready');
  if (inCivil.status === 'ready') {
    assert.equal(inCivil.commandId, 'CANT_DESIGN_CALC');
    assert.ok(inCivil.marksOutOfDate.includes('cant'));
  }
});

test('selection guard blocks ALNPL and MOVE when nothing is selected', () => {
  const alnpl = dispatchCommandRequest('ALNPL', {
    activeWorkspace: 'civil3d_rail_highway',
    selectedCount: 0,
  });
  assert.equal(alnpl.status, 'needs_selection');

  const move = dispatchCommandRequest('M', {
    activeWorkspace: 'drafting',
    selectedCount: 0,
  });
  assert.equal(move.status, 'needs_selection');
});

test('marksOutOfDate dependency flags match Civil 3D rebuild contract', () => {
  const aln = dispatchCommandRequest('ALN', {
    activeWorkspace: 'civil3d_rail_highway',
    selectedCount: 0,
  });
  assert.equal(aln.status, 'ready');
  if (aln.status === 'ready') {
    assert.ok(aln.marksOutOfDate.includes('profiles'));
    assert.ok(aln.marksOutOfDate.includes('cant'));
    assert.ok(aln.marksOutOfDate.includes('corridors'));
  }

  const prof = dispatchCommandRequest('PROF', {
    activeWorkspace: 'civil3d_rail_highway',
    selectedCount: 0,
  });
  assert.equal(prof.status, 'ready');
  if (prof.status === 'ready') {
    assert.ok(prof.marksOutOfDate.includes('corridors'));
    assert.ok(prof.marksOutOfDate.includes('volumes'));
  }
});

test('multi-step Prompt FSM advances ALN and OFFSET cleanly and handles ESC', () => {
  let alnFsm = createPromptFsm('ALIGN_FROM_LAYOUT');
  assert.ok(alnFsm);
  assert.match(getActivePromptText(alnFsm) || '', /alignment name/i);

  // Default name
  alnFsm = advancePromptFsm(alnFsm, '');
  assert.equal(alnFsm.values.name, 'Mainline CL');

  // Invalid mode keeps stepIndex and records error
  const bad = advancePromptFsm(alnFsm, 'canal');
  assert.ok(bad.lastError);
  assert.equal(bad.stepIndex, alnFsm.stepIndex);

  alnFsm = advancePromptFsm(alnFsm, 'highway');
  assert.equal(alnFsm.values.mode, 'HIGHWAY');

  alnFsm = advancePromptFsm(alnFsm, '100');
  assert.equal(alnFsm.values.designSpeedKmh, '100');

  alnFsm = advancePromptFsm(alnFsm, '50,120');
  assert.equal(alnFsm.status, 'complete');
  assert.equal(alnFsm.values.startPoint, '50,120');

  let offFsm = createPromptFsm('OFFSET_OBJ');
  assert.ok(offFsm);
  offFsm = advancePromptFsm(offFsm, '-2');
  assert.ok(offFsm.lastError);
  offFsm = advancePromptFsm(offFsm, '3.5');
  offFsm = advancePromptFsm(offFsm, 'ESC');
  assert.equal(offFsm.status, 'cancelled');
});

test('required keyboard shortcuts and Android quick chips are registered', () => {
  const keys = new Set(COMMAND_DISPATCHER_CONFIG.shortcuts.map((s) => s.keys));
  assert.ok(keys.has('Ctrl+Shift+P'));
  assert.ok(keys.has('Alt+T'));
  assert.ok(keys.has('F2'));

  const chipLabels = COMMAND_DISPATCHER_CONFIG.quickChips.map((c) => c.label);
  assert.deepEqual(chipLabels, ['L', 'PL', 'TR', 'ALN', 'PROF', 'CANT', 'PVIEW', 'TS', 'ESC']);
});
