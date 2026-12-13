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
  collection,
  doc,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";
import { synchronize } from "./sync.js";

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
export function connect(user, local, status, receive) {
  const db = getFirestore(app);
  const files = collection(db, "talleres", "principal", "datos");
  const head = doc(files, "revision");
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
    commit(expected, id, changes) {
      return runTransaction(db, async (tx) => {
        const current = (await tx.get(head)).data()?.id || "";
        if (current !== expected) throw Error("conflict");
        for (const [key, content] of changes) {
          if (content == null) tx.delete(doc(files, key));
          else tx.set(doc(files, key), { content });
        }
        tx.set(head, { id });
      });
    },
  });
}
