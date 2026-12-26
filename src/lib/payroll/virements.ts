// Virements des salaires : contrôle des coordonnées, regroupements, fichiers Mobile Money, montant en lettres. Fonctions pures.
// L'application prépare les ordres ; l'exécution reste faite par la banque ou l'opérateur.

const compact = (s: string) => s.replace(/[\s.-]/g, "").toUpperCase();

/** Clé IBAN (ISO 13616, modulo 97). */
export function ibanValide(iban: string) {
  const s = compact(iban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let m = 0;
  for (const ch of r) m = (m * 10 + Number(ch)) % 97;
  return m === 1;
}

export type ControleCoordonnees = { ok: boolean; format: "IBAN" | "RIB" | "MOBILE" | "AUTRE" | null; message?: string };

/**
 * IBAN : clé contrôlée. RIB UEMOA (24 caractères : banque 5, guichet 5, compte 12, clé 2) : structure contrôlée,
 * la clé RIB n'est pas recalculée. Mobile Money : numéro attendu.
 */
export function controlerCoordonnees(mode: string | null, iban: string | null, mobile: string | null): ControleCoordonnees {
  if (!mode) return { ok: false, format: null, message: "Mode de paiement non renseigné." };
  if (mode === "VIREMENT") {
    const s = compact(iban ?? "");
    if (!s) return { ok: false, format: null, message: "IBAN ou RIB manquant." };
    if (s.length === 24 && /^[A-Z0-9]{5}\d{5}[A-Z0-9]{12}\d{2}$/.test(s)) return { ok: true, format: "RIB", message: "RIB au bon format (clé non vérifiée)." };
    if (/^[A-Z]{2}\d{2}/.test(s) && s.length >= 15) return ibanValide(s) ? { ok: true, format: "IBAN" } : { ok: false, format: "IBAN", message: "IBAN invalide (clé de contrôle incorrecte)." };
    return { ok: false, format: "AUTRE", message: "Coordonnées bancaires au format inattendu (IBAN ou RIB UEMOA de 24 caractères attendu)." };
  }
  if (["WAVE", "ORANGE_MONEY", "FREE_MONEY"].includes(mode)) {
    const d = (mobile ?? "").replace(/\D/g, "");
    return d.length >= 8 ? { ok: true, format: "MOBILE" } : { ok: false, format: "MOBILE", message: "Numéro Mobile Money manquant ou incomplet." };
  }
  return { ok: true, format: "AUTRE" };
}

const INDICATIFS: Record<string, string> = { SN: "221", CI: "225", BJ: "229", BF: "226", ML: "223", NE: "227", TG: "228", GW: "245" };

/** Numéro au format choisi : international (+221…), sans « + » (221…) ou national. */
export function formaterTelephone(numero: string, pays: string, format: "INTERNATIONAL" | "SANS_PLUS" | "NATIONAL") {
  const ind = INDICATIFS[pays] ?? "";
  let d = numero.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  const national = ind && d.startsWith(ind) && d.length > ind.length + 7 ? d.slice(ind.length) : d;
  if (format === "NATIONAL") return national;
  const intl = ind ? `${ind}${national}` : d;
  return format === "SANS_PLUS" ? intl : `+${intl}`;
}

export type OptionsCsv = { separateur: ";" | "," | "\t"; telephone: "INTERNATIONAL" | "SANS_PLUS" | "NATIONAL"; entete: boolean; colonnes: ("telephone" | "montant" | "nom" | "reference")[] };
const LIBELLES: Record<OptionsCsv["colonnes"][number], string> = { telephone: "Numero", montant: "Montant", nom: "Nom", reference: "Reference" };

/** Fichier de paiement de masse Mobile Money, colonnes et séparateur réglables pour suivre le modèle de l'opérateur. */
export function csvMobileMoney(lignes: { nom: string; telephone: string; montant: number; reference: string }[], pays: string, o: OptionsCsv) {
  const esc = (v: string) => (v.includes(o.separateur) || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v);
  const corps = lignes.map((l) => o.colonnes.map((c) => esc(c === "telephone" ? formaterTelephone(l.telephone, pays, o.telephone) : c === "montant" ? String(Math.round(l.montant)) : c === "nom" ? l.nom : l.reference)).join(o.separateur));
  return [...(o.entete ? [o.colonnes.map((c) => LIBELLES[c]).join(o.separateur)] : []), ...corps].join("\r\n");
}

// ── Montant en lettres (français) ───────────────────────────────────────────
const UNITES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const DIZAINES = ["", "dix", "vingt", "trente", "quarante", "cinquante", "soixante"];

function moinsDeCent(n: number): string {
  if (n <= 16) return UNITES[n];
  if (n < 20) return `dix-${UNITES[n - 10]}`;
  if (n < 70) { const d = Math.floor(n / 10), u = n % 10; return u === 0 ? DIZAINES[d] : u === 1 ? `${DIZAINES[d]} et un` : `${DIZAINES[d]}-${UNITES[u]}`; }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${moinsDeCent(n - 60)}`;
  if (n === 80) return "quatre-vingts";
  return `quatre-vingt-${moinsDeCent(n - 80)}`;
}
function moinsDeMille(n: number, finale: boolean): string {
  const c = Math.floor(n / 100), r = n % 100;
  const cents = c === 0 ? "" : c === 1 ? "cent" : `${UNITES[c]} cent${r === 0 && finale ? "s" : ""}`;
  const fin = r === 0 ? "" : moinsDeCent(r).replace(/^quatre-vingts$/, finale ? "quatre-vingts" : "quatre-vingt");
  return [cents, fin].filter(Boolean).join(" ");
}

/** « 1 250 300 » → « un million deux cent cinquante mille trois cents ». */
export function nombreEnLettres(nombre: number): string {
  let n = Math.round(Math.abs(nombre));
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const echelles: [number, string][] = [[1e9, "milliard"], [1e6, "million"]];
  for (const [v, nom] of echelles) {
    const q = Math.floor(n / v);
    if (q) { parts.push(`${nombreEnLettres(q)} ${nom}${q > 1 ? "s" : ""}`); n %= v; }
  }
  const milliers = Math.floor(n / 1000), reste = n % 1000;
  if (milliers) parts.push(milliers === 1 ? "mille" : `${moinsDeMille(milliers, false)} mille`);
  if (reste) parts.push(moinsDeMille(reste, true));
  return (nombre < 0 ? "moins " : "") + parts.join(" ");
}

export function montantEnLettres(montant: number, devise = "francs CFA") {
  const t = nombreEnLettres(montant);
  return `${t.charAt(0).toUpperCase()}${t.slice(1)} ${devise}`;
}
