import { empty } from "./settings.js";
let db,
  revision = 0;
export function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      "ArcheryLog:" + new URL(".", location.href).pathname,
      2,
    );
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(Error("Andere Fenster schließen und neu laden."));
    request.onupgradeneeded = (e) => {
      const store = e.oldVersion
        ? request.transaction.objectStore("book")
        : request.result.createObjectStore("book");
      if (e.oldVersion === 1) {
        const read = store.get("state");
        read.onsuccess = () => {
          if (read.result)
            store.put({ ...empty(), ...read.result, version: 2 }, "state");
        };
      }
    };
    request.onsuccess = () => {
      db = request.result;
      const read = db.transaction("book").objectStore("book").get("state");
      read.onerror = () => reject(read.error);
      read.onsuccess = () => {
        revision = read.result?.revision || 0;
        resolve(read.result ?? empty());
      };
    };
  });
}
// Transaktionen werden von IndexedDB in Aufrufreihenfolge ausgeführt.
export function save(state) {
  const snapshot = structuredClone(state);
  return new Promise((resolve, reject) => {
    const tx = db.transaction("book", "readwrite"),
      store = tx.objectStore("book"),
      read = store.get("state");
    read.onsuccess = () => {
      if ((read.result?.revision || 0) !== revision) {
        tx.abort();
        return;
      }
      snapshot.revision = revision + 1;
      store.put(snapshot, "state");
    };
    tx.oncomplete = () => {
      revision++;
      resolve();
    };
    tx.onabort = () =>
      reject(tx.error || Error("Änderung in anderem Fenster."));
  });
}
