import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
  DEFAULT_MODEL_WORKSPACE_BG,
  MODEL_WORKSPACE_BG_PRESETS,
  isLightWorkspaceColor,
  isValidHexColor,
  loadThemePreference,
  normalizeHexColor,
  resolveModelWorkspaceBg,
} from '../src/engine/uiTheme';

test('Model workspace color defaults to dark independently of UI theme', () => {
  assert.equal(loadThemePreference(), 'dark');
  assert.equal(DEFAULT_MODEL_WORKSPACE_BG, '#02060c');
  assert.equal(isLightWorkspaceColor(DEFAULT_MODEL_WORKSPACE_BG), false);
  assert.equal(resolveModelWorkspaceBg(null), '#02060c');
  assert.equal(resolveModelWorkspaceBg(undefined), '#02060c');
  assert.equal(resolveModelWorkspaceBg('invalid'), '#02060c');
});

test('Model workspace color helpers validate, normalize, and compute luminance accurately', () => {
  assert.equal(isValidHexColor('#0b2545'), true);
  assert.equal(isValidHexColor('#abc'), true);
  assert.equal(isValidHexColor('blue'), false);
  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(resolveModelWorkspaceBg('#1B2029'), '#1b2029');
  assert.equal(isLightWorkspaceColor('#f8fafc'), true);
  assert.equal(isLightWorkspaceColor('#1b2029'), false);
  assert.equal(isLightWorkspaceColor('#000000'), false);
  assert.ok(MODEL_WORKSPACE_BG_PRESETS.length >= 4);
  assert.equal(MODEL_WORKSPACE_BG_PRESETS[0].color, DEFAULT_MODEL_WORKSPACE_BG);
});

test('Studio and Viewer expose Model Workspace Color customizer without lucide-react', () => {
  const titleBar = readFileSync(resolve(process.cwd(), 'src/components/studio/StudioTitleBar.tsx'), 'utf8');
  const viewer = readFileSync(resolve(process.cwd(), 'src/viewer/ui/CadMasterViewer.tsx'), 'utf8');
  const viewerRenderer = readFileSync(resolve(process.cwd(), 'src/viewer/renderer/viewerRenderer.ts'), 'utf8');
  const cadModals = readFileSync(resolve(process.cwd(), 'src/components/CadModals.tsx'), 'utf8');

  assert.equal(titleBar.includes('data-model-bg-picker="studio"'), true);
  assert.equal(titleBar.includes('MODEL_WORKSPACE_BG_PRESETS'), true);
  assert.equal(titleBar.includes('lucide-react'), false);

  assert.equal(viewer.includes('data-model-bg-picker="viewer"'), true);
  assert.equal(viewer.includes('data-viewer-bg-menu-btn="true"'), true);
  assert.equal(viewer.includes('lucide-react'), false);

  assert.equal(viewerRenderer.includes('customBgColor'), true);
  assert.equal(cadModals.includes('onSaveModelWorkspaceBg'), true);

  const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const templatesSource = readFileSync(resolve(process.cwd(), 'src/engine/templates.ts'), 'utf8');
  assert.equal(appSource.includes('const bootModelBg = resolveModelWorkspaceBg(loadModelWorkspaceBg())'), true);
  assert.equal(appSource.includes('docRef.current = nextDoc;'), true);
  assert.equal(appSource.includes('backgroundColor: bootModelBg'), true);
  assert.equal(templatesSource.includes("backgroundColor: '#02060c'"), true);
});
