import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  limit,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DrawingDocument } from './types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureFirebaseInitialized(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    try {
      cachedDb = initializeFirestore(
        cachedApp,
        {
          experimentalForceLongPolling: true,
          ignoreUndefinedProperties: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      cachedDb = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
    }
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export const auth: Auth | null = typeof window !== 'undefined' ? ensureFirebaseInitialized().auth : null;
export const db: Firestore | null = typeof window !== 'undefined' ? ensureFirebaseInitialized().db : null;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const activeAuth = auth || (typeof window !== 'undefined' ? ensureFirebaseInitialized().auth : null);
  const currentUser = activeAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const { db: firestore } = ensureFirebaseInitialized();
    await getDocFromServer(doc(firestore, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        console.error('Please check your Firebase configuration.');
      }
    }
    // Initialization / connectivity verified; permission errors on denied probe path are expected.
  }
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const { auth: activeAuth } = ensureFirebaseInitialized();
  return onAuthStateChanged(activeAuth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const { auth: activeAuth } = ensureFirebaseInitialized();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(activeAuth, provider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  const { auth: activeAuth } = ensureFirebaseInitialized();
  await signOut(activeAuth);
}

interface EncodedNestedList {
  __cadNestedList: true;
  length: number;
  items: Record<string, unknown>;
}

function isEncodedNestedList(val: unknown): val is EncodedNestedList {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const rec = val as Record<string, unknown>;
  return (
    rec.__cadNestedList === true &&
    typeof rec.length === 'number' &&
    Boolean(rec.items) &&
    typeof rec.items === 'object'
  );
}

/**
 * Recursively converts JS objects/arrays into Firestore-compatible structures:
 * - Strips undefined object properties
 * - Replaces non-finite numbers (NaN/Infinity) with 0
 * - Encodes direct nested arrays (Array<Array<T>>) as native keyed Maps (__cadNestedList)
 *   so Firestore never throws "Nested arrays are not supported".
 */
export function toFirestoreSafeValue(value: unknown, insideArray = false): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;

  if (Array.isArray(value)) {
    if (insideArray) {
      const items: Record<string, unknown> = {};
      for (let i = 0; i < value.length; i++) {
        items[String(i)] = toFirestoreSafeValue(value[i], false);
      }
      return {
        __cadNestedList: true,
        length: value.length,
        items,
      } satisfies EncodedNestedList;
    }
    return value.map((item) => toFirestoreSafeValue(item, true));
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function') continue;
      out[k] = toFirestoreSafeValue(v, false);
    }
    return out;
  }

  return null;
}

/**
 * Restores Firestore-encoded nested list maps back to standard JS nested arrays.
 */
export function fromFirestoreSafeValue<T = unknown>(value: unknown): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => fromFirestoreSafeValue(item)) as unknown as T;
  }
  if (isEncodedNestedList(value)) {
    const arr: unknown[] = [];
    for (let i = 0; i < value.length; i++) {
      arr.push(fromFirestoreSafeValue(value.items[String(i)]));
    }
    return arr as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = fromFirestoreSafeValue(v);
  }
  return out as T;
}

export function sanitizeProjectId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.(dwg|dxf|cadmaster|json)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleaned || 'cad_project'}_${Date.now().toString(36)}_${rand}`.slice(0, 120);
}

export function normalizeSharedEmails(emails: string[], ownerEmail?: string | null): string[] {
  const ownerLower = (ownerEmail || '').trim().toLowerCase();
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of emails) {
    const clean = raw.trim().toLowerCase();
    if (!clean || !clean.includes('@') || clean.length > 160) continue;
    if (clean === ownerLower || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= 10) break;
  }
  return result;
}

export interface CloudCadProjectRecord {
  projectId: string;
  name: string;
  ownerUid: string;
  ownerEmail: string;
  ownerName?: string;
  sharedEmails: string[];
  revision: number;
  entityCount: number;
  units: string;
  storageMode?: 'inline' | 'chunked';
  chunkCount?: number;
  updatedAtIso: string;
  isOwner: boolean;
  doc: DrawingDocument;
}

function formatFirestoreTimestamp(ts: unknown): string {
  if (!ts) return new Date().toISOString();
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function decodeCloudDoc(raw: Record<string, unknown>, currentUid: string): CloudCadProjectRecord {
  const restoredDoc = fromFirestoreSafeValue<DrawingDocument>(raw.snapshotPayload);
  return {
    projectId: String(raw.projectId || ''),
    name: String(raw.name || restoredDoc?.metadata?.filename || 'Untitled.dwg'),
    ownerUid: String(raw.ownerUid || ''),
    ownerEmail: String(raw.ownerEmail || ''),
    ownerName: typeof raw.ownerName === 'string' ? raw.ownerName : undefined,
    sharedEmails: Array.isArray(raw.sharedEmails) ? raw.sharedEmails.map((e) => String(e)) : [],
    revision: typeof raw.revision === 'number' ? raw.revision : 1,
    entityCount: typeof raw.entityCount === 'number' ? raw.entityCount : restoredDoc?.entities?.length ?? 0,
    units: String(raw.units || restoredDoc?.settings?.units || 'mm'),
    storageMode: raw.storageMode === 'chunked' ? 'chunked' : 'inline',
    chunkCount: typeof raw.chunkCount === 'number' ? raw.chunkCount : 0,
    updatedAtIso: formatFirestoreTimestamp(raw.updatedAt),
    isOwner: String(raw.ownerUid || '') === currentUid,
    doc: restoredDoc,
  };
}

export async function listAccessibleCloudProjects(user: User): Promise<CloudCadProjectRecord[]> {
  const { db: firestore } = ensureFirebaseInitialized();
  const projectsRef = collection(firestore, 'projects');
  const map = new Map<string, CloudCadProjectRecord>();

  try {
    const ownedSnap = await getDocs(
      query(projectsRef, where('ownerUid', '==', user.uid), limit(30))
    );
    ownedSnap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      map.set(docSnap.id, decodeCloudDoc({ ...data, projectId: data.projectId || docSnap.id }, user.uid));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }

  const emailLower = (user.email || '').trim().toLowerCase();
  if (emailLower && user.emailVerified) {
    try {
      const sharedSnap = await getDocs(
        query(projectsRef, where('sharedEmails', 'array-contains', emailLower), limit(30))
      );
      sharedSnap.forEach((docSnap) => {
        if (!map.has(docSnap.id)) {
          const data = docSnap.data() as Record<string, unknown>;
          map.set(docSnap.id, decodeCloudDoc({ ...data, projectId: data.projectId || docSnap.id }, user.uid));
        }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'projects');
    }
  }

  return Array.from(map.values()).sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
}

async function deleteProjectChunks(
  firestore: Firestore,
  projectId: string,
  keepRevision?: number
): Promise<void> {
  const chunksRef = collection(firestore, 'projects', projectId, 'chunks');
  const snap = await getDocs(query(chunksRef, limit(200)));
  const deletions: Promise<void>[] = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    if (keepRevision === undefined || data.revision !== keepRevision) {
      deletions.push(deleteDoc(doc(firestore, 'projects', projectId, 'chunks', docSnap.id)));
    }
  });
  await Promise.all(deletions);
}

async function writeProjectChunks(
  firestore: Firestore,
  projectId: string,
  ownerUid: string,
  revision: number,
  chunks: FirestoreEntityChunk[]
): Promise<void> {
  for (const ch of chunks) {
    const chunkId = `chunk_r${revision}_${String(ch.index).padStart(4, '0')}`;
    const chunkPath = `projects/${projectId}/chunks/${chunkId}`;
    try {
      await setDoc(doc(firestore, 'projects', projectId, 'chunks', chunkId), {
        chunkId,
        projectId,
        ownerUid,
        revision,
        index: ch.index,
        totalChunks: ch.totalChunks,
        byteSize: ch.byteSize,
        entities: ch.entities,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, chunkPath);
    }
  }
}

export async function getCloudProjectById(projectId: string, userUid: string): Promise<CloudCadProjectRecord | null> {
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `projects/${projectId}`;
  try {
    const snap = await getDoc(doc(firestore, 'projects', projectId));
    if (!snap.exists()) return null;
    const record = decodeCloudDoc({ ...snap.data(), projectId: snap.id }, userUid);
    if (record.storageMode === 'chunked') {
      const chunksRef = collection(firestore, 'projects', projectId, 'chunks');
      const chunkSnap = await getDocs(
        query(chunksRef, where('revision', '==', record.revision), limit(200))
      );
      const loaded: Array<{ index: number; entities: Record<string, unknown>[] }> = [];
      chunkSnap.forEach((cDoc) => {
        const d = cDoc.data() as Record<string, unknown>;
        if (Array.isArray(d.entities)) {
          loaded.push({
            index: typeof d.index === 'number' ? d.index : 0,
            entities: d.entities as Record<string, unknown>[],
          });
        }
      });
      loaded.sort((a, b) => a.index - b.index);
      const restoredEntities: DrawingDocument['entities'] = [];
      for (const ch of loaded) {
        for (const rawEnt of ch.entities) {
          restoredEntities.push(fromFirestoreSafeValue(rawEnt) as DrawingDocument['entities'][number]);
        }
      }
      record.doc = { ...record.doc, entities: restoredEntities };
    }
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

const UTF8_ENCODER = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
function approxUtf8Bytes(val: unknown): number {
  const s = JSON.stringify(val);
  return UTF8_ENCODER ? UTF8_ENCODER.encode(s).byteLength : s.length;
}

export class CloudRevisionConflictError extends Error {
  readonly expectedRevision: number;
  readonly remoteRevision: number;
  constructor(expectedRevision: number, remoteRevision: number) {
    super(
      `Cloud revision conflict: expected rev ${expectedRevision}, but remote is at rev ${remoteRevision}. Reload or overwrite explicitly.`
    );
    this.name = 'CloudRevisionConflictError';
    this.expectedRevision = expectedRevision;
    this.remoteRevision = remoteRevision;
  }
}

export async function saveDrawingToCloud(
  drawing: DrawingDocument,
  user: User,
  opts?: {
    existingProject?: CloudCadProjectRecord;
    sharedEmails?: string[];
    nameOverride?: string;
    expectedRevision?: number;
    forceOverwrite?: boolean;
  }
): Promise<CloudCadProjectRecord> {
  const { db: firestore } = ensureFirebaseInitialized();
  const rawName = (opts?.nameOverride || drawing.metadata.filename || 'CAD_Drawing.dwg').trim();
  const cleanName = (rawName || 'CAD_Drawing.dwg').slice(0, 120);
  const fullSafePayload = toFirestoreSafeValue(drawing) as Record<string, unknown>;
  const approxBytes = approxUtf8Bytes(fullSafePayload);
  const shouldChunk = approxBytes > 900_000;

  let parentPayload = fullSafePayload;
  let storageMode: 'inline' | 'chunked' = 'inline';
  let entityChunks: FirestoreEntityChunk[] = [];

  if (shouldChunk) {
    const slimDoc: DrawingDocument = { ...drawing, entities: [] };
    parentPayload = toFirestoreSafeValue(slimDoc) as Record<string, unknown>;
    const slimBytes = approxUtf8Bytes(parentPayload);
    if (slimBytes > 900_000) {
      throw new Error(
        `Drawing metadata/blocks/images alone are ${(slimBytes / 1024).toFixed(0)} KB, exceeding the 900 KB limit. Remove heavy embedded raster images before syncing.`
      );
    }
    entityChunks = chunkFirestoreSafeEntities(drawing.entities, 600_000, 4_000);
    if (entityChunks.length > 200) {
      throw new Error(`Drawing requires ${entityChunks.length} entity chunks (max 200). Simplify geometry before syncing.`);
    }
    storageMode = 'chunked';
  }

  const units = String(drawing.settings?.units || 'mm').slice(0, 32) || 'mm';
  const entityCount = Math.max(0, Math.round(drawing.entities.length));

  if (opts?.existingProject) {
    const target = opts.existingProject;
    const path = `projects/${target.projectId}`;
    const docRef = doc(firestore, 'projects', target.projectId);
    let baseRevision = target.revision;

    if (!opts.forceOverwrite) {
      const expected = opts.expectedRevision ?? target.revision;
      try {
        const latestSnap = await getDoc(docRef);
        if (latestSnap.exists()) {
          const latestData = latestSnap.data() as Record<string, unknown>;
          const remoteRev = typeof latestData.revision === 'number' ? latestData.revision : 1;
          if (remoteRev > expected) {
            throw new CloudRevisionConflictError(expected, remoteRev);
          }
          baseRevision = Math.max(baseRevision, remoteRev);
        }
      } catch (err) {
        if (err instanceof CloudRevisionConflictError) throw err;
        handleFirestoreError(err, OperationType.GET, path);
      }
    }

    const nextRevision = Math.max(1, baseRevision + 1);

    try {
      // Write new revision chunks BEFORE flipping parent revision pointer so readers see consistent state
      if (storageMode === 'chunked') {
        await writeProjectChunks(firestore, target.projectId, target.ownerUid, nextRevision, entityChunks);
      }

      if (target.isOwner) {
        const nextShared = normalizeSharedEmails(
          opts.sharedEmails ?? target.sharedEmails,
          target.ownerEmail
        );
        await updateDoc(docRef, {
          name: cleanName,
          ownerName: (user.displayName || target.ownerName || 'CAD Engineer').slice(0, 120),
          sharedEmails: nextShared,
          revision: nextRevision,
          entityCount,
          units,
          storageMode,
          chunkCount: entityChunks.length,
          snapshotPayload: parentPayload,
          updatedAt: serverTimestamp(),
        });
        // Best-effort cleanup of stale older-revision chunks
        if (target.storageMode === 'chunked' || storageMode === 'chunked') {
          deleteProjectChunks(firestore, target.projectId, storageMode === 'chunked' ? nextRevision : undefined).catch(() => {});
        }
        return {
          ...target,
          name: cleanName,
          sharedEmails: nextShared,
          revision: nextRevision,
          entityCount,
          units,
          storageMode,
          chunkCount: entityChunks.length,
          updatedAtIso: new Date().toISOString(),
          doc: drawing,
        };
      } else {
        // Shared collaborator update: rule restricts affectedKeys to revision, entityCount, units, storageMode, chunkCount, snapshotPayload, updatedAt
        await updateDoc(docRef, {
          revision: nextRevision,
          entityCount,
          units,
          storageMode,
          chunkCount: entityChunks.length,
          snapshotPayload: parentPayload,
          updatedAt: serverTimestamp(),
        });
        if (target.storageMode === 'chunked' || storageMode === 'chunked') {
          deleteProjectChunks(firestore, target.projectId, storageMode === 'chunked' ? nextRevision : undefined).catch(() => {});
        }
        return {
          ...target,
          revision: nextRevision,
          entityCount,
          units,
          storageMode,
          chunkCount: entityChunks.length,
          updatedAtIso: new Date().toISOString(),
          doc: drawing,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const projectId = sanitizeProjectId(cleanName);
  const path = `projects/${projectId}`;
  const ownerEmail = (user.email || '').trim().toLowerCase().slice(0, 160);
  const sharedEmails = normalizeSharedEmails(opts?.sharedEmails || [], ownerEmail);

  try {
    await setDoc(doc(firestore, 'projects', projectId), {
      projectId,
      name: cleanName,
      ownerUid: user.uid,
      ownerEmail,
      ownerName: (user.displayName || 'CAD Engineer').slice(0, 120),
      sharedEmails,
      revision: 1,
      entityCount,
      units,
      storageMode,
      chunkCount: entityChunks.length,
      snapshotPayload: parentPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (storageMode === 'chunked') {
      await writeProjectChunks(firestore, projectId, user.uid, 1, entityChunks);
    }
    return {
      projectId,
      name: cleanName,
      ownerUid: user.uid,
      ownerEmail,
      ownerName: user.displayName || 'CAD Engineer',
      sharedEmails,
      revision: 1,
      entityCount,
      units,
      storageMode,
      chunkCount: entityChunks.length,
      updatedAtIso: new Date().toISOString(),
      isOwner: true,
      doc: drawing,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudCollaborators(
  projectId: string,
  ownerEmail: string,
  sharedEmails: string[]
): Promise<string[]> {
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `projects/${projectId}`;
  const normalized = normalizeSharedEmails(sharedEmails, ownerEmail);
  try {
    await updateDoc(doc(firestore, 'projects', projectId), {
      sharedEmails: normalized,
      updatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudProject(projectId: string): Promise<void> {
  const { db: firestore } = ensureFirebaseInitialized();
  const path = `projects/${projectId}`;
  try {
    // Delete subcollection chunks first so parent exists() check inside chunk delete rule passes
    await deleteProjectChunks(firestore, projectId).catch(() => {});
    await deleteDoc(doc(firestore, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface FirestoreEntityChunk {
  index: number;
  totalChunks: number;
  byteSize: number;
  entities: Record<string, unknown>[];
}

/**
 * Splits a large DrawingDocument entity list into bounded native Firestore-safe
 * entity map lists (no JSON strings) suitable for /projects/{projectId}/chunks/{chunkId}.
 */
export function chunkFirestoreSafeEntities(
  entities: DrawingDocument['entities'],
  maxBytesPerChunk = 600_000,
  maxEntitiesPerChunk = 4_000
): FirestoreEntityChunk[] {
  if (entities.length === 0) return [];
  const rawChunks: Array<{ entities: Record<string, unknown>[]; byteSize: number }> = [];
  let bucket: Record<string, unknown>[] = [];
  let bucketBytes = 2;

  for (const ent of entities) {
    const safeEnt = toFirestoreSafeValue(ent) as Record<string, unknown>;
    const pieceBytes = approxUtf8Bytes(safeEnt) + 1;
    if (
      bucket.length > 0 &&
      (bucketBytes + pieceBytes > maxBytesPerChunk || bucket.length >= maxEntitiesPerChunk)
    ) {
      rawChunks.push({ entities: bucket, byteSize: bucketBytes });
      bucket = [];
      bucketBytes = 2;
    }
    bucket.push(safeEnt);
    bucketBytes += pieceBytes;
  }
  if (bucket.length > 0) {
    rawChunks.push({ entities: bucket, byteSize: bucketBytes });
  }

  return rawChunks.map((rc, index) => ({
    index,
    totalChunks: rawChunks.length,
    byteSize: rc.byteSize,
    entities: rc.entities,
  }));
}

export interface DrawingEntityChunk {
  index: number;
  totalChunks: number;
  byteSize: number;
  entitiesJson: string;
}

/**
 * Splits a large DrawingDocument entity list into bounded Firestore-safe chunks
 * (default 600 KB max each) so drawings over 950 KB can be persisted in subcollections.
 */
export function chunkDrawingEntities(
  entities: DrawingDocument['entities'],
  maxBytesPerChunk = 600_000
): DrawingEntityChunk[] {
  if (entities.length === 0) return [];
  const rawChunks: Array<{ entities: DrawingDocument['entities']; byteSize: number }> = [];
  let bucket: DrawingDocument['entities'] = [];
  let bucketBytes = 2; // "[]"

  for (const ent of entities) {
    const pieceBytes = JSON.stringify(ent).length + 1;
    if (bucket.length > 0 && bucketBytes + pieceBytes > maxBytesPerChunk) {
      rawChunks.push({ entities: bucket, byteSize: bucketBytes });
      bucket = [];
      bucketBytes = 2;
    }
    bucket.push(ent);
    bucketBytes += pieceBytes;
  }
  if (bucket.length > 0) {
    rawChunks.push({ entities: bucket, byteSize: bucketBytes });
  }

  return rawChunks.map((rc, index) => ({
    index,
    totalChunks: rawChunks.length,
    byteSize: rc.byteSize,
    entitiesJson: JSON.stringify(rc.entities),
  }));
}

/**
 * Reassembles ordered entity chunks back into a flat CadEntity array.
 */
export function reassembleDrawingChunks(chunks: DrawingEntityChunk[]): DrawingDocument['entities'] {
  const ordered = [...chunks].sort((a, b) => a.index - b.index);
  const out: DrawingDocument['entities'] = [];
  for (const ch of ordered) {
    const parsed = JSON.parse(ch.entitiesJson) as DrawingDocument['entities'];
    if (Array.isArray(parsed)) {
      for (const e of parsed) out.push(e);
    }
  }
  return out;
}

