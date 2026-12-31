// File d'attente hors ligne : une saisie faite pendant une coupure de réseau est gardée dans le navigateur (IndexedDB),
// puis envoyée dès le retour de la connexion. Les écritures envoyées ainsi arrivent TOUJOURS en brouillon : un
// collaborateur les valide ensuite, avec le réseau. Chaque saisie est liée à l'utilisateur et au cabinet qui l'ont faite : elle n'est envoyée que sous cette même session, et n'apparaît pas à un autre utilisateur du poste.

export type ElementFile = { id: string; url: string; corps: Record<string, unknown>; libelle: string; creeLe: string; proprietaire: string; erreur?: string };

/** Utilisateur connecté (id + cabinet) : une saisie n'est jamais envoyée sous la session de quelqu'un d'autre. */
export async function proprietaireCourant(): Promise<string | null> {
  try {
    const r = await fetch("/api/auth/session");
    const s = (await r.json()) as { user?: { id?: string; cabinetId?: string | null } };
    return s.user?.id ? `${s.user.id}:${s.user.cabinetId ?? ""}` : null;
  } catch { return MEMOIRE; }
}
let MEMOIRE: string | null = null;
export function memoriserProprietaire(p: string | null) { MEMOIRE = p; }

const BASE = "c360-hors-ligne";
const MAGASIN = "file";

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(MAGASIN)) r.result.createObjectStore(MAGASIN, { keyPath: "id" }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ouvrir();
  return new Promise((res, rej) => {
    const t = db.transaction(MAGASIN, mode);
    const r = f(t.objectStore(MAGASIN));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export const disponible = () => typeof indexedDB !== "undefined";
export const enLigne = () => typeof navigator === "undefined" || navigator.onLine;

export async function mettreEnFile(e: Omit<ElementFile, "id" | "creeLe" | "proprietaire">) {
  const proprietaire = MEMOIRE;
  if (!proprietaire) throw new Error("Session inconnue : impossible de garder la saisie hors ligne.");
  const el: ElementFile = { ...e, proprietaire, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, creeLe: new Date().toISOString() };
  await transaction("readwrite", (s) => s.put(el));
  window.dispatchEvent(new Event("c360-file-change"));
  return el;
}

const lireTout = () => transaction<ElementFile[]>("readonly", (s) => s.getAll() as IDBRequest<ElementFile[]>);
/** Les saisies de l'utilisateur connecté seulement. */
export async function lireFile() { const p = MEMOIRE; return p ? (await lireTout()).filter((e) => e.proprietaire === p) : []; }
export const retirer = (id: string) => transaction("readwrite", (s) => s.delete(id));

/** Le corps envoyé à la synchronisation : jamais de validation automatique. */
export function corpsSynchronise(corps: Record<string, unknown>) {
  return { ...corps, valider: false };
}

/** Envoie la file dans l'ordre ; s'arrête au premier échec réseau, garde les refus du serveur avec leur motif. */
export async function synchroniser(): Promise<{ envoyes: number; refuses: number; restants: number }> {
  if (!disponible()) return { envoyes: 0, refuses: 0, restants: 0 };
  const p = await proprietaireCourant();
  if (p) MEMOIRE = p;
  if (!p) return { envoyes: 0, refuses: 0, restants: 0 };
  const file = (await lireFile()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  let envoyes = 0, refuses = 0;
  for (const el of file) {
    let r: Response;
    try { r = await fetch(el.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpsSynchronise(el.corps)) }); }
    catch { break; }
    if (r.ok) { await retirer(el.id); envoyes++; }
    else {
      const d = await r.json().catch(() => ({}));
      await transaction("readwrite", (s) => s.put({ ...el, erreur: (d as { error?: string }).error ?? `Refus ${r.status}` }));
      refuses++;
    }
  }
  window.dispatchEvent(new Event("c360-file-change"));
  return { envoyes, refuses, restants: (await lireFile()).length };
}
