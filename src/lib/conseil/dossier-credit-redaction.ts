// Prompts de rédaction de la lettre de demande et de la fiche de synthèse d'un dossier de crédit.
import type { CalculDossier } from "./dossier-credit-serveur";

const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
export type DocumentCredit = "lettre" | "synthese";

export function promptDossierCredit(doc: DocumentCredit, d: { nom: string; pays: string; banque: string | null; objet: string; description: string | null; montant: number; dureeMois: number; tauxAnnuel: number; differeMois: number; apport: number; coutProjet: number; typeEntreprise: string; garanties: { nature: string; description: string; valeur: number }[] }, c: CalculDossier) {
  const systeme = [
    "Tu aides un cabinet d'expertise comptable de la zone OHADA à préparer le dossier de crédit d'une petite entreprise pour sa banque.",
    "Écris en français, de façon claire, sobre et factuelle. N'utilise QUE les informations et chiffres fournis : n'invente ni chiffre, ni référence, ni engagement.",
    "N'embellis pas la situation : si la demande dépasse la capacité calculée ou si l'historique est court, dis-le honnêtement et présente les réponses prévues.",
    "Quand une information manque (adresse, date, signataire…), écris [à compléter : ...]. Pas de markdown : texte prêt à copier.",
  ].join(" ");
  const s = c.stats, k = c.capacite;
  const donnees = [
    `Entreprise : ${d.nom} (${d.typeEntreprise === "SOCIETE" ? "société" : d.typeEntreprise === "INDIVIDUELLE" ? "entreprise individuelle" : "porteur de projet"}), pays ${d.pays}. Banque : ${d.banque || "[à compléter]"}.`,
    `Objet du crédit : ${d.objet || "[à compléter]"}.${d.description ? ` Précisions : ${d.description}` : ""}`,
    `Demande : ${f(d.montant)} sur ${d.dureeMois} mois${d.differeMois ? ` dont ${d.differeMois} mois de différé` : ""}, taux ${d.tauxAnnuel} % ; échéance estimée ${f(k.echeance)} par mois.`,
    d.coutProjet ? `Coût du projet ${f(d.coutProjet)}, apport ${f(d.apport)} (${k.apportPct ?? 0} %).` : `Apport : ${f(d.apport)}.`,
    `Activité retracée sur ${s.moisCouverts} mois jusqu'au ${c.fin} : encaissements moyens ${f(s.encaissementsMoyens)} par mois (${f(s.encaissementsAnnuels)} sur la période), excédent de trésorerie retenu ${f(s.excedentRetenu)} par mois, échéances existantes ${f(s.echeancesExistantes)} par mois, variation d'un mois à l'autre ${s.regularite ?? "n.d."} %, tendance ${s.tendancePct ?? "n.d."} %.`,
    `Capacité : échéance supportable ${f(k.echeanceSupportable)} par mois pour une couverture de ${k.couvertureCible} ; montant prudent ${f(k.montantMax)} ; couverture de la demande ${k.couverture ?? "n.d."} ; appréciation ${k.verdict === "COHERENTE" ? "demande cohérente" : k.verdict === "LIMITE" ? "demande au-dessus du montant prudent" : "demande excessive"}.`,
    `Garanties proposées : ${d.garanties.map((g) => `${g.nature} (${g.description}) ${f(g.valeur)}`).join(" ; ") || "aucune"}.`,
    c.points.length ? `Points d'attention : ${c.points.map((p) => p.texte).join(" ")}` : "",
  ].filter(Boolean).join("\n");
  const consigne = doc === "lettre"
    ? "Rédige la lettre de demande de crédit adressée au directeur de l'agence : formule d'appel, présentation de l'entreprise, objet et montant, capacité de remboursement, garanties, pièces jointes, formule de politesse, signature [à compléter]."
    : "Rédige la fiche de synthèse d'une page destinée au chargé de clientèle : l'entreprise, le besoin, le plan de financement, l'activité, la capacité de remboursement, les garanties, les points forts et les points de vigilance (avec les réponses prévues).";
  return { systeme, utilisateur: `${consigne}\n\nDonnées :\n${donnees}` };
}
