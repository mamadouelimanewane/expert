import { PAYS_SUPPORTES } from "@/lib/payroll/engines";
import { REFERENTIEL_TVA_UEMOA } from "@/lib/ohada/tva-uemoa-multi-pays";
import { CONVENTIONS_CATALOGUE, TAUX_DROIT_COMMUN_NON_RESIDENT } from "@/lib/ohada/conventions-fiscales";
import { obligationsPourPays } from "@/lib/ohada/obligations-fiscales";

// Couverture par pays, calculée à partir des référentiels présents dans le code : elle évolue d'elle-même
// quand un pays est ajouté. « Disponible » signifie présent et testé dans Cabinet 360, pas certifié par une
// administration ; chaque dossier reste à valider par un professionnel du pays.

export type Etat = "DISPONIBLE" | "PARTIEL" | "PARAMETRABLE" | "PREVU";
export const LIBELLE_ETAT: Record<Etat, string> = { DISPONIBLE: "Disponible", PARTIEL: "Partiel", PARAMETRABLE: "Paramétrable par le cabinet", PREVU: "Prévu" };

export const PAYS_OHADA = [
  { code: "BJ", nom: "Bénin", zone: "UEMOA" }, { code: "BF", nom: "Burkina Faso", zone: "UEMOA" }, { code: "CI", nom: "Côte d'Ivoire", zone: "UEMOA" },
  { code: "GW", nom: "Guinée-Bissau", zone: "UEMOA" }, { code: "ML", nom: "Mali", zone: "UEMOA" }, { code: "NE", nom: "Niger", zone: "UEMOA" },
  { code: "SN", nom: "Sénégal", zone: "UEMOA" }, { code: "TG", nom: "Togo", zone: "UEMOA" },
  { code: "CM", nom: "Cameroun", zone: "CEMAC" }, { code: "CF", nom: "Centrafrique", zone: "CEMAC" }, { code: "CG", nom: "Congo", zone: "CEMAC" },
  { code: "GA", nom: "Gabon", zone: "CEMAC" }, { code: "GQ", nom: "Guinée équatoriale", zone: "CEMAC" }, { code: "TD", nom: "Tchad", zone: "CEMAC" },
  { code: "GN", nom: "Guinée", zone: "Autre" }, { code: "CD", nom: "République démocratique du Congo", zone: "Autre" }, { code: "KM", nom: "Comores", zone: "Autre" },
] as const;

export const MODULES = [
  { cle: "COMPTA", libelle: "Comptabilité et états financiers SYSCOHADA révisé" },
  { cle: "TVA", libelle: "Référentiel de TVA" },
  { cle: "OBLIGATIONS", libelle: "Calendrier des obligations fiscales" },
  { cle: "RETENUES", libelle: "Retenues à la source et conventions fiscales" },
  { cle: "PAIE", libelle: "Paie" },
  { cle: "EFACTURE", libelle: "Facture électronique ou normalisée" },
  { cle: "LIASSE", libelle: "Liasse au format de l'administration" },
] as const;
export type Module = (typeof MODULES)[number]["cle"];

const EFACTURE: Record<string, Etat> = { CI: "DISPONIBLE", SN: "PARTIEL" };
const LIASSE: Record<string, Etat> = { SN: "DISPONIBLE" };

export function couverture(paysParametres: string[] = []) {
  return PAYS_OHADA.map((p) => {
    const nbObligations = obligationsPourPays(p.code).length;
    const conventions = CONVENTIONS_CATALOGUE.filter((c) => c.paysSource === p.code || c.paysBeneficiaire === p.code).length;
    const etats: Record<Module, Etat> = {
      COMPTA: "DISPONIBLE",
      TVA: REFERENTIEL_TVA_UEMOA[p.code] ? "DISPONIBLE" : "PARAMETRABLE",
      OBLIGATIONS: nbObligations >= 3 ? "DISPONIBLE" : nbObligations ? "PARTIEL" : "PARAMETRABLE",
      RETENUES: TAUX_DROIT_COMMUN_NON_RESIDENT[p.code] ? (conventions ? "DISPONIBLE" : "PARTIEL") : "PREVU",
      PAIE: (PAYS_SUPPORTES as readonly string[]).includes(p.code) ? "DISPONIBLE" : paysParametres.includes(p.code) ? "PARTIEL" : "PARAMETRABLE",
      EFACTURE: EFACTURE[p.code] ?? "PREVU",
      LIASSE: LIASSE[p.code] ?? "PARTIEL",
    };
    return { ...p, etats };
  });
}
