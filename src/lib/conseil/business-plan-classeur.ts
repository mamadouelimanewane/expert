// Export Excel d'un business plan : synthèse, hypothèses, compte de résultat, plan de financement, bilan, emprunts,
// scénarios et sensibilités (valeurs calculées par l'application).
import * as XLSX from "xlsx";
import { LIBELLES_MODE, type Hypotheses, type ResultatBP, scenarios as calcScenarios, sensibilites as calcSensibilites } from "./business-plan";

type Ligne = (string | number | null)[];
const pc = (x: number | null) => (x == null ? "n.d." : `${x} %`);

export function classeurBusinessPlan(nom: string, pour: string, h: Hypotheses, res: ResultatBP) {
  const wb = XLSX.utils.book_new();
  const feuille = (titre: string, lignes: Ligne[], largeurs: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(lignes);
    ws["!cols"] = largeurs.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, titre.slice(0, 31));
  };
  const A = res.annees, entetes: Ligne = ["", ...A.map((a) => a.libelle)];
  const ligne = (lib: string, cle: keyof (typeof A)[number]): Ligne => [lib, ...A.map((a) => a[cle] as number | null)];
  const i = res.indicateurs, p = res.planInitial;

  feuille("Synthèse", [
    [`Business plan — ${nom}`], [`Pour : ${pour}`], [`Pays : ${h.general.pays} — horizon ${h.general.duree} ans à partir de ${h.general.anneeDebut}`], [],
    ["Indicateurs"], ["VAN du projet", i.van], ["TRI du projet", pc(i.triProjet)], ["TRI des fonds propres", pc(i.triFondsPropres)],
    ["Délai de récupération (années)", i.delaiRecuperation ?? "au-delà de l'horizon"], ["Couverture de la dette minimale", i.dscrMin ?? "sans emprunt"],
    ["Trésorerie minimale", i.tresorerieMin], ["Résultat cumulé", i.resultatCumule], ["Autonomie financière (dernière année)", pc(i.autonomieFinanciere)], ["Endettement / capitaux propres", i.endettement ?? "n.d."], [],
    ["Plan de financement de démarrage"], ["Emplois", "Montant", "", "Ressources", "Montant"],
    ...Array.from({ length: Math.max(p.emplois.length, p.ressources.length) }, (_, k) => [p.emplois[k]?.libelle ?? "", p.emplois[k]?.montant ?? null, "", p.ressources[k]?.libelle ?? "", p.ressources[k]?.montant ?? null]),
    ["Total emplois", p.totalEmplois, "", "Total ressources", p.totalRessources], ["Écart (ressources − emplois)", p.ecart], [],
    ["Contrôles"], ...res.controles.map((c) => [c.niveau === "erreur" ? "Erreur" : c.niveau === "alerte" ? "Alerte" : "Info", c.texte]),
    [], ["Charges patronales : " + (res.sourcesCharges.join(", ") || "—")],
    ["Valeur de sortie retenue pour la VAN et le TRI : valeur nette comptable des immobilisations et récupération du BFR en dernière année. Prévisions établies à partir d'hypothèses, à valider."],
  ], [46, 18, 4, 40, 18]);

  feuille("Hypothèses", [
    ["Général"], ["Année de démarrage", h.general.anneeDebut], ["Durée (années)", h.general.duree], ["Pays", h.general.pays], ["Taux de l'impôt sur les bénéfices (%)", h.general.tauxIS],
    ["Impôt minimum (% du CA)", h.general.impotMinimumPctCA], ["Taux d'actualisation (%)", h.general.tauxActualisation], ["Imprévus (% des investissements)", h.imprevusPct], [],
    ["Chiffre d'affaires", "Mode", "Quantité", "Fréquence", "Prix", "Taux %", "Croissance volumes %", "Croissance prix %", "Coût variable % CA"],
    ...h.revenus.map((l) => [l.note ? `${l.libelle} (à valider)` : l.libelle, `${l.mode} (${LIBELLES_MODE[l.mode].quantite})`, l.quantite, l.frequence, l.prix, l.taux, l.croissanceVolume.join(" / "), l.croissancePrix, l.coutVariablePct]), [],
    ["Charges fixes", "Nature", "Montant année 1", "Croissance %"], ...h.chargesFixes.map((c) => [c.note ? `${c.libelle} (à valider)` : c.libelle, c.nature === "EXTERNES" ? "Charges externes" : "Impôts et taxes", c.montant, c.croissance]), [],
    ["Personnel", "Effectifs par année", "Brut mensuel", "Mois payés", "Croissance %", "Cadre"], ...h.personnel.map((x) => [x.note ? `${x.intitule} (à valider)` : x.intitule, x.effectifs.join(" / "), x.salaireBrutMensuel, x.moisPayes, x.croissance, x.cadre ? "oui" : "non"]), [],
    ["Investissements", "Montant", "Année", "Durée d'amortissement"], ...h.investissements.map((x) => [x.note ? `${x.libelle} (à valider)` : x.libelle, x.montant, x.annee, x.dureeAmortissement]), [],
    ["Besoin en fonds de roulement"], ["Délai clients (jours)", h.bfr.delaiClientsJours], ["Délai fournisseurs (jours)", h.bfr.delaiFournisseursJours], ["Stocks (jours d'achats)", h.bfr.stockJoursAchats], [],
    ["Apports", "Montant", "Année"], ...h.financement.apports.map((x) => [x.libelle, x.montant, x.annee]),
    ["Emprunts", "Montant", "Année", "Taux %", "Durée", "Différé"], ...h.financement.emprunts.map((x) => [x.libelle, x.montant, x.annee, x.tauxAnnuel, x.dureeAnnees, x.differeAnnees]),
    ["Subventions", "Montant", "Année", "Durée de reprise"], ...h.financement.subventions.map((x) => [x.libelle, x.montant, x.annee, x.dureeReprise]),
  ], [40, 30, 16, 14, 16, 12, 22, 16, 16]);

  feuille("Compte de résultat", [entetes,
    ligne("Chiffre d'affaires", "ca"), ligne("Achats consommés et coûts variables", "coutVariable"), ligne("Marge brute", "margeBrute"),
    ligne("Charges externes", "externes"), ligne("Impôts et taxes", "impotsTaxes"), ligne("Salaires", "salaires"), ligne("Charges sociales", "chargesSociales"),
    ligne("Excédent brut d'exploitation", "ebe"), ligne("Dotations aux amortissements", "dotations"), ligne("Résultat d'exploitation", "resultatExploitation"),
    ligne("Charges financières", "interets"), ligne("Reprise de subventions", "repriseSubventions"), ligne("Résultat avant impôt", "resultatAvantImpot"),
    ligne("Impôt sur le résultat", "impot"), ligne("Résultat net", "resultatNet"), ligne("Capacité d'autofinancement", "caf"), [],
    ligne("Effectif", "effectif"), ligne("Seuil de rentabilité", "seuilRentabilite"), ligne("Point mort (jours)", "pointMortJours")], [40, ...A.map(() => 16)]);

  feuille("Plan de financement", [entetes,
    ["Ressources"], ligne("Capacité d'autofinancement", "caf"), ligne("Apports en capital", "apports"), ligne("Emprunts", "emprunts"), ligne("Subventions", "subventions"),
    ["Emplois"], ligne("Investissements", "investissements"), ligne("Variation du BFR", "variationBfr"), ligne("Remboursements d'emprunts", "remboursements"),
    ligne("Flux de trésorerie de l'année", "flux"), ligne("Trésorerie de fin d'année", "tresorerie"), [], ligne("Couverture de la dette (DSCR)", "dscr")], [40, ...A.map(() => 16)]);

  feuille("Bilan", [entetes,
    ["Actif"], ligne("Immobilisations nettes", "immobilisationsNettes"), ligne("Stocks", "stocks"), ligne("Clients", "clients"), ligne("Trésorerie", "tresorerieActif"), ligne("Total actif", "totalActif"),
    ["Passif"], ligne("Capital", "capital"), ligne("Report à nouveau", "reportANouveau"), ligne("Résultat de l'exercice", "resultatNet"), ligne("Subventions d'investissement", "subventionsNettes"),
    ligne("Emprunts", "dettesFinancieres"), ligne("Fournisseurs", "fournisseurs"), ligne("Découvert", "decouvert"), ligne("Total passif", "totalPassif")], [40, ...A.map(() => 16)]);

  if (res.emprunts.length) feuille("Emprunts", res.emprunts.flatMap((e) => [[e.libelle], ["Année", "Intérêts", "Remboursement du capital", "Capital restant dû"], ...e.lignes.map((l) => [A[l.annee]?.libelle ?? l.annee, l.interets, l.remboursement, l.crdFin]), []]), [24, 16, 22, 18]);

  const sc = calcScenarios(h), se = calcSensibilites(h);
  feuille("Scénarios", [
    ["Scénario", "Volumes %", "Prix %", "Charges %", "CA dernière année", "Résultat cumulé", "Trésorerie minimale", "VAN", "TRI projet", "DSCR minimal"],
    ...sc.map((s) => [s.nom, s.facteurs.volume ?? 0, s.facteurs.prix ?? 0, s.facteurs.charges ?? 0, s.caDerniereAnnee, s.resultatCumule, s.tresorerieMin, s.van, pc(s.triProjet), s.dscrMin ?? "—"]), [],
    ["Sensibilité (hypothèse à −10 % / +10 %)", "Effet sur la VAN (−10 %)", "Effet sur la VAN (+10 %)", "Effet sur le résultat cumulé (−10 %)", "Effet sur le résultat cumulé (+10 %)"],
    ...se.map((s) => [s.libelle, s.vanBas, s.vanHaut, s.resultatBas, s.resultatHaut]),
  ], [36, 18, 18, 22, 22, 18, 18, 16, 12, 12]);

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as ArrayBuffer);
}
