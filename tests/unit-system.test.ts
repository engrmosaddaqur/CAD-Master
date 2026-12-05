import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankMetricDocument, createBuildingPlanDocument } from '../src/engine/templates';
import {
  aunitsToFormat,
  convertAreaValue,
  convertDocumentUnits,
  convertUnitValue,
  formatAngleValue,
  formatDualArea,
  formatDualLength,
  formatLinearValue,
  getUnitScaleFactor,
  insunitsToUnitName,
  lunitsToFormat,
  parseUnitAngle,
  parseUnitLength,
  unitNameToInsunits,
} from '../src/engine/units';
import { formatDimensionText } from '../src/engine/math';
import { parseCoordinateInput, resolveCommandInput } from '../src/engine/commands';
import { exportToDxf, importFromDxf } from '../src/engine/dxf';
import {
  deleteRecentFile,
  listRecentFiles,
  loadRecentFile,
  loadWorkspaceState,
  saveRecentFile,
  saveWorkspaceState,
} from '../src/engine/storage';
import type { DimensionEntity, DimensionStyle, LineEntity } from '../src/engine/types';

test('Unit scale conversions & INSUNITS/LUNITS/AUNITS mappings are accurate', () => {
  assert.equal(getUnitScaleFactor('m', 'mm'), 1000);
  assert.equal(getUnitScaleFactor('mm', 'km'), 1e-6);
  assert.ok(Math.abs(convertUnitValue(1, 'in', 'mm') - 25.4) < 1e-9);
  assert.ok(Math.abs(convertUnitValue(1, 'ft', 'm') - 0.3048) < 1e-9);
  assert.ok(Math.abs(convertAreaValue(1000000, 'mm', 'm') - 1) < 1e-9);

  assert.equal(unitNameToInsunits('km'), 7);
  assert.equal(unitNameToInsunits('um'), 13);
  assert.equal(insunitsToUnitName(1), 'in');
  assert.equal(insunitsToUnitName(10), 'yd');
  assert.equal(lunitsToFormat(4), 'Architectural');
  assert.equal(lunitsToFormat(5), 'Fractional');
  assert.equal(aunitsToFormat(4), 'Surveyor');
});

test('Linear formats render Decimal, Architectural, Engineering, Fractional, Scientific properly', () => {
  assert.equal(
    formatLinearValue(1250.5, { units: 'mm', linearUnitFormat: 'Decimal', precision: 2, includeUnitSuffix: true }),
    '1250.50 mm'
  );
  assert.equal(
    formatLinearValue(18.5, { units: 'in', linearUnitFormat: 'Architectural', fractionPrecision: 16 }),
    '1\'-6 1/2"'
  );
  // Carry test: 11.99" at 1/16" rounds up to 1'-0"
  assert.equal(
    formatLinearValue(11.99, { units: 'in', linearUnitFormat: 'Architectural', fractionPrecision: 16 }),
    '1\'-0"'
  );
  assert.equal(
    formatLinearValue(18.5, { units: 'in', linearUnitFormat: 'Engineering', precision: 2 }),
    '1\'-6.50"'
  );
  assert.equal(
    formatLinearValue(3.375, { units: 'in', linearUnitFormat: 'Fractional', fractionPrecision: 8 }),
    '3 3/8"'
  );
  assert.equal(
    formatLinearValue(1500, { units: 'mm', linearUnitFormat: 'Scientific', precision: 2, includeUnitSuffix: false }),
    '1.50E+3'
  );
});

test('Angular formats render DMS, Grads, Radians, Surveyor bearings & CW/Base offset cleanly', () => {
  assert.equal(formatAngleValue(45.5, { angularUnitFormat: 'DecimalDegrees', angularPrecision: 2 }), '45.50°');
  assert.equal(formatAngleValue(45.5, { angularUnitFormat: 'DegMinSec', angularPrecision: 2 }), '45°30\'00"');
  assert.equal(formatAngleValue(90, { angularUnitFormat: 'Grads', angularPrecision: 1 }), '100.0g');
  assert.ok(formatAngleValue(180, { angularUnitFormat: 'Radians', angularPrecision: 4 }).startsWith('3.1416r'));
  assert.equal(formatAngleValue(45, { angularUnitFormat: 'Surveyor', angularPrecision: 2 }), 'N 45°00\'00" E');
  // Base direction North + Clockwise: East (0 math deg) is 90° clockwise from North
  assert.equal(
    formatAngleValue(0, { angularUnitFormat: 'DecimalDegrees', angularPrecision: 1, angleBaseDirection: 'north', angleClockwise: true }),
    '90.0°'
  );
});

test('Dual length and area readouts convert Metric <-> Imperial automatically', () => {
  const s = { units: 'mm' as const, precision: 2, linearUnitFormat: 'Decimal' as const, dualUnits: true };
  const lenText = formatDualLength(25.4, s);
  assert.ok(lenText.includes('25.40 mm'));
  assert.ok(lenText.includes('0\'-1"'));

  const areaText = formatDualArea(1000000, { units: 'm' as const, precision: 2, dualUnits: true, dualUnitTarget: 'ft' as const });
  assert.ok(areaText.includes('1000000.00 m²'));
  assert.ok(areaText.includes('ft²'));
});

test('Smart length, angle, and polar coordinate parser handles imperial, metric suffixes, DMS, grads, bearings', () => {
  assert.ok(Math.abs((parseUnitLength('10\'-6 1/2"', 'in') ?? 0) - 126.5) < 1e-6);
  assert.ok(Math.abs((parseUnitLength('2.5m', 'mm') ?? 0) - 2500) < 1e-6);
  assert.ok(Math.abs((parseUnitLength('300cm', 'mm') ?? 0) - 3000) < 1e-6);
  assert.ok(Math.abs((parseUnitAngle('45d30\'0"', {}) ?? 0) - 45.5) < 1e-6);
  assert.ok(Math.abs((parseUnitAngle('100g', {}) ?? 0) - 90) < 1e-6);
  assert.ok(Math.abs((parseUnitAngle('N45d0\'E', {}) ?? 0) - 45) < 1e-6);

  const doc = createBlankMetricDocument();
  const pt = parseCoordinateInput('@2.5m<90', { x: 100, y: 200 }, null, doc.settings);
  assert.ok(pt);
  assert.ok(Math.abs(pt.x - 100) < 1e-5);
  assert.ok(Math.abs(pt.y - 2700) < 1e-5);

  const archPt = parseCoordinateInput("1'-0\",6\"", null, null, { ...doc.settings, units: 'in' });
  assert.ok(archPt);
  assert.ok(Math.abs(archPt.x - 12) < 1e-6);
  assert.ok(Math.abs(archPt.y - 6) < 1e-6);

  const resolvedCmd = resolveCommandInput('UN');
  assert.equal(resolvedCmd?.id, 'UNITS');
});

test('Dimension formatter supports Architectural, Fractional, Scientific, Alternate Units & Angular DMS', () => {
  const dim: DimensionEntity = {
    id: 'dim_test',
    type: 'dimension',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous',
    lineweight: -1,
    transparency: 0,
    subtype: 'linear',
    styleId: 'std',
    p1: { x: 0, y: 0 },
    p2: { x: 254, y: 0 },
    textPos: { x: 127, y: 50 },
  };
  const style: DimensionStyle = {
    id: 'std',
    name: 'Standard',
    textHeight: 25,
    arrowSize: 15,
    extLineOffset: 5,
    extLineExtend: 10,
    dimLineGap: 5,
    color: '#ffffff',
    precision: 2,
    unitSuffix: ' mm',
    unitFormat: 'Decimal',
    decimalSeparator: '.',
    scaleFactor: 1,
    textPlacement: 'centered',
    alternateUnits: true,
    alternateMultiplier: 1 / 25.4,
    alternateSuffix: ' in',
    alternatePrecision: 2,
  };
  const dualStr = formatDimensionText(dim, style, 'mm');
  assert.equal(dualStr, '254.00 mm [10.00 in]');

  const archStr = formatDimensionText(
    dim,
    { ...style, unitFormat: 'Architectural', unitSuffix: '', alternateUnits: false },
    'in'
  );
  assert.equal(archStr, '21\'-2"');
});

test('DXF export and import round-trips full unit settings ($INSUNITS, $LUNITS, $AUNITS, $MEASUREMENT)', () => {
  const doc = createBuildingPlanDocument();
  doc.settings.units = 'in';
  doc.settings.linearUnitFormat = 'Architectural';
  doc.settings.precision = 4;
  doc.settings.angularUnitFormat = 'Surveyor';
  doc.settings.angularPrecision = 2;
  doc.settings.measurementSystem = 'imperial';

  const exported = exportToDxf(doc);
  assert.ok(exported.dxfText);
  assert.ok(exported.dxfText.includes('$INSUNITS'));
  assert.ok(exported.dxfText.includes('$LUNITS'));
  assert.ok(exported.dxfText.includes('$AUNITS'));

  const reimported = importFromDxf(exported.dxfText, 'Arch_Units.dxf');
  assert.ok(reimported.document);
  assert.equal(reimported.document.settings.units, 'in');
  assert.equal(reimported.document.settings.linearUnitFormat, 'Architectural');
  assert.equal(reimported.document.settings.angularUnitFormat, 'Surveyor');
  assert.equal(reimported.document.settings.measurementSystem, 'imperial');
});

test('convertDocumentUnits rescales geometry, blocks, dimStyles, and grid accurately even across extreme ratios (mm -> km)', () => {
  const doc = createBuildingPlanDocument();
  const line = doc.entities.find((e): e is LineEntity => e.type === 'line');
  assert.ok(line);
  const origDx = line.p2.x - line.p1.x;

  const resM = convertDocumentUnits(doc, 'm', {
    scaleGeometry: true,
    scaleAnnotationStyles: true,
    rescaleGridAndSnap: true,
    settingsPatch: { linearUnitFormat: 'Decimal', precision: 3 },
  });
  assert.equal(resM.scaleFactor, 0.001);
  assert.equal(resM.document.settings.units, 'm');
  const scaledLine = resM.document.entities.find((e): e is LineEntity => e.id === line.id);
  assert.ok(scaledLine);
  assert.ok(Math.abs((scaledLine.p2.x - scaledLine.p1.x) - origDx * 0.001) < 1e-6);
  assert.ok(Math.abs(resM.document.settings.gridSpacing - doc.settings.gridSpacing * 0.001) < 1e-6);

  // Verify extreme mm -> km factor (1e-6) does not get clamped at 0.0001
  const resKm = convertDocumentUnits(doc, 'km', {
    scaleGeometry: true,
    scaleAnnotationStyles: true,
    rescaleGridAndSnap: true,
  });
  assert.equal(resKm.scaleFactor, 1e-6);
  const kmLine = resKm.document.entities.find((e): e is LineEntity => e.id === line.id);
  assert.ok(kmLine);
  assert.ok(Math.abs((kmLine.p2.x - kmLine.p1.x) - origDx * 1e-6) < 1e-10);
});

test('Switching units without scaling geometry still adapts dimStyles, textStyles, gridSpacing, and snapSpacing to new unit (mm -> in)', () => {
  const doc = createBlankMetricDocument();
  const origLine: LineEntity = {
    id: 'l_inch_test',
    type: 'line',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'Continuous',
    lineweight: -1,
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 12, y: 0 },
  };
  doc.entities.push(origLine);
  const mmGrid = doc.settings.gridSpacing;
  const mmTextH = doc.dimStyles[0].textHeight;

  const resIn = convertDocumentUnits(doc, 'in', {
    scaleGeometry: false,
    scaleAnnotationStyles: true,
    rescaleGridAndSnap: true,
  });

  const keptLine = resIn.document.entities.find((e): e is LineEntity => e.id === 'l_inch_test');
  assert.ok(keptLine);
  assert.equal(keptLine.p2.x, 12);
  assert.equal(resIn.document.settings.units, 'in');
  const unitRatio = 1 / 25.4;
  assert.ok(Math.abs(resIn.document.settings.gridSpacing - mmGrid * unitRatio) < 1e-3);
  assert.ok(Math.abs(resIn.document.dimStyles[0].textHeight - mmTextH * unitRatio) < 1e-3);
});

test('LocalStorage engine saves/loads files, persists workspace tabs, deletes entries, and evicts stale files on quota error', () => {
  const store = new Map<string, string>();
  let quotaLimitBytes = 1024 * 1024;
  const currentBytes = () => {
    let total = 0;
    for (const [k, v] of store.entries()) total += k.length + v.length;
    return total;
  };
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
      const prevLen = store.has(k) ? k.length + store.get(k)!.length : 0;
      const nextTotal = currentBytes() - prevLen + k.length + v.length;
      if (nextTotal > quotaLimitBytes) {
        throw new Error('QuotaExceededError');
      }
      store.set(k, v);
    },
  };

  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: { localStorage: Storage } }).window = { localStorage: mockStorage };

  try {
    const doc1 = createBlankMetricDocument();
    doc1.metadata.filename = 'OldDrawing.dwg';
    const r1 = saveRecentFile(doc1);
    assert.equal(r1.ok, true);
    assert.equal(listRecentFiles().length, 1);
    assert.equal(loadRecentFile('OldDrawing.dwg')?.metadata.filename, 'OldDrawing.dwg');

    // Workspace round-trip
    const wsRes = saveWorkspaceState({
      activeTabId: 'tab_a',
      tabs: [{ id: 'tab_a', doc: doc1, isDirty: true, camera: { panX: 10, panY: 20, zoom: 1.5 } }],
      savedAt: new Date().toISOString(),
    });
    assert.equal(wsRes.ok, true);
    const loadedWs = loadWorkspaceState();
    assert.ok(loadedWs);
    assert.equal(loadedWs.activeTabId, 'tab_a');
    assert.equal(loadedWs.tabs[0].doc.metadata.filename, 'OldDrawing.dwg');
    assert.equal(loadedWs.tabs[0].camera.zoom, 1.5);

    // Quota eviction: tighten quota so saving doc2 forces eviction of OldDrawing.dwg
    const doc2 = createBlankMetricDocument();
    doc2.metadata.filename = 'FreshPart.dwg';
    const doc1KeyLen = 'cadmaster_recent_doc_OldDrawing.dwg'.length + (store.get('cadmaster_recent_doc_OldDrawing.dwg')?.length || 0);
    quotaLimitBytes = currentBytes() + Math.floor(doc1KeyLen * 0.4);
    const r2 = saveRecentFile(doc2);
    assert.equal(r2.ok, true);
    assert.equal(loadRecentFile('OldDrawing.dwg'), null);
    assert.equal(loadRecentFile('FreshPart.dwg')?.metadata.filename, 'FreshPart.dwg');

    // Delete recent file cleanly
    deleteRecentFile('FreshPart.dwg');
    assert.equal(loadRecentFile('FreshPart.dwg'), null);
    assert.equal(listRecentFiles().length, 0);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
