// Audit des projets financés par un bailleur : exécution du budget de la convention, éligibilité des dépenses,
// état des dépenses contrôlées. Les règles d'éligibilité sont celles de la convention, à vérifier dans le texte.

export type LigneBudget = { code: string; libelle: string; budget: number };
export type Depense = { id: string; date: string; piece: string; ligne: string; libelle: string; fournisseur: string; montant: number; statut: "A_CONTROLER" | "ELIGIBLE" | "INELIGIBLE" | "A_JUSTIFIER"; motif: string };

export const CONTROLES_ELIGIBILITE = [
  "Pièce justificative originale au nom de l'entité bénéficiaire",
  "Dépense rattachée à une ligne du budget approuvé",
  "Dépense engagée et payée pendant la période d'éligibilité",
  "Procédure d'achat respectée (mise en concurrence au-delà des seuils de la convention)",
  "Paiement tracé (virement, chèque, mobile money) et rapproché du relevé",
  "Taxes récupérables exclues lorsque la convention le prévoit",
];

const id = () => Math.random().toString(36).slice(2, 10);

/** Import « date ; pièce ; ligne ; libellé ; fournisseur ; montant » (une dépense par ligne, en-tête ignoré). */
export function lireDepenses(texte: string): Depense[] {
  return texte.split(/\r?\n/).map((l) => l.split(/[;\t]/).map((c) => c.trim())).filter((c) => c.length >= 4).map((c) => {
    const montant = Number((c[c.length - 1] ?? "").replace(/\s/g, "").replace(",", "."));
    return { id: id(), date: c[0], piece: c[1] ?? "", ligne: c[2] ?? "", libelle: c[3] ?? "", fournisseur: c.length > 5 ? c[4] : "", montant, statut: "A_CONTROLER" as const, motif: "" };
  }).filter((x) => Number.isFinite(x.montant) && x.montant !== 0);
}

export function executionBudget(o: { lignes: LigneBudget[]; depenses: Depense[]; debut?: Date | null; fin?: Date | null }) {
  const hors = (x: Depense) => { const t = new Date(x.date).getTime(); return Number.isFinite(t) && ((o.debut && t < o.debut.getTime()) || (o.fin && t > o.fin.getTime())); };
  const alertes: string[] = [];
  const parLigne = o.lignes.map((l) => {
    const dep = o.depenses.filter((x) => x.ligne === l.code);
    const engage = dep.reduce((s, x) => s + x.montant, 0);
    const eligible = dep.filter((x) => x.statut === "ELIGIBLE").reduce((s, x) => s + x.montant, 0);
    const taux = l.budget ? Math.round((engage / l.budget) * 100) : null;
    if (l.budget && engage > l.budget) alertes.push(`Ligne ${l.code} (${l.libelle}) dépassée de ${Math.round(engage - l.budget).toLocaleString("fr-FR")} : vérifier si la convention autorise les réallocations.`);
    return { ...l, engage: Math.round(engage), eligible: Math.round(eligible), taux };
  });
  const sansLigne = o.depenses.filter((x) => !o.lignes.some((l) => l.code === x.ligne));
  if (sansLigne.length) alertes.push(`${sansLigne.length} dépense(s) rattachée(s) à une ligne inconnue du budget.`);
  const horsPeriode = o.depenses.filter(hors);
  if (horsPeriode.length) alertes.push(`${horsPeriode.length} dépense(s) datée(s) hors de la période d'éligibilité.`);
  const somme = (f: (x: Depense) => boolean) => Math.round(o.depenses.filter(f).reduce((s, x) => s + x.montant, 0));
  return {
    parLigne, alertes, horsPeriode: horsPeriode.map((x) => x.id),
    totaux: { budget: Math.round(o.lignes.reduce((s, l) => s + l.budget, 0)), depenses: somme(() => true), eligibles: somme((x) => x.statut === "ELIGIBLE"), ineligibles: somme((x) => x.statut === "INELIGIBLE"), aJustifier: somme((x) => x.statut === "A_JUSTIFIER"), aControler: somme((x) => x.statut === "A_CONTROLER") },
  };
}

export function etatDepenses(o: { cabinet: string; client: string; bailleur: string; intitule: string; reference: string | null; devise: string; execution: ReturnType<typeof executionBudget>; ineligibles: Depense[] }) {
  const f = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} ${o.devise}`;
  return [
    `État des dépenses contrôlées — ${o.intitule}`, `Bénéficiaire : ${o.client} · Bailleur : ${o.bailleur}${o.reference ? ` · Convention ${o.reference}` : ""}`, "",
    "Ligne | Budget | Dépenses présentées | Dépenses éligibles", ...o.execution.parLigne.map((l) => `${l.code} ${l.libelle} | ${f(l.budget)} | ${f(l.engage)} | ${f(l.eligible)}`), "",
    `Total des dépenses présentées : ${f(o.execution.totaux.depenses)}`, `Dépenses jugées éligibles : ${f(o.execution.totaux.eligibles)}`, `Dépenses inéligibles : ${f(o.execution.totaux.ineligibles)}`, `Dépenses restant à justifier : ${f(o.execution.totaux.aJustifier)}`, "",
    o.ineligibles.length ? "Dépenses inéligibles" : "", ...o.ineligibles.map((x) => `– ${x.date} ${x.piece} ${x.libelle} : ${f(x.montant)} — ${x.motif || "[[motif]]"}`), "",
    "Cet état est établi à partir des procédures convenues avec le bailleur ; il ne constitue ni un audit ni un examen limité. [[à adapter au modèle de rapport exigé par le bailleur]]", "", o.cabinet,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

export const depenseVide = (): Depense => ({ id: id(), date: "", piece: "", ligne: "", libelle: "", fournisseur: "", montant: 0, statut: "A_CONTROLER", motif: "" });
