// ─────────────────────────────────────────────────────────────────────────────
// Sentinelle fiscale : repérer, dans les données du dossier, ce qu'un contrôle
// de la DGID relèverait — avant elle.
//
// Chaque alerte cite les chiffres du dossier qui la déclenchent et l'action à
// mener. Ce sont des signaux à examiner par le collaborateur, jamais un avis
// fiscal : les seuils sont rappelés avec leur texte et doivent être confirmés
// au regard de la situation exacte du contribuable.
// ─────────────────────────────────────────────────────────────────────────────

export type Gravite = "CRITIQUE" | "ELEVEE" | "MOYENNE";

export type AlerteFiscale = {
  code: "DECLARATION_EN_RETARD" | "SEUIL_CGU_DEPASSE" | "SEUIL_CGU_PROCHE" | "TVA_NON_DECLAREE" | "TVA_NULLE_AVEC_VENTES" | "ENCAISSEMENTS_NON_DECLARES" | "COMPTE_ATTENTE_ANCIEN";
  gravite: Gravite;
  titre: string;
  constat: string;
  action: string;
  reference?: string;
};

/** Seuils de la contribution globale unique (CGI Sénégal, art. 135) — indicatifs, à confirmer. */
export const SEUIL_CGU_BIENS = 50_000_000;
export const SEUIL_CGU_SERVICES = 25_000_000;

export type DonneesSentinelle = {
  aujourdHui: Date;
  regime: "REEL_NORMAL" | "REEL_SIMPLIFIE" | "CME" | "MICRO_ENTREPRISE" | "CGU";
  pays: string;
  activiteServices: boolean;
  /** Ventes comptabilisées par mois AAAA-MM (comptes 70x, hors écritures rejetées). */
  ventesParMois: Record<string, number>;
  /** Encaissements mobile money reçus par mois AAAA-MM. */
  encaissementsMobileParMois: Record<string, number>;
  declarations: { type: string; periode: string; echeance: Date; deposee: boolean; montant: number | null }[];
  /** Écritures en compte d'attente (471) non soldées. */
  attente: { date: string; montant: number }[];
};

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ")} FCFA`;
const moisFr = (p: string) => { const [a, m] = p.split("-"); return `${m}/${a}`; };

/** Les 12 mois clos précédant la date de référence, du plus ancien au plus récent. */
export function douzeDerniersMois(ref: Date): string[] {
  const out: string[] = [];
  for (let i = 12; i >= 1; i--) {
    const d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export function analyserDossier(d: DonneesSentinelle): AlerteFiscale[] {
  const alertes: AlerteFiscale[] = [];
  const jours = (x: Date) => Math.floor((d.aujourdHui.getTime() - x.getTime()) / 86_400_000);
  const mois = douzeDerniersMois(d.aujourdHui);

  // 1. Déclarations non déposées dont l'échéance est passée.
  for (const decl of d.declarations) {
    if (!decl.deposee && decl.echeance < d.aujourdHui) {
      const retard = jours(decl.echeance);
      alertes.push({
        code: "DECLARATION_EN_RETARD",
        gravite: retard > 30 ? "CRITIQUE" : "ELEVEE",
        titre: `${decl.type} ${moisFr(decl.periode)} non déposée`,
        constat: `Échéance dépassée depuis ${retard} jour(s)${decl.montant ? `, montant calculé ${fcfa(decl.montant)}` : ""}. Pénalités et intérêts de retard courent chaque mois.`,
        action: "Déposer sans attendre et conserver l'accusé de dépôt.",
      });
    }
  }

  // 2. Seuil de la CGU (Sénégal) pour les régimes forfaitaires.
  const forfaitaire = d.regime === "CME" || d.regime === "MICRO_ENTREPRISE" || d.regime === "CGU";
  if (forfaitaire && d.pays === "SN") {
    const ca = mois.reduce((s, m) => s + (d.ventesParMois[m] ?? 0), 0);
    const seuil = d.activiteServices ? SEUIL_CGU_SERVICES : SEUIL_CGU_BIENS;
    if (ca > seuil) {
      alertes.push({
        code: "SEUIL_CGU_DEPASSE", gravite: "CRITIQUE",
        titre: "Chiffre d'affaires au-delà du seuil de la CGU",
        constat: `${fcfa(ca)} de ventes sur 12 mois glissants pour un seuil de ${fcfa(seuil)} (${d.activiteServices ? "prestations de services" : "livraisons de biens"}).`,
        action: "Examiner la sortie de la CGU : régime réel, TVA à 18 % à facturer et à déclarer chaque mois.",
        reference: "CGI Sénégal, art. 135 — seuil à confirmer selon l'activité",
      });
    } else if (ca > seuil * 0.8) {
      alertes.push({
        code: "SEUIL_CGU_PROCHE", gravite: "MOYENNE",
        titre: "Chiffre d'affaires proche du seuil de la CGU",
        constat: `${fcfa(ca)} sur 12 mois glissants, soit ${Math.round((ca / seuil) * 100)} % du seuil de ${fcfa(seuil)}.`,
        action: "Prévenir le client et préparer le passage au régime réel avant le franchissement.",
        reference: "CGI Sénégal, art. 135 — seuil à confirmer selon l'activité",
      });
    }
  }

  // 3. Régime réel : mois avec ventes mais sans déclaration de TVA, ou TVA nulle.
  if (!forfaitaire) {
    for (const m of mois) {
      const ventes = d.ventesParMois[m] ?? 0;
      if (ventes <= 0) continue;
      const tva = d.declarations.filter((x) => x.type === "TVA" && x.periode === m);
      if (tva.length === 0) {
        alertes.push({
          code: "TVA_NON_DECLAREE", gravite: "ELEVEE",
          titre: `Aucune déclaration de TVA pour ${moisFr(m)}`,
          constat: `${fcfa(ventes)} de ventes comptabilisées sur le mois, sans déclaration de TVA enregistrée dans le dossier.`,
          action: "Vérifier si la déclaration a été déposée hors Cabinet 360 ; sinon, la régulariser.",
        });
      } else if (tva.every((x) => x.deposee && (x.montant ?? 0) === 0) && ventes > 1_000_000) {
        alertes.push({
          code: "TVA_NULLE_AVEC_VENTES", gravite: "MOYENNE",
          titre: `TVA nulle en ${moisFr(m)} malgré des ventes`,
          constat: `Déclaration à 0 pour ${fcfa(ventes)} de ventes : cohérent seulement si la TVA déductible couvre la collectée, ou si les ventes sont exonérées.`,
          action: "Justifier le crédit ou l'exonération dans le dossier de travail.",
        });
      }
    }
  }

  // 4. Encaissements mobile money nettement supérieurs aux ventes comptabilisées.
  for (const m of mois) {
    const recu = d.encaissementsMobileParMois[m] ?? 0;
    const ventes = d.ventesParMois[m] ?? 0;
    const ecart = recu - ventes;
    if (recu > 0 && ecart > Math.max(100_000, ventes * 0.1)) {
      alertes.push({
        code: "ENCAISSEMENTS_NON_DECLARES", gravite: ecart > 2_000_000 ? "ELEVEE" : "MOYENNE",
        titre: `Encaissements mobile money supérieurs aux ventes en ${moisFr(m)}`,
        constat: `${fcfa(recu)} reçus sur Wave / Orange Money pour ${fcfa(ventes)} de ventes comptabilisées : écart de ${fcfa(ecart)}, que l'administration peut relever en croisant les données des opérateurs.`,
        action: "Qualifier l'écart (apports, prêts, remboursements, transferts internes) ou comptabiliser les ventes manquantes.",
      });
    }
  }

  // 5. Compte d'attente non soldé depuis plus de 60 jours.
  const anciennes = d.attente.filter((a) => jours(new Date(`${a.date}T00:00:00Z`)) > 60);
  if (anciennes.length) {
    const total = anciennes.reduce((s, a) => s + a.montant, 0);
    alertes.push({
      code: "COMPTE_ATTENTE_ANCIEN", gravite: total > 1_000_000 ? "ELEVEE" : "MOYENNE",
      titre: "Paiements sans justificatif depuis plus de 60 jours",
      constat: `${anciennes.length} paiement(s) pour ${fcfa(total)} toujours en compte d'attente : sans pièce, ces charges risquent d'être réintégrées au résultat imposable.`,
      action: "Relancer le client depuis « Pièces à réclamer » ou reclasser après justification.",
    });
  }

  const ordre: Record<Gravite, number> = { CRITIQUE: 0, ELEVEE: 1, MOYENNE: 2 };
  return alertes.sort((a, b) => ordre[a.gravite] - ordre[b.gravite]);
}

/** Score de 0 (aucun signal) à 100, pour trier le portefeuille. */
export function scoreRisque(alertes: AlerteFiscale[]): number {
  const poids: Record<Gravite, number> = { CRITIQUE: 40, ELEVEE: 20, MOYENNE: 8 };
  return Math.min(100, alertes.reduce((s, a) => s + poids[a.gravite], 0));
}
