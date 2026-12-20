import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyExchangeBundleToDoc,
  drawingDocToExchangeBundle,
  exportBundleToAsciiDxf,
  exportBundleToLandXml,
  parseAsciiDxfToBundle,
  parseLandXmlToBundle,
} from '../src/engine/exchangeIr';
import { createBlankDwgDocument } from '../src/engine/templates';

const SAMPLE_LANDXML = `<?xml version="1.0" encoding="UTF-8"?>
<LandXML version="1.2">
  <Units><Metric linearUnit="meter" angularUnit="decimal degrees" /></Units>
  <CoordinateSystem name="EPSG:32645" epsgCode="32645" />
  <CgPoints>
    <CgPoint name="101" code="EG">2512010.5 540020.25 12.4</CgPoint>
    <CgPoint name="102" code="RAIL_CL">2512050.0 540060.0 13.1</CgPoint>
    <CgPoint name="BAD">not_a_number</CgPoint>
  </CgPoints>
  <Alignments>
    <Alignment name="Mainline_CL" staStart="1000">
      <CoordGeom>
        <Line length="100">
          <Start>2512000 540000</Start>
          <End>2512000 540100</End>
        </Line>
        <Spiral rot="cw" length="60" radiusStart="INF" radiusEnd="500" spiType="clothoid">
          <Start>2512000 540100</Start>
          <End>2512020 540155</End>
        </Spiral>
        <Curve rot="cw" radius="500" length="120">
          <Start>2512020 540155</Start>
          <End>2512100 540240</End>
        </Curve>
        <Line><Start>bad</Start></Line>
      </CoordGeom>
      <Profile>
        <ProfAlign name="Mainline_FG">
          <PVI>1000 12.0</PVI>
          <PVI>1150 14.2</PVI>
          <ParaCurve length="80" />
          <PVI>BAD_STA</PVI>
          <PVI>1280 13.5</PVI>
        </ProfAlign>
      </Profile>
    </Alignment>
  </Alignments>
</LandXML>`;

test('parseLandXmlToBundle runs purely in Node without DOMParser and handles N/E, INF spiral, and partial warnings', () => {
  const bundle = parseLandXmlToBundle(SAMPLE_LANDXML);
  assert.equal(bundle.format, 'landxml');
  assert.equal(bundle.units.linear, 'meter');
  assert.equal(bundle.crsCode, 'EPSG:32645');
  assert.equal(bundle.surfacePoints.length, 2);
  // Default LandXML order: N E Z -> x = Easting, y = Northing
  assert.equal(bundle.surfacePoints[0].x, 540020.25);
  assert.equal(bundle.surfacePoints[0].y, 2512010.5);
  assert.equal(bundle.surfacePoints[0].z, 12.4);

  assert.equal(bundle.alignments.length, 1);
  const aln = bundle.alignments[0];
  assert.equal(aln.name, 'Mainline_CL');
  assert.equal(aln.staStart, 1000);
  assert.equal(aln.coordGeom.length, 3);
  assert.equal(aln.coordGeom[1].kind, 'SPIRAL');
  assert.equal(aln.coordGeom[1].radiusStartM, undefined);
  assert.equal(aln.coordGeom[1].radiusEndM, 500);
  assert.equal(aln.coordGeom[2].kind, 'CURVE');
  assert.equal(aln.coordGeom[2].clockwise, true);

  assert.equal(bundle.profiles.length, 1);
  assert.equal(bundle.profiles[0].pvis.length, 3);
  assert.equal(bundle.profiles[0].pvis[1].curveKind, 'PARABOLIC');
  assert.equal(bundle.profiles[0].pvis[1].curveLengthM, 80);

  // Partial failure tolerance: 3 malformed entries logged as warnings without aborting valid data
  assert.ok(bundle.warnings.some((w) => w.code === 'INVALID_CGPOINT'));
  assert.ok(bundle.warnings.some((w) => w.code === 'INVALID_COORDGEOM'));
  assert.ok(bundle.warnings.some((w) => w.code === 'INVALID_PVI'));
});

test('Swap E/N guard and Auto Base Origin offset preserve precision on round-trip export', () => {
  const swapped = parseLandXmlToBundle(SAMPLE_LANDXML, { swapEN: true });
  assert.equal(swapped.surfacePoints[0].x, 2512010.5);
  assert.equal(swapped.surfacePoints[0].y, 540020.25);

  const local = parseLandXmlToBundle(SAMPLE_LANDXML, { autoBaseOrigin: true });
  assert.ok(local.baseOrigin, 'Expected large UTM coordinates to trigger baseOrigin');
  assert.ok(Math.abs(local.surfacePoints[0].x) < 1000);
  assert.ok(Math.abs(local.surfacePoints[0].y) < 1000);

  // Round-trip export restores full UTM coordinates
  const exportedXml = exportBundleToLandXml(local);
  const reimported = parseLandXmlToBundle(exportedXml);
  assert.ok(Math.abs(reimported.surfacePoints[0].x - 540020.25) < 0.05);
  assert.ok(Math.abs(reimported.surfacePoints[0].y - 2512010.5) < 0.05);
});

test('ASCII DXF import/export handles POINT, LINE, ARC, LWPOLYLINE bulge curves, and Profile View scaling', () => {
  const sourceBundle = parseLandXmlToBundle(SAMPLE_LANDXML);
  const dxf = exportBundleToAsciiDxf(sourceBundle, undefined, {
    profileVerticalExaggeration: 10,
    profileViewOrigin: { x: 0, y: -300 },
  });
  assert.match(dxf, /0\nPOINT/);
  assert.match(dxf, /C-SURVEY-PT/);
  assert.match(dxf, /C-ALIGN-CL/);
  assert.match(dxf, /C-PROF-FG/);
  assert.match(dxf, /LWPOLYLINE/);

  // Direct LWPOLYLINE bulge parsing test (semi-circle bulge = 1.0 -> radius = chord / 2)
  const bulgeDxf = [
    '0', 'SECTION', '2', 'ENTITIES',
    '0', 'POINT', '8', 'C-SURVEY-PT', '10', '10', '20', '20', '30', '5.5',
    '0', 'LWPOLYLINE', '8', 'C-ALIGN-CL', '90', '2', '70', '0',
    '10', '0', '20', '0', '42', '1',
    '10', '100', '20', '0',
    '0', 'ARC', '8', 'C-ALIGN-CL', '10', '50', '20', '50', '40', '25', '50', '0', '51', '90',
    '0', 'ENDSEC', '0', 'EOF',
  ].join('\n');

  const parsed = parseAsciiDxfToBundle(bulgeDxf);
  assert.equal(parsed.format, 'dxf');
  assert.equal(parsed.surfacePoints.length, 1);
  assert.equal(parsed.surfacePoints[0].z, 5.5);

  const plineAln = parsed.alignments.find((a) => a.name.includes('PLINE'));
  assert.ok(plineAln);
  assert.equal(plineAln.coordGeom[0].kind, 'CURVE');
  assert.ok(Math.abs((plineAln.coordGeom[0].radiusM ?? 0) - 50) < 0.01);

  const chainAln = parsed.alignments.find((a) => a.name.includes('CHAIN'));
  assert.ok(chainAln);
  assert.equal(chainAln.coordGeom[0].kind, 'CURVE');
  assert.equal(chainAln.coordGeom[0].radiusM, 25);
});

test('drawingDocToExchangeBundle and applyExchangeBundleToDoc preserve COGO, Alignments, Profiles, and Panorama warnings', () => {
  const doc = createBlankDwgDocument('Exchange Test');
  const bundle = parseLandXmlToBundle(SAMPLE_LANDXML, { autoBaseOrigin: true });
  const applied = applyExchangeBundleToDoc(doc, bundle);

  assert.equal(applied.importedPoints, 2);
  assert.equal(applied.importedAlignments, 1);
  assert.equal(applied.importedProfiles, 1);
  assert.ok((applied.doc.civilEventLog || []).some((e) => e.level === 'warning'));

  const backBundle = drawingDocToExchangeBundle(applied.doc, 'landxml');
  assert.equal(backBundle.surfacePoints.length, 2);
  assert.equal(backBundle.alignments.length, 1);
  assert.equal(backBundle.profiles.length, 1);
});
