// One transaction for all changed collections, with optimistic locking across tabs.
const name = "tus-ideas-3d";
const sections = [
  "clients",
  "models",
  "stock",
  "budgets",
  "orders",
  "settings",
  "usedCodes",
];
const initial = () => ({
  clients: [],
  models: [],
  stock: [],
  budgets: [],
  orders: [],
  settings: {},
  usedCodes: [],
});
export async function openDatabase(report, uid = "") {
  const db = await new Promise((resolve, reject) => {
    const r = indexedDB.open(uid ? name + "-firebase-" + uid : name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("collections");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () =>
      reject(
        new Error("Cerrá las demás pestañas y volvé a abrir la aplicación."),
      );
  });
  db.onversionchange = () => db.close();
  let version = 0,
    last = {},
    pending = 0,
    failed = false,
    queue = Promise.resolve();
  const values = await new Promise((resolve, reject) => {
    const tx = db.transaction("collections"),
      store = tx.objectStore("collections"),
      result = {};
    for (const key of [...sections, "revision"]) {
      const r = store.get(key);
      r.onsuccess = () => {
        if (r.result !== undefined) result[key] = r.result;
      };
    }
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error);
  });
  version = values.revision || 0;
  delete values.revision;
  function write(snapshot, remoteId) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("collections", "readwrite"),
        store = tx.objectStore("collections");
      const check = store.get("revision");
      check.onsuccess = () => {
        if ((check.result || 0) !== version) {
          tx.abort();
          return;
        }
        for (const key of sections)
          if (snapshot[key] !== last[key])
            store.put(JSON.parse(snapshot[key]), key);
        store.put(version + 1, "revision");
        if (remoteId)
          store.put({ base: remoteId, version: version + 1 }, "sync");
      };
      tx.oncomplete = () => {
        version++;
        last = snapshot;
        resolve();
      };
      tx.onabort = () =>
        reject(tx.error || new Error("Otra pestaña modificó los datos."));
    });
  }
  function save(data) {
    const snapshot = Object.fromEntries(
      sections.map((k) => [k, JSON.stringify(data[k] ?? initial()[k])]),
    );
    pending++;
    report("saving");
    queue = queue
      .catch(() => {})
      .then(() => write(snapshot))
      .then(
        () => {
          failed = false;
        },
        (err) => {
          failed = true;
          throw err;
        },
      )
      .finally(() => {
        pending--;
        if (!pending) {
          report(failed ? "error" : "saved");
          if (!failed) window.dispatchEvent(new Event("ideas-saved"));
        }
      });
    queue.catch(() => {});
    return queue;
  }
  const warn = (e) => {
    if (pending || failed) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  window.addEventListener("beforeunload", warn);
  const data = initial();
  if (version) Object.assign(data, values);
  else {
    const old = !uid && localStorage.getItem("tusIdeas3d");
    if (old) {
      const obj = JSON.parse(old);
      if (!["stock", "budgets", "orders"].every((k) => Array.isArray(obj[k])))
        throw Error("No se pudo leer el respaldo anterior.");
      Object.assign(data, obj);
    }
    await save(data);
  }
  const local = {
    cloud: !!uid,
    close() {
      window.removeEventListener("beforeunload", warn);
      queue.finally(() => db.close()).catch(() => {});
    },
    async readSync() {
      await queue;
      const meta = await local.preference("sync");
      await queue;
      return {
        base: meta?.base || "",
        dirty: version !== (meta?.version || 1),
        version,
        data: Object.fromEntries(
          sections.map((k) => [
            k,
            JSON.parse(last[k] || JSON.stringify(data[k])),
          ]),
        ),
      };
    },
    async accept(next, id, expected) {
      if (pending || version !== expected) throw Error("conflict");
      queue = write(
        Object.fromEntries(sections.map((k) => [k, JSON.stringify(next[k])])),
        id,
      );
      await queue;
    },
    async ack(base, v) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction("collections", "readwrite"),
          store = tx.objectStore("collections"),
          r = store.get("sync");
        r.onsuccess = () => {
          if ((r.result?.version || 0) <= v)
            store.put({ base, version: v }, "sync");
        };
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      });
    },
    data,
    save,
    preference: (key) =>
      new Promise((resolve, reject) => {
        const req = db
          .transaction("collections")
          .objectStore("collections")
          .get(key);
        req.onsuccess = () => resolve(req.result || "");
        req.onerror = () => reject(req.error);
      }),
    setPreference: (key, id) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction("collections", "readwrite");
        tx.objectStore("collections").put(id, key);
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      }),
    reset: () => save(initial()),
  };
  return local;
}
