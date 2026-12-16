import { SEUIL_CGU_BIENS, SEUIL_CGU_SERVICES, douzeDerniersMois, type DonneesSentinelle } from "@/lib/fiscalite/sentinelle";

// ─────────────────────────────────────────────────────────────────────────────
// Détecteur de missions : les données que le cabinet tient déjà révèlent des
// besoins que le client n'a pas encore exprimés. Chaque opportunité cite les
// chiffres qui la justifient et l'argument à présenter au client ; elle n'est
// proposée que si aucune mission du même type n'est déjà en cours.
// ─────────────────────────────────────────────────────────────────────────────

export type TypeMission = "CONSEIL" | "TENUE_COMPTABLE" | "DECLARATION_FISCALE";

export type Opportunite = {
  code: "PASSAGE_REGIME_REEL" | "DOSSIER_FINANCEMENT" | "PREVISIONNEL_CROISSANCE" | "MISSION_DECLARATIVE" | "LETTRE_MISSION_TENUE";
  type: TypeMission;
  titre: string;
  pourquoi: string;
  argument: string;
  priorite: number; // 1 (forte) à 3
};

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ")} FCFA`;
const somme = (r: Record<string, number>, mois: string[]) => mois.reduce((s, m) => s + (r[m] ?? 0), 0);

export function detecterOpportunites(d: DonneesSentinelle, missionsActives: string[]): Opportunite[] {
  const mois = douzeDerniersMois(d.aujourdHui);
  const ca12 = somme(d.ventesParMois, mois);
  const enCours = new Set(missionsActives);
  const out: Opportunite[] = [];

  // Passage au régime réel : CA forfaitaire au-delà de 80 % du seuil de la CGU.
  if ((d.regime === "CME" || d.regime === "MICRO_ENTREPRISE") && d.pays === "SN") {
    const seuil = d.activiteServices ? SEUIL_CGU_SERVICES : SEUIL_CGU_BIENS;
    if (ca12 > seuil * 0.8 && !enCours.has("CONSEIL")) {
      out.push({
        code: "PASSAGE_REGIME_REEL", type: "CONSEIL", priorite: 1,
        titre: "Accompagnement au passage au régime réel",
        pourquoi: `${fcfa(ca12)} de ventes sur 12 mois, ${Math.round((ca12 / seuil) * 100)} % du seuil de la CGU.`,
        argument: "Anticiper la bascule évite un rappel de TVA sur les mois de dépassement et prépare la facturation avec TVA.",
      });
    }
  }

  // Dossier de financement : flux mobile money réguliers et significatifs.
  const moisActifs = mois.filter((m) => (d.encaissementsMobileParMois[m] ?? 0) > 0);
  const flux12 = somme(d.encaissementsMobileParMois, mois);
  if (moisActifs.length >= 6 && flux12 >= 6_000_000 && !enCours.has("CONSEIL")) {
    out.push({
      code: "DOSSIER_FINANCEMENT", type: "CONSEIL", priorite: 2,
      titre: "Dossier de financement appuyé sur les flux mobile money",
      pourquoi: `${fcfa(flux12)} encaissés sur Wave / Orange Money, ${moisActifs.length} mois actifs sur 12.`,
      argument: "Des flux tracés et réguliers sont la preuve d'activité que les banques et les institutions de microfinance demandent.",
    });
  }

  // Prévisionnel : croissance forte sur le dernier trimestre.
  const recent = somme(d.ventesParMois, mois.slice(9));
  const avant = somme(d.ventesParMois, mois.slice(6, 9));
  if (avant >= 1_000_000 && recent >= avant * 1.3 && !enCours.has("CONSEIL")) {
    out.push({
      code: "PREVISIONNEL_CROISSANCE", type: "CONSEIL", priorite: 2,
      titre: "Prévisionnel de trésorerie et de croissance",
      pourquoi: `Ventes du dernier trimestre ${fcfa(recent)} contre ${fcfa(avant)} le trimestre précédent (+${Math.round((recent / avant - 1) * 100)} %).`,
      argument: "Une croissance rapide tend la trésorerie (stocks, crédit client) : le prévisionnel dit combien financer et quand.",
    });
  }

  // Mission déclarative : retards répétés.
  const retards = d.declarations.filter((x) => !x.deposee && x.echeance < d.aujourdHui).length;
  if (retards >= 2 && !enCours.has("DECLARATION_FISCALE")) {
    out.push({
      code: "MISSION_DECLARATIVE", type: "DECLARATION_FISCALE", priorite: 1,
      titre: "Prise en charge des déclarations fiscales",
      pourquoi: `${retards} déclarations échues non déposées.`,
      argument: "Les pénalités de retard dépassent vite le coût d'une mission déclarative mensuelle.",
    });
  }

  // Tenue réalisée sans lettre de mission.
  if (ca12 > 0 && !enCours.has("TENUE_COMPTABLE")) {
    out.push({
      code: "LETTRE_MISSION_TENUE", type: "TENUE_COMPTABLE", priorite: 3,
      titre: "Formaliser la mission de tenue comptable",
      pourquoi: `Des écritures sont tenues pour ce client (${fcfa(ca12)} de ventes sur 12 mois) sans mission de tenue en cours.`,
      argument: "Une lettre de mission fixe le périmètre et les honoraires : le travail déjà fait devient facturable.",
    });
  }

  return out.sort((a, b) => a.priorite - b.priorite);
}
