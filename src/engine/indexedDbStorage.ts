import type { DrawingDocument } from './types';

const DB_NAME = 'cadmaster_db_v1';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';
const STORE_REVISIONS = 'revisions';
const STORE_META = 'meta';

export interface StoredDocumentRecord {
  key: string;
  filename: string;
  doc: DrawingDocument;
  entityCount: number;
  byteEstimate: number;
  updatedAt: string;
  thumbnailSvg?: string;
}

export interface StoredRevisionRecord {
  id: string;
  drawingKey: string;
  label: string;
  createdAt: string;
  entityCount: number;
  doc: DrawingDocument;
}

export interface StorageUsageSummary {
  backend: 'indexeddb' | 'memory-fallback';
  documentCount: number;
  revisionCount: number;
  estimatedBytes: number;
  quotaBytes: number | null;
}

const memoryDocs = new Map<string, StoredDocumentRecord>();
const memoryRevisions = new Map<string, StoredRevisionRecord>();
let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (cachedDbPromise) return cachedDbPromise;

  cachedDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_REVISIONS)) {
          const revStore = db.createObjectStore(STORE_REVISIONS, { keyPath: 'id' });
          revStore.createIndex('drawingKey', 'drawingKey', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return cachedDbPromise;
}

function estimateBytes(doc: DrawingDocument): number {
  try {
    return JSON.stringify(doc).length * 2;
  } catch {
    return doc.entities.length * 180;
  }
}

export async function idbSaveDocument(
  key: string,
  doc: DrawingDocument,
  thumbnailSvg?: string
): Promise<{ ok: boolean; byteEstimate: number; backend: 'indexeddb' | 'memory-fallback' }> {
  const byteEstimate = estimateBytes(doc);
  const record: StoredDocumentRecord = {
    key,
    filename: doc.metadata?.filename || 'Drawing1.dwg',
    doc,
    entityCount: doc.entities.length,
    byteEstimate,
    updatedAt: new Date().toISOString(),
    thumbnailSvg,
  };

  const db = await openDatabase();
  if (!db) {
    memoryDocs.set(key, record);
    return { ok: true, byteEstimate, backend: 'memory-fallback' };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readwrite');
      tx.objectStore(STORE_DOCS).put(record);
      tx.oncomplete = () => resolve({ ok: true, byteEstimate, backend: 'indexeddb' });
      tx.onerror = () => {
        memoryDocs.set(key, record);
        resolve({ ok: true, byteEstimate, backend: 'memory-fallback' });
      };
    } catch {
      memoryDocs.set(key, record);
      resolve({ ok: true, byteEstimate, backend: 'memory-fallback' });
    }
  });
}

export async function idbLoadDocument(key: string): Promise<StoredDocumentRecord | null> {
  const db = await openDatabase();
  if (!db) return memoryDocs.get(key) || null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readonly');
      const req = tx.objectStore(STORE_DOCS).get(key);
      req.onsuccess = () => resolve((req.result as StoredDocumentRecord) || memoryDocs.get(key) || null);
      req.onerror = () => resolve(memoryDocs.get(key) || null);
    } catch {
      resolve(memoryDocs.get(key) || null);
    }
  });
}

export async function idbListDocuments(): Promise<Array<Omit<StoredDocumentRecord, 'doc'>>> {
  const db = await openDatabase();
  if (!db) {
    return Array.from(memoryDocs.values())
      .map(({ doc: _d, ...rest }) => rest)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readonly');
      const req = tx.objectStore(STORE_DOCS).getAll();
      req.onsuccess = () => {
        const list = ((req.result as StoredDocumentRecord[]) || [])
          .map(({ doc: _d, ...rest }) => rest)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function idbDeleteDocument(key: string): Promise<void> {
  memoryDocs.delete(key);
  const db = await openDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_DOCS, 'readwrite');
      tx.objectStore(STORE_DOCS).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function idbSaveRevision(
  drawingKey: string,
  label: string,
  doc: DrawingDocument
): Promise<StoredRevisionRecord> {
  const record: StoredRevisionRecord = {
    id: `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    drawingKey,
    label: label.trim() || `Revision ${new Date().toLocaleTimeString()}`,
    createdAt: new Date().toISOString(),
    entityCount: doc.entities.length,
    doc: structuredClone ? structuredClone(doc) : JSON.parse(JSON.stringify(doc)),
  };

  const db = await openDatabase();
  if (!db) {
    memoryRevisions.set(record.id, record);
    return record;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_REVISIONS, 'readwrite');
      tx.objectStore(STORE_REVISIONS).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => {
        memoryRevisions.set(record.id, record);
        resolve(record);
      };
    } catch {
      memoryRevisions.set(record.id, record);
      resolve(record);
    }
  });
}

export async function idbListRevisions(drawingKey?: string): Promise<StoredRevisionRecord[]> {
  const db = await openDatabase();
  if (!db) {
    const all = Array.from(memoryRevisions.values());
    return (drawingKey ? all.filter((r) => r.drawingKey === drawingKey) : all).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_REVISIONS, 'readonly');
      const store = tx.objectStore(STORE_REVISIONS);
      const req = drawingKey ? store.index('drawingKey').getAll(drawingKey) : store.getAll();
      req.onsuccess = () => {
        const list = ((req.result as StoredRevisionRecord[]) || []).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function idbDeleteRevision(id: string): Promise<void> {
  memoryRevisions.delete(id);
  const db = await openDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_REVISIONS, 'readwrite');
      tx.objectStore(STORE_REVISIONS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function idbGetStorageUsage(): Promise<StorageUsageSummary> {
  const docs = await idbListDocuments();
  const revs = await idbListRevisions();
  const estimatedBytes =
    docs.reduce((sum, d) => sum + (d.byteEstimate || 0), 0) +
    revs.reduce((sum, r) => sum + r.entityCount * 180, 0);

  let quotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    } catch {
      quotaBytes = null;
    }
  }

  const db = await openDatabase();
  return {
    backend: db ? 'indexeddb' : 'memory-fallback',
    documentCount: docs.length,
    revisionCount: revs.length,
    estimatedBytes,
    quotaBytes,
  };
}
