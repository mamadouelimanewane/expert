// ─────────────────────────────────────────────────────────────────────────────
// Contrôle des états financiers et des annexes avant signature.
//
// Deux volets : des contrôles chiffrés sur la balance (équilibre, soldes de
// sens anormal, compte d'attente non soldé, amortissements supérieurs aux
// valeurs brutes, cohérence TVA / chiffre d'affaires, personnel sans charges
// sociales…), puis la liste des informations à fournir en annexe, rendue
// obligatoire dès que les comptes concernés portent un solde. Chaque
// information est cochée par le collaborateur une fois rédigée.
// ─────────────────────────────────────────────────────────────────────────────

export type Solde = { compte: string; solde: number }; // débit positif, crédit négatif
export type Gravite = "BLOQUANT" | "A_JUSTIFIER" | "INFO";
export type Controle = { id: string; titre: string; gravite: Gravite; ok: boolean; detail: string; comptes?: string[] };

const somme = (s: Solde[], ...prefixes: string[]) => s.filter((x) => prefixes.some((p) => x.compte.startsWith(p))).reduce((t, x) => t + x.solde, 0);
const f = (n: number) => `${(Math.round(n) || 0).toLocaleString("fr-FR")} FCFA`;

/** Soldes par compte à partir des écritures (jusqu'à la date d'arrêté incluse). */
export function balanceDepuisEcritures(lignes: { date: string; montant: number; debitCompte: string; creditCompte: string }[], dateArrete: string): { soldes: Solde[]; totalDebit: number; totalCredit: number } {
  const m = new Map<string, number>();
  let totalDebit = 0, totalCredit = 0;
  for (const l of lignes) {
    if (l.date > dateArrete) continue;
    if (l.debitCompte) { m.set(l.debitCompte, (m.get(l.debitCompte) ?? 0) + l.montant); totalDebit += l.montant; }
    if (l.creditCompte) { m.set(l.creditCompte, (m.get(l.creditCompte) ?? 0) - l.montant); totalCredit += l.montant; }
  }
  return { soldes: [...m].map(([compte, solde]) => ({ compte, solde: Math.round(solde) })).filter((x) => x.solde !== 0).sort((a, b) => a.compte.localeCompare(b.compte)), totalDebit, totalCredit };
}

export function controlerEtats(soldes: Solde[], totaux: { totalDebit: number; totalCredit: number }): Controle[] {
  const c: Controle[] = [];
  const ecart = Math.round(totaux.totalDebit - totaux.totalCredit);
  c.push({ id: "equilibre", titre: "Balance équilibrée (total des débits = total des crédits)", gravite: "BLOQUANT", ok: Math.abs(ecart) < 1, detail: Math.abs(ecart) < 1 ? "Balance équilibrée." : `Écart de ${f(ecart)}.` });

  const anormaux: [string, string, "D" | "C", string][] = [
    ["10", "Capital", "C", "Le capital doit être créditeur."],
    ["28", "Amortissements", "C", "Un compte d'amortissement débiteur signale une erreur de sortie d'immobilisation."],
    ["3", "Stocks", "D", "Un stock créditeur est impossible."],
    ["401", "Fournisseurs", "C", "Fournisseur débiteur : avance ou double paiement, à reclasser en 409 si avance."],
    ["411", "Clients", "D", "Client créditeur : avoir ou avance, à reclasser en 419."],
    ["521", "Banques", "D", "Banque créditrice : découvert à reclasser en 565 (concours bancaires courants)."],
    ["571", "Caisse", "D", "Une caisse créditrice est impossible : sorties non justifiées ou entrées omises."],
  ];
  for (const [prefixe, libelle, sens, explication] of anormaux) {
    const fautifs = soldes.filter((s) => s.compte.startsWith(prefixe) && (sens === "D" ? s.solde < -1 : s.solde > 1));
    c.push({ id: `sens-${prefixe}`, titre: `${libelle} : solde de sens normal`, gravite: prefixe === "571" || prefixe === "3" ? "BLOQUANT" : "A_JUSTIFIER", ok: fautifs.length === 0,
      detail: fautifs.length ? `${explication} ${fautifs.map((x) => `${x.compte} (${f(x.solde)})`).slice(0, 6).join(", ")}` : "Aucun solde anormal.", comptes: fautifs.map((x) => x.compte) });
  }

  const attente = soldes.filter((s) => s.compte.startsWith("47") && !s.compte.startsWith("476") && !s.compte.startsWith("477") && !s.compte.startsWith("478") && !s.compte.startsWith("479"));
  c.push({ id: "attente", titre: "Comptes d'attente soldés", gravite: "BLOQUANT", ok: attente.length === 0, detail: attente.length ? `Comptes d'attente non soldés : ${attente.map((x) => `${x.compte} (${f(x.solde)})`).join(", ")}. Ils ne peuvent pas figurer au bilan.` : "Aucun solde en compte d'attente.", comptes: attente.map((x) => x.compte) });

  const brut = somme(soldes, "21", "22", "23", "24", "25");
  const amort = -somme(soldes, "28");
  c.push({ id: "amortissements", titre: "Amortissements inférieurs aux valeurs brutes", gravite: "BLOQUANT", ok: amort <= brut + 1, detail: amort <= brut + 1 ? `Amortissements ${f(amort)} pour ${f(brut)} de valeurs brutes.` : `Amortissements cumulés (${f(amort)}) supérieurs aux immobilisations brutes (${f(brut)}).` });

  const ca = -somme(soldes, "70");
  const tvaCollectee = -somme(soldes, "4431", "4432", "4433", "4434");
  if (ca > 0) {
    const taux = tvaCollectee / ca;
    c.push({ id: "tva", titre: "TVA collectée cohérente avec le chiffre d'affaires", gravite: "A_JUSTIFIER", ok: taux <= 0.19, detail: `TVA collectée ${f(tvaCollectee)} pour ${f(ca)} de chiffre d'affaires (${(taux * 100).toFixed(1)} %). ${taux > 0.19 ? "Supérieure au taux normal de 18 % : TVA non reversée ou CA sous-évalué." : taux < 0.05 ? "Faible : ventes exonérées, à l'export, ou TVA non comptabilisée à justifier." : ""}`.trim() });
  }

  const personnel = somme(soldes, "661", "662", "663");
  const social = somme(soldes, "664");
  if (personnel > 0) c.push({ id: "social", titre: "Charges sociales comptabilisées sur les salaires", gravite: "A_JUSTIFIER", ok: social > 0, detail: social > 0 ? `Charges sociales ${f(social)} pour ${f(personnel)} de rémunérations (${((social / personnel) * 100).toFixed(1)} %).` : `Rémunérations de ${f(personnel)} sans charges sociales (664) : cotisations CSS et IPRES manquantes.` });

  const resultat = -somme(soldes, "6", "7", "8");
  const totalBilan = somme(soldes, "2", "3", "4", "5");
  c.push({ id: "resultat", titre: "Résultat de l'exercice dégagé", gravite: "INFO", ok: true, detail: `Résultat des comptes de gestion : ${f(resultat)}${resultat < 0 ? " (perte)" : ""}. Capitaux propres à comparer à la moitié du capital (art. 664 AUSCGIE) en cas de pertes.` });
  void totalBilan;
  return c;
}

export type InfoAnnexe = { id: string; titre: string; requise: boolean; raison: string };

const ANNEXES: { id: string; titre: string; prefixes: string[] | null }[] = [
  { id: "regles", titre: "Règles et méthodes comptables appliquées", prefixes: null },
  { id: "immobilisations", titre: "Tableau des immobilisations (valeurs brutes, acquisitions, cessions)", prefixes: ["21", "22", "23", "24", "25"] },
  { id: "amortissements", titre: "Tableau des amortissements", prefixes: ["28"] },
  { id: "financieres", titre: "Immobilisations financières", prefixes: ["26", "27"] },
  { id: "stocks", titre: "Stocks et en-cours, méthode d'évaluation", prefixes: ["3"] },
  { id: "clients", titre: "Clients et autres créances, ventilées par échéance", prefixes: ["41", "42", "43", "44", "45", "46", "47"] },
  { id: "tresorerie", titre: "Disponibilités et concours bancaires", prefixes: ["5"] },
  { id: "capital", titre: "Capital : composition et variations", prefixes: ["10"] },
  { id: "provisions", titre: "Provisions et dépréciations", prefixes: ["19", "29", "39", "49", "59"] },
  { id: "dettes-financieres", titre: "Emprunts et dettes financières, ventilés par échéance, et sûretés données", prefixes: ["16", "17"] },
  { id: "fournisseurs", titre: "Fournisseurs et dettes fiscales et sociales", prefixes: ["40", "42", "43", "44"] },
  { id: "personnel", titre: "Charges de personnel et effectifs", prefixes: ["66"] },
  { id: "ecarts-conversion", titre: "Écarts de conversion (opérations en devises)", prefixes: ["478", "479"] },
  { id: "hao", titre: "Charges et produits hors activités ordinaires", prefixes: ["81", "82", "83", "84", "85", "86", "87", "88"] },
  { id: "impot", titre: "Détermination de l'impôt sur le résultat", prefixes: ["89"] },
  { id: "engagements", titre: "Engagements hors bilan donnés et reçus (cautions, hypothèques, crédit-bail)", prefixes: null },
  { id: "evenements", titre: "Événements postérieurs à la clôture", prefixes: null },
  { id: "parties-liees", titre: "Transactions avec les parties liées et rémunérations des dirigeants", prefixes: null },
  { id: "continuite", titre: "Continuité d'exploitation (si pertes ou incertitudes)", prefixes: null },
];

/** Informations à fournir en annexe : obligatoires si les comptes concernés ont un solde, toujours à examiner sinon. */
export function annexesRequises(soldes: Solde[]): InfoAnnexe[] {
  return ANNEXES.map((a) => {
    if (!a.prefixes) return { id: a.id, titre: a.titre, requise: true, raison: "À examiner pour toute entité." };
    const portes = soldes.filter((s) => a.prefixes!.some((p) => s.compte.startsWith(p)));
    return { id: a.id, titre: a.titre, requise: portes.length > 0, raison: portes.length ? `${portes.length} compte(s) mouvementé(s) : ${portes.slice(0, 4).map((x) => x.compte).join(", ")}${portes.length > 4 ? "…" : ""}` : "Aucun solde : sans objet, sauf information contraire." };
  });
}

export type StatutPreuve = "CONCORDANT" | "ECART" | "A_VERIFIER";

/** Rapproche le montant d'une écriture du montant lu sur sa pièce. */
export function statutPreuve(montantEcriture: number, montantPiece: number | null | undefined): StatutPreuve {
  if (montantPiece == null || !Number.isFinite(montantPiece)) return "A_VERIFIER";
  return Math.abs(Math.abs(montantEcriture) - Math.abs(montantPiece)) <= 1 ? "CONCORDANT" : "ECART";
}
