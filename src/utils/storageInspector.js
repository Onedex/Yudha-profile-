import { formatShortUserAgent, parseCookieEntries } from './analytics';

const IDB_NAME = 'yj_privacy_demo';
const IDB_STORE = 'visit_logs';
const IDB_VERSION = 1;

function randomShortId(prefix) {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    }
  } catch {
    // Fallback acak sederhana
  }
  const part = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${prefix}-${part}`;
}

function formatLocalTimestamp() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}_${hh}:${min}:${ss}`;
}

function formatShortClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${min}:${ss}`;
}

function readAllStoragePairs(storageObj) {
  if (!storageObj) return { available: false, count: 0, entries: [] };
  try {
    const keys = Object.keys(storageObj);
    const entries = keys.map((key) => ({
      key,
      value: String(storageObj.getItem(key) ?? ''),
    }));
    return {
      available: true,
      count: entries.length,
      entries,
    };
  } catch {
    return { available: false, count: 0, entries: [] };
  }
}

function openDemoDatabase(createIfMissing = true) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB tidak didukung'));
      return;
    }

    if (!createIfMissing && typeof window.indexedDB.databases === 'function') {
      window.indexedDB
        .databases()
        .then((dbs) => {
          const exists = dbs.some((d) => d?.name === IDB_NAME);
          if (!exists) {
            resolve(null);
            return;
          }
          const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE, { keyPath: 'id', autoIncrement: true });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB'));
        })
        .catch(() => resolve(null));
      return;
    }

    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB'));
  });
}

async function listIndexedDbNames() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return { supported: false, names: [] };
  }
  if (typeof window.indexedDB.databases !== 'function') {
    return { supported: false, names: [] };
  }
  try {
    const list = await window.indexedDB.databases();
    const names = (list || [])
      .map((item) => item?.name)
      .filter((name) => typeof name === 'string' && name.length > 0);
    return { supported: true, names };
  } catch {
    return { supported: false, names: [] };
  }
}

async function writeAndReadIndexedDb(record) {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return {
      supported: false,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: 0,
      lastRecord: null,
      databasesSupported: false,
      databases: [],
    };
  }

  let db = null;
  try {
    db = await openDemoDatabase(true);
    if (!db) {
      return {
        supported: true,
        dbName: IDB_NAME,
        storeName: IDB_STORE,
        totalRecords: 0,
        lastRecord: null,
        databasesSupported: false,
        databases: [],
      };
    }

    if (record) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.add(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Gagal menulis ke IndexedDB'));
      });
    }

    const allRecords = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.getAll();
      getReq.onsuccess = () => resolve(Array.isArray(getReq.result) ? getReq.result : []);
      getReq.onerror = () => reject(getReq.error || new Error('Gagal membaca IndexedDB'));
    });

    db.close();
    db = null;

    const dbListInfo = await listIndexedDbNames();
    const latestRaw = allRecords.length > 0 ? allRecords[allRecords.length - 1] : null;
    const lastRecord = latestRaw
      ? {
          timestamp: latestRaw.timestamp,
          userAgentShort: latestRaw.userAgentShort,
          screen: latestRaw.screen,
        }
      : null;

    return {
      supported: true,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: allRecords.length,
      lastRecord,
      databasesSupported: dbListInfo.supported,
      databases: dbListInfo.names,
    };
  } catch {
    if (db) {
      try {
        db.close();
      } catch {
        // Abaikan error close
      }
    }
    const dbListInfo = await listIndexedDbNames();
    return {
      supported: false,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: 0,
      lastRecord: null,
      databasesSupported: dbListInfo.supported,
      databases: dbListInfo.names,
    };
  }
}

async function readOnlyIndexedDbSnapshot() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return {
      supported: false,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: 0,
      lastRecord: null,
      databasesSupported: false,
      databases: [],
    };
  }

  const dbListInfo = await listIndexedDbNames();
  if (dbListInfo.supported && !dbListInfo.names.includes(IDB_NAME)) {
    return {
      supported: true,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: 0,
      lastRecord: null,
      databasesSupported: true,
      databases: dbListInfo.names,
    };
  }

  let db = null;
  try {
    db = await openDemoDatabase(false);
    if (!db) {
      return {
        supported: true,
        dbName: IDB_NAME,
        storeName: IDB_STORE,
        totalRecords: 0,
        lastRecord: null,
        databasesSupported: dbListInfo.supported,
        databases: dbListInfo.names,
      };
    }

    const allRecords = await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.getAll();
      getReq.onsuccess = () => resolve(Array.isArray(getReq.result) ? getReq.result : []);
      getReq.onerror = () => resolve([]);
    });

    db.close();
    db = null;

    const latestRaw = allRecords.length > 0 ? allRecords[allRecords.length - 1] : null;
    return {
      supported: true,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: allRecords.length,
      lastRecord: latestRaw
        ? {
            timestamp: latestRaw.timestamp,
            userAgentShort: latestRaw.userAgentShort,
            screen: latestRaw.screen,
          }
        : null,
      databasesSupported: dbListInfo.supported,
      databases: dbListInfo.names,
    };
  } catch {
    if (db) {
      try {
        db.close();
      } catch {
        // Abaikan error close
      }
    }
    return {
      supported: true,
      dbName: IDB_NAME,
      storeName: IDB_STORE,
      totalRecords: 0,
      lastRecord: null,
      databasesSupported: dbListInfo.supported,
      databases: dbListInfo.names,
    };
  }
}

/**
 * Menanam & membaca seluruh penyimpanan nyata browser untuk origin ini:
 * Cookies, LocalStorage, SessionStorage, dan IndexedDB (yj_privacy_demo / visit_logs).
 */
export async function seedAndInspectOriginStorage() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      cookies: { raw: '', visitorId: '-', lastVisit: '-', entries: [] },
      localStorage: { available: false, count: 0, entries: [] },
      sessionStorage: { available: false, count: 0, entries: [] },
      indexedDb: {
        supported: false,
        dbName: IDB_NAME,
        storeName: IDB_STORE,
        totalRecords: 0,
        lastRecord: null,
        databasesSupported: false,
        databases: [],
      },
      cleared: false,
    };
  }

  const nowTs = formatLocalTimestamp();
  const nowClock = formatShortClock();

  // 1. Cookies (yj_visitor_id & yj_last_visit)
  const existingCookies = parseCookieEntries(document.cookie);
  const existingVisitor = existingCookies.find((c) => c.key === 'yj_visitor_id')?.value;
  const visitorId = existingVisitor || randomShortId('YJ');
  const secureFlag = window.location?.protocol === 'https:' ? '; Secure' : '';
  const maxAge = 60 * 60 * 24 * 30;

  document.cookie = `yj_visitor_id=${visitorId}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
  document.cookie = `yj_last_visit=${nowTs}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;

  const rawCookie = document.cookie || '';

  // 2. LocalStorage (yj_visit_count, yj_first_visit, yj_last_path)
  try {
    const prevCount = Number.parseInt(window.localStorage.getItem('yj_visit_count') || '0', 10);
    const nextCount = Number.isFinite(prevCount) && prevCount >= 0 ? prevCount + 1 : 1;
    if (!window.localStorage.getItem('yj_first_visit')) {
      window.localStorage.setItem('yj_first_visit', nowTs);
    }
    window.localStorage.setItem('yj_visit_count', String(nextCount));
    const currentPath =
      `${window.location.pathname || '/'}${window.location.hash || ''}` || '/';
    window.localStorage.setItem('yj_last_path', currentPath);
  } catch {
    // LocalStorage diblokir
  }

  // 3. SessionStorage (yj_tab_id, yj_tab_opened_at)
  try {
    if (!window.sessionStorage.getItem('yj_tab_id')) {
      window.sessionStorage.setItem('yj_tab_id', randomShortId('TAB'));
    }
    if (!window.sessionStorage.getItem('yj_tab_opened_at')) {
      window.sessionStorage.setItem('yj_tab_opened_at', nowClock);
    }
  } catch {
    // SessionStorage diblokir
  }

  // 4. IndexedDB (yj_privacy_demo -> visit_logs)
  const screenLabel =
    typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : 'unknown';
  const idbRecord = {
    timestamp: new Date().toISOString(),
    userAgentShort: formatShortUserAgent(
      typeof navigator !== 'undefined' ? navigator.userAgent : '',
    ),
    screen: screenLabel,
  };
  const indexedDb = await writeAndReadIndexedDb(idbRecord);

  return {
    cookies: {
      raw: rawCookie,
      visitorId,
      lastVisit: nowTs,
      entries: parseCookieEntries(rawCookie),
    },
    localStorage: readAllStoragePairs(window.localStorage),
    sessionStorage: readAllStoragePairs(window.sessionStorage),
    indexedDb,
    cleared: false,
  };
}

/**
 * Membaca kondisi penyimpanan origin saat ini tanpa menulis data baru.
 */
export async function readOriginStorageSnapshot() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      cookies: { raw: '', visitorId: '-', lastVisit: '-', entries: [] },
      localStorage: { available: false, count: 0, entries: [] },
      sessionStorage: { available: false, count: 0, entries: [] },
      indexedDb: {
        supported: false,
        dbName: IDB_NAME,
        storeName: IDB_STORE,
        totalRecords: 0,
        lastRecord: null,
        databasesSupported: false,
        databases: [],
      },
      cleared: true,
    };
  }

  const rawCookie = document.cookie || '';
  const cookieEntries = parseCookieEntries(rawCookie);
  const indexedDb = await readOnlyIndexedDbSnapshot();

  return {
    cookies: {
      raw: rawCookie,
      visitorId: cookieEntries.find((c) => c.key === 'yj_visitor_id')?.value || '-',
      lastVisit: cookieEntries.find((c) => c.key === 'yj_last_visit')?.value || '-',
      entries: cookieEntries,
    },
    localStorage: readAllStoragePairs(window.localStorage),
    sessionStorage: readAllStoragePairs(window.sessionStorage),
    indexedDb,
    cleared: true,
  };
}

/**
 * Menghapus seluruh cookie demo, mengosongkan localStorage & sessionStorage,
 * dan menghapus database IndexedDB yj_privacy_demo.
 */
export async function clearAllOriginStorage() {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const existingKeys = parseCookieEntries(document.cookie).map((c) => c.key);
    const allCookieKeys = Array.from(
      new Set([
        ...existingKeys,
        'yj_visitor_id',
        'yj_last_visit',
        'visitor_id',
        'visit_count',
        'first_seen',
      ]),
    );
    const secureFlag = window.location?.protocol === 'https:' ? '; Secure' : '';
    for (const key of allCookieKeys) {
      document.cookie = `${key}=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
    }

    try {
      window.localStorage.clear();
    } catch {
      // Abaikan jika diblokir
    }

    try {
      window.sessionStorage.clear();
    } catch {
      // Abaikan jika diblokir
    }

    if (window.indexedDB) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 800);
        try {
          const req = window.indexedDB.deleteDatabase(IDB_NAME);
          req.onsuccess = () => {
            clearTimeout(timer);
            resolve();
          };
          req.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          req.onblocked = () => {
            clearTimeout(timer);
            resolve();
          };
        } catch {
          clearTimeout(timer);
          resolve();
        }
      });
    }
  }

  return await readOriginStorageSnapshot();
}
