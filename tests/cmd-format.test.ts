import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  CMD_FORMAT_MAGIC,
  CMD_FORMAT_VERSION,
  ensureCmdFilename,
  ensureDefaultDwgFilename,
  isCmdFormatPayload,
  parseCmdDocument,
  serializeCmdDocument,
} from '../src/engine/cmdFormat';
import {
  inferEditableDiskFormat,
  normalizeSaveFilename,
} from '../src/engine/localFile';
import {
  createBlankMetricDocument,
  createBuildingPlanDocument,
  createMechanicalFlangeDocument,
  createRailwayLayoutDocument,
} from '../src/engine/templates';

test('CAD MASTER .cmd format serializes, validates checksum, detects tampering, and round-trips losslessly', () => {
  const sample = createBuildingPlanDocument();
  const raw = serializeCmdDocument(sample);

  assert.equal(isCmdFormatPayload(raw), true);
  const parsed = parseCmdDocument(raw);
  assert.equal(parsed.envelope.magic, CMD_FORMAT_MAGIC);
  assert.equal(parsed.envelope.format, 'cmd');
  assert.equal(parsed.envelope.version, CMD_FORMAT_VERSION);
  assert.equal(parsed.checksumValid, true);
  assert.equal(parsed.document.metadata.filename, 'Building_Plan.cmd');
  assert.equal(parsed.document.entities.length, sample.entities.length);
  assert.equal(parsed.document.layers.length, sample.layers.length);
  assert.equal(parsed.envelope.stats.entityCount, sample.entities.length);

  // Tamper detection
  const tamperedObj = JSON.parse(raw);
  tamperedObj.document.metadata.author = 'External Tamper';
  const tampered = parseCmdDocument(JSON.stringify(tamperedObj));
  assert.equal(tampered.checksumValid, false);

  // Invalid signature rejection
  assert.throws(() => parseCmdDocument(JSON.stringify({ format: 'other' })), /signature header/);
});

test('Default file format is .dwg while .cmd is registered as CAD MASTER native format', () => {
  assert.equal(createBlankMetricDocument().metadata.filename, 'Drawing1.dwg');
  assert.equal(createBuildingPlanDocument().metadata.filename, 'Building_Plan.dwg');
  assert.equal(createMechanicalFlangeDocument().metadata.filename, 'Mechanical_Flange.dwg');
  assert.equal(createRailwayLayoutDocument().metadata.filename, 'Railway_Turnout_BG.dwg');

  assert.equal(ensureDefaultDwgFilename('Highway.cmd'), 'Highway.dwg');
  assert.equal(ensureCmdFilename('Highway.dwg'), 'Highway.cmd');
  assert.equal(inferEditableDiskFormat('Bridge_Design.cmd'), 'cmd');
  assert.equal(inferEditableDiskFormat('Bridge_Design.dwg'), 'dwg');
  assert.equal(normalizeSaveFilename('TrackPlan.dwg', 'cmd'), 'TrackPlan.cmd');
  assert.equal(normalizeSaveFilename('TrackPlan.cmd', 'dwg'), 'TrackPlan.dwg');
});

test('Studio shell components use 100% own CAD MASTER icons with zero Lucide imports', () => {
  const studioDir = 'src/components/studio';
  const files = fs.readdirSync(studioDir).filter((f) => f.endsWith('.tsx'));
  assert.ok(files.includes('StudioFileIcons.tsx'));
  assert.ok(files.includes('StudioIcons.tsx'));
  for (const file of files) {
    const src = fs.readFileSync(`${studioDir}/${file}`, 'utf8');
    assert.equal(
      src.includes('lucide-react'),
      false,
      `${file} should use CAD MASTER own icons instead of lucide-react`
    );
  }
});
