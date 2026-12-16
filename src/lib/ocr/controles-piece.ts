import { lireDate, lireMontant } from "@/lib/ohada/migration-ecritures";

// ─────────────────────────────────────────────────────────────────────────────
// Contrôles automatiques d'une pièce lue (facture, reçu, ticket, manuscrit).
//
// Aucune lecture automatique n'est juste à 100 %, surtout sur une pièce
// manuscrite ou une photo de mauvaise qualité. L'exigence est donc ailleurs :
// rien d'inexact ne doit ENTRER en comptabilité. Chaque lecture passe ces
// contrôles ; le verdict oriente le travail du collaborateur :
//
//   PRETE      tous les contrôles passent : un clic suffit pour valider ;
//   A_VERIFIER au moins un contrôle échoue : le motif précis est affiché ;
//   BLOQUEE    il manque l'essentiel (montant) : la pièce ne peut pas devenir
//              une écriture en l'état.
//
// Quel que soit le verdict, une pièce n'est exportée qu'après validation
// humaine (manualReview VALIDATED).
// ─────────────────────────────────────────────────────────────────────────────

export type Gravite = "bloquant" | "a_verifier";
export type Verdict = "PRETE" | "A_VERIFIER" | "BLOQUEE";
export type Confiance = "haute" | "moyenne" | "faible";

export type Controle = { code: string; ok: boolean; gravite: Gravite; message: string };

export type PieceLue = {
  fournisseur?: string | null;
  numero?: string | null;
  date?: string | null;
  devise?: string | null;
  totalHT?: number | string | null;
  tva?: number | string | null;
  totalTTC?: number | string | null;
  lignes?: { designation?: string | null; montant?: number | string | null; illisible?: boolean }[] | null;
  manuscrite?: boolean;
  document?: string | null;
  confiance?: Partial<Record<"fournisseur" | "numero" | "date" | "montants", Confiance>> | null;
  champsIllisibles?: string[] | null;
};

export type Contexte = {
  /** Sens connu de la pièce (achat ou vente) : indispensable pour l'écriture. */
  sens?: "achat" | "vente" | null;
  /** Pièces du même dossier déjà enregistrées qui ressemblent à celle-ci. */
  doublons?: number;
  /** Date du jour (AAAA-MM-JJ) — injectée pour des tests reproductibles. */
  aujourdhui?: string;
};

const TAUX_TVA = [18, 10];
const ecartTolere = (reference: number) => Math.max(2, Math.round(reference * 0.005)); // 0,5 % ou 2 FCFA

const nombre = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = lireMontant(v);
  return n === null || !Number.isFinite(n) ? null : n;
};
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;

export function controlerPiece(p: PieceLue, ctx: Contexte = {}): { verdict: Verdict; controles: Controle[]; motifs: string[] } {
  const controles: Controle[] = [];
  const ajouter = (code: string, ok: boolean, gravite: Gravite, message: string) => controles.push({ code, ok, gravite, message });

  const ttc = nombre(p.totalTTC);
  const ht = nombre(p.totalHT);
  const tva = nombre(p.tva);
  const total = ttc && ttc > 0 ? ttc : ht && ht > 0 ? ht : null;

  // 1. Montant : sans lui, aucune écriture possible.
  ajouter("montant", total !== null, "bloquant", total !== null ? `Montant lu : ${fcfa(total)}` : "Aucun montant total lisible sur la pièce");

  // 2. Arithmétique HT + TVA = TTC.
  if (ttc && ht && tva !== null) {
    const ecart = Math.abs(ht + tva - ttc);
    ajouter("hors_taxe_plus_tva", ecart <= ecartTolere(ttc), "a_verifier", ecart <= ecartTolere(ttc) ? "HT + TVA = TTC" : `HT + TVA (${fcfa(ht + tva)}) ne fait pas le TTC (${fcfa(ttc)})`);
  }

  // 3. Taux de TVA plausible (18 % ou 10 % au Sénégal).
  if (ht && tva && tva > 0) {
    const taux = (tva / ht) * 100;
    const plausible = TAUX_TVA.some((t) => Math.abs(taux - t) <= 0.6);
    ajouter("taux_tva", plausible, "a_verifier", plausible ? `TVA à ${Math.round(taux)} %` : `Taux de TVA inhabituel : ${taux.toFixed(1)} %`);
  }

  // 4. Somme des lignes = total (HT ou TTC).
  const lignes = Array.isArray(p.lignes) ? p.lignes : [];
  const montantsLignes = lignes.map((l) => nombre(l.montant)).filter((m): m is number => m !== null && m > 0);
  if (montantsLignes.length >= 2 && total) {
    const somme = montantsLignes.reduce((s, m) => s + m, 0);
    const correspond = [ttc, ht].some((t) => t && Math.abs(somme - t) <= ecartTolere(t));
    ajouter("somme_lignes", correspond, "a_verifier", correspond ? "La somme des lignes correspond au total" : `La somme des lignes (${fcfa(somme)}) ne correspond pas au total (${fcfa(total)})`);
  }
  if (lignes.some((l) => l.illisible)) ajouter("lignes_illisibles", false, "a_verifier", "Une ou plusieurs lignes sont illisibles");

  // 5. Date lisible et vraisemblable.
  const iso = lireDate(p.date);
  if (!iso) {
    ajouter("date", false, "a_verifier", p.date ? `Date illisible : « ${p.date} »` : "Date absente");
  } else {
    const jour = ctx.aujourdhui ?? new Date().toISOString().slice(0, 10);
    const futur = iso > jour;
    const ancienne = Number(jour.slice(0, 4)) - Number(iso.slice(0, 4)) > 2;
    ajouter("date", !futur && !ancienne, "a_verifier", futur ? `Date dans le futur : ${iso}` : ancienne ? `Date de plus de deux ans : ${iso}` : `Date : ${iso}`);
  }

  // 6. Émetteur et numéro.
  ajouter("fournisseur", Boolean(p.fournisseur && p.fournisseur.trim().length >= 2), "a_verifier", p.fournisseur ? `Émetteur : ${p.fournisseur}` : "Émetteur non lu");
  if (p.document !== "recu") {
    ajouter("numero", Boolean(p.numero && p.numero.trim()), "a_verifier", p.numero ? `N° ${p.numero}` : "Numéro de facture absent");
  }

  // 7. Devise.
  const devise = (p.devise ?? "").trim().toUpperCase();
  const enFcfa = devise === "" || /^(XOF|FCFA|F ?CFA|CFA|F)$/.test(devise);
  ajouter("devise", enFcfa, "a_verifier", enFcfa ? "Montants en francs CFA" : `Devise étrangère : ${p.devise}`);

  // 8. Confiance de la lecture et champs illisibles.
  const c = p.confiance ?? {};
  const faibles = (Object.entries(c) as [string, Confiance][]).filter(([, v]) => v === "faible").map(([k]) => k);
  if (faibles.length) ajouter("confiance", false, "a_verifier", `Lecture incertaine : ${faibles.join(", ")}`);
  if (p.manuscrite && c.montants && c.montants !== "haute") ajouter("manuscrit", false, "a_verifier", "Pièce manuscrite : montants à confirmer");
  const illisibles = (p.champsIllisibles ?? []).filter(Boolean);
  if (illisibles.length) ajouter("champs_illisibles", false, "a_verifier", `Illisible : ${illisibles.join(", ")}`);

  // 9. Sens (achat ou vente) et doublons.
  ajouter("sens", ctx.sens === "achat" || ctx.sens === "vente", "a_verifier", ctx.sens ? `Pièce d'${ctx.sens === "achat" ? "achat" : "vente"}` : "Préciser s'il s'agit d'un achat ou d'une vente");
  if (ctx.doublons && ctx.doublons > 0) ajouter("doublon", false, "a_verifier", `${ctx.doublons} pièce(s) semblable(s) déjà enregistrée(s) : doublon possible`);

  const echecs = controles.filter((x) => !x.ok);
  const verdict: Verdict = echecs.some((x) => x.gravite === "bloquant") ? "BLOQUEE" : echecs.length ? "A_VERIFIER" : "PRETE";
  return { verdict, controles, motifs: echecs.map((x) => x.message) };
}

/** Clé de rapprochement pour repérer les doublons : émetteur + numéro, ou émetteur + date + montant. */
export function clesDoublon(p: { fournisseur?: string | null; numero?: string | null; date?: string | null; totalTTC?: number | string | null }): string[] {
  const norm = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const f = norm(p.fournisseur);
  if (!f) return [];
  const cles: string[] = [];
  if (norm(p.numero)) cles.push(`num:${f}:${norm(p.numero)}`);
  const iso = lireDate(p.date);
  const m = nombre(p.totalTTC);
  if (iso && m) cles.push(`mnt:${f}:${iso}:${Math.round(m)}`);
  return cles;
}
