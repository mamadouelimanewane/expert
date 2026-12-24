// Envoi des photos de pièces depuis un téléphone : compression avant envoi (réseau mobile lent,
// forfaits limités) et file d'attente hors connexion (IndexedDB) vidée au retour du réseau.

/** Dimensions cibles : le grand côté ramené à `max` pixels, proportions conservées. */
export function tailleCible(largeur: number, hauteur: number, max = 2000): { largeur: number; hauteur: number } {
  const grand = Math.max(largeur, hauteur);
  if (grand <= max) return { largeur, hauteur };
  const k = max / grand;
  return { largeur: Math.round(largeur * k), hauteur: Math.round(hauteur * k) };
}

/** Compresse une photo en JPEG (les PDF et les petites images passent tels quels). */
export async function compresserImage(f: File, max = 2000, qualite = 0.82): Promise<File> {
  if (!f.type.startsWith("image/") || f.size < 1_200_000 || typeof document === "undefined") return f;
  try {
    const bitmap = await createImageBitmap(f, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const t = tailleCible(bitmap.width, bitmap.height, max);
    const canvas = document.createElement("canvas");
    canvas.width = t.largeur; canvas.height = t.hauteur;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, t.largeur, t.hauteur);
    bitmap.close?.();
    const blob: Blob | null = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", qualite));
    if (!blob || blob.size >= f.size) return f;
    return new File([blob], f.name.replace(/\.(heic|heif|png|webp|jpe?g)$/i, "") + ".jpg", { type: "image/jpeg" });
  } catch { return f; }
}

type EnAttente = { id: string; token: string; pieceId: string | null; nom: string; type: string; donnees: Blob; ajouteLe: number };
const BASE = "cabinet360-envois", MAGASIN = "photos";

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
async function transaction<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ouvrir();
  return new Promise((ok, ko) => { const t = db.transaction(MAGASIN, mode); const r = f(t.objectStore(MAGASIN)); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
}
export const disponible = () => typeof indexedDB !== "undefined";
export async function mettreEnAttente(token: string, f: File, pieceId: string | null) {
  const e: EnAttente = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, token, pieceId, nom: f.name, type: f.type, donnees: f, ajouteLe: Date.now() };
  await transaction("readwrite", (s) => s.put(e));
}
export async function enAttente(token: string): Promise<EnAttente[]> {
  if (!disponible()) return [];
  try { return (await transaction<EnAttente[]>("readonly", (s) => s.getAll() as IDBRequest<EnAttente[]>)).filter((e) => e.token === token); } catch { return []; }
}
const retirer = (id: string) => transaction("readwrite", (s) => s.delete(id));

export type ResultatEnvoi = { statut: "envoye" | "en_attente" | "refuse"; message: string; demandeLevee?: boolean };

/** Envoie une pièce ; sans réseau, la met en file d'attente. Une réponse d'erreur du serveur n'est pas remise en file. */
export async function envoyerPiece(token: string, fichier: File, pieceId: string | null): Promise<ResultatEnvoi> {
  const f = await compresserImage(fichier);
  const fd = new FormData();
  fd.append("file", f);
  if (pieceId) fd.append("pieceId", pieceId);
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new TypeError("hors ligne");
    const r = await fetch("/api/portal/pieces", { method: "POST", headers: { "x-portal-token": token }, body: fd });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { statut: "envoye", message: `${fichier.name} envoyé`, demandeLevee: !!j.demandeLevee } : { statut: "refuse", message: `${fichier.name} : ${j.error ?? "refusé"}` };
  } catch {
    if (!disponible()) return { statut: "refuse", message: `${fichier.name} : envoi impossible, réessayez.` };
    await mettreEnAttente(token, f, pieceId);
    return { statut: "en_attente", message: `${fichier.name} : pas de réseau, envoi automatique dès le retour de la connexion` };
  }
}

/** Renvoie les pièces en attente ; renvoie le nombre envoyé et le nombre restant. */
export async function viderFile(token: string): Promise<{ envoyees: number; restantes: number }> {
  let envoyees = 0;
  const liste = await enAttente(token);
  for (const e of liste) {
    const fd = new FormData();
    fd.append("file", new File([e.donnees], e.nom, { type: e.type }));
    if (e.pieceId) fd.append("pieceId", e.pieceId);
    try {
      const r = await fetch("/api/portal/pieces", { method: "POST", headers: { "x-portal-token": token }, body: fd });
      if (r.ok || (r.status >= 400 && r.status < 500)) { await retirer(e.id); if (r.ok) envoyees++; }
    } catch { break; }
  }
  return { envoyees, restantes: (await enAttente(token)).length };
}
