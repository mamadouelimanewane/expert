// Écrans qui s'ouvrent sur des données d'exemple codées dans la page. Un bandeau le signale toujours,
// pour qu'aucun chiffre fictif ne soit pris pour une donnée du cabinet (démonstrations, Ordre, clients).
// DONNEES : jeu de données fictif (factures, missions, balance…) ; SIMULATEUR : valeurs de départ à remplacer.
export const PAGES_EXEMPLE: Record<string, "DONNEES" | "SIMULATEUR"> = {
  "/mobile-money/rapprochement": "DONNEES",
  "/comptabilite/auto-imputation": "DONNEES",
  
  "/cockpit": "DONNEES", "/corporate/consolidation/audcif": "DONNEES",
  "/fiscalite/prix-transfert": "DONNEES", "/liasse/mapping": "DONNEES", "/pieces/smart-ingestion": "DONNEES",
  "/reporting/plaquette-annuelle": "DONNEES", "/tresorerie/cfo-stress-test": "DONNEES",
  "/accompagnement/paie-multipayes": "DONNEES", "/agents/fiscal-defender": "DONNEES", "/agents/sentinel-cloture": "DONNEES",
  "/audit/tie-out": "DONNEES", "/compliance/rbe": "DONNEES", "/comptabilite/indemnites-fin-carriere": "DONNEES", 
  "/fintech/encaissement-liens": "DONNEES", "/preparation": "DONNEES", "/comptabilite/informel": "DONNEES",
  "/comptabilite/copilote-vocal": "DONNEES", 
  "/cabinet/partner": "DONNEES", "/mobile-money/bulk-payout": "DONNEES", "/audit/scanner-benford": "DONNEES",
  "/accompagnement/financement-bancaire": "SIMULATEUR", "/advisory/scoring-esg-brvm": "SIMULATEUR", "/agents/cfo-storytelling": "SIMULATEUR",
  "/analysis/dupont-waterfall": "SIMULATEUR", "/audit/remunerations-dirigeants": "SIMULATEUR", "/comptabilite/cut-off": "SIMULATEUR", "/douanes/zlecaf": "SIMULATEUR",
  "/fintech/scoring-pme": "SIMULATEUR", "/fintech/warrants": "SIMULATEUR", "/strategy/fonds-impact": "SIMULATEUR",
};

export function natureExemple(chemin: string): "DONNEES" | "SIMULATEUR" | null {
  return PAGES_EXEMPLE[chemin.replace(/\/+$/, "") || "/"] ?? null;
}
