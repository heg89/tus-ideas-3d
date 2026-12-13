// Keep stock, budgets and production in the same atomic revision.
// Chunk UTF-8 data below Firestore's per-document limit, including catalog photos.
const keys = [
  "settings",
  "clients",
  "models",
  "budgets",
  "orders",
  "stock",
  "usedCodes",
];
export function encode(data) {
  const map = new Map();
  for (const key of keys) {
    const text = JSON.stringify(data[key]);
    if (!text) throw Error("format");
    for (let start = 0, i = 0; start < text.length; i++) {
      let end = Math.min(text.length, start + 240000);
      if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
      map.set(key + "-" + i, text.slice(start, end));
      start = end;
    }
  }
  return map;
}
export function decode(files) {
  const result = {};
  for (const key of keys) {
    let text = "";
    for (let i = 0; files.has(key + "-" + i); i++)
      text += files.get(key + "-" + i).content;
    result[key] = JSON.parse(text);
    if (
      key === "settings"
        ? !result[key] ||
          typeof result[key] !== "object" ||
          Array.isArray(result[key])
        : !Array.isArray(result[key])
    )
      throw Error("format");
  }
  return result;
}
export function synchronize(local, status, receive, remote) {
  let denied = false,
    running = false,
    closed = false,
    latest,
    waiting = false,
    conflict = false,
    offline = navigator.onLine === false;
  function error(e) {
    if (closed) return;
    if (e.message === "conflict") {
      conflict = true;
      status("conflict");
    } else if (e.code === "permission-denied") {
      denied = true;
      status("denied");
    } else status(offline ? "offline" : "failed");
  }
  async function update() {
    if (closed || conflict || denied) return;
    if (offline) {
      status("offline");
      return;
    }
    if (running) {
      waiting = true;
      return;
    }
    if (!latest) return;
    running = true;
    try {
      const snapshot = latest,
        remoteId = snapshot.get("revision")?.id || "";
      const { base, dirty, data, version } = await local.readSync();
      if (closed) return;
      if (base !== remoteId) {
        if (dirty) throw Error("conflict");
        if (!remoteId) throw Error("format");
        const next = decode(snapshot);
        await local.accept(next, remoteId, version);
        if (!closed) receive(next);
      } else if (dirty) {
        status("sending");
        const desired = encode(data),
          changes = new Map();
        for (const [key, value] of desired)
          if (snapshot.get(key)?.content !== value) changes.set(key, value);
        for (const key of snapshot.keys())
          if (key !== "revision" && !desired.has(key)) changes.set(key, null);
        if (changes.size) {
          const id = crypto.randomUUID();
          await remote.commit(base, id, changes, snapshot, data);
          await local.ack(id, version);
          if (latest === snapshot || latest.get("revision")?.id === id) {
            latest = new Map(
              [...desired].map(([key, content]) => [key, { content }]),
            );
            latest.set("revision", { id });
          }
        } else await local.ack(base, version);
      }
      if (!closed)
        status(offline ? "offline" : !remoteId && !dirty ? "empty" : "synced");
    } catch (e) {
      error(e);
    } finally {
      running = false;
      if (waiting) {
        waiting = false;
        update();
      }
    }
  }
  const online = () => {
      offline = false;
      update();
    },
    off = () => {
      if (denied || conflict) return;
      offline = true;
      status("offline");
    };
  const saved = () => {
    if (denied || conflict) return;
    if (!latest) status(offline ? "offline" : "waiting");
    update();
  };
  window.addEventListener("ideas-saved", saved);
  window.addEventListener("online", online);
  window.addEventListener("offline", off);
  status(offline ? "offline" : "waiting");
  const unsub = remote.listen((files) => {
    latest = files;
    update();
  }, error);
  return () => {
    closed = true;
    unsub();
    window.removeEventListener("online", online);
    window.removeEventListener("offline", off);
    window.removeEventListener("ideas-saved", saved);
  };
}
