import type { ResultatAgentCloture } from "@/lib/agents/cloture-serveur";

// ─────────────────────────────────────────────────────────────────────────────
// Clôture en continu : au lieu d'attendre la fin du mois, l'agent de clôture
// repasse chaque jour sur le mois en cours de chaque dossier qui a bougé.
// L'expert voit à tout moment ce qui reste avant de pouvoir clôturer, et
// valide les exceptions au fil de l'eau. L'agent propose, l'expert décide :
// aucune écriture n'est passée automatiquement.
// ─────────────────────────────────────────────────────────────────────────────

export type EtatDossier = {
  clientId: string;
  client: string;
  periode: string;
  avancement: number;
  aFaire: number;
  propositions: number;
  montantPropose: number;
  ecarts: number;
  etat: "PRET" | "PRESQUE" | "EN_COURS" | "BLOQUE";
  prochaineAction: string | null;
  majLe: string;
};

export function moisCourant(d = new Date()) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function etatDepuisResultat(clientId: string, r: ResultatAgentCloture, majLe: Date): EtatDossier {
  const aFaire = r.controles.filter((c) => c.etat === "a_faire");
  const avancement = Math.max(0, Math.min(100, Math.round(r.avancement)));
  const etat: EtatDossier["etat"] = aFaire.length === 0 && r.propositions.length === 0 ? "PRET"
    : avancement >= 80 ? "PRESQUE"
    : aFaire.length >= 4 && avancement < 40 ? "BLOQUE"
    : "EN_COURS";
  return {
    clientId,
    client: r.client,
    periode: r.periode,
    avancement,
    aFaire: aFaire.length,
    propositions: r.propositions.length,
    montantPropose: Math.round(r.propositions.reduce((s, p) => s + p.montant, 0)),
    ecarts: r.ecarts.length,
    etat,
    prochaineAction: aFaire[0] ? `${aFaire[0].libelle} — ${aFaire[0].detail}` : r.propositions[0] ? `Valider : ${r.propositions[0].libelle}` : null,
    majLe: majLe.toISOString(),
  };
}

/** Synthèse du portefeuille pour le mois. */
export function synthese(etats: EtatDossier[]) {
  const n = etats.length;
  return {
    dossiers: n,
    prets: etats.filter((e) => e.etat === "PRET").length,
    presque: etats.filter((e) => e.etat === "PRESQUE").length,
    bloques: etats.filter((e) => e.etat === "BLOQUE").length,
    avancementMoyen: n ? Math.round(etats.reduce((s, e) => s + e.avancement, 0) / n) : 0,
    propositions: etats.reduce((s, e) => s + e.propositions, 0),
  };
}
