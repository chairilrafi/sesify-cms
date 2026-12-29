import { type RegistrationDraft, validDraft } from "./model";

let memory: RegistrationDraft | null = null;
let volatile = false;
let database: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("sesify-registration", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("draft");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Draft storage blocked"));
    });
  }
  return database;
}

async function storage(
  action: "read" | "write" | "delete",
  value?: RegistrationDraft,
): Promise<unknown> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft", action === "read" ? "readonly" : "readwrite");
    const store = tx.objectStore("draft");
    const req = action === "delete" ? store.delete("current") : store.get("current");
    if (action === "write")
      req.onsuccess = () => {
        if (!validDraft(req.result) || !req.result.tenantId || value?.tenantId)
          store.put(value, "current");
      };
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function readRegistrationDraft(): Promise<RegistrationDraft | null> {
  if (volatile && validDraft(memory)) return memory;
  let value: unknown = memory;
  try {
    value = (await storage("read")) ?? memory;
  } catch {
    /* In-memory draft keeps the current tab usable. */
  }
  if (validDraft(value)) {
    memory = value;
    return value;
  }
  await clearRegistrationDraft();
  return null;
}

export async function saveRegistrationDraft(draft: RegistrationDraft): Promise<boolean> {
  if (validDraft(memory) && memory.tenantId && !draft.tenantId) return true;
  memory = draft;
  try {
    await storage("write", draft);
    volatile = false;
    return true;
  } catch {
    volatile = true;
    return false;
  }
}

export async function clearRegistrationDraft(tenantId?: string): Promise<void> {
  if (tenantId) {
    if (memory?.tenantId === tenantId) {
      memory = null;
      volatile = false;
    }
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("draft", "readwrite");
        const store = tx.objectStore("draft");
        const request = store.get("current");
        request.onsuccess = () => {
          if (request.result?.tenantId === tenantId) store.delete("current");
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } catch {
      /* Keep other accounts' pending draft intact. */
    }
    return;
  }
  memory = null;
  volatile = false;
  try {
    await storage("delete");
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
}

export async function bindRegistrationDraft(tenantId?: string): Promise<void> {
  const draft = await readRegistrationDraft();
  if (draft && tenantId) await saveRegistrationDraft({ ...draft, tenantId });
  else await clearRegistrationDraft();
}
