import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_FILE_FORMAT_OPTIONS,
  applyFormatExtension,
  buildPreviewSvgForDoc,
  buildTreeFromLocalFiles,
  detectDwgHeaderVersion,
  filterAndSortEntries,
  formatBytes,
  getFileExtension,
  getSaveFormatOption,
  getVirtualNodeEntries,
  inferInitialSaveFormat,
  matchesOpenFileFilter,
  resolveFilenameInput,
  sanitizeSaveStem,
  type OpenBrowserEntry,
} from '../src/engine/openFileBrowser';
import { createBuildingPlanDocument, createBlankMetricDocument } from '../src/engine/templates';

function makeEntry(overrides: Partial<OpenBrowserEntry> & { name: string }): OpenBrowserEntry {
  return {
    id: overrides.id || `id_${overrides.name}`,
    kind: overrides.kind || 'file',
    name: overrides.name,
    path: overrides.path || overrides.name,
    source: overrides.source || 'local_folder',
    extension: overrides.extension ?? getFileExtension(overrides.name),
    sizeBytes: overrides.sizeBytes,
    modifiedAt: overrides.modifiedAt,
    description: overrides.description,
  };
}

test('openFileBrowser extracts extensions, filters by type, and keeps folders visible', () => {
  const entries: OpenBrowserEntry[] = [
    makeEntry({ name: 'Structural', kind: 'folder', extension: '' }),
    makeEntry({ name: 'Station.dwg', sizeBytes: 2400 }),
    makeEntry({ name: 'Alignment.dxf', sizeBytes: 1200 }),
    makeEntry({ name: 'Project.cmd', sizeBytes: 900 }),
    makeEntry({ name: 'Render.png', sizeBytes: 5000 }),
    makeEntry({ name: 'Sheet.pdf', sizeBytes: 3100 }),
    makeEntry({ name: 'notes.txt', sizeBytes: 120 }),
  ];

  assert.equal(matchesOpenFileFilter(entries[0], 'dwg'), true); // folder stays visible
  assert.equal(matchesOpenFileFilter(entries[1], 'dwg'), true);
  assert.equal(matchesOpenFileFilter(entries[2], 'dwg'), false);
  assert.equal(matchesOpenFileFilter(entries[4], 'images'), true);
  assert.equal(matchesOpenFileFilter(entries[5], 'all_cad'), true);
  assert.equal(matchesOpenFileFilter(entries[6], 'all_cad'), false);
  assert.equal(matchesOpenFileFilter(entries[6], 'all'), true);

  const sortedBySizeDesc = filterAndSortEntries(entries, {
    filterId: 'all',
    sortBy: 'sizeBytes',
    sortDir: 'desc',
  });
  assert.equal(sortedBySizeDesc[0].name, 'Structural'); // folder always first
  assert.equal(sortedBySizeDesc[1].name, 'Render.png');
  assert.equal(sortedBySizeDesc[sortedBySizeDesc.length - 1].name, 'notes.txt');

  const searched = filterAndSortEntries(entries, {
    filterId: 'all_cad',
    searchQuery: 'align',
  });
  assert.deepEqual(
    searched.map((e) => e.name),
    ['Alignment.dxf']
  );
});

test('openFileBrowser resolves filename input with exact, stem, and filter-extension matching', () => {
  const entries: OpenBrowserEntry[] = [
    makeEntry({ name: 'Floor_Plan.dwg' }),
    makeEntry({ name: 'Track_Layout.dxf' }),
    makeEntry({ name: 'Bridge.cmd' }),
  ];
  assert.equal(resolveFilenameInput('floor_plan.dwg', entries, 'all_cad')?.name, 'Floor_Plan.dwg');
  assert.equal(resolveFilenameInput('Track_Layout', entries, 'dxf')?.name, 'Track_Layout.dxf');
  assert.equal(resolveFilenameInput('bri', entries, 'all_cad')?.name, 'Bridge.cmd');
  assert.equal(resolveFilenameInput('missing.dwg', entries, 'all_cad'), null);
});

test('openFileBrowser builds nested virtual directory trees from File webkitRelativePath', () => {
  const makeFile = (name: string, relPath: string, size = 10) => {
    const f = new File([new Uint8Array(size)], name, { type: 'application/octet-stream' });
    Object.defineProperty(f, 'webkitRelativePath', { value: relPath });
    return f;
  };
  const files = [
    makeFile('Master.dwg', 'RailwayProject/Master.dwg', 200),
    makeFile('Turnout.dxf', 'RailwayProject/Tracks/Turnout.dxf', 150),
    makeFile('Pier.cmd', 'RailwayProject/Bridges/Sub/Pier.cmd', 120),
  ];

  const root = buildTreeFromLocalFiles(files);
  assert.equal(root.name, 'RailwayProject');
  const top = getVirtualNodeEntries(root, []);
  assert.deepEqual(
    top.entries.filter((e) => e.kind === 'folder').map((e) => e.name).sort(),
    ['Bridges', 'Tracks']
  );
  assert.deepEqual(
    top.entries.filter((e) => e.kind === 'file').map((e) => e.name),
    ['Master.dwg']
  );

  const sub = getVirtualNodeEntries(root, ['Bridges', 'Sub']);
  assert.equal(sub.entries.length, 1);
  assert.equal(sub.entries[0].name, 'Pier.cmd');
});

test('openFileBrowser detects DWG binary header versions, formats sizes, and renders safe SVG previews', () => {
  const enc = new TextEncoder();
  assert.equal(detectDwgHeaderVersion(enc.encode('AC1032...')), 'AutoCAD 2018 / 2021 / 2024');
  assert.equal(detectDwgHeaderVersion(enc.encode('AC1027')), 'AutoCAD 2013');
  assert.equal(detectDwgHeaderVersion(enc.encode('AC1015')), 'AutoCAD 2000');
  assert.equal(detectDwgHeaderVersion(enc.encode('BAD')), null);

  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(3 * 1024 * 1024), '3.00 MB');

  const plan = createBuildingPlanDocument();
  const svg = buildPreviewSvgForDoc(plan);
  assert.ok(svg && svg.includes('<svg'), 'Expected SVG preview for building plan');

  const blank = createBlankMetricDocument();
  assert.equal(buildPreviewSvgForDoc(blank), null);
});

test('saveFileBrowser defines unique format options and resolves defaults cleanly', () => {
  assert.ok(SAVE_FILE_FORMAT_OPTIONS.length >= 15);
  const ids = new Set(SAVE_FILE_FORMAT_OPTIONS.map((o) => o.id));
  assert.equal(ids.size, SAVE_FILE_FORMAT_OPTIONS.length);

  assert.equal(getSaveFormatOption('dwg_2018').ext, 'dwg');
  assert.equal(getSaveFormatOption('dxf_r12').ext, 'dxf');
  assert.equal(getSaveFormatOption('cmd').isEditable, true);
  assert.equal(getSaveFormatOption('pdf').isEditable, false);
  assert.equal(getSaveFormatOption('png').isEditable, false);

  assert.equal(inferInitialSaveFormat('Bridge.dxf'), 'dxf_2018');
  assert.equal(inferInitialSaveFormat('Plan.cmd'), 'cmd');
  assert.equal(inferInitialSaveFormat('Unknown.xyz'), 'dwg_2018');
  assert.equal(inferInitialSaveFormat('Bridge.dwg', 'dxf_2007'), 'dxf_2007');
  assert.equal(inferInitialSaveFormat('Bridge.dxf', 'not_a_real_format'), 'dxf_2018');
});

test('saveFileBrowser sanitizes filenames and swaps extensions while preserving stem', () => {
  assert.equal(sanitizeSaveStem('  My:Plan/v2?.dwg  '), 'My_Plan_v2_');
  assert.equal(sanitizeSaveStem('Station.dxf'), 'Station');
  assert.equal(sanitizeSaveStem('   '), 'Drawing1');
  assert.equal(sanitizeSaveStem('.dwg'), 'Drawing1');

  assert.equal(applyFormatExtension('Station.dwg', 'dxf'), 'Station.dxf');
  assert.equal(applyFormatExtension('Tower:Block', 'cmd'), 'Tower_Block.cmd');
  assert.equal(applyFormatExtension('Sheet1.pdf', 'png'), 'Sheet1.png');
});

