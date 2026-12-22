import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUseNativeFilePicker,
  inferEditableDiskFormat,
  inferExportDiskFormat,
  isCrossOriginIframe,
  normalizeSaveFilename,
  openLocalFileWithPicker,
  overwriteLocalFileTarget,
  saveLocalFileWithNativeMultiDialog,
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
  assert.equal(inferEditableDiskFormat('Company.DWT'), 'dwt');
  assert.equal(inferEditableDiskFormat('Office.dws'), 'dws');
  assert.equal(inferEditableDiskFormat('Exchange.JSON'), 'json');
  assert.equal(inferEditableDiskFormat('Legacy.dwg'), 'dwg');
  assert.equal(inferEditableDiskFormat('Export.svg'), null);

  assert.equal(inferExportDiskFormat('Drawing1.dwg'), 'dwg');
  assert.equal(inferExportDiskFormat('Sheet.PDF'), 'pdf');
  assert.equal(inferExportDiskFormat('Vector.svg'), 'svg');
  assert.equal(inferExportDiskFormat('Raster.PNG'), 'png');
  assert.equal(inferExportDiskFormat('Unknown.txt'), null);

  assert.equal(normalizeSaveFilename('Drawing1.dwg', 'dwg'), 'Drawing1.dwg');
  assert.equal(normalizeSaveFilename('Drawing1.dwg', 'dxf'), 'Drawing1.dxf');
  assert.equal(normalizeSaveFilename('Template1.dwg', 'dwt'), 'Template1.dwt');
  assert.equal(normalizeSaveFilename('Standards1.dxf', 'dws'), 'Standards1.dws');
  assert.equal(normalizeSaveFilename('Schema1.cadmaster', 'json'), 'Schema1.json');
  assert.equal(normalizeSaveFilename('My/Plan:v2', 'cadmaster'), 'My_Plan_v2.cadmaster');
  assert.equal(normalizeSaveFilename('   ', 'dxf'), 'Drawing1.dxf');
});

test('saveLocalFileWithPicker and overwriteLocalFileTarget support DWT, DWS, and JSON handles', async () => {
  const written: Array<{ name: string; content: string }> = [];
  const createHandle = (name: string): FilePickerHandle => ({
    name,
    queryPermission: async () => 'granted',
    createWritable: async () => ({
      write: async (data) => {
        written.push({ name, content: typeof data === 'string' ? data : '' });
      },
      close: async () => {},
    }),
    getFile: async () => new File([''], name),
  });

  let nextName = 'IsoMetric.dwt';
  const mockWin = {
    setTimeout: globalThis.setTimeout,
    showSaveFilePicker: async () => createHandle(nextName),
  };

  await withMockWindow(mockWin, async () => {
    const dwtRes = await saveLocalFileWithPicker('IsoMetric', 'dwt', () => ({
      text: '0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nEOF',
      mimeType: 'application/dxf',
    }));
    assert.equal(dwtRes.status, 'saved');
    if (dwtRes.status === 'saved' && dwtRes.target) {
      assert.equal(dwtRes.target.format, 'dwt');
      assert.equal(dwtRes.target.fileName, 'IsoMetric.dwt');
      const ov = await overwriteLocalFileTarget(dwtRes.target, {
        text: 'DWT_UPDATED',
        mimeType: 'application/dxf',
      });
      assert.equal(ov.ok, true);
    }

    nextName = 'CadStandards.dws';
    const dwsRes = await saveLocalFileWithPicker('CadStandards', 'dws', () => ({
      text: '0\nSECTION\n2\nTABLES\n0\nENDSEC\n0\nEOF',
      mimeType: 'application/dxf',
    }));
    assert.equal(dwsRes.status, 'saved');
    if (dwsRes.status === 'saved' && dwsRes.target) {
      assert.equal(dwsRes.target.format, 'dws');
    }

    nextName = 'DocBackup.json';
    const jsonRes = await saveLocalFileWithPicker('DocBackup', 'json', () => ({
      text: '{"entities":[]}',
      mimeType: 'application/json',
    }));
    assert.equal(jsonRes.status, 'saved');
    if (jsonRes.status === 'saved' && jsonRes.target) {
      assert.equal(jsonRes.target.format, 'json');
    }

    assert.equal(written.length, 4);
    assert.equal(written[1].content, 'DWT_UPDATED');
  });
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

test('canUseNativeFilePicker respects cross-origin iframe restrictions and Electron bridge', async () => {
  const sameOriginWin: Record<string, unknown> = {
    showOpenFilePicker: async () => [],
    showSaveFilePicker: async () => ({}),
  };
  sameOriginWin.self = sameOriginWin;
  sameOriginWin.top = sameOriginWin;

  await withMockWindow(sameOriginWin, async () => {
    assert.equal(isCrossOriginIframe(), false);
    assert.equal(canUseNativeFilePicker('open'), true);
    assert.equal(canUseNativeFilePicker('save'), true);
  });

  const crossOriginWin: Record<string, unknown> = {
    self: {},
    top: {
      get location() {
        throw new Error('Blocked cross-origin frame access');
      },
    },
    showOpenFilePicker: async () => [],
    showSaveFilePicker: async () => ({}),
  };

  await withMockWindow(crossOriginWin, async () => {
    assert.equal(isCrossOriginIframe(), true);
    assert.equal(canUseNativeFilePicker('open'), false);
    assert.equal(canUseNativeFilePicker('save'), false);
  });
});

test('saveLocalFileWithNativeMultiDialog saves .dwg and dynamically resolves chosen extension from OS dialog', async () => {
  const written: Array<{ name: string; content: string }> = [];
  let chosenHandleName = 'Drawing1.dwg';

  const createHandle = (name: string): FilePickerHandle => ({
    name,
    createWritable: async () => ({
      write: async (data) => {
        written.push({ name, content: typeof data === 'string' ? data : '' });
      },
      close: async () => {},
    }),
  });

  let receivedFilterCount = 0;
  const mockWin = {
    setTimeout: globalThis.setTimeout,
    showSaveFilePicker: async (opts?: { types?: Array<{ accept: Record<string, string[]> }> }) => {
      receivedFilterCount = opts?.types?.length ?? 0;
      return createHandle(chosenHandleName);
    },
  };

  await withMockWindow(mockWin, async () => {
    const requestedExts: string[] = [];
    const dwgRes = await saveLocalFileWithNativeMultiDialog('Drawing1.dwg', 'dwg', (chosenExt) => {
      requestedExts.push(chosenExt);
      return { text: `FORMAT:${chosenExt}`, mimeType: 'application/octet-stream' };
    });
    assert.equal(receivedFilterCount, 10);
    assert.equal(dwgRes.status, 'saved');
    assert.deepEqual(requestedExts, ['dwg']);
    if (dwgRes.status === 'saved' && dwgRes.target) {
      assert.equal(dwgRes.target.format, 'dwg');
      assert.equal(dwgRes.target.fileName, 'Drawing1.dwg');
    }

    chosenHandleName = 'Drawing1_Print.pdf';
    const pdfRes = await saveLocalFileWithNativeMultiDialog('Drawing1.dwg', 'dwg', (chosenExt) => {
      requestedExts.push(chosenExt);
      return { text: `FORMAT:${chosenExt}`, mimeType: 'application/pdf' };
    });
    assert.equal(pdfRes.status, 'saved');
    assert.deepEqual(requestedExts, ['dwg', 'pdf']);
    if (pdfRes.status === 'saved') {
      assert.equal(pdfRes.target, null);
    }

    assert.equal(written[0].content, 'FORMAT:dwg');
    assert.equal(written[1].content, 'FORMAT:pdf');
  });
});
