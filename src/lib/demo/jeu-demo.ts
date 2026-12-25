// Jeu de données du cabinet de démonstration : entièrement inventé,
// déterministe (même graine = mêmes données) et équilibré (chaque écriture
// est une ligne débit / crédit de même montant).

export const SLUG_DEMO = "demo-teranga";
export const NOM_DEMO = "Teranga Conseil & Audit (démonstration)";
export const DOMAINE_DEMO = "demo.cabinet360.sn";

/** Deux sociétés témoins par offre : un cabinet d'expertise comptable et une entreprise qui tient sa propre comptabilité.
 *  Le cabinet Gold reprend le cabinet historique « Teranga ». */
export type OffreDemo = "GRATUIT" | "PRO" | "GOLD";
export type IdDemo = "GRATUIT" | "PRO" | "GOLD" | "GRATUIT_ENTREPRISE" | "PRO_ENTREPRISE" | "GOLD_ENTREPRISE";
export type ProfilDemo = { id: IdDemo; offre: OffreDemo; type: "CABINET" | "ENTREPRISE"; slug: string; nom: string; raisonSociale: string; plan: "STARTER" | "PRO" | "PREMIUM"; equipe: number; clients: number[]; extras: boolean; ville: string; groupe?: string };
export const PROFILS_DEMO: Record<IdDemo, ProfilDemo> = {
  GRATUIT: { id: "GRATUIT", offre: "GRATUIT", type: "CABINET", slug: "demo-gratuit", nom: "Ndiaye Compta (démonstration Gratuit)", raisonSociale: "Ndiaye Compta (fictif)", plan: "STARTER", equipe: 0, clients: [6, 8, 14], extras: false, ville: "Pikine" },
  GRATUIT_ENTREPRISE: { id: "GRATUIT_ENTREPRISE", offre: "GRATUIT", type: "ENTREPRISE", slug: "demo-gratuit-entreprise", nom: "Atelier Couture Sokhna (démonstration Gratuit)", raisonSociale: "Atelier Couture Sokhna (fictif)", plan: "STARTER", equipe: 0, clients: [8], extras: false, ville: "Dakar" },
  PRO: { id: "PRO", offre: "PRO", type: "CABINET", slug: "demo-pro", nom: "Sahel Expertise (démonstration Pro)", raisonSociale: "Sahel Expertise SARL (fictif)", plan: "PRO", equipe: 4, clients: [0, 1, 4, 7, 9, 10, 12], extras: false, ville: "Thiès" },
  PRO_ENTREPRISE: { id: "PRO_ENTREPRISE", offre: "PRO", type: "ENTREPRISE", slug: "demo-pro-entreprise", nom: "Lumière Digitale (démonstration Pro)", raisonSociale: "Lumière Digitale SARL (fictif)", plan: "PRO", equipe: 2, clients: [4], extras: false, ville: "Dakar" },
  GOLD: { id: "GOLD", offre: "GOLD", type: "CABINET", slug: SLUG_DEMO, nom: NOM_DEMO, raisonSociale: "Teranga Conseil & Audit SARL (fictif)", plan: "PREMIUM", equipe: 9, clients: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], extras: true, ville: "Dakar" },
  GOLD_ENTREPRISE: { id: "GOLD_ENTREPRISE", offre: "GOLD", type: "ENTREPRISE", slug: "demo-gold-entreprise", nom: "Groupe Téranga Agro (démonstration Gold)", raisonSociale: "Groupe Téranga Agro (fictif)", plan: "PREMIUM", equipe: 3, clients: [3, 13, 0], extras: false, ville: "Kaolack", groupe: "Groupe Téranga Agro" },
};
export const SLUGS_DEMO = new Set(Object.values(PROFILS_DEMO).map((p) => p.slug));

export function hasard(graine = 20261218) {
  let x = graine >>> 0;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

export const EQUIPE = [
  { firstName: "Awa", lastName: "Ndiaye", role: "ADMIN" as const, titre: "Associée gérante" },
  { firstName: "Ousmane", lastName: "Fall", role: "EXPERT" as const, titre: "Associé, commissaire aux comptes" },
  { firstName: "Mariama", lastName: "Sarr", role: "EXPERT" as const, titre: "Associée, fiscalité et paie" },
  { firstName: "Ibrahima", lastName: "Gueye", role: "COLLABORATOR" as const, titre: "Chef de mission" },
  { firstName: "Khady", lastName: "Diouf", role: "COLLABORATOR" as const, titre: "Comptable" },
  { firstName: "Modou", lastName: "Seck", role: "COLLABORATOR" as const, titre: "Comptable" },
  { firstName: "Fatou", lastName: "Mbaye", role: "COLLABORATOR" as const, titre: "Gestionnaire paie" },
  { firstName: "Cheikh", lastName: "Kane", role: "COLLABORATOR" as const, titre: "Auditeur" },
  { firstName: "Ndeye", lastName: "Faye", role: "ASSISTANT" as const, titre: "Assistante" },
];

export type ClientDemo = { nom: string; secteur: string; ville: string; regime: "REEL_NORMAL" | "REEL_SIMPLIFIE"; ca: number; salaries: number; audit: boolean; type: "ENTREPRISE" | "ASSOCIATION" };

export const CLIENTS: ClientDemo[] = [
  { nom: "Baobab Négoce SARL", secteur: "Commerce de gros", ville: "Dakar", regime: "REEL_NORMAL", ca: 480_000_000, salaries: 6, audit: false, type: "ENTREPRISE" },
  { nom: "Sahel Bâtiment SA", secteur: "BTP", ville: "Thiès", regime: "REEL_NORMAL", ca: 1_250_000_000, salaries: 5, audit: true, type: "ENTREPRISE" },
  { nom: "Kër Santé Clinique SAS", secteur: "Santé", ville: "Dakar", regime: "REEL_NORMAL", ca: 620_000_000, salaries: 5, audit: true, type: "ENTREPRISE" },
  { nom: "Téranga Agro-Industrie SA", secteur: "Agro-industrie", ville: "Kaolack", regime: "REEL_NORMAL", ca: 2_100_000_000, salaries: 6, audit: true, type: "ENTREPRISE" },
  { nom: "Lumière Digitale SARL", secteur: "Services numériques", ville: "Dakar", regime: "REEL_SIMPLIFIE", ca: 95_000_000, salaries: 4, audit: false, type: "ENTREPRISE" },
  { nom: "Transports Rapides du Fleuve", secteur: "Transport", ville: "Saint-Louis", regime: "REEL_NORMAL", ca: 310_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Boulangerie Le Fournil d'Or", secteur: "Boulangerie", ville: "Dakar", regime: "REEL_SIMPLIFIE", ca: 72_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Association Jappo Développement", secteur: "ONG", ville: "Ziguinchor", regime: "REEL_SIMPLIFIE", ca: 140_000_000, salaries: 0, audit: true, type: "ASSOCIATION" },
  { nom: "Atelier Couture Sokhna", secteur: "Artisanat", ville: "Dakar", regime: "REEL_SIMPLIFIE", ca: 38_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Immobilière des Almadies SCI", secteur: "Immobilier", ville: "Dakar", regime: "REEL_NORMAL", ca: 260_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Pharmacie de la Corniche", secteur: "Pharmacie", ville: "Dakar", regime: "REEL_NORMAL", ca: 410_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Hôtel Les Palétuviers", secteur: "Hôtellerie", ville: "Saly", regime: "REEL_NORMAL", ca: 530_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Cabinet d'Architecture Diagne", secteur: "Architecture", ville: "Dakar", regime: "REEL_SIMPLIFIE", ca: 64_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
  { nom: "Sénégal Pêche Export SA", secteur: "Pêche", ville: "Mbour", regime: "REEL_NORMAL", ca: 890_000_000, salaries: 0, audit: true, type: "ENTREPRISE" },
  { nom: "École Privée Les Petits Génies", secteur: "Enseignement", ville: "Rufisque", regime: "REEL_SIMPLIFIE", ca: 55_000_000, salaries: 0, audit: false, type: "ENTREPRISE" },
];

export type LigneEcriture = { date: string; libelle: string; debit: [string, string]; credit: [string, string]; montant: number };

const C = {
  banque: ["521", "Banques"], caisse: ["571", "Caisse"], clients: ["411", "Clients"], fournisseurs: ["401", "Fournisseurs"],
  ventes: ["701", "Ventes de marchandises"], services: ["706", "Services vendus"], achats: ["601", "Achats de marchandises"],
  tvaCollectee: ["4431", "TVA facturée sur ventes"], tvaDeductible: ["4452", "TVA récupérable sur achats"], loyer: ["622", "Locations"],
  energie: ["605", "Autres achats (eau, électricité)"], telecom: ["628", "Frais de télécommunications"], salaires: ["661", "Rémunérations du personnel"],
  personnel: ["422", "Personnel, rémunérations dues"], chargesSoc: ["664", "Charges sociales"], organismes: ["431", "Sécurité sociale"],
  capital: ["101", "Capital social"], honoraires: ["632", "Rémunérations d'intermédiaires et de conseils"], dotations: ["681", "Dotations aux amortissements"],
  amort: ["2845", "Amortissements du matériel de transport"], materiel: ["2451", "Matériel automobile"],
} as const satisfies Record<string, readonly [string, string]>;

const arrondi = (n: number) => Math.round(n / 1000) * 1000;
const jour = (a: number, m: number, j: number) => `${a}-${String(m).padStart(2, "0")}-${String(Math.min(j, 28)).padStart(2, "0")}`;

/** Une année d'écritures cohérentes pour un client (TVA à 18 %). */
export function ecrituresClient(c: ClientDemo, annee: number, r: () => number): LigneEcriture[] {
  const L: LigneEcriture[] = [];
  const add = (date: string, libelle: string, debit: readonly [string, string], credit: readonly [string, string], montant: number) => { if (montant > 0) L.push({ date, libelle, debit: [debit[0], debit[1]], credit: [credit[0], credit[1]], montant: arrondi(montant) }); };
  const commerce = /Commerce|Pharmacie|Boulangerie|Agro|Pêche/.test(c.secteur);
  const produit = commerce ? C.ventes : C.services;
  add(jour(annee, 1, 2), "Report à nouveau — capital libéré", C.banque, C.capital, c.ca * 0.08);
  add(jour(annee, 1, 5), "Acquisition véhicule utilitaire", C.materiel, C.banque, c.ca * 0.04);
  for (let m = 1; m <= 12; m++) {
    const saison = 0.85 + 0.3 * r();
    const ht = (c.ca / 12) * saison;
    add(jour(annee, m, 3 + Math.floor(r() * 20)), `Facture de vente ${m}/${annee}`, C.clients, produit, ht);
    add(jour(annee, m, 3 + Math.floor(r() * 20)), `TVA sur ventes ${m}/${annee}`, C.clients, C.tvaCollectee, ht * 0.18);
    add(jour(annee, m, 10 + Math.floor(r() * 15)), `Encaissement clients ${m}/${annee}`, C.banque, C.clients, ht * 1.18 * (0.8 + 0.15 * r()));
    if (commerce) {
      const achats = ht * (0.55 + 0.1 * r());
      add(jour(annee, m, 4 + Math.floor(r() * 10)), `Achats de marchandises ${m}/${annee}`, C.achats, C.fournisseurs, achats);
      add(jour(annee, m, 4 + Math.floor(r() * 10)), `TVA sur achats ${m}/${annee}`, C.tvaDeductible, C.fournisseurs, achats * 0.18);
      add(jour(annee, m, 18 + Math.floor(r() * 8)), `Règlement fournisseurs ${m}/${annee}`, C.fournisseurs, C.banque, achats * 1.18 * (0.85 + 0.1 * r()));
    }
    add(jour(annee, m, 5), `Loyer ${m}/${annee}`, C.loyer, C.banque, c.ca * 0.006);
    add(jour(annee, m, 12), `Senelec et SDE ${m}/${annee}`, C.energie, C.banque, c.ca * 0.002 * (0.8 + 0.4 * r()));
    add(jour(annee, m, 15), `Téléphone et internet ${m}/${annee}`, C.telecom, C.banque, c.ca * 0.0008);
    const masse = c.ca * 0.012;
    add(jour(annee, m, 28), `Salaires ${m}/${annee}`, C.salaires, C.personnel, masse);
    add(jour(annee, m, 28), `Virement des salaires ${m}/${annee}`, C.personnel, C.banque, masse * 0.82);
    add(jour(annee, m, 28), `Charges sociales ${m}/${annee}`, C.chargesSoc, C.organismes, masse * 0.21);
    if (m % 3 === 0) add(jour(annee, m, 15), `Honoraires expert-comptable T${m / 3}`, C.honoraires, C.banque, c.ca * 0.002);
    if (c.ca < 100_000_000 && r() < 0.5) add(jour(annee, m, 8), `Ventes au comptant ${m}/${annee}`, C.caisse, produit, ht * 0.1);
  }
  add(jour(annee, 12, 28), "Dotation aux amortissements de l'exercice", C.dotations, C.amort, c.ca * 0.008);
  return L;
}

/** Association tenue en SYCEBNL : ressources en subventions (713) et dons (7041), sans TVA. */
export function ecrituresAssociation(c: ClientDemo, annee: number, r: () => number): LigneEcriture[] {
  return ecrituresClient(c, annee, r)
    .filter((l) => l.credit[0] !== "4431")
    .map((l, i) => l.credit[0] === "706"
      ? { ...l, libelle: i % 2 ? l.libelle.replace("Facture de vente", "Dons reçus") : l.libelle.replace("Facture de vente", "Subvention reçue"), debit: ["521", "Banques"] as [string, string], credit: (i % 2 ? ["7041", "Dons"] : ["713", "Subventions d'exploitation des organismes nationaux et internationaux"]) as [string, string] }
      : l.credit[0] === "411" ? null : l.debit[0] === "411" ? null : l)
    .filter((l): l is LigneEcriture => l !== null)
    .map((l) => l.credit[0] === "101" ? { ...l, libelle: "Dotation initiale", credit: ["101", "Dotation non consomptible sans droit de reprise"] as [string, string] } : l);
}

export const libellePeriode = (date: string) => date.slice(0, 7);
