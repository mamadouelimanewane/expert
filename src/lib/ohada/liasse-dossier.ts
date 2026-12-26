// Liasse fiscale tirée des états financiers du dossier (moteur SYSCOHADA commun), et contrôles de
// concordance entre la balance, les états et la liasse. Fonctions pures.
import type { ReportLine } from "./types";

type Etats = { actif: ReportLine[]; passif: ReportLine[]; resultat: ReportLine[]; resultatNet: number; comptesNonAffectes: { numero: string; solde: number }[]; controleBalance: { totalDebit: number; totalCredit: number; ecart: number; equilibree: boolean }; controleEquilibre: { totalActif: number; totalPassif: number; ecart: number; equilibre: boolean } };

const r = (n: number) => Math.round(n);

/** Agrégats de la liasse (montants en francs CFA, arrondis à l'unité). */
export type DonnéesLiasse = {
  raisonSociale: string; nif: string; exercice: number; pays: string;
  bilan: { actifImmobiliséNetXOF: number; actifCirculantNetXOF: number; trésorerieActifXOF: number; totalActifXOF: number; capitauxPropresXOF: number; dettesMTLTXOF: number; passifsCirculantsXOF: number; trésoreriePassifXOF: number; totalPassifXOF: number };
  compteDeRésultat: { chiffreAffairesXOF: number; autresProduitsBrutXOF: number; achatsConsoXOF: number; autresChargesXOF: number; chargesPersonnelXOF: number; dotationsAmortissementsXOF: number; résultatExploitationXOF: number; chargesFinancièresXOF: number; résultatFinancierXOF: number; résultatAvantISXOF: number; isXOF: number; résultatNetXOF: number };
};

export function montantsLignes(etats: Pick<Etats, "actif" | "passif" | "resultat">, cle: "netN" | "netN1" = "netN") {
  const m = new Map<string, number>();
  for (const l of [...etats.actif, ...etats.passif, ...etats.resultat]) m.set(l.code, l[cle] ?? 0);
  return (...codes: string[]) => r(codes.reduce((s, c) => s + (m.get(c) ?? 0), 0));
}

/** Données de liasse calculées depuis les lignes des états (références SYSCOHADA révisé). */
export function donneesLiasseDepuisEtats(etats: Pick<Etats, "actif" | "passif" | "resultat">, ident: { raisonSociale: string; nif: string; exercice: number; pays: string }): DonnéesLiasse {
  const v = montantsLignes(etats);
  return {
    ...ident,
    bilan: {
      actifImmobiliséNetXOF: v("AZ"),
      actifCirculantNetXOF: v("BK"),
      trésorerieActifXOF: v("BT"),
      totalActifXOF: v("BZ"),
      capitauxPropresXOF: v("CP"),
      dettesMTLTXOF: v("DD"),
      passifsCirculantsXOF: v("DP"),
      trésoreriePassifXOF: v("DT"),
      totalPassifXOF: v("DZ"),
    },
    compteDeRésultat: {
      chiffreAffairesXOF: v("XB"),
      autresProduitsBrutXOF: v("TE", "TF", "TG", "TH", "TI"),
      achatsConsoXOF: v("RA", "RB", "RC", "RD", "RE", "RF"),
      autresChargesXOF: v("RG", "RH", "RI", "RJ"),
      chargesPersonnelXOF: v("RK"),
      dotationsAmortissementsXOF: v("RL"),
      résultatExploitationXOF: v("XE"),
      chargesFinancièresXOF: v("RM", "RN"),
      résultatFinancierXOF: v("XF"),
      résultatAvantISXOF: v("XI") + v("RS"),
      isXOF: v("RS"),
      résultatNetXOF: v("XI"),
    },
  };
}

export type Concordance = { regle: string; ok: boolean; detail: string };

/** Concordance balance ↔ états ↔ liasse : chaque contrôle doit être vert avant de déposer. */
export function concordance(etats: Etats, liasse: DonnéesLiasse, resultatBalance: number): Concordance[] {
  const v = montantsLignes(etats);
  const f = (n: number) => r(n).toLocaleString("fr-FR");
  const egal = (a: number, b: number) => Math.abs(a - b) <= 1;
  const c: Concordance[] = [];
  const b = etats.controleBalance;
  c.push({ regle: "Balance équilibrée", ok: b.equilibree, detail: `Débits ${f(b.totalDebit)}, crédits ${f(b.totalCredit)}${b.equilibree ? "" : `, écart ${f(b.ecart)}`}.` });
  c.push({ regle: "Tous les comptes alimentent une ligne des états", ok: etats.comptesNonAffectes.length === 0, detail: etats.comptesNonAffectes.length ? `${etats.comptesNonAffectes.length} compte(s) hors référentiel : ${etats.comptesNonAffectes.slice(0, 8).map((x) => x.numero).join(", ")}${etats.comptesNonAffectes.length > 8 ? "…" : ""}.` : "Aucun compte hors référentiel." });
  c.push({ regle: "Bilan équilibré (actif = passif)", ok: etats.controleEquilibre.equilibre, detail: `Actif ${f(etats.controleEquilibre.totalActif)}, passif ${f(etats.controleEquilibre.totalPassif)}.` });
  c.push({ regle: "Résultat du compte de résultat = résultat de la balance", ok: egal(v("XI"), resultatBalance), detail: `Compte de résultat ${f(v("XI"))}, classes 6 à 8 de la balance ${f(resultatBalance)}.` });
  c.push({ regle: "Résultat au bilan = résultat du compte de résultat", ok: egal(v("CJ"), v("XI")), detail: `Bilan (ligne CJ) ${f(v("CJ"))}, compte de résultat (ligne XI) ${f(v("XI"))}.` });
  c.push({ regle: "Totaux de la liasse = totaux des états", ok: egal(liasse.bilan.totalActifXOF, v("BZ")) && egal(liasse.bilan.totalPassifXOF, v("DZ")) && egal(liasse.compteDeRésultat.résultatNetXOF, v("XI")), detail: `Liasse : actif ${f(liasse.bilan.totalActifXOF)}, passif ${f(liasse.bilan.totalPassifXOF)}, résultat ${f(liasse.compteDeRésultat.résultatNetXOF)}.` });
  return c;
}

/** Résultat de la balance : produits − charges des classes 6, 7 et 8. */
export function resultatDeBalance(balance: { numero: string; debit: number; credit: number }[]) {
  return r(balance.filter((c) => /^[678]/.test(c.numero)).reduce((s, c) => s + (c.credit || 0) - (c.debit || 0), 0));
}

// ───────────── Classeur Excel de la liasse ─────────────

type Feuille = { nom: string; lignes: (string | number | null)[][] };
type LigneTFT = { code?: string; label: string; montant: number };
type Note = { numero: string; titre: string; colonnes?: string[]; lignes?: { libelle: string; n?: number; n1?: number; valeurs?: (number | string)[] }[]; texte?: string | null };

const lignesEtat = (l: ReportLine[], avecBrut: boolean): (string | number | null)[][] =>
  l.map((x) => (avecBrut ? [x.code, x.label, x.isTotal || x.isSIG ? null : r(x.brutN), x.isTotal || x.isSIG ? null : r(x.amortN), r(x.netN), r(x.netN1)] : [x.code, x.label, r(x.netN), r(x.netN1)]));

/** Feuilles du classeur : identification, bilan actif et passif, compte de résultat, flux, notes, concordance, balance. */
export function feuillesLiasse(p: {
  identification: { raisonSociale: string; nif: string; rccm: string; pays: string; adresse: string; exercice: number; debut: string; fin: string; source: string };
  etats: Pick<Etats, "actif" | "passif" | "resultat">;
  tft?: { exploitation: LigneTFT[]; investissement: LigneTFT[]; financement: LigneTFT[]; fluxExploitation: number; fluxInvestissement: number; fluxFinancement: number; variationTresorerie: number; tresorerieOuverture: number; tresorerieClotureReelle: number } | null;
  notes?: Note[];
  concordance: Concordance[];
  balance: { numero: string; intitule: string; debit: number; credit: number }[];
}): Feuille[] {
  const id = p.identification, ex = id.exercice;
  const f: Feuille[] = [
    { nom: "Identification", lignes: [["Liasse SYSCOHADA révisé — système normal"], [], ["Raison sociale", id.raisonSociale], ["Identifiant fiscal", id.nif], ["RCCM", id.rccm], ["Adresse", id.adresse], ["Pays", id.pays], ["Exercice", ex], ["Du", id.debut], ["Au", id.fin], ["Source des chiffres", id.source], [], ["Montants en francs CFA. Présentation à rapprocher du modèle officiel de l'administration fiscale du pays avant dépôt."]] },
    { nom: "Bilan actif", lignes: [["Réf.", "Actif", `Brut ${ex}`, "Amort. et dépréc.", `Net ${ex}`, `Net ${ex - 1}`], ...lignesEtat(p.etats.actif, true)] },
    { nom: "Bilan passif", lignes: [["Réf.", "Passif", `Net ${ex}`, `Net ${ex - 1}`], ...lignesEtat(p.etats.passif, false)] },
    { nom: "Compte de résultat", lignes: [["Réf.", "Libellé", ex, ex - 1], ...lignesEtat(p.etats.resultat, false)] },
  ];
  if (p.tft) {
    const t = p.tft;
    const bloc = (titre: string, l: LigneTFT[], total: number): (string | number | null)[][] => [[titre], ...l.map((x) => [x.code ?? "", x.label, r(x.montant)]), ["", `Total ${titre.toLowerCase()}`, r(total)], []];
    f.push({ nom: "Flux de trésorerie", lignes: [["Réf.", "Libellé", ex], ["", "Trésorerie nette au 1er janvier", r(t.tresorerieOuverture)], [], ...bloc("Flux des activités opérationnelles", t.exploitation, t.fluxExploitation), ...bloc("Flux des activités d'investissement", t.investissement, t.fluxInvestissement), ...bloc("Flux des activités de financement", t.financement, t.fluxFinancement), ["", "Variation de la trésorerie nette", r(t.variationTresorerie)], ["", "Trésorerie nette au 31 décembre", r(t.tresorerieClotureReelle)]] });
  }
  if (p.notes?.length) {
    const l: (string | number | null)[][] = [];
    for (const n of p.notes) {
      l.push([`Note ${n.numero}`, n.titre]);
      if (n.lignes?.length) {
        l.push(["", ...(n.colonnes ?? ["Libellé", String(ex), String(ex - 1)])]);
        for (const x of n.lignes) l.push(["", x.libelle, ...(x.valeurs ?? [x.n ?? null, x.n1 ?? null]).map((v) => (typeof v === "number" ? r(v) : v ?? null))]);
      }
      if (n.texte) l.push(["", n.texte]);
      l.push([]);
    }
    f.push({ nom: "Notes annexes", lignes: l });
  }
  f.push({ nom: "Concordance", lignes: [["Contrôle", "Statut", "Détail"], ...p.concordance.map((c) => [c.regle, c.ok ? "Conforme" : "À corriger", c.detail])] });
  f.push({ nom: "Balance", lignes: [["Compte", "Intitulé", "Débit", "Crédit", "Solde débiteur", "Solde créditeur"], ...p.balance.map((b) => { const s = (b.debit || 0) - (b.credit || 0); return [b.numero, b.intitule, r(b.debit), r(b.credit), s > 0 ? r(s) : 0, s < 0 ? r(-s) : 0]; })] });
  return f;
}

// ───────────── Arrêté des comptes ─────────────

/** Contenu canonique des états (références et montants nets N), dont l'empreinte scelle l'arrêté. */
export function contenuCanonique(etats: Pick<Etats, "actif" | "passif" | "resultat">, ident: { raisonSociale: string; exercice: number }) {
  const l = (x: ReportLine[]) => x.map((y) => [y.code, r(y.netN)]);
  return JSON.stringify({ dossier: ident.raisonSociale, exercice: ident.exercice, actif: l(etats.actif), passif: l(etats.passif), resultat: l(etats.resultat) });
}

/** Texte de l'arrêté soumis à la signature du dirigeant : chiffres clés et empreinte des états. */
export function texteArrete(liasse: DonnéesLiasse, empreinteEtats: string, periode: { debut: string; fin: string }) {
  const f = (n: number) => `${r(n).toLocaleString("fr-FR")} FCFA`;
  return [
    `Arrêté des états financiers de ${liasse.raisonSociale}${liasse.nif ? ` (identifiant fiscal ${liasse.nif})` : ""}`,
    `Exercice du ${periode.debut} au ${periode.fin} (${liasse.exercice}), référentiel SYSCOHADA révisé.`,
    "",
    `Total du bilan : ${f(liasse.bilan.totalActifXOF)}`,
    `Capitaux propres : ${f(liasse.bilan.capitauxPropresXOF)}`,
    `Chiffre d'affaires : ${f(liasse.compteDeRésultat.chiffreAffairesXOF)}`,
    `Résultat net de l'exercice : ${f(liasse.compteDeRésultat.résultatNetXOF)}`,
    "",
    `Empreinte SHA-256 des états (bilan, compte de résultat) : ${empreinteEtats}`,
    "",
    "Le dirigeant soussigné arrête les états financiers ci-dessus, établis sous sa responsabilité, et atteste avoir communiqué au cabinet l'ensemble des informations nécessaires à leur établissement.",
  ].join("\n");
}

export const PIECES_DEPOT = [
  { code: "ETATS_SIGNES", libelle: "États financiers signés (bilan, compte de résultat, flux de trésorerie, notes annexes)" },
  { code: "PV_AG", libelle: "Procès-verbal de l'assemblée d'approbation des comptes et d'affectation du résultat" },
  { code: "RAPPORT_GESTION", libelle: "Rapport de gestion" },
  { code: "RAPPORT_CAC", libelle: "Rapport du commissaire aux comptes (si la société en a un)" },
  { code: "LIASSE_FISCALE", libelle: "Liasse fiscale déposée auprès de l'administration fiscale" },
  { code: "DEPOT_GREFFE", libelle: "Dépôt au greffe (RCCM) : récépissé" },
] as const;
