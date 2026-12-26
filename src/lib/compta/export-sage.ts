// Export des écritures et des journaux pour Sage 100 Comptabilité, au « format paramétrable » :
// une colonne par information, dans un ordre fixe, à déclarer une fois dans un modèle d'import Sage.
// Fonctions pures. Le format d'origine de Sage (.PNM) n'est pas produit : sa description n'est pas publique.

export type EcritureSage = { id: string; journal: string; numero: number | null; date: Date; piece: string | null; libelle: string; statut: string };
export type LigneSage = { ecritureId: string; compte: string; libelle: string; debit: number; credit: number; tiersId?: string | null; echeance?: Date | null; lettrage?: string | null };

/** Colonnes, dans l'ordre du modèle d'import à créer dans Sage. */
export const COLONNES_SAGE = [
  "Code journal", "Date de pièce", "N° pièce", "N° facture", "N° compte général", "N° compte tiers",
  "Libellé écriture", "Date d'échéance", "Montant débit", "Montant crédit", "Lettrage",
] as const;
export const COLONNES_JOURNAUX_SAGE = ["Code journal", "Intitulé", "Type de journal"] as const;

const jjmmaa = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCFullYear()).slice(2)}`;
const jjmmaaaa = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
const montant = (n: number) => (n ? n.toFixed(2).replace(".", ",") : "");
const propre = (s: string, max: number) => s.replace(/[\t\r\n;]+/g, " ").trim().slice(0, max);

export type OptionsSage = { formatDate?: "JJMMAA" | "JJ/MM/AAAA"; longueurCompte?: number | null };

/** Lignes d'écritures au format paramétrable (valeurs texte, prêtes pour le fichier ou le classeur). */
export function lignesSage(ecritures: EcritureSage[], lignes: LigneSage[], codesTiers: Map<string, string>, o: OptionsSage = {}) {
  const fd = o.formatDate === "JJ/MM/AAAA" ? jjmmaaaa : jjmmaa;
  const lg = o.longueurCompte ?? null;
  const parEcriture = new Map<string, LigneSage[]>();
  for (const l of lignes) { const t = parEcriture.get(l.ecritureId); if (t) t.push(l); else parEcriture.set(l.ecritureId, [l]); }
  const tri = [...ecritures].sort((a, b) => a.journal.localeCompare(b.journal) || a.date.getTime() - b.date.getTime() || (a.numero ?? 0) - (b.numero ?? 0));
  const out: string[][] = [];
  for (const e of tri) {
    const piece = propre(e.piece || (e.numero ? `${e.journal}${e.numero}` : e.id.slice(-8)), 13);
    for (const l of parEcriture.get(e.id) ?? []) {
      const compte = lg ? l.compte.padEnd(lg, "0").slice(0, lg) : l.compte;
      out.push([
        propre(e.journal, 6), fd(e.date), piece, propre(e.piece ?? "", 17), compte,
        l.tiersId ? propre(codesTiers.get(l.tiersId) ?? "", 17) : "",
        propre(l.libelle || e.libelle, 35), l.echeance ? fd(l.echeance) : "",
        montant(l.debit), montant(l.credit), propre(l.lettrage ?? "", 3),
      ]);
    }
  }
  return out;
}

/** Type de journal Sage déduit du code usuel (à vérifier dans Sage) : Achats, Ventes, Trésorerie, Général, Situation. */
export function typeJournalSage(code: string, libelle: string) {
  const t = `${code} ${libelle}`.toUpperCase();
  if (/^AC|ACHAT/.test(t)) return "Achats";
  if (/^VT|^VE|VENTE/.test(t)) return "Ventes";
  if (/^BQ|^BA|^CA|^CS|BANQUE|CAISSE|TRESOR/.test(t)) return "Trésorerie";
  if (/^AN|NOUVEAU|SITUATION/.test(t)) return "Situation";
  return "Général";
}

/** Fichier texte : colonnes séparées par des tabulations, lignes CRLF, en-tête facultatif. */
export function texteSage(lignes: string[][], entete: readonly string[] | null) {
  return [...(entete ? [entete.join("\t")] : []), ...lignes.map((l) => l.join("\t"))].join("\r\n") + "\r\n";
}

const CP1252: Record<number, number> = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };

/** Encodage Windows-1252 (« ANSI »), attendu par Sage 100 ; caractère non représentable → « ? ». */
export function encoderAnsi(texte: string): Uint8Array {
  const out = new Uint8Array(texte.length);
  let i = 0;
  for (const ch of texte) {
    const c = ch.codePointAt(0)!;
    out[i++] = c < 0x80 || (c >= 0xa0 && c <= 0xff) ? c : CP1252[c] ?? 0x3f;
  }
  return out.slice(0, i);
}

/** Notice du modèle d'import à créer une fois dans Sage 100. */
export const NOTICE_SAGE = [
  "Import dans Sage 100 Comptabilité — format paramétrable",
  "1. Dans Sage : Fichier > Format import/export paramétrable > Nouveau ; type « Écritures comptables », séparateur Tabulation (fichier texte) ou format Excel.",
  `2. Déclarez les colonnes dans cet ordre : ${COLONNES_SAGE.join(", ")}.`,
  "3. Dates au format JJMMAA (ou JJ/MM/AAAA si vous l'avez choisi à l'export) ; montants avec la virgule comme séparateur décimal.",
  "4. Si le fichier contient la ligne d'en-tête, indiquez-le dans le modèle (première ligne ignorée).",
  "5. Vérifiez avant import : codes journaux, longueur des comptes généraux et comptes tiers existants dans la société Sage.",
  "6. Fichier > Importer > Format paramétrable, puis choisissez le modèle et le fichier.",
];
