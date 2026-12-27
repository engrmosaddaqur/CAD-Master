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
  assert.deepEqual(BUILT_IN_WORKSPACE_IDS, ['drafting', 'classic', 'modeling3d', 'world3d']);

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

  // 4. 3D World (Civil 3D) opens 3D viewport with Civil 3D Toolspace docked right and solid3d/view toolbars
  const world3d = getBuiltInWorkspaceProfile('world3d');
  assert.equal(world3d.name, '3D World');
  assert.equal(world3d.basePreset, 'world3d');
  assert.equal(world3d.moduleMode, '3d');
  assert.equal(world3d.panelDockConfig.visible, true);
  assert.equal(world3d.panelDockConfig.dock, 'right');
  assert.equal(world3d.panelDockConfig.activeTab, 'civil3d');
  assert.equal(world3d.toolbarConfig.solid3d.visible, true);
  assert.equal(world3d.toolbarConfig.view.visible, true);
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
  assert.doesNotMatch(topChromeSrc, /data-workspace-switcher="qat"/);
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

test('AutoCAD View menu matches screenshot layout, resolves all View commands, and supports nested submenus', async () => {
  const { hasCadToolIcon } = await import('../src/components/CadIcons.tsx');
  const viewCmds = [
    'REDRAW',
    'REGEN',
    'REGENALL',
    'STEERINGWHEELS',
    'SHOWMOTION',
    'CAMERA',
    'WALK',
    'FLY',
    'HIDE',
    'RENDER',
    'ANIPATH',
    'UCSICON',
    'CLEANSCREEN',
    'ZOOM_IN',
    'ZOOM_OUT',
    'ZOOM_EXTENTS',
    'ZOOM_WINDOW',
    'PAN',
    '3DORBIT',
    'VPORTS',
    'VIEW',
    'VPOINT3D',
    'VISUALSTYLES',
    'CANNOSCALE',
  ];
  for (const id of viewCmds) {
    const def = resolveCommandInput(id);
    assert.equal(def?.id, id, `View command ${id} should resolve unambiguously`);
    assert.ok(hasCadToolIcon(id), `View command ${id} should have a CAD icon`);
  }

  const topChromeSrc = readSrc('src/components/TopChrome.tsx');
  const viewStart = topChromeSrc.indexOf('View: [');
  const viewEnd = topChromeSrc.indexOf('Insert: [', viewStart);
  assert.ok(viewStart > -1 && viewEnd > viewStart, 'TopChrome should define View menu array');
  const viewBlock = topChromeSrc.slice(viewStart, viewEnd);

  const expectedViewItems = [
    'Redraw',
    'Regen',
    'Regen All',
    'Zoom',
    'Pan',
    'SteeringWheels',
    'ShowMotion',
    'Orbit',
    'Camera',
    'Walk and Fly',
    'Clean Screen',
    'Viewports',
    'Named Views...',
    '3D Views',
    'Create Camera',
    'Show Annotative Objects',
    'Hide',
    'Visual Styles',
    'Render',
    'Motion Path Animations...',
    'Display',
    'Toolbars...',
  ];

  let lastPos = -1;
  for (const label of expectedViewItems) {
    const pos = viewBlock.indexOf(`label: '${label}'`, lastPos + 1);
    assert.ok(pos > lastPos, `View menu should include "${label}" in exact AutoCAD order`);
    lastPos = pos;
  }

  assert.match(viewBlock, /label: 'Plan View'/);
  assert.match(viewBlock, /label: 'UCS Icon'/);
  assert.match(topChromeSrc, /openSub2Idx/);

  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /onSetVisualStyle3d=\{/);
  assert.match(appSrc, /onSetAnnoAllVisible=\{/);
  assert.match(appSrc, /onSetUcsIcon=\{/);
  assert.match(appSrc, /onApplyViewportPresetCount=\{/);
});

test('AutoCAD Insert menu matches screenshot layout, resolves all commands, and runs DXB/WMF/3D/ACIS/Field importers', async () => {
  const { hasCadToolIcon } = await import('../src/components/CadIcons.tsx');
  const {
    buildUnderlayFrameEntities,
    CAD_FIELD_CATALOG,
    parseAcisSatToSolidsAndEntities,
    parseDxbToEntities,
    parseMeshFileToSolidAndEntities,
    parseWmfToEntities,
    resolveCadFieldValue,
  } = await import('../src/engine/insertImporters.ts');
  const { createBlankMetricDocument } = await import('../src/engine/templates.ts');

  const insertCmds = [
    'DWGATTACH',
    'DWFATTACH',
    'DGNATTACH',
    'PDFATTACH',
    'IMAGEATTACH',
    'FIELD',
    'NEWLAYOUT',
    'MVIEW',
    'VPORTS',
    '3DSIN',
    'ACISIN',
    'DXBIN',
    'WMFIN',
    'INSERTOBJ',
    'INSERT',
    'XREF',
    'HYPERLINK',
  ];
  for (const id of insertCmds) {
    const def = resolveCommandInput(id);
    assert.equal(def?.id, id, `Insert command ${id} should resolve unambiguously`);
    assert.ok(hasCadToolIcon(id), `Insert command ${id} should have a CAD icon`);
  }

  const topChromeSrc = readSrc('src/components/TopChrome.tsx');
  const insStart = topChromeSrc.indexOf('Insert: [');
  const insEnd = topChromeSrc.indexOf('Format: [', insStart);
  assert.ok(insStart > -1 && insEnd > insStart, 'TopChrome should define Insert menu array');
  const insertBlock = topChromeSrc.slice(insStart, insEnd);

  const expectedInsertItems = [
    'DWG Reference...',
    'DWF Underlay...',
    'DGN Underlay...',
    'PDF Underlay...',
    'Raster Image Reference...',
    'Field...',
    'Layout',
    '3D Studio...',
    'ACIS File...',
    'Drawing Exchange Binary...',
    'Windows Metafile...',
    'OLE Object...',
    'Blocks Palette...',
    'External References...',
    'Hyperlink...',
  ];

  let lastPos = -1;
  for (const label of expectedInsertItems) {
    const pos = insertBlock.indexOf(`label: '${label}'`, lastPos + 1);
    assert.ok(pos > lastPos, `Insert menu should include "${label}" in exact screenshot order`);
    lastPos = pos;
  }
  assert.match(insertBlock, /shortcut: 'Ctrl\+K'/);
  assert.match(insertBlock, /label: 'New Layout'/);
  assert.match(insertBlock, /label: 'Multi-Viewport Builder\.\.\.'/);

  // Underlay fallback builder
  const pdfFrame = buildUnderlayFrameEntities('PDF', 'PlanSheet.pdf', 2970, 2100);
  assert.equal(pdfFrame.length, 4);

  // DXB parser: header + Line (op 1: 6 float32s) + Circle (op 3: cx, cy, r) + EOF
  const dxbBuf = new ArrayBuffer(19 + 1 + 24 + 1 + 12 + 1);
  const dxbBytes = new Uint8Array(dxbBuf);
  const sentinel = 'AutoCAD DXB 1.0\r\n\x1a\0';
  for (let i = 0; i < sentinel.length; i++) dxbBytes[i] = sentinel.charCodeAt(i);
  const dxbView = new DataView(dxbBuf);
  let ptr = 19;
  dxbBytes[ptr++] = 1;
  dxbView.setFloat32(ptr, 0, true); dxbView.setFloat32(ptr + 4, 0, true); dxbView.setFloat32(ptr + 8, 0, true);
  dxbView.setFloat32(ptr + 12, 100, true); dxbView.setFloat32(ptr + 16, 200, true); dxbView.setFloat32(ptr + 20, 0, true);
  ptr += 24;
  dxbBytes[ptr++] = 3;
  dxbView.setFloat32(ptr, 50, true); dxbView.setFloat32(ptr + 4, 50, true); dxbView.setFloat32(ptr + 8, 25, true);
  ptr += 12;
  dxbBytes[ptr] = 0;
  const dxbRes = parseDxbToEntities(dxbBuf);
  assert.equal(dxbRes.entities.length, 2);
  assert.equal(dxbRes.entities[0].type, 'line');
  assert.equal(dxbRes.entities[1].type, 'circle');

  // WMF parser: standard 18-byte header + META_RECTANGLE (op 0x041B, 7 words) + META_EOF (3 words)
  const wmfBuf = new ArrayBuffer(18 + 14 + 6);
  const wmfView = new DataView(wmfBuf);
  wmfView.setUint16(0, 1, true);
  wmfView.setUint16(2, 9, true); // 9 words = 18 bytes
  wmfView.setUint32(18, 7, true);
  wmfView.setUint16(22, 0x041b, true); // META_RECTANGLE
  wmfView.setInt16(24, 100, true); // bottom
  wmfView.setInt16(26, 200, true); // right
  wmfView.setInt16(28, 0, true);   // top
  wmfView.setInt16(30, 0, true);   // left
  wmfView.setUint32(32, 3, true);
  wmfView.setUint16(36, 0x0000, true); // META_EOF
  const wmfRes = parseWmfToEntities(wmfBuf);
  assert.equal(wmfRes.entities.length, 1);
  assert.equal(wmfRes.entities[0].type, 'rect');

  // 3D Mesh (OBJ) parser -> Solid3DEntity + 2D projection
  const objText = 'v 0 0 0\nv 100 0 0\nv 100 100 0\nv 0 100 50\nf 1 2 3\nf 1 3 4\n';
  const objBuf = new TextEncoder().encode(objText).buffer;
  const meshRes = parseMeshFileToSolidAndEntities(objBuf, 'pyramid.obj');
  assert.ok(meshRes.solid);
  assert.equal(meshRes.triangleCount, 2);
  assert.ok(meshRes.entities.length >= 1);

  // ACIS (.sat) parser
  const satText = [
    '700 0 1 0',
    'body $-1 $-1 $-1 $-1 #',
    'point $-1 0 0 0 #',
    'point $-1 1200 800 300 #',
  ].join('\n');
  const acisRes = parseAcisSatToSolidsAndEntities(satText, 'plate.sat');
  assert.equal(acisRes.solids.length, 1);
  assert.equal(acisRes.entities.length, 1);

  // Field catalog & resolver
  const doc = createBlankMetricDocument();
  assert.ok(CAD_FIELD_CATALOG.length >= 10);
  const areaVal = resolveCadFieldValue(
    'SelectedArea',
    doc,
    [dxbRes.entities[1]],
    'as_is'
  );
  assert.match(areaVal, /1963\.50/);

  // App & Modals wiring
  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /cmdId === 'DWGATTACH'/);
  assert.match(appSrc, /cmdId === 'PDFATTACH'/);
  assert.match(appSrc, /cmdId === 'IMAGEATTACH'/);
  assert.match(appSrc, /cmdId === 'FIELD'/);
  assert.match(appSrc, /cmdId === 'HYPERLINK'/);
  assert.match(appSrc, /e\.key\.toLowerCase\(\) === 'k'/);

  const sysModalsSrc = readSrc('src/components/CadSystemModals.tsx');
  assert.match(sysModalsSrc, /case 'field':/);
  assert.match(sysModalsSrc, /case 'hyperlink':/);
  assert.match(sysModalsSrc, /FieldModal/);
  assert.match(sysModalsSrc, /HyperlinkModal/);
});

test('Format menu matches screenshot structure, Layer Tools engine, Rename engine, and modal wiring', async () => {
  const { hasCadToolIcon } = await import('../src/components/CadIcons.tsx');
  const { createBlankMetricDocument } = await import('../src/engine/templates.ts');
  const {
    ACI_PRIMARY_COLORS,
    DEFAULT_MULTILINE_STYLES,
    DEFAULT_TABLE_STYLES,
    PLOT_STYLE_TABLE_CATALOG,
    POINT_STYLE_MODES,
    applyLayerToolOperation,
    renameDocumentObject,
  } = await import('../src/engine/formatTools.ts');

  const formatCmds = [
    'LAYER',
    'LAYERSTATE',
    'LAYERP',
    'LAYMCUR',
    'LAYCUR',
    'LAYISO',
    'LAYUNISO',
    'LAYFRZ',
    'LAYOFF',
    'LAYLCK',
    'LAYULK',
    'LAYON',
    'LAYTHW',
    'COLOR',
    'LTYPE',
    'LWEIGHT',
    'CETRANSPARENCY',
    'SCALELISTEDIT',
    'STYLE',
    'DIMSTYLE',
    'TABLESTYLE',
    'MLEADERSTYLE',
    'PLOTSTYLE',
    'DDPTYPE',
    'MLSTYLE',
    'UNITS',
    'THICKNESS',
    'LIMITS',
    'RENAME',
  ];
  for (const id of formatCmds) {
    const def = resolveCommandInput(id);
    assert.equal(def?.id, id, `Format command ${id} should resolve unambiguously`);
    assert.ok(hasCadToolIcon(id), `Format command ${id} should have a CAD icon`);
  }

  const topChromeSrc = readSrc('src/components/TopChrome.tsx');
  const fmtStart = topChromeSrc.indexOf('Format: [');
  const fmtEnd = topChromeSrc.indexOf('Tools: [', fmtStart);
  assert.ok(fmtStart > -1 && fmtEnd > fmtStart, 'TopChrome should define Format menu array');
  const formatBlock = topChromeSrc.slice(fmtStart, fmtEnd);

  const expectedFormatItems = [
    'Layer...',
    'Layer States Manager...',
    'Layer Tools',
    'Color...',
    'Linetype...',
    'Lineweight...',
    'Transparency',
    'Scale List...',
    'Text Style...',
    'Dimension Style...',
    'Table Style...',
    'Multileader Style',
    'Plot Style...',
    'Point Style...',
    'Multiline Style...',
    'Units...',
    'Thickness',
    'Drawing Limits',
    'Rename...',
  ];

  let lastPos = -1;
  for (const label of expectedFormatItems) {
    const pos = formatBlock.indexOf(`label: '${label}'`, lastPos + 1);
    assert.ok(pos > lastPos, `Format menu should include "${label}" in exact screenshot order`);
    lastPos = pos;
  }

  const expectedLayerTools = [
    'Layer Previous',
    "Make Object's Layer Current",
    'Change to Current Layer',
    'Isolate',
    'Unisolate',
    'Freeze',
    'Off',
    'Lock',
    'Unlock',
    'Turn All Layers On',
    'Thaw All Layers',
  ];
  let subPos = -1;
  for (const label of expectedLayerTools) {
    const pos = formatBlock.indexOf(label, subPos + 1);
    assert.ok(pos > subPos, `Layer Tools submenu should include "${label}" in exact order`);
    subPos = pos;
  }

  // Catalog sanity checks
  assert.equal(POINT_STYLE_MODES.length, 20);
  assert.ok(ACI_PRIMARY_COLORS.length >= 9);
  assert.ok(PLOT_STYLE_TABLE_CATALOG.length >= 5);
  assert.ok(DEFAULT_TABLE_STYLES.length >= 2);
  assert.ok(DEFAULT_MULTILINE_STYLES.length >= 2);

  // Layer tools functional checks
  let doc = createBlankMetricDocument();
  doc = {
    ...doc,
    layers: [
      ...doc.layers,
      {
        id: 'walls',
        name: 'A-WALL',
        color: '#38bdf8',
        linetype: 'Continuous',
        lineweight: 0.35,
        visible: true,
        frozen: false,
        locked: false,
        plot: true,
        transparency: 0,
      },
    ],
    entities: [
      {
        id: 'e1',
        type: 'line',
        layerId: 'walls',
        color: 'BYLAYER',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        p1: { x: 0, y: 0 },
        p2: { x: 1000, y: 0 },
      },
    ],
  };

  const isoRes = applyLayerToolOperation(doc, 'layiso', new Set(['e1']));
  assert.equal(isoRes.ok, true);
  assert.equal(isoRes.doc.layers.find((l) => l.id === '0')?.visible, false);
  assert.equal(isoRes.doc.layers.find((l) => l.id === 'walls')?.visible, true);

  const unisoRes = applyLayerToolOperation(isoRes.doc, 'layuniso', new Set());
  assert.equal(unisoRes.ok, true);
  assert.equal(unisoRes.doc.layers.find((l) => l.id === '0')?.visible, true);

  const mcurRes = applyLayerToolOperation(doc, 'laymcur', new Set(['e1']));
  assert.equal(mcurRes.ok, true);
  assert.equal(mcurRes.doc.activeLayerId, 'walls');

  const curRes = applyLayerToolOperation(doc, 'laycur', new Set(['e1']));
  assert.equal(curRes.ok, true);
  assert.equal(curRes.doc.entities[0].layerId, doc.activeLayerId);

  // Rename checks
  const renameLayerFail = renameDocumentObject(doc, 'Layers', '0', 'NEWZERO');
  assert.equal(renameLayerFail.ok, false);

  const renameLayerOk = renameDocumentObject(doc, 'Layers', 'walls', 'A-WALL-NEW');
  assert.equal(renameLayerOk.ok, true);
  assert.equal(renameLayerOk.doc.layers.find((l) => l.id === 'walls')?.name, 'A-WALL-NEW');

  doc = {
    ...doc,
    blocks: {
      ...doc.blocks,
      DOOR_900: { name: 'DOOR_900', basePoint: { x: 0, y: 0 }, entities: [] },
    },
    entities: [
      ...doc.entities,
      {
        id: 'b1',
        type: 'blockref',
        layerId: '0',
        color: 'BYLAYER',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        blockName: 'DOOR_900',
        position: { x: 0, y: 0 },
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      },
    ],
  };
  const renameBlkOk = renameDocumentObject(doc, 'Blocks', 'DOOR_900', 'DOOR_1000');
  assert.equal(renameBlkOk.ok, true);
  assert.ok(renameBlkOk.doc.blocks['DOOR_1000']);
  assert.equal(renameBlkOk.doc.blocks['DOOR_900'], undefined);
  assert.equal((renameBlkOk.doc.entities[1] as { blockName: string }).blockName, 'DOOR_1000');

  // Wiring checks
  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /doc\.settings\.cecolor/);
  assert.match(appSrc, /doc\.settings\.cetransparency/);
  assert.match(appSrc, /applyLayerToolOperation/);
  assert.match(appSrc, /cmdId === 'COLOR'/);
  assert.match(appSrc, /cmdId === 'DDPTYPE'/);
  assert.match(appSrc, /cmdId === 'RENAME'/);

  const sysModalsSrc = readSrc('src/components/CadSystemModals.tsx');
  assert.match(sysModalsSrc, /FormatModalRouter/);
  assert.match(sysModalsSrc, /case 'color':/);
  assert.match(sysModalsSrc, /case 'rename':/);

  const formatModalsSrc = readSrc('src/components/FormatModals.tsx');
  assert.match(formatModalsSrc, /UniversalWindow/);
  assert.doesNotMatch(formatModalsSrc, /fixed inset-0/);
});

test('CAD MASTER app icons and branding assets exist across Web, PWA, Electron, Android, and UI', async () => {
  const { hasCadToolIcon } = await import('../src/components/CadIcons.tsx');
  assert.ok(hasCadToolIcon('HATCH'));
  assert.ok(hasCadToolIcon('BHATCH'));
  assert.ok(hasCadToolIcon('GRADIENT'));

  const requiredAssets = [
    'public/app-icon.png',
    'public/favicon.png',
    'public/apple-touch-icon.png',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/manifest.json',
    'assets/icons/icon.png',
    'assets/icons/icon.ico',
    'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
  ];
  for (const rel of requiredAssets) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Expected app icon asset ${rel} to exist`);
  }

  const indexHtml = readSrc('index.html');
  assert.match(indexHtml, /manifest\.json/);
  assert.match(indexHtml, /favicon\.png/);
  assert.match(indexHtml, /apple-touch-icon\.png/);

  const manifest = JSON.parse(readSrc('public/manifest.json'));
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  const electronMain = readSrc('electron/main.cjs');
  assert.match(electronMain, /assets', 'icons', 'icon\.png/);

  const cadIconsSrc = readSrc('src/components/CadIcons.tsx');
  assert.match(cadIconsSrc, /export const CadBrandLogo/);
  assert.match(cadIconsSrc, /app-icon\.png/);
});

test('Universal AutoCAD Hatch & Gradient engine supports 50+ patterns, islands, doubleHatch, gradients, and exports', async () => {
  const {
    HATCH_PATTERN_CATALOG,
    GRADIENT_PRESET_CATALOG,
    compileHatchDefinitionLines,
    generateHatchVectorSegments,
    isPointInHatchFill,
    resolveGradientStops,
    computeHatchOriginForBoundary,
    renderHatchSwatchSvgPath,
  } = await import('../src/engine/hatchPatterns.ts');
  const { findEnclosingBoundaryWithIslands } = await import('../src/engine/math.ts');
  const { classifyHatchPattern, exportToDxf, importFromDxf } = await import('../src/engine/dxf.ts');
  const { exportToSvg } = await import('../src/engine/svgExchange.ts');
  const { generateVectorPdf } = await import('../src/engine/pdfPrint.ts');
  const { createBlankMetricDocument } = await import('../src/engine/templates.ts');

  assert.ok(HATCH_PATTERN_CATALOG.length >= 50, `Expected >=50 universal hatch patterns, got ${HATCH_PATTERN_CATALOG.length}`);
  assert.equal(GRADIENT_PRESET_CATALOG.length, 6);

  // Command resolution
  assert.equal(resolveCommandInput('BH')?.id, 'BHATCH');
  assert.equal(resolveCommandInput('GD')?.id, 'GRADIENT');
  assert.equal(resolveCommandInput('H')?.id, 'HATCH');

  // Compile ANSI31 & doubleHatch cross
  const singleLines = compileHatchDefinitionLines({ pattern: 'ANSI31', scale: 100, angle: 0, doubleHatch: false });
  const doubleLines = compileHatchDefinitionLines({ pattern: 'ANSI31', scale: 100, angle: 0, doubleHatch: true });
  assert.equal(singleLines.length, 1);
  assert.equal(doubleLines.length, 2);

  // Dashed cycle generation for ANSI33 / HONEY / INSUL
  const baseDoc = createBlankMetricDocument();
  const outer = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
    { x: 0, y: 1000 },
  ];
  const holeOuter = [
    { x: 200, y: 200 },
    { x: 800, y: 200 },
    { x: 800, y: 800 },
    { x: 200, y: 800 },
  ];
  const holeInner = [
    { x: 350, y: 350 },
    { x: 650, y: 350 },
    { x: 650, y: 650 },
    { x: 350, y: 650 },
  ];

  // Island detection styles: 0=Normal (center inside 2 nested holes IS filled), 1=Outer (center NOT filled), 2=Ignore (everywhere inside outer filled)
  assert.equal(isPointInHatchFill({ x: 500, y: 500 }, outer, [holeOuter, holeInner], 0), true);
  assert.equal(isPointInHatchFill({ x: 250, y: 250 }, outer, [holeOuter, holeInner], 0), false);
  assert.equal(isPointInHatchFill({ x: 500, y: 500 }, outer, [holeOuter, holeInner], 1), false);
  assert.equal(isPointInHatchFill({ x: 250, y: 250 }, outer, [holeOuter, holeInner], 2), true);

  const honeySegs = generateHatchVectorSegments({
    id: 'h_honey',
    type: 'hatch',
    layerId: '0',
    color: '#38bdf8',
    linetype: 'Continuous',
    lineweight: -1,
    transparency: 0,
    boundary: outer,
    holes: [holeOuter],
    pattern: 'HONEY',
    scale: 150,
    angle: 0,
    hatchStyle: 0,
  });
  assert.ok(honeySegs.length >= 4);

  const gravelSegs = generateHatchVectorSegments({
    id: 'h_gravel',
    type: 'hatch',
    layerId: '0',
    color: '#38bdf8',
    linetype: 'Continuous',
    lineweight: -1,
    transparency: 0,
    boundary: outer,
    pattern: 'GRAVEL',
    scale: 150,
    angle: 0,
  });
  assert.ok(gravelSegs.length >= 6);

  // Origin modes & Swatch path & Gradient 1-color stops
  assert.deepEqual(computeHatchOriginForBoundary(outer, 'center'), { x: 500, y: 500 });
  assert.deepEqual(computeHatchOriginForBoundary(outer, 'top_right'), { x: 1000, y: 1000 });
  assert.ok(renderHatchSwatchSvgPath('AR-HBONE', 44, 0, false, 1).includes('M'));
  const gradStops = resolveGradientStops({
    color: '#2563eb',
    gradientColor1: '#2563eb',
    gradientColor2: '#f8fafc',
    gradientOneColor: true,
    gradientTint: 85,
  });
  assert.equal(gradStops.c1, '#2563eb');
  assert.notEqual(gradStops.c2, '#2563eb');

  // Auto-detect outer boundary + enclosed island
  const islandMatch = findEnclosingBoundaryWithIslands(
    { x: 100, y: 100 },
    [
      { id: 'r1', type: 'rect', layerId: '0', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, p1: { x: 0, y: 0 }, p2: { x: 1000, y: 1000 } },
      { id: 'c1', type: 'circle', layerId: '0', color: 'BYLAYER', linetype: 'Continuous', lineweight: -1, transparency: 0, center: { x: 500, y: 500 }, radius: 150 },
    ]
  );
  assert.ok(islandMatch);
  assert.equal(islandMatch?.holes.length, 1);

  // DXF classification + SVG + PDF roundtrip
  assert.equal(classifyHatchPattern('AR-HBONE', 0), 'AR-HBONE');
  assert.equal(classifyHatchPattern('GRADIENT', 0), 'GRADIENT');
  const hatchDoc = {
    ...baseDoc,
    entities: [
      {
        id: 'h1',
        type: 'hatch' as const,
        layerId: '0',
        color: '#2563eb',
        linetype: 'Continuous' as const,
        lineweight: -1,
        transparency: 15,
        boundary: outer,
        holes: [holeOuter],
        pattern: 'GRADIENT' as const,
        scale: 200,
        angle: 0,
        hatchStyle: 0,
        gradientType: 'spherical' as const,
        gradientColor1: '#2563eb',
        gradientColor2: '#f8fafc',
        gradientAngle: 45,
        gradientCentered: true,
      },
      {
        id: 'h2',
        type: 'hatch' as const,
        layerId: '0',
        color: '#10b981',
        linetype: 'Continuous' as const,
        lineweight: -1,
        transparency: 0,
        boundary: outer,
        pattern: 'AR-PARQ1' as const,
        scale: 180,
        angle: 15,
        doubleHatch: true,
      },
    ],
  };
  const dxfOut = exportToDxf(hatchDoc);
  const dxfBack = importFromDxf(dxfOut.dxfText || '', 'hatch_check.dxf');
  const impGrad = dxfBack.document?.entities.find((e) => e.type === 'hatch' && e.pattern === 'GRADIENT');
  assert.ok(impGrad && impGrad.type === 'hatch' && impGrad.gradientType === 'spherical');
  const impParq = dxfBack.document?.entities.find((e) => e.type === 'hatch' && e.pattern === 'AR-PARQ1');
  assert.ok(impParq && impParq.type === 'hatch' && impParq.doubleHatch === true);

  const svgOut = exportToSvg(hatchDoc);
  assert.match(svgOut.svgText, /radialGradient/);
  assert.match(svgOut.svgText, /fill-rule="evenodd"/);

  const pdfBytes = generateVectorPdf(hatchDoc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
  });
  assert.ok(pdfBytes.length > 500);
});

test('Universal SI and FPS default AutoCAD block libraries cover all disciplines, INSUNITS auto-scaling, Imperial templates, and UI controls', async () => {
  const {
    UNIVERSAL_BLOCK_CATEGORIES,
    computeBlockInsertUnitFactor,
    createBlankImperialDocument,
    createBlankMetricDocument,
    createUniversalFPSBlocks,
    createUniversalPresetBlocks,
    createUniversalSIBlocks,
    inferBlockUnitInfo,
    installUniversalPresetBlocks,
    scaleBlockDefinition,
  } = await import('../src/engine/templates.ts');
  const { convertDocumentUnits } = await import('../src/engine/units.ts');

  const siBlocks = createUniversalSIBlocks();
  const fpsBlocks = createUniversalFPSBlocks();
  const bothBlocks = createUniversalPresetBlocks('BOTH');

  assert.ok(Object.keys(siBlocks).length >= 30, 'Expected comprehensive SI block library (>=30)');
  assert.ok(Object.keys(fpsBlocks).length >= 30, 'Expected comprehensive FPS block library (>=30)');
  assert.equal(Object.keys(bothBlocks).length, Object.keys(siBlocks).length + Object.keys(fpsBlocks).length);

  // Every SI & FPS block must have valid geometry and complete unit metadata
  const siCats = new Set<string>();
  const fpsCats = new Set<string>();
  for (const blk of Object.values(siBlocks)) {
    assert.equal(blk.unitSystem, 'SI', `SI block ${blk.name} should have unitSystem SI`);
    assert.ok(blk.unit === 'mm' || blk.unit === 'm' || blk.unit === 'cm');
    assert.ok(typeof blk.insunits === 'number' && blk.insunits > 0);
    assert.ok(blk.entities.length > 0, `SI block ${blk.name} should have geometry`);
    siCats.add(blk.category || 'General');
  }
  for (const blk of Object.values(fpsBlocks)) {
    assert.equal(blk.unitSystem, 'FPS', `FPS block ${blk.name} should have unitSystem FPS`);
    assert.ok(blk.unit === 'in' || blk.unit === 'ft');
    assert.ok(blk.insunits === 1 || blk.insunits === 2);
    assert.ok(blk.entities.length > 0, `FPS block ${blk.name} should have geometry`);
    fpsCats.add(blk.category || 'General');
  }

  for (const cat of UNIVERSAL_BLOCK_CATEGORIES) {
    assert.ok(siCats.has(cat), `SI block library should cover discipline category "${cat}"`);
    assert.ok(fpsCats.has(cat), `FPS block library should cover discipline category "${cat}"`);
  }

  // INSUNITS cross-unit insertion scaling (SI <-> FPS)
  assert.ok(Math.abs(computeBlockInsertUnitFactor(fpsBlocks.DOOR_36IN, 'mm') - 25.4) < 1e-6);
  assert.ok(Math.abs(computeBlockInsertUnitFactor(siBlocks.DOOR_900, 'in') - 1 / 25.4) < 1e-6);
  assert.ok(Math.abs(computeBlockInsertUnitFactor(fpsBlocks.TREE_CANOPY_8FT, 'm') - 0.3048) < 1e-6);
  assert.ok(Math.abs(computeBlockInsertUnitFactor(fpsBlocks.STEEL_W12X26, 'ft') - 1 / 12) < 1e-6);
  assert.equal(computeBlockInsertUnitFactor(siBlocks.DOOR_900, 'mm'), 1);
  assert.equal(computeBlockInsertUnitFactor(fpsBlocks.DOOR_36IN, 'in'), 1);

  // Unit inference for untagged legacy block names
  assert.deepEqual(inferBlockUnitInfo({ name: 'CUSTOM_36IN', basePoint: { x: 0, y: 0 }, entities: [] }), {
    unitSystem: 'FPS',
    unit: 'in',
    insunits: 1,
  });
  assert.deepEqual(inferBlockUnitInfo({ name: 'CUSTOM_8FT', basePoint: { x: 0, y: 0 }, entities: [] }), {
    unitSystem: 'FPS',
    unit: 'ft',
    insunits: 2,
  });

  // Explicit geometry conversion helper
  const scaledDoor = scaleBlockDefinition(fpsBlocks.DOOR_36IN, 25.4, 'mm');
  assert.equal(scaledDoor.unitSystem, 'SI');
  assert.equal(scaledDoor.unit, 'mm');
  assert.equal(scaledDoor.insunits, 4);

  // System-specific installation & clean Imperial FPS document templates
  const fpsInDoc = createBlankImperialDocument('Arch_FPS.cadmaster', 'in');
  assert.equal(fpsInDoc.settings.units, 'in');
  assert.equal(fpsInDoc.settings.measurementSystem, 'imperial');
  assert.equal(fpsInDoc.settings.linearUnitFormat, 'Architectural');
  assert.ok(fpsInDoc.blocks.DOOR_36IN && fpsInDoc.blocks.DOOR_900);

  const fpsFtDoc = createBlankImperialDocument('Civil_FPS.cadmaster', 'ft');
  assert.equal(fpsFtDoc.settings.units, 'ft');
  assert.equal(fpsFtDoc.settings.measurementSystem, 'imperial');
  assert.equal(fpsFtDoc.settings.linearUnitFormat, 'Engineering');

  const emptyDoc = { ...createBlankMetricDocument(), blocks: {} };
  const installSiOnly = installUniversalPresetBlocks(emptyDoc, false, 'SI');
  assert.equal(installSiOnly.addedCount, Object.keys(siBlocks).length);
  assert.equal(installSiOnly.nextDoc.blocks.DOOR_36IN, undefined);

  const installFpsAdd = installUniversalPresetBlocks(installSiOnly.nextDoc, false, 'FPS');
  assert.equal(installFpsAdd.addedCount, Object.keys(fpsBlocks).length);
  assert.ok(installFpsAdd.nextDoc.blocks.DOOR_36IN);

  // Document-wide unit conversion preserves target unitSystem on blocks
  const convRes = convertDocumentUnits(fpsInDoc, 'mm', {
    scaleGeometry: true,
    scaleAnnotationStyles: true,
    rescaleGridAndSnap: true,
  });
  assert.equal(convRes.document.blocks.DOOR_36IN.unitSystem, 'SI');
  assert.equal(convRes.document.blocks.DOOR_36IN.unit, 'mm');

  // UI & App wiring verification
  const rightPanelsSrc = readSrc('src/components/RightPanels.tsx');
  assert.match(rightPanelsSrc, /SI Metric/);
  assert.match(rightPanelsSrc, /FPS Imp/);
  assert.match(rightPanelsSrc, /Auto-Scale Units \(INSUNITS\)/);

  const sysModalsSrc = readSrc('src/components/CadSystemModals.tsx');
  assert.match(sysModalsSrc, /Block Unit \(INSUNITS\)/);
  assert.match(sysModalsSrc, /\+FPS/);

  const modalsSrc = readSrc('src/components/CadModals.tsx');
  assert.match(modalsSrc, /fps_in/);
  assert.match(modalsSrc, /fps_ft/);
});







