const DATA_KEY = 'cfnext.harness.v1';
export const VIEW_KEY = 'cfnext.view.v1';
export const MODEL_PREFERENCE_KEY = 'cf-next.model-preference.v1';
const BROWSER_KEYS = [DATA_KEY, VIEW_KEY, MODEL_PREFERENCE_KEY];
const RECORDS = 'snapshots';
const SELECTION_KEY = 'cfnext.tab-selection.v1';
const CHECKPOINT_PREFIX = 'cfnext.study-pending.v1.';
const CHECKPOINT_LIMIT = 384_000;

function checkpointKeys(storage) {
  try {
    return Array.from({ length: storage.length }, (_, index) => storage.key(index))
      .filter(key => key?.startsWith(CHECKPOINT_PREFIX));
  } catch { return []; }
}

function readCheckpoint(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (!raw || raw.length > CHECKPOINT_LIMIT) return null;
    const { base, record } = JSON.parse(raw);
    if (!base || !(base.revision === null || Number.isSafeInteger(base.revision)) ||
      !(base.writer === null || typeof base.writer === 'string') || record?.key !== DATA_KEY ||
      typeof record.writer !== 'string' || key !== CHECKPOINT_PREFIX + record.writer ||
      !Number.isSafeInteger(record.revision) || record.revision <= (base.revision ?? 0)) return null;
    if (record.value !== null) {
      const snapshot = JSON.parse(record.value);
      if (snapshot?.version !== 1 || !Array.isArray(snapshot.sessions)) return null;
    }
    return { key, base, record };
  } catch { return null; }
}

function removeCheckpoint(storage, key) {
  if (!key) return;
  try { storage?.removeItem(key); } catch {}
}

function startCheckpointOwner(locks, key) {
  return new Promise(resolve => {
    locks.request(key, { ifAvailable: true }, lock => {
      resolve(Boolean(lock));
      // The browser releases this lock when the document closes, including a crash.
      return lock ? new Promise(() => {}) : undefined;
    }).catch(() => resolve(false));
  });
}

function localStorageOrNull() {
  try { return globalThis.localStorage ?? null; }
  catch { return null; }
}

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open('cfnext.learning', 1);
    let settled = false;
    const finish = (result) => {
      if (settled) {
        result?.close();
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 850);
    request.onupgradeneeded = () => request.result.createObjectStore(RECORDS, { keyPath: 'key' });
    request.onerror = request.onblocked = () => finish(null);
    request.onsuccess = () => finish(request.result);
  });
}

function readSnapshots(database) {
  if (!database) return Promise.resolve([]);
  return new Promise((resolve) => {
    let request;
    try { request = database.transaction(RECORDS).objectStore(RECORDS).getAll(); }
    catch { resolve([]); return; }
    const timer = setTimeout(() => resolve([]), 350);
    request.onerror = () => { clearTimeout(timer); resolve([]); };
    request.onsuccess = () => { clearTimeout(timer); resolve(request.result); };
  });
}

function readLocal(storage, key) {
  try {
    const value = storage?.getItem(key);
    if (!value) return null;
    let stamp;
    try { stamp = JSON.parse(value); } catch {}
    return {
      value: stamp?.storageCleared === true ? null : value,
      revision: Number.isSafeInteger(stamp?.storageRevision) ? stamp.storageRevision : null,
      writer: typeof stamp?.storageWriter === 'string' ? stamp.storageWriter : undefined,
    };
  } catch {
    return null;
  }
}

function strictTransaction(database) {
  try { return database.transaction(RECORDS, 'readwrite', { durability: 'strict' }); }
  catch { return database.transaction(RECORDS, 'readwrite'); }
}

function sameRecord(first, second) {
  return first?.revision === second?.revision && first?.writer === second?.writer && first?.value === second?.value;
}

function writeLocal(storage, { key, value, revision, writer }) {
  if (!storage) return false;
  try {
    if (value === null && key !== DATA_KEY) storage.removeItem(key);
    else {
      // Keep a revision even after a clear so an abandoned older edit cannot return.
      const snapshot = value === null ? { version: 1, sessions: [], storageCleared: true } : JSON.parse(value);
      storage.setItem(key, JSON.stringify({ ...snapshot, storageRevision: revision, storageWriter: writer }));
    }
    return true;
  } catch { return false; }
}

function readSelection() {
  try { return JSON.parse(globalThis.sessionStorage?.getItem(SELECTION_KEY) ?? 'null'); }
  catch { return null; }
}

export async function openLearningStorage(onStatus = () => {}) {
  const storage = localStorageOrNull();
  const locks = globalThis.navigator?.locks;
  const writer = storage && locks && globalThis.crypto?.randomUUID?.();
  const checkpointKey = writer ? CHECKPOINT_PREFIX + writer : null;
  const canCheckpoint = checkpointKey ? await startCheckpointOwner(locks, checkpointKey) : false;
  const database = await openDatabase();
  const disk = new Map((await readSnapshots(database)).map(record => [record.key, record]));
  const snapshots = new Map(disk);
  let localStudy = readLocal(storage, DATA_KEY);
  let revision = Date.now();
  for (const key of BROWSER_KEYS) {
    const local = readLocal(storage, key);
    const saved = snapshots.get(key);
    revision = Math.max(revision, saved?.revision ?? 0, local?.revision ?? 0);
    // A value without our stamp may have just been saved by the earlier release.
    if (local && (local.revision == null || !saved || local.revision >= saved.revision)) snapshots.set(key, local);
  }
  if (database) database.onversionchange = () => database.close();
  let committedStudy = snapshots.get(DATA_KEY);
  let conflict = null;
  let interrupted = null;
  let queue = Promise.resolve();
  let selection = readSelection();

  function retainStudy(record, status) {
    const first = snapshots.get(DATA_KEY) ?? record;
    conflict = { attempted: first.value, base: committedStudy?.value ?? null, status };
    onStatus(status, conflict);
  }

  function commitInDatabase(record) {
    return new Promise((resolve) => {
      const transaction = strictTransaction(database);
      const store = transaction.objectStore(RECORDS);
      const request = store.get(DATA_KEY);
      let outcome = 'conflict';
      request.onsuccess = () => {
        const saved = request.result;
        const mirror = readLocal(storage, DATA_KEY);
        const mirrorMatches = sameRecord(mirror, localStudy) ||
          Boolean(saved && ((mirror?.revision === saved.revision && mirror?.writer === saved.writer) ||
            (saved.value === null && !mirror)));
        if (!sameRecord(saved, disk.get(DATA_KEY)) || !mirrorMatches) return;
        record.revision = Math.max(record.revision, (saved?.revision ?? 0) + 1, (mirror?.revision ?? 0) + 1);
        store.put(record);
        outcome = 'saved';
      };
      transaction.oncomplete = () => resolve(outcome);
      transaction.onabort = () => resolve('failed');
    });
  }

  async function storeStudy(record) {
    if (!database) {
      const commitInBrowser = () => {
        const existing = readLocal(storage, DATA_KEY);
        if (!sameRecord(existing, localStudy)) return 'conflict';
        if (!writeLocal(storage, record)) return 'failed';
        localStudy = readLocal(storage, DATA_KEY);
        return 'browser';
      };
      return locks ? locks.request('cfnext.learning.study', commitInBrowser) : commitInBrowser();
    }
    const status = await commitInDatabase(record);
    if (status !== 'saved') return status;
    disk.set(DATA_KEY, record);
    const mirror = readLocal(storage, DATA_KEY);
    if ((mirror?.revision ?? 0) < record.revision) writeLocal(storage, record);
    localStudy = readLocal(storage, DATA_KEY);
    return status;
  }

  function checkpoint(record) {
    if (!canCheckpoint || (committedStudy && committedStudy.revision == null) ||
      !sameRecord(localStudy, readLocal(storage, DATA_KEY))) return false;
    const base = { revision: committedStudy?.revision ?? null, writer: committedStudy?.writer ?? null };
    try {
      const raw = JSON.stringify({ base, record });
      if (raw.length > CHECKPOINT_LIMIT) return false;
      storage.setItem(checkpointKey, raw);
      return true;
    } catch { return false; }
  }

  function reviewCheckpoint({ key, record }) {
    interrupted = { key, attempted: record.value, base: committedStudy?.value ?? null };
  }

  function discardBeforeClear() {
    for (const key of checkpointKeys(storage)) {
      const entry = readCheckpoint(storage, key);
      if (!entry || entry.base.revision !== committedStudy.revision) removeCheckpoint(storage, key);
    }
    interrupted = null;
  }

  async function recoverStudy() {
    if (!canCheckpoint) return false;
    const held = new Set((await locks.query()).held.map(lock => lock.name));
    const abandoned = [];
    for (const key of checkpointKeys(storage)) {
      if (held.has(key)) continue;
      const entry = readCheckpoint(storage, key);
      if (!entry) continue;
      if (entry.record.writer === committedStudy?.writer && entry.record.revision <= committedStudy.revision) {
        removeCheckpoint(storage, key);
      } else abandoned.push(entry);
    }
    const related = ({ base, record }) =>
      (base.revision === null ? !committedStudy
        : base.revision === committedStudy?.revision && base.writer === (committedStudy.writer ?? null)) ||
      (record.writer === committedStudy?.writer && record.revision > committedStudy.revision);
    if (!abandoned.length) return false;
    const recoverable = abandoned.filter(related);
    if (recoverable.length !== 1) {
      reviewCheckpoint(abandoned.reduce((latest, entry) => latest.record.revision > entry.record.revision ? latest : entry));
      return false;
    }
    const entry = recoverable[0];
    return locks.request(entry.key, { ifAvailable: true }, async lock => {
      if (!lock || !readCheckpoint(storage, entry.key)) return false;
      const status = await storeStudy(entry.record);
      if (status !== 'saved' && status !== 'browser') {
        reviewCheckpoint(entry);
        return false;
      }
      snapshots.set(DATA_KEY, entry.record);
      committedStudy = entry.record;
      revision = Math.max(revision, entry.record.revision);
      selection = null;
      removeCheckpoint(storage, entry.key);
      if (entry.record.value === null) discardBeforeClear();
      return true;
    });
  }

  async function commitStudy(record) {
    if (conflict) return;
    const status = await storeStudy(record);
    if (status !== 'saved' && status !== 'browser') {
      retainStudy(record, status);
      return;
    }
    committedStudy = record;
    if (snapshots.get(DATA_KEY) === record) {
      removeCheckpoint(storage, checkpointKey);
      if (record.value === null) discardBeforeClear();
      onStatus(status);
    }
  }

  const recovered = await recoverStudy().catch(() => false);
  onStatus(recovered ? 'recovered' : database ? 'ready' : 'browser');

  function write(key, value) {
    if (key === DATA_KEY && conflict) throw new Error('Learning storage requires review');
    revision = Math.max(revision + 1, Date.now());
    const record = { key, value, revision };
    snapshots.set(key, record);
    if (key === DATA_KEY) {
      if (writer) record.writer = writer;
      onStatus(checkpoint(record) ? 'checkpoint' : 'saving');
      queue = queue.then(() => commitStudy(record)).catch(() => retainStudy(record, 'failed'));
      return;
    }
    const mirrored = writeLocal(storage, record);
    if (!database && !mirrored) throw new Error('Browser storage unavailable');
    if (database) {
      try { strictTransaction(database).objectStore(RECORDS).put(record); }
      catch (error) { if (!mirrored) throw error; }
    }
  }

  return {
    getItem(key) { return snapshots.get(key)?.value ?? null; },
    setItem: write,
    removeItem(key) { write(key, null); },
    getSelection: () => selection,
    setSelection(value) {
      selection = value;
      try { globalThis.sessionStorage?.setItem(SELECTION_KEY, JSON.stringify(value)); } catch {}
    },
    studyConflict: () => conflict,
    interruptedStudy: () => interrupted,
    discardInterruptedStudy() {
      if (!interrupted) return;
      removeCheckpoint(storage, interrupted.key);
      interrupted = null;
    },
    whenSaved: () => queue,
  };
}
