// Parcours d'accueil d'un nouveau client : une seule liste qui enchaîne les étapes et renvoie vers l'écran utile.
// Certaines étapes se constatent d'elles-mêmes (lettre de mission signée, accès au portail, demande de pièces).

export type EtapeAccueil = { cle: string; titre: string; aide: string; lien?: string; auto?: "LETTRE" | "PORTAIL" | "PIECES" | "KYC" | "FICHE" | "FORFAIT" };

export const ETAPES_ACCUEIL: EtapeAccueil[] = [
  { cle: "FICHE", titre: "Fiche client complète", aide: "Forme juridique, identifiant fiscal, adresse, téléphone, dirigeant.", auto: "FICHE" },
  { cle: "KYC", titre: "Connaissance du client et vigilance anti-blanchiment", aide: "Identité des dirigeants et des bénéficiaires effectifs, criblage des listes.", lien: "/compliance/kyc-screening", auto: "KYC" },
  { cle: "LETTRE", titre: "Lettre de mission signée", aide: "Périmètre, honoraires et conditions, signée électroniquement.", lien: "/lettres-mission", auto: "LETTRE" },
  { cle: "MANDATS", titre: "Mandats et pouvoirs", aide: "Mandats de représentation auprès de l'administration fiscale et sociale, accès aux portails officiels." },
  { cle: "PIECES", titre: "Demande des pièces de départ", aide: "Statuts, derniers états financiers, relevés bancaires, contrats en cours.", lien: "/demandes", auto: "PIECES" },
  { cle: "PORTAIL", titre: "Accès au portail client", aide: "Le client dépose ses pièces et suit ses échéances en ligne.", auto: "PORTAIL" },
  { cle: "FORFAIT", titre: "Forfait d'honoraires enregistré", aide: "Facturation périodique automatique en brouillon.", lien: "/secretariat/forfaits", auto: "FORFAIT" },
  { cle: "BIENVENUE", titre: "Message de bienvenue", aide: "Présentation de l'interlocuteur, du calendrier des travaux et du portail." },
];

export type ConstatsAuto = Partial<Record<NonNullable<EtapeAccueil["auto"]>, boolean>>;

/** État de chaque étape : faite à la main, constatée automatiquement, ou à faire. */
export function etatAccueil(faites: Record<string, { faitLe: string }>, auto: ConstatsAuto) {
  const etapes = ETAPES_ACCUEIL.map((e) => {
    const manuel = faites[e.cle];
    const constate = e.auto ? Boolean(auto[e.auto]) : false;
    return { ...e, faite: Boolean(manuel) || constate, faitLe: manuel?.faitLe ?? null, constatee: !manuel && constate };
  });
  const faitesN = etapes.filter((e) => e.faite).length;
  return { etapes, faites: faitesN, total: etapes.length, pct: Math.round((faitesN / etapes.length) * 100), termine: faitesN === etapes.length, suivante: etapes.find((e) => !e.faite) ?? null };
}

export function messageBienvenue(o: { client: string; cabinet: string; interlocuteur: string; lienPortail: string | null }) {
  return [
    `Bonjour ${o.client},`, "",
    `Bienvenue au cabinet ${o.cabinet}. Votre interlocuteur sera ${o.interlocuteur}.`,
    o.lienPortail ? `Votre espace client, pour déposer vos pièces et suivre vos échéances : ${o.lienPortail}` : "",
    "Nous vous adresserons sous peu la liste des pièces nécessaires au démarrage des travaux.", "", "À bientôt,", o.cabinet,
  ].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
}
