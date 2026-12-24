// Règles du journal comptable : équilibre, périodes verrouillées, numérotation continue à la validation,
// contrepassation (une écriture validée ne se modifie jamais), lettrage, balance, clôture et à-nouveaux.
import { intituleCompte } from "./plan";

export type Ventilation = { sectionId: string; pct: number }[];
export type Ligne = { compte: string; libelle?: string; debit: number; credit: number; lettrage?: string | null; tiersId?: string | null; echeance?: string | Date | null; ventilation?: Ventilation | null; devise?: string | null; montantDevise?: number | null; cours?: number | null };
const c2 = (n: number) => Math.round(n * 100) / 100;
export const periodeDe = (d: Date | string) => new Date(d).toISOString().slice(0, 7);

/** Contrôle d'une écriture avant enregistrement ; renvoie la liste des anomalies (vide = valide). */
export function controlerEcriture(e: { date: string | Date; libelle: string; journal: string; lignes: Ligne[] }, verrouillees: string[], journaux: string[]): string[] {
  const err: string[] = [];
  const d = new Date(e.date);
  if (isNaN(d.getTime())) err.push("Date invalide.");
  else if (verrouillees.includes(periodeDe(d))) err.push(`La période ${periodeDe(d)} est verrouillée.`);
  if (!e.libelle?.trim()) err.push("Le libellé de l'écriture est obligatoire.");
  if (!journaux.includes(e.journal)) err.push(`Journal ${e.journal} inconnu pour ce dossier.`);
  if (e.lignes.length < 2) err.push("Une écriture compte au moins deux lignes.");
  e.lignes.forEach((l, i) => {
    if (!/^[1-9]\d{1,11}$/.test(l.compte ?? "")) err.push(`Ligne ${i + 1} : compte invalide (chiffres, classe 1 à 9).`);
    const dbt = Number(l.debit) || 0, crd = Number(l.credit) || 0;
    if (dbt < 0 || crd < 0) err.push(`Ligne ${i + 1} : montant négatif.`);
    if ((dbt > 0) === (crd > 0)) err.push(`Ligne ${i + 1} : renseignez soit un débit, soit un crédit.`);
    if (l.ventilation?.length) {
      const t = Math.round(l.ventilation.reduce((s, v) => s + (Number(v.pct) || 0), 0) * 100) / 100;
      if (t !== 100) err.push(`Ligne ${i + 1} : la ventilation analytique doit totaliser 100 % (${t} %).`);
      if (!/^[6-7]/.test(l.compte ?? "")) err.push(`Ligne ${i + 1} : l'analytique porte sur les comptes de charges et de produits (classes 6 et 7).`);
    }
    if (l.devise && (!(Number(l.montantDevise) > 0) || !(Number(l.cours) > 0))) err.push(`Ligne ${i + 1} : montant en devise et cours requis pour une opération en ${l.devise}.`);
  });
  const td = c2(e.lignes.reduce((t, l) => t + (Number(l.debit) || 0), 0)), tc = c2(e.lignes.reduce((t, l) => t + (Number(l.credit) || 0), 0));
  if (td !== tc) err.push(`Écriture déséquilibrée : débit ${td.toLocaleString("fr-FR")} ≠ crédit ${tc.toLocaleString("fr-FR")}.`);
  return err;
}

/** Lignes de contrepassation : débits et crédits inversés. */
export const contrepasser = (lignes: (Omit<Ligne, "ventilation"> & { ventilation?: unknown })[]): Ligne[] => lignes.map((l) => ({
  compte: l.compte, libelle: `Contrepassation : ${l.libelle ?? ""}`.trim(), debit: l.credit, credit: l.debit,
  tiersId: l.tiersId ?? null, ventilation: Array.isArray(l.ventilation) ? (l.ventilation as Ventilation) : null,
  devise: l.devise ?? null, montantDevise: l.montantDevise ?? null, cours: l.cours ?? null,
}));

/** Code de lettrage suivant : A…Z, AA…ZZ, AAA… */
export function prochainLettrage(existants: string[]): string {
  const vers = (n: number) => { let s = ""; n++; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  const pris = new Set(existants);
  for (let i = 0; ; i++) { const c = vers(i); if (!pris.has(c)) return c; }
}

/** Un lettrage n'est permis que sur un même compte, entre lignes validées non lettrées, dont le solde est nul. */
export function controlerLettrage(lignes: { compte: string; debit: number; credit: number; validee: boolean; lettrage?: string | null }[]): string | null {
  if (lignes.length < 2) return "Sélectionnez au moins deux lignes.";
  if (new Set(lignes.map((l) => l.compte)).size > 1) return "Le lettrage se fait sur un seul compte.";
  if (lignes.some((l) => !l.validee)) return "Seules les lignes validées se lettrent.";
  if (lignes.some((l) => l.lettrage)) return "Une des lignes est déjà lettrée.";
  const solde = c2(lignes.reduce((t, l) => t + l.debit - l.credit, 0));
  return solde === 0 ? null : `Lignes non soldées : écart de ${solde.toLocaleString("fr-FR")}.`;
}

export type LigneBalance = { compte: string; intitule: string; debit: number; credit: number; soldeDebiteur: number; soldeCrediteur: number };

/** Balance générale à partir des lignes (validées par défaut). */
export function balance(lignes: { compte: string; debit: number; credit: number }[]): { lignes: LigneBalance[]; totaux: Omit<LigneBalance, "compte" | "intitule"> } {
  const m = new Map<string, { d: number; c: number }>();
  for (const l of lignes) { const x = m.get(l.compte) ?? { d: 0, c: 0 }; x.d += l.debit; x.c += l.credit; m.set(l.compte, x); }
  const out = [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([compte, x]) => { const s = c2(x.d - x.c); return { compte, intitule: intituleCompte(compte), debit: c2(x.d), credit: c2(x.c), soldeDebiteur: s > 0 ? s : 0, soldeCrediteur: s < 0 ? -s : 0 }; });
  const t = (k: keyof Omit<LigneBalance, "compte" | "intitule">) => c2(out.reduce((s, l) => s + l[k], 0));
  return { lignes: out, totaux: { debit: t("debit"), credit: t("credit"), soldeDebiteur: t("soldeDebiteur"), soldeCrediteur: t("soldeCrediteur") } };
}

/** Résultat de l'exercice : produits (7, 82, 84, 86, 88) moins charges (6, 81, 83, 85, 87, 89). */
export function resultatExercice(lignes: { compte: string; debit: number; credit: number }[]) {
  let r = 0;
  for (const l of lignes) if (/^[67]/.test(l.compte) || /^8[1-9]/.test(l.compte)) r += l.credit - l.debit;
  return c2(r);
}

/**
 * À-nouveaux de l'exercice suivant : soldes des comptes de bilan (classes 1 à 5), le résultat étant porté
 * en 131 (bénéfice) ou 139 (perte), en attendant la décision d'affectation.
 */
export function aNouveaux(lignes: { compte: string; debit: number; credit: number }[]): Ligne[] {
  const bilan = balance(lignes.filter((l) => /^[1-5]/.test(l.compte))).lignes;
  const out: Ligne[] = bilan.filter((l) => l.soldeDebiteur || l.soldeCrediteur).map((l) => ({ compte: l.compte, libelle: `À-nouveau ${l.intitule}`.trim(), debit: l.soldeDebiteur, credit: l.soldeCrediteur }));
  const r = resultatExercice(lignes);
  if (r > 0) out.push({ compte: "131", libelle: "Résultat net : bénéfice", debit: 0, credit: r });
  if (r < 0) out.push({ compte: "139", libelle: "Résultat net : perte", debit: -r, credit: 0 });
  return out;
}

const cel = (v: string | number) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const dt = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10).replace(/-/g, "") : "");

/** Fichier des écritures validées, colonnes du format FEC (séparateur « ; »). */
export function fichierEcritures(ecritures: { journal: string; journalLib: string; numero: number | null; date: Date; piece: string | null; libelle: string; valideeLe: Date | null; lignes: { compte: string; libelle: string; debit: number; credit: number; lettrage: string | null; lettreeLe: Date | null }[] }[]) {
  const t = ["JournalCode;JournalLib;EcritureNum;EcritureDate;CompteNum;CompteLib;CompAuxNum;CompAuxLib;PieceRef;PieceDate;EcritureLib;Debit;Credit;EcritureLet;DateLet;ValidDate;Montantdevise;Idevise"];
  for (const e of ecritures) for (const l of e.lignes) {
    t.push([e.journal, e.journalLib, `${e.journal}${String(e.numero ?? "").padStart(6, "0")}`, dt(e.date), l.compte, intituleCompte(l.compte) || l.libelle, "", "", e.piece ?? "", dt(e.date), l.libelle || e.libelle, l.debit.toFixed(2).replace(".", ","), l.credit.toFixed(2).replace(".", ","), l.lettrage ?? "", dt(l.lettreeLe), dt(e.valideeLe), "", ""].map(cel).join(";"));
  }
  return t.join("\n");
}
