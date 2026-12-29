// Appels et messages : téléphone au format international et lien WhatsApp préparé (jamais envoyé automatiquement).

const INDICATIFS: Record<string, string> = { SN: "221", CI: "225", BF: "226", ML: "223", BJ: "229", TG: "228", NE: "227", GW: "245", CM: "237", GA: "241" };

/** Numéro au format international sans « + », ou null s'il est inexploitable. */
export function telephoneInternational(tel: string | null | undefined, pays = "SN"): string | null {
  if (!tel) return null;
  let t = tel.replace(/[^\d+]/g, "");
  if (t.startsWith("+")) t = t.slice(1);
  else if (t.startsWith("00")) t = t.slice(2);
  else {
    const ind = INDICATIFS[pays.toUpperCase()] ?? "221";
    if (!t.startsWith(ind) || t.length <= 9) t = ind + t.replace(/^0+/, "");
  }
  return t.length >= 10 && t.length <= 15 ? t : null;
}

export const lienWhatsApp = (tel: string | null, texte: string) => (tel ? `https://wa.me/${tel}?text=${encodeURIComponent(texte)}` : null);

/** Ordre de traitement : urgence, puis échéance de rappel, puis ancienneté. */
export function trierAppels<T extends { priorite: string; rappelerAvant: Date | string | null; recuLe: Date | string; statut: string }>(l: T[]): T[] {
  const r = (p: string) => (p === "URGENTE" ? 0 : p === "HAUTE" ? 1 : 2);
  const t = (d: Date | string | null) => (d ? new Date(d).getTime() : Number.MAX_SAFE_INTEGER);
  return [...l].sort((a, b) => Number(a.statut === "CLOS" || a.statut === "RAPPELE") - Number(b.statut === "CLOS" || b.statut === "RAPPELE") || r(a.priorite) - r(b.priorite) || t(a.rappelerAvant) - t(b.rappelerAvant) || t(a.recuLe) - t(b.recuLe));
}
