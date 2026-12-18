const DB_NAME = 'brewnote_custom_font_db_v1';
const STORE_NAME = 'fonts';
const RECORD_KEY = 'user_phone_font';
const META_KEY = 'brewnote_custom_font_name_v1';
export const USER_FONT_FAMILY_NAME = 'BrewnoteUserPhoneFont';

interface StoredFontRecord {
  name: string;
  buffer: ArrayBuffer;
}

function openFontDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB를 지원하지 않는 환경입니다.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('폰트 저장소를 열지 못했습니다.'));
  });
}

export function getSavedCustomFontName(): string {
  try {
    return localStorage.getItem(META_KEY) || '';
  } catch {
    return '';
  }
}

async function applyFontBufferToDocument(buffer: ArrayBuffer): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return;
  const existing: FontFace[] = [];
  document.fonts.forEach((ff) => {
    if (ff.family.replace(/['"]/g, '') === USER_FONT_FAMILY_NAME) {
      existing.push(ff);
    }
  });
  existing.forEach((ff) => document.fonts.delete(ff));

  const face = new FontFace(USER_FONT_FAMILY_NAME, buffer.slice(0), {
    style: 'normal',
    weight: '100 900'
  });
  const loaded = await face.load();
  document.fonts.add(loaded);
}

export async function loadSavedCustomFontOnBoot(): Promise<string> {
  try {
    const db = await openFontDb();
    const rec = await new Promise<StoredFontRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      getReq.onsuccess = () => resolve(getReq.result as StoredFontRecord | undefined);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    if (!rec || !rec.buffer) return '';
    await applyFontBufferToDocument(rec.buffer);
    localStorage.setItem(META_KEY, rec.name);
    return rec.name;
  } catch {
    return '';
  }
}

export async function saveAndApplyCustomFontFile(file: File): Promise<string> {
  const cleanName = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').trim() || file.name;
  const buffer = await file.arrayBuffer();
  await applyFontBufferToDocument(buffer);

  const db = await openFontDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ name: cleanName, buffer } satisfies StoredFontRecord, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('폰트 저장에 실패했습니다.'));
  });
  db.close();
  try {
    localStorage.setItem(META_KEY, cleanName);
  } catch {
    // Ignore storage errors
  }
  return cleanName;
}

export async function clearSavedCustomFont(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && document.fonts) {
      const existing: FontFace[] = [];
      document.fonts.forEach((ff) => {
        if (ff.family.replace(/['"]/g, '') === USER_FONT_FAMILY_NAME) {
          existing.push(ff);
        }
      });
      existing.forEach((ff) => document.fonts.delete(ff));
    }
    localStorage.removeItem(META_KEY);
    const db = await openFontDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}
