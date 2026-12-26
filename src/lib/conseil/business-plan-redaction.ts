// Prompt de rédaction d'une section de business plan : uniquement les informations saisies et les chiffres calculés.
import { LIBELLES_MODE, type Hypotheses, type ResultatBP } from "./business-plan";

const f = (n: number) => Math.round(n).toLocaleString("fr-FR");

export function promptRedaction(section: { titre: string; aide: string }, projet: { nom: string; secteur: string | null; pays: string; description: string | null; redaction: Record<string, string> }, h: Hypotheses, res: ResultatBP) {
  const systeme = [
    "Tu rédiges des sections de business plan pour un cabinet d'expertise comptable en zone OHADA.",
    "Écris en français, dans un style professionnel, clair et sobre, destiné à un banquier ou à un investisseur.",
    "N'utilise QUE les informations et les chiffres fournis. N'invente aucun chiffre, aucune source, aucune étude, aucun nom.",
    "Quand une information manque, écris [à compléter : ...] en précisant ce qu'il faut fournir.",
    "Ne fais aucune promesse de rentabilité ni de financement. Pas de titre de section, pas de markdown : des paragraphes, et des listes à tirets si utile.",
  ].join(" ");
  const N = res.annees.length - 1;
  const an = (k: number) => res.annees[k];
  const donnees = [
    `Projet : ${projet.nom}${projet.secteur ? ` — secteur : ${projet.secteur}` : ""} — pays : ${projet.pays}.`,
    projet.description ? `Description fournie : ${projet.description}` : "Aucune description fournie.",
    `Horizon : ${h.general.duree} ans à partir de ${h.general.anneeDebut}.`,
    h.revenus.length ? `Sources de revenus : ${h.revenus.map((l) => `${l.libelle} (${LIBELLES_MODE[l.mode].quantite} : ${f(l.quantite)}, ${LIBELLES_MODE[l.mode].prix.toLowerCase()} : ${f(l.prix)})`).join(" ; ")}.` : "Aucune source de revenus saisie.",
    `Chiffre d'affaires : an 1 ${f(an(1).ca)}, an ${N} ${f(an(N).ca)}. Excédent brut d'exploitation : an 1 ${f(an(1).ebe)}, an ${N} ${f(an(N).ebe)}. Résultat net : an 1 ${f(an(1).resultatNet)}, an ${N} ${f(an(N).resultatNet)}.`,
    `Effectif : an 1 ${an(1).effectif}, an ${N} ${an(N).effectif}.`,
    `Investissements : ${h.investissements.map((i) => `${i.libelle} ${f(i.montant)} (année ${i.annee})`).join(", ") || "aucun"}.`,
    `Plan de financement de démarrage : emplois ${f(res.planInitial.totalEmplois)}, ressources ${f(res.planInitial.totalRessources)}, écart ${f(res.planInitial.ecart)}.`,
    `Financement : apports ${f(h.financement.apports.reduce((s, a) => s + a.montant, 0))}, emprunts ${h.financement.emprunts.map((e) => `${f(e.montant)} à ${e.tauxAnnuel} % sur ${e.dureeAnnees} ans`).join(", ") || "aucun"}, subventions ${f(h.financement.subventions.reduce((s, x) => s + x.montant, 0))}.`,
    `Indicateurs : VAN ${f(res.indicateurs.van)} (taux ${h.general.tauxActualisation} %), TRI projet ${res.indicateurs.triProjet ?? "non calculable"} %, délai de récupération ${res.indicateurs.delaiRecuperation ?? "au-delà de l'horizon"} ans, couverture de la dette minimale ${res.indicateurs.dscrMin ?? "sans emprunt"}, trésorerie minimale ${f(res.indicateurs.tresorerieMin)}.`,
    res.controles.length ? `Points d'attention du modèle : ${res.controles.map((c) => c.texte).join(" ")}` : "",
    ...Object.entries(projet.redaction).filter(([, t]) => t?.trim()).map(([cle, t]) => `Texte déjà rédigé (${cle}) : ${t.slice(0, 1500)}`),
  ].filter(Boolean).join("\n");
  const utilisateur = `Rédige la section « ${section.titre} » du business plan (${section.aide}).\n\nDonnées disponibles :\n${donnees}`;
  return { systeme, utilisateur };
}
