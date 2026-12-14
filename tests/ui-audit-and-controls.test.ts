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

test('AutoCAD Edit menu commands resolve unambiguously and Edit menu includes all 16 standard entries', () => {
  const editCmds = [
    'CUTCLIP',
    'CUTBASE',
    'COPYCLIP',
    'COPYBASE',
    'COPYLINK',
    'PASTECLIP',
    'PASTEBLOCK',
    'PASTEASHYPERLINK',
    'PASTEORIG',
    'PASTESPEC',
    'OLELINKS',
  ];
  for (const id of editCmds) {
    const def = resolveCommandInput(id);
    assert.equal(def?.id, id, `Edit command ${id} should resolve cleanly`);
  }

  const topChromeSrc = readSrc('src/components/TopChrome.tsx');
  const expectedLabels = [
    'Undo',
    'Redo',
    'Cut',
    'Cut with Base Point',
    'Copy',
    'Copy with Base Point',
    'Copy Link',
    'Paste',
    'Paste as Block',
    'Paste as Hyperlink',
    'Paste to Original Coordinates',
    'Paste Special...',
    'Delete',
    'Select All',
    'OLE Links...',
    'Find...',
  ];
  const editStart = topChromeSrc.indexOf('Edit: [');
  const editEnd = topChromeSrc.indexOf('View: [', editStart);
  assert.ok(editStart > -1 && editEnd > editStart, 'TopChrome should define Edit menu array');
  const editBlock = topChromeSrc.slice(editStart, editEnd);
  let lastPos = -1;
  for (const label of expectedLabels) {
    const pos = editBlock.indexOf(`label: '${label}'`);
    assert.ok(pos > lastPos, `Edit menu should contain "${label}" in AutoCAD order`);
    lastPos = pos;
  }

  const sysModalsSrc = readSrc('src/components/CadSystemModals.tsx');
  assert.match(sysModalsSrc, /const PasteSpecialModal:/);
  assert.match(sysModalsSrc, /const OleLinksModal:/);

  const ribbonSrc = readSrc('src/components/CadRibbon.tsx');
  assert.match(ribbonSrc, /Paste to Original Coords/);
  assert.match(ribbonSrc, /Cut with Base Point/);
  assert.match(ribbonSrc, /Copy with Base Point/);
});

test('Contextual Layout and Layout Tools tabs, commands, and universal Plot UI are wired cleanly', async () => {
  const layoutCmds = [
    'PAGESETUP',
    'NEWLAYOUT',
    'VPCLIP',
    'VPLOCK',
    'NORTHARROW',
    'SCALEBAR',
    'LEGEND',
    'VIEWBASE',
    'VIEWPROJ',
    'VIEWSECTION',
    'VIEWDETAIL',
    'VIEWUPDATE',
  ];
  for (const id of layoutCmds) {
    const def = resolveCommandInput(id);
    assert.equal(def?.id, id, `Layout command ${id} should resolve cleanly`);
  }

  const ribbonSrc = readSrc('src/components/CadRibbon.tsx');
  assert.match(ribbonSrc, /CONTEXTUAL_LAYOUT_TABS.*=.*\['Layout', 'Layout Tools'\]/);
  assert.match(ribbonSrc, /isModelSpace \? BASE_RIBBON_TABS : \[\.\.\.BASE_RIBBON_TABS, \.\.\.CONTEXTUAL_LAYOUT_TABS\]/);
  for (const panelTitle of [
    'Layout Viewports',
    'Create View',
    'Modify View',
    'Styles and Standards',
    'Map Viewport',
    'Layout Elements',
  ]) {
    assert.ok(ribbonSrc.includes(panelTitle), `CadRibbon should render "${panelTitle}" panel`);
  }

  const modalsSrc = readSrc('src/components/CadModals.tsx');
  const plotEngineSrc = readSrc('src/engine/plotEngine.ts');
  assert.doesNotMatch(modalsSrc, /window\.open\(/);
  assert.doesNotMatch(plotEngineSrc, /window\.open\(/);
  assert.match(modalsSrc, /Apply to Layout/);
  assert.match(modalsSrc, /Plot style table \(pen assignments\)/);
  assert.match(modalsSrc, /Shaded viewport options/);
  assert.match(modalsSrc, /Drawing orientation/);
  assert.match(plotEngineSrc, /createElement\('iframe'\)/);

  const {
    buildNorthArrowEntities,
    buildScaleBarEntities,
    buildLegendTableEntity,
    buildCreatedLayoutViewport,
    buildViewportClipPolygon,
  } = await import('../src/engine/layoutTools.ts');
  const { createBuildingPlanDocument } = await import('../src/engine/templates.ts');

  const doc = createBuildingPlanDocument();
  const north = buildNorthArrowEntities({ x: 380, y: 260 }, 'classic', '0');
  assert.ok(north.some((e) => e.type === 'text' && e.text === 'N'));
  assert.ok(north.some((e) => e.type === 'polyline'));

  const scaleBar = buildScaleBarEntities({ x: 24, y: 20 }, 0.02, 'metric_alt', 'mm', '0');
  assert.ok(scaleBar.some((e) => e.type === 'text' && e.text.includes('GRAPHIC SCALE')));

  const legend = buildLegendTableEntity({ x: 22, y: 240 }, 'layers', doc, '0');
  assert.equal(legend.type, 'table');
  assert.deepEqual(legend.cells[0], ['LAYER', 'LINETYPE', 'LWT (mm)']);

  const paperLay = doc.layouts.find((l) => !l.isModel)!;
  const createdBase = buildCreatedLayoutViewport('base', paperLay, doc);
  assert.equal(createdBase.viewType, 'base');
  const clipOct = buildViewportClipPolygon(createdBase, 297, 'octagonal');
  assert.ok(clipOct && clipOct.length === 24);
  const clipChamfer = buildViewportClipPolygon(createdBase, 297, 'chamfer');
  assert.ok(clipChamfer && clipChamfer.length === 8);
  assert.equal(buildViewportClipPolygon(createdBase, 297, 'clear'), undefined);
});

test('Workspace Manager enforces Drafting & Annotation, CAD Classic, 3D Modeling defaults and custom save workflow', async () => {
  const {
    BUILT_IN_WORKSPACE_IDS,
    getBuiltInWorkspaceProfile,
    getDefaultWorkspaceSystemState,
    loadWorkspaceSystemState,
    saveWorkspaceSystemState,
    getActiveWorkspaceProfile,
    switchWorkspaceInState,
    saveCurrentAsWorkspaceProfile,
    renameCustomWorkspaceProfile,
    deleteCustomWorkspaceProfile,
    moveCustomWorkspaceProfile,
    resetBuiltInWorkspaceProfile,
    cloneWorkspaceSnapshot,
  } = await import('../src/engine/workspaceManager.ts');
  const { ALL_TOOLBAR_IDS } = await import('../src/engine/toolbarConfig.ts');
  const { hasCadToolIcon } = await import('../src/components/CadIcons.tsx');

  // 1. Default startup workspace is Drafting & Annotation with NO toolbars and NO palettes
  const defaultState = getDefaultWorkspaceSystemState();
  assert.equal(defaultState.activeWorkspaceId, 'drafting');
  assert.deepEqual(BUILT_IN_WORKSPACE_IDS, ['drafting', 'classic', 'modeling3d']);

  const drafting = getBuiltInWorkspaceProfile('drafting');
  assert.equal(drafting.name, 'Drafting & Annotation');
  assert.equal(drafting.basePreset, 'drafting');
  assert.equal(drafting.moduleMode, '2d');
  assert.equal(drafting.panelDockConfig.visible, false);
  for (const id of ALL_TOOLBAR_IDS) {
    assert.equal(drafting.toolbarConfig[id].visible, false, `Drafting should hide toolbar ${id}`);
  }

  // 2. CAD Classic has Draw, Modify, Dimension vertical on left (in order) and palettes on right
  const classic = getBuiltInWorkspaceProfile('classic');
  assert.equal(classic.name, 'CAD Classic');
  assert.equal(classic.basePreset, 'classic');
  assert.equal(classic.moduleMode, '2d');
  assert.equal(classic.panelDockConfig.visible, true);
  assert.equal(classic.panelDockConfig.collapsed, false);
  assert.equal(classic.panelDockConfig.dock, 'right');
  assert.equal(classic.panelDockConfig.activeTab, 'layers');
  const classicVisibleLeft = ALL_TOOLBAR_IDS.filter(
    (id) => classic.toolbarConfig[id].visible && classic.toolbarConfig[id].dock === 'left'
  );
  assert.deepEqual(classicVisibleLeft, ['draw', 'modify', 'dimension']);
  for (const id of ['annotation', 'view', 'layers', 'inquiry', 'solid3d'] as const) {
    assert.equal(classic.toolbarConfig[id].visible, false, `CAD Classic should hide ${id}`);
  }

  // 3. 3D Modeling has ONLY 3D toolbar vertical on left and NO palettes
  const modeling3d = getBuiltInWorkspaceProfile('modeling3d');
  assert.equal(modeling3d.name, '3D Modeling');
  assert.equal(modeling3d.basePreset, 'modeling3d');
  assert.equal(modeling3d.moduleMode, '3d');
  assert.equal(modeling3d.panelDockConfig.visible, false);
  const m3dVisibleLeft = ALL_TOOLBAR_IDS.filter(
    (id) => modeling3d.toolbarConfig[id].visible && modeling3d.toolbarConfig[id].dock === 'left'
  );
  assert.deepEqual(m3dVisibleLeft, ['solid3d']);
  for (const id of ALL_TOOLBAR_IDS) {
    if (id !== 'solid3d') {
      assert.equal(modeling3d.toolbarConfig[id].visible, false, `3D Modeling should hide ${id}`);
    }
  }

  // 4. Switching without autoSaveChanges preserves destination defaults, while Save Current As creates custom profile
  const customSnap = cloneWorkspaceSnapshot(classic);
  customSnap.toolbarConfig.annotation.visible = true;
  customSnap.toolbarConfig.annotation.dock = 'right';
  customSnap.panelDockConfig.activeTab = 'properties';

  let state = saveCurrentAsWorkspaceProfile(defaultState, 'My Custom CAD', customSnap).nextState;
  const customProfile = getActiveWorkspaceProfile(state);
  assert.equal(customProfile.builtIn, false);
  assert.equal(customProfile.name, 'My Custom CAD');
  assert.equal(customProfile.toolbarConfig.annotation.visible, true);
  assert.equal(customProfile.panelDockConfig.activeTab, 'properties');

  // Adding a second custom profile and reordering/renaming/deleting
  state = saveCurrentAsWorkspaceProfile(state, 'Site Plan Layout', drafting).nextState;
  const secondCustomId = state.activeWorkspaceId;
  state = renameCustomWorkspaceProfile(state, secondCustomId, 'Site Plan Pro');
  assert.equal(state.profiles.find((p) => p.id === secondCustomId)?.name, 'Site Plan Pro');
  state = moveCustomWorkspaceProfile(state, secondCustomId, -1);
  const customIdsOrder = state.profiles.filter((p) => !p.builtIn).map((p) => p.id);
  assert.equal(customIdsOrder[0], secondCustomId);

  // Switching back to classic cleanly without autoSaveChanges
  const switchedClassic = switchWorkspaceInState(state, 'classic', customSnap);
  state = switchedClassic.nextState;
  assert.equal(state.activeWorkspaceId, 'classic');
  assert.equal(switchedClassic.targetProfile.id, 'classic');

  // Resetting a built-in profile restores exact defaults
  const modifiedClassic = {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === 'classic'
        ? { ...p, panelDockConfig: { ...p.panelDockConfig, visible: false } }
        : p
    ),
  };
  const resetResult = resetBuiltInWorkspaceProfile(modifiedClassic, 'classic');
  assert.equal(resetResult.resetProfile.panelDockConfig.visible, true);
  assert.equal(resetResult.nextState.profiles.find((p) => p.id === 'classic')?.panelDockConfig.visible, true);

  // Deleting custom profile falls back safely if active
  const afterDelete = deleteCustomWorkspaceProfile(resetResult.nextState, secondCustomId);
  assert.ok(!afterDelete.profiles.some((p) => p.id === secondCustomId));

  // Persistence check using mock window.localStorage
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
  };
  const origWin = (globalThis as { window?: unknown }).window;
  (globalThis as { window: { localStorage: Storage } }).window = { localStorage: mockStorage };
  try {
    const saveRes = saveWorkspaceSystemState(afterDelete);
    assert.equal(saveRes.ok, true);
    const reloaded = loadWorkspaceSystemState();
    assert.equal(reloaded.activeWorkspaceId, afterDelete.activeWorkspaceId);
    assert.equal(reloaded.profiles.length, afterDelete.profiles.length);
  } finally {
    if (origWin !== undefined) {
      (globalThis as { window?: unknown }).window = origWin;
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
  }

  // 5. Commands & icons & UI audit
  assert.equal(resolveCommandInput('WSSAVE')?.id, 'WSSAVE');
  assert.equal(resolveCommandInput('SAVEWS')?.id, 'WSSAVE');
  assert.equal(resolveCommandInput('WSSETTINGS')?.id, 'WSSETTINGS');
  assert.equal(resolveCommandInput('WORKSPACES')?.id, 'WSSETTINGS');
  assert.equal(resolveCommandInput('WS')?.id, 'WSSETTINGS');
  assert.equal(resolveCommandInput('CUI')?.id, 'CUI');
  assert.equal(resolveCommandInput('CUSTOMIZE')?.id, 'CUI');
  assert.ok(hasCadToolIcon('WSSAVE'));
  assert.ok(hasCadToolIcon('WSSETTINGS'));
  assert.ok(hasCadToolIcon('CUI'));

  const topChromeSrc = readSrc('src/components/TopChrome.tsx');
  assert.match(topChromeSrc, /data-workspace-switcher="qat"/);
  assert.match(topChromeSrc, /Save Current As\.\.\./);
  assert.match(topChromeSrc, /Workspace Settings\.\.\./);
  assert.match(topChromeSrc, /Customize\.\.\./);

  const statusSrc = readSrc('src/components/CommandAndStatus.tsx');
  assert.match(statusSrc, /data-workspace-switcher="status"/);
  assert.match(statusSrc, /Save Current As\.\.\./);
  assert.match(statusSrc, /Workspace Settings\.\.\./);

  const modalsSrc = readSrc('src/components/CadModals.tsx');
  assert.match(modalsSrc, /export const SaveWorkspaceModal/);
  assert.match(modalsSrc, /export const WorkspaceSettingsDialog/);
});


test('Universal selection system supports PICKADD/PICKSTYLE/SELECTSIMILAR/QSELECT/FILTER/ISOLATE parity', async () => {
  const {
    applyPickToSelection,
    evaluateSelectionFilter,
    expandSelectionIdsWithGroups,
    filterEntitiesForQuickSelectAdvanced,
    matchSimilarEntities,
    summarizeSelection,
  } = await import('../src/engine/selectionSystem.ts');
  const { createBlankMetricDocument } = await import('../src/engine/templates.ts');

  const doc = createBlankMetricDocument();
  const l1 = {
    id: 'e_l1',
    type: 'line' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous' as const,
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 100, y: 0 },
  };
  const l2 = {
    id: 'e_l2',
    type: 'line' as const,
    layerId: '0',
    color: '#ff0000',
    linetype: 'Dashed' as const,
    lineweight: 0.5,
    transparency: 0,
    linetypeScale: 2,
    p1: { x: 0, y: 50 },
    p2: { x: 250, y: 50 },
  };
  const c1 = {
    id: 'e_c1',
    type: 'circle' as const,
    layerId: 'dims',
    color: '#00ff00',
    linetype: 'Continuous' as const,
    lineweight: 0.25,
    transparency: 0,
    center: { x: 200, y: 200 },
    radius: 50,
  };
  const b1 = {
    id: 'e_b1',
    type: 'blockref' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous' as const,
    lineweight: -1,
    transparency: 0,
    blockName: 'DOOR_SINGLE',
    position: { x: 10, y: 10 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
  };
  const t1 = {
    id: 'e_t1',
    type: 'text' as const,
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous' as const,
    lineweight: -1,
    transparency: 0,
    position: { x: 0, y: 0 },
    text: 'LEVEL 01 PLAN',
    height: 120,
    rotation: 0,
    align: 'left' as const,
    styleId: 'txt_standard',
  };
  const allEnts = [l1, l2, c1, b1, t1];
  const layers = [
    ...doc.layers,
    { id: 'dims', name: 'A-DIMS', color: '#00ff00', visible: true, frozen: false, locked: true, linetype: 'Continuous' as const, lineweight: 0.25, transparency: 0 },
  ];

  // 1. SELECTSIMILAR criteria
  const simDefault = matchSimilarEntities([l1], allEnts, undefined, layers);
  assert.deepEqual(simDefault.map((e) => e.id), ['e_l1', 'e_l2']);
  const simColorStrict = matchSimilarEntities([l1], allEnts, { layer: true, color: true }, layers);
  assert.deepEqual(simColorStrict.map((e) => e.id), ['e_l1']);

  // 2. Group expansion & PICKSTYLE
  const groups = [{ id: 'g1', name: 'GRP1', entityIds: ['e_l1', 'e_l2'], selectable: true }];
  assert.deepEqual(Array.from(expandSelectionIdsWithGroups(['e_l1'], groups, true)).sort(), ['e_l1', 'e_l2']);
  assert.deepEqual(Array.from(expandSelectionIdsWithGroups(['e_l1'], groups, false)), ['e_l1']);

  // 3. applyPickToSelection honoring PICKADD (0/1/2), Shift-remove, and command Add/Remove sub-modes
  const p0Replace = applyPickToSelection({
    currentSelectedIds: new Set(['e_c1']),
    pickedId: 'e_l1',
    groups,
    pickStyleGroup: true,
    pickAdd: 0,
    shiftKey: false,
    inCmdSelect: false,
  });
  assert.equal(p0Replace.action, 'replaced');
  assert.deepEqual(Array.from(p0Replace.nextSelectedIds).sort(), ['e_l1', 'e_l2']);

  const p2Add = applyPickToSelection({
    currentSelectedIds: new Set(['e_c1']),
    pickedId: 'e_l1',
    groups,
    pickStyleGroup: false,
    pickAdd: 2,
    shiftKey: false,
    inCmdSelect: false,
  });
  assert.equal(p2Add.action, 'added');
  assert.deepEqual(Array.from(p2Add.nextSelectedIds).sort(), ['e_c1', 'e_l1']);

  const p2ShiftRemove = applyPickToSelection({
    currentSelectedIds: new Set(['e_c1', 'e_l1']),
    pickedId: 'e_l1',
    groups,
    pickStyleGroup: false,
    pickAdd: 2,
    shiftKey: true,
    inCmdSelect: false,
  });
  assert.equal(p2ShiftRemove.action, 'removed');
  assert.deepEqual(Array.from(p2ShiftRemove.nextSelectedIds), ['e_c1']);

  const cmdRemove = applyPickToSelection({
    currentSelectedIds: new Set(['e_c1', 'e_l1', 'e_l2']),
    pickedId: 'e_l1',
    groups,
    pickStyleGroup: true,
    pickAdd: 0,
    shiftKey: false,
    inCmdSelect: true,
    cmdSubMode: 'remove',
  });
  assert.equal(cmdRemove.action, 'removed');
  assert.deepEqual(Array.from(cmdRemove.nextSelectedIds), ['e_c1']);

  // 4. Advanced Quick Select with wildcards & Current Selection scope
  const qsDoor = filterEntitiesForQuickSelectAdvanced(allEnts, {
    applyTo: 'entire',
    entityType: 'blockref',
    layerId: 'ALL',
    color: 'ALL',
    linetype: 'ALL',
    textOrBlockOperator: 'equals',
    textOrBlockQuery: 'DOOR_*',
  });
  assert.deepEqual(qsDoor.map((e) => e.id), ['e_b1']);

  const qsCurrent = filterEntitiesForQuickSelectAdvanced(allEnts, {
    applyTo: 'current',
    currentSelectedIds: new Set(['e_l2', 'e_c1']),
    entityType: 'ALL',
    layerId: 'ALL',
    color: 'ALL',
    linetype: 'ALL',
    excludeLocked: true,
    lockedLayerIds: new Set(['dims']),
  });
  assert.deepEqual(qsCurrent.map((e) => e.id), ['e_l2']);

  // 5. FILTER multi-rule AND/OR evaluation including geometric metrics
  const fltLongLines = evaluateSelectionFilter(
    allEnts,
    layers,
    doc.blocks,
    'AND',
    [
      { id: 'r1', field: 'type', operator: '=', value: 'line' },
      { id: 'r2', field: 'length', operator: '>', value: '150' },
    ],
    false
  );
  assert.deepEqual(fltLongLines.map((e) => e.id), ['e_l2']);

  const fltOr = evaluateSelectionFilter(
    allEnts,
    layers,
    doc.blocks,
    'OR',
    [
      { id: 'r1', field: 'blockName', operator: '=', value: 'DOOR_*' },
      { id: 'r2', field: 'text', operator: 'contains', value: 'LEVEL' },
    ],
    false
  );
  assert.deepEqual(fltOr.map((e) => e.id), ['e_b1', 'e_t1']);

  // 6. Selection summary & command registry
  assert.deepEqual(summarizeSelection(allEnts, new Set(['e_l1', 'e_l2'])), {
    count: 2,
    summaryLabel: '2 LINEs',
  });

  for (const [alias, expected] of [
    ['SELECT', 'SELECT'],
    ['FI', 'FILTER'],
    ['FILTER', 'FILTER'],
    ['DESELECT', 'DESELECT'],
    ['PICKFIRST', 'PICKFIRST'],
    ['PICKADD', 'PICKADD'],
    ['ISOLATEOBJECTS', 'ISOLATEOBJECTS'],
    ['ISOLATE', 'ISOLATEOBJECTS'],
    ['HIDEOBJECTS', 'HIDEOBJECTS'],
    ['UNISOLATEOBJECTS', 'UNISOLATEOBJECTS'],
    ['UNISOLATE', 'UNISOLATEOBJECTS'],
  ] as const) {
    assert.equal(resolveCommandInput(alias)?.id, expected, `Alias ${alias} should resolve to ${expected}`);
  }

  // 7. UI & App wiring checks
  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /<SelectionFilterModal\b/);
  assert.match(appSrc, /isolatedHiddenCount=\{isolatedHiddenIds\.size\}/);
  assert.match(appSrc, /currentSelectedIds=\{selectedIds\}/);

  const modalsSrc = readSrc('src/components/CadModals.tsx');
  assert.match(modalsSrc, /export const SelectionFilterModal/);
  assert.match(modalsSrc, /Selection modes \(AutoCAD System Vars\)/);

  const statusSrc = readSrc('src/components/CommandAndStatus.tsx');
  assert.match(statusSrc, /ISOLATEOBJECTS/);
  assert.match(statusSrc, /UNISOLATEOBJECTS/);
});



