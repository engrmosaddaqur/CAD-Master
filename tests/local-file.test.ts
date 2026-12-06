import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inferEditableDiskFormat,
  normalizeSaveFilename,
  openLocalFileWithPicker,
  overwriteLocalFileTarget,
  saveLocalFileWithPicker,
  type FilePickerHandle,
} from '../src/engine/localFile';

function withMockWindow(mockWin: Record<string, unknown>, fn: () => Promise<void>) {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  (globalThis as { window: unknown }).window = mockWin;
  (globalThis as { document: unknown }).document = {
    createElement: () => ({
      href: '',
      download: '',
      click() {},
      remove() {},
    }),
    body: {
      appendChild() {},
    },
  };
  return fn().finally(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
    if (prevDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document: unknown }).document = prevDocument;
    }
  });
}

test('inferEditableDiskFormat and normalizeSaveFilename handle CAD extensions cleanly', () => {
  assert.equal(inferEditableDiskFormat('Plan.dxf'), 'dxf');
  assert.equal(inferEditableDiskFormat('Tower.CADMASTER'), 'cadmaster');
  assert.equal(inferEditableDiskFormat('Legacy.dwg'), null);
  assert.equal(inferEditableDiskFormat('Export.svg'), null);

  assert.equal(normalizeSaveFilename('Drawing1.dwg', 'dxf'), 'Drawing1.dxf');
  assert.equal(normalizeSaveFilename('My/Plan:v2', 'cadmaster'), 'My_Plan_v2.cadmaster');
  assert.equal(normalizeSaveFilename('   ', 'dxf'), 'Drawing.dxf');
});

test('Electron bridge saves to chosen folder, respects cancel, and overwrites same file on Ctrl+S', async () => {
  const diskFiles = new Map<string, string | Uint8Array>();
  let saveDialogCalls = 0;
  let cancelNext = false;

  const mockWin = {
    setTimeout: globalThis.setTimeout,
    electronAPI: {
      openFileDialog: async () => ({
        canceled: false,
        filePath: 'C:\\Projects\\FloorPlan.dxf',
        fileName: 'FloorPlan.dxf',
        bytes: new TextEncoder().encode('0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF'),
      }),
      saveFileDialog: async () => {
        saveDialogCalls += 1;
        if (cancelNext) return { canceled: true };
        return {
          canceled: false,
          filePath: 'D:\\ClientDrawings\\Villa_Final.dxf',
          fileName: 'Villa_Final.dxf',
        };
      },
      writeFile: async ({ filePath, data }: { filePath: string; data: string | Uint8Array }) => {
        diskFiles.set(filePath, data);
        return { ok: true };
      },
    },
  };

  await withMockWindow(mockWin, async () => {
    // Open binds exact filePath for DXF
    const opened = await openLocalFileWithPicker();
    assert.equal(opened.status, 'opened');
    if (opened.status === 'opened') {
      assert.equal(opened.file.name, 'FloorPlan.dxf');
      assert.deepEqual(opened.target, {
        kind: 'electron',
        filePath: 'C:\\Projects\\FloorPlan.dxf',
        fileName: 'FloorPlan.dxf',
        format: 'dxf',
      });
    }

    // Cancel save does not write any file
    cancelNext = true;
    const canceledRes = await saveLocalFileWithPicker('Villa.dxf', 'dxf', () => ({
      text: 'SHOULD_NOT_WRITE',
      mimeType: 'application/dxf',
    }));
    assert.equal(canceledRes.status, 'canceled');
    assert.equal(diskFiles.size, 0);

    // Save As picks location & binds Electron target
    cancelNext = false;
    const savedRes = await saveLocalFileWithPicker('Villa.dxf', 'dxf', () => ({
      text: 'DXF_V1',
      mimeType: 'application/dxf',
    }));
    assert.equal(savedRes.status, 'saved');
    assert.equal(saveDialogCalls, 2);
    assert.equal(diskFiles.get('D:\\ClientDrawings\\Villa_Final.dxf'), 'DXF_V1');

    // Subsequent Ctrl+S overwrites exact same file without re-opening saveFileDialog
    if (savedRes.status === 'saved' && savedRes.target) {
      const overwriteRes = await overwriteLocalFileTarget(savedRes.target, {
        text: 'DXF_V2_UPDATED',
        mimeType: 'application/dxf',
      });
      assert.equal(overwriteRes.ok, true);
      assert.equal(saveDialogCalls, 2);
      assert.equal(diskFiles.get('D:\\ClientDrawings\\Villa_Final.dxf'), 'DXF_V2_UPDATED');
      assert.equal(diskFiles.size, 1);
    }
  });
});

test('Browser File System Access API picks folder, overwrites same handle, respects AbortError, and falls back in iframe', async () => {
  let storedText = '';
  let writeCount = 0;
  let pickerMode: 'ok' | 'abort' | 'iframe' = 'ok';

  const mockHandle: FilePickerHandle = {
    name: 'SiteLayout.cadmaster',
    queryPermission: async () => 'granted',
    createWritable: async () => ({
      write: async (data) => {
        storedText = typeof data === 'string' ? data : '';
        writeCount += 1;
      },
      close: async () => {},
    }),
    getFile: async () => new File(['{}'], 'SiteLayout.cadmaster'),
  };

  const mockWin = {
    setTimeout: globalThis.setTimeout,
    showOpenFilePicker: async () => [mockHandle],
    showSaveFilePicker: async () => {
      if (pickerMode === 'abort') {
        const err = new Error('The user aborted a request.');
        err.name = 'AbortError';
        throw err;
      }
      if (pickerMode === 'iframe') {
        const err = new Error('Cross origin sub frames are not allowed.');
        err.name = 'SecurityError';
        throw err;
      }
      return mockHandle;
    },
  };

  await withMockWindow(mockWin, async () => {
    // Save via picker creates handle and writes V1
    const res1 = await saveLocalFileWithPicker('SiteLayout.cadmaster', 'cadmaster', () => ({
      text: '{"v":1}',
      mimeType: 'application/json',
    }));
    assert.equal(res1.status, 'saved');
    assert.equal(storedText, '{"v":1}');
    assert.equal(writeCount, 1);

    // Subsequent Ctrl+S overwrites same handle directly
    if (res1.status === 'saved' && res1.target) {
      const ov = await overwriteLocalFileTarget(res1.target, {
        text: '{"v":2}',
        mimeType: 'application/json',
      });
      assert.equal(ov.ok, true);
      assert.equal(storedText, '{"v":2}');
      assert.equal(writeCount, 2);
    }

    // AbortError cancels cleanly without fallback download
    pickerMode = 'abort';
    const aborted = await saveLocalFileWithPicker('SiteLayout.cadmaster', 'cadmaster', () => ({
      text: '{"v":3}',
      mimeType: 'application/json',
    }));
    assert.equal(aborted.status, 'canceled');
    assert.equal(writeCount, 2);

    // SecurityError inside cross-origin iframe triggers clean download fallback
    pickerMode = 'iframe';
    const iframeRes = await saveLocalFileWithPicker('SiteLayout.cadmaster', 'cadmaster', () => ({
      text: '{"v":4}',
      mimeType: 'application/json',
    }));
    assert.equal(iframeRes.status, 'downloaded');
    if (iframeRes.status === 'downloaded') {
      assert.equal(iframeRes.blockedReason, 'iframe');
    }
  });
});
