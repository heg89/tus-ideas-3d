import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  getDocFromServer,
  getDocsFromServer,
  serverTimestamp,
  collection,
  doc,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";
import { backup, rotate, describe, limit, unpack } from "./history.js";
import { synchronize, decode, encode } from "./sync.js";

// Public browser configuration. Access is enforced in Firestore, never by a client-side email check.
const app = initializeApp({
  apiKey: "AIzaSyDZMTrzW0t1VPZr-d9aE1Q96heYf9Ma3Gc",
  authDomain: "tus-ideas-3d.firebaseapp.com",
  projectId: "tus-ideas-3d",
  appId: "1:316401124708:web:5f2eaa448a411f3bf62671",
});
const auth = getAuth(app);
export function watchAccount(callback) {
  return onAuthStateChanged(auth, callback);
}
export function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}
export function logout() {
  return signOut(auth);
}
function workshop() {
  const db = getFirestore(app);
  const files = collection(db, "talleres", "principal", "datos");
  const head = doc(files, "revision");
  const history = collection(db, "talleres", "principal", "historial");
  const copies = collection(db, "talleres", "principal", "copias");
  return { db, files, head, history, copies };
}
export function connect(user, local, status, receive) {
  const { files } = workshop();
  return synchronize(local, status, receive, {
    listen(next, fail) {
      return onSnapshot(
        files,
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
          next(new Map(snap.docs.map((d) => [d.id, d.data()])));
        },
        fail,
      );
    },
    commit: (...args) => saveVersion(user, ...args),
  });
}
async function saveVersion(
  user,
  expected,
  id,
  changes,
  snapshot,
  data,
  restored = "",
) {
  const { db, files, head, history, copies } = workshop();
  const { parts, blobs } = await backup(snapshot);
  const lines = describe(expected ? decode(snapshot) : null, data);
  const index = doc(copies, "index");
  return runTransaction(db, async (tx) => {
    const current = (await tx.get(head)).data()?.id || "";
    if (current !== expected || auth.currentUser?.uid !== user.uid)
      throw Error("conflict");
    const { slot = 0, counts = {} } = (await tx.get(index)).data() || {};
    const entry = doc(history, String(slot));
    const expired = (await tx.get(entry)).data()?.parts || {};
    const { refs, add, drop } = rotate(counts, expired, parts);
    for (const h of add) tx.set(doc(copies, h), { content: blobs.get(h) });
    for (const h of drop) tx.delete(doc(copies, h));
    tx.set(index, { slot: (slot + 1) % limit, counts: refs });
    tx.set(entry, {
      id,
      parts,
      lines,
      restored,
      author: user.email,
      at: serverTimestamp(),
    });
    for (const [key, content] of changes) {
      if (content == null) tx.delete(doc(files, key));
      else tx.set(doc(files, key), { content });
    }
    tx.set(head, { id });
  });
}
export function watchHistory(show, fail) {
  return onSnapshot(
    workshop().history,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
      show(
        snap.docs
          .map((d) => d.data())
          .sort((a, b) => b.at.toMillis() - a.at.toMillis()),
      );
    },
    fail,
  );
}
export async function readVersion(row) {
  const { copies } = workshop();
  return unpack(
    row.parts,
    async (h) => (await getDocFromServer(doc(copies, h))).data()?.content,
  );
}
export async function restoreVersion(user, local, row, data, expected) {
  const { files } = workshop();
  const snap = await getDocsFromServer(files);
  const snapshot = new Map(snap.docs.map((d) => [d.id, d.data()]));
  const { base, dirty } = await local.readSync();
  if (
    !expected ||
    base !== expected ||
    dirty ||
    snapshot.get("revision")?.id !== base
  )
    throw Error("conflict");
  const desired = encode(data),
    changes = new Map();
  for (const [key, value] of desired)
    if (snapshot.get(key)?.content !== value) changes.set(key, value);
  for (const key of snapshot.keys())
    if (key !== "revision" && !desired.has(key)) changes.set(key, null);
  if (!changes.size) return false;
  await saveVersion(
    user,
    base,
    crypto.randomUUID(),
    changes,
    snapshot,
    data,
    row.at.toMillis(),
  );
  return true;
}
