import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('Civil3DToolspace matches Autodesk Civil 3D 2027 Prospector, vertical tabs, and edge strips', () => {
  const src = read('src/components/Civil3DToolspace.tsx');
  const requiredNodes = [
    'TOOLSPACE',
    'Active Drawing View',
    'Master View',
    'Points',
    'Point Groups',
    'Surfaces',
    'Alignments',
    'Feature Lines',
    'Sites',
    'Catchments',
    'Channels',
    'Stormwater Controls',
    'Pipe Networks',
    'Pressure Networks',
    'Bridges',
    'Turnouts and Cross...',
    'Corridors',
    'Assemblies',
    'Subassemblies',
    'Intersections',
    'Survey',
    'View Frame Groups',
    'Data Shortcuts []',
    'Ponds',
    'Prospector',
    'Settings',
    'Toolbox',
    'Tool Palettes',
    'Civil Metric Subassemblies',
    'Layer Properties Manager',
    'Properties',
    'QuickCalc',
    'External References',
  ];
  for (const label of requiredNodes) {
    assert.ok(src.includes(label), `Civil3DToolspace should include "${label}"`);
  }
});

test('CadRibbon defines Civil 3D 2027 tab bar and Home ribbon panels', () => {
  const src = read('src/components/CadRibbon.tsx');
  const tabStart = src.indexOf('const CIVIL3D_RIBBON_TABS');
  assert.ok(tabStart > 0, 'CadRibbon should define CIVIL3D_RIBBON_TABS');
  const tabSlice = src.slice(tabStart, tabStart + 600);

  const expectedTabs = [
    "'Home'",
    "'Insert'",
    "'Annotate'",
    "'Modify'",
    "'Analyze'",
    "'View'",
    "'Manage'",
    "'Output'",
    "'Survey'",
    "'Rail'",
    "'Transparent'",
    "'InfraWorks'",
    "'Collaborate'",
    "'Help'",
    "'Add-ins'",
    "'Express Tools'",
    "'Featured Apps'",
  ];
  let prev = -1;
  for (const tab of expectedTabs) {
    const idx = tabSlice.indexOf(tab);
    assert.ok(idx > prev, `Expected ${tab} in CIVIL3D_RIBBON_TABS in screenshot order`);
    prev = idx;
  }

  for (const panelTitle of [
    "title: 'Palettes'",
    "title: 'Explore'",
    "title: 'Create Ground Data'",
    "title: 'Create Design'",
    "title: 'Profile & Section Views'",
    "title: 'Draw'",
    "title: 'Modify'",
    "title: 'Layers'",
    "title: 'Clipboard'",
  ]) {
    assert.ok(src.includes(panelTitle), `Expected Civil 3D Home panel ${panelTitle}`);
  }
});

test('TopChrome civilMenus matches Civil 3D 2027 order with Express left of Help', () => {
  const src = read('src/components/TopChrome.tsx');
  const start = src.indexOf('const civilMenus:');
  assert.ok(start > 0, 'TopChrome should define civilMenus');
  const slice = src.slice(start, src.indexOf('const activeMenus ='));

  const expected = [
    'File:',
    'Edit:',
    'View:',
    'Insert:',
    'General:',
    'Survey:',
    "'Lines/Curves':",
    'Parcels:',
    'Grading:',
    'Alignments:',
    'Profiles:',
    'Corridors:',
    'Sections:',
    'Pipes:',
    'Annotation:',
    'Inquiry:',
    'Window:',
    'Express:',
    'Help:',
  ];
  let prev = -1;
  for (const key of expected) {
    const idx = slice.indexOf(key);
    assert.ok(idx > prev, `Expected ${key} in civilMenus in screenshot order`);
    prev = idx;
  }
});

test('App.tsx mounts left-docked Civil3DToolspace and right-edge strip in 3D World workspace', () => {
  const src = read('src/App.tsx');
  assert.ok(src.includes('<Civil3DToolspace'), 'App.tsx must mount Civil3DToolspace');
  assert.ok(src.includes('<Civil3DRightEdgeStrip'), 'App.tsx must mount Civil3DRightEdgeStrip');
  const tsIdx = src.indexOf('<Civil3DToolspace');
  const vpIdx = src.indexOf('<Viewport3D');
  const rsIdx = src.indexOf('<Civil3DRightEdgeStrip');
  assert.ok(tsIdx > 0 && vpIdx > tsIdx && rsIdx > vpIdx, 'Toolspace left, Viewport3D center, QuickCalc strip right');
  assert.ok(src.includes("visualStyle: '2d_wireframe'") && src.includes("visualStyle3d: 'wireframe_3d'"));
  assert.ok(src.includes("projection3d: 'orthographic'"));
  assert.ok(src.includes("viewRotationDeg: 0"));
  assert.ok(src.includes("setModuleMode(isWorld3d ? '2d' : profile.moduleMode)"));
  assert.ok(src.includes("bootIsWorld3d ? '2d' : bootWorkspaceProfile.moduleMode"));
  assert.ok(src.includes("preset: 'top'"));
  assert.ok(src.includes("changeModuleMode('3d');"));

  const vpSrc = read('src/components/Viewport3D.tsx');
  assert.ok(vpSrc.includes("isWorld3dWorkspace ? 'Top' : 'SW Isometric'"));
  assert.ok(vpSrc.includes("isWorld3dMountRef.current ? 'top' : 'sw_iso'"));
  assert.ok(vpSrc.includes("? '2D Wireframe'"));
  assert.ok(vpSrc.includes("scene.background = new THREE.Color('#212830')"));
  assert.ok(
    !vpSrc.includes("if (prevCivilCountRef.current === 0 && totalCivilCount > 0 && hasCivilData)"),
    'Viewport3D must not hijack Top View back to sw_iso when civil data loads'
  );
});
