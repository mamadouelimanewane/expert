// Lettre de mission de conseil : périmètre, livrables datés, mode d'honoraires. Les honoraires de résultat ne sont
// proposés qu'avec un avertissement : leur admissibilité dépend du code de déontologie de l'ordre du pays.

export type Livrable = { libelle: string; date: string };
export type ModeHonoraires = "FORFAIT" | "TEMPS_PASSE" | "MIXTE_RESULTAT";

export const TYPES_MISSION_CONSEIL = ["Direction financière à temps partagé", "Diagnostic d'entreprise", "Accompagnement au financement", "Évaluation d'entreprise", "Restructuration et retournement", "Choix et déploiement d'un logiciel de gestion", "Audit social", "Conseil en organisation"];

export function texteLettreConseil(o: { cabinet: string; client: string; type: string; contexte: string; objectifs: string; livrables: Livrable[]; mode: ModeHonoraires; forfaitHT: number; tauxHoraire: number; heuresEstimees: number; partResultat: string; exclusions: string; date: Date }) {
  const f = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA HT`;
  const hon = o.mode === "FORFAIT" ? `Nos honoraires sont fixés forfaitairement à ${f(o.forfaitHT)}, payables selon l'échéancier suivant : [[échéancier]].`
    : o.mode === "TEMPS_PASSE" ? `Nos honoraires seront facturés au temps passé, au taux de ${f(o.tauxHoraire)} de l'heure ; le budget estimé est de ${o.heuresEstimees} heures, soit ${f(o.tauxHoraire * o.heuresEstimees)}. Tout dépassement prévisible vous sera signalé avant d'être engagé.`
    : `Nos honoraires comprennent une partie fixe de ${f(o.forfaitHT)} et une partie variable : ${o.partResultat || "[[modalités de la partie variable]]"}. [[Vérifier l'admissibilité d'honoraires liés au résultat au regard du code de déontologie de l'ordre.]]`;
  return [
    o.cabinet, "", `À l'attention de la direction de ${o.client}`, "", `Le ${o.date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`, "",
    `Objet : lettre de mission — ${o.type}`, "", "Madame, Monsieur,", "",
    "Nous vous remercions de la confiance que vous nous témoignez. La présente lettre précise l'objet, l'étendue et les conditions de notre intervention.", "",
    "1. Contexte", o.contexte || "[[contexte]]", "",
    "2. Objectifs de la mission", o.objectifs || "[[objectifs]]", "",
    "3. Livrables et calendrier", ...(o.livrables.length ? o.livrables.map((l) => `– ${l.libelle}${l.date ? ` : ${new Date(`${l.date}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" })}` : ""}`) : ["[[livrables]]"]), "",
    "4. Exclusions", o.exclusions || "La mission ne constitue ni un audit ni un examen limité des comptes ; elle ne comporte pas de représentation devant une juridiction.", "",
    "5. Honoraires", hon, "",
    "6. Obligations réciproques", "Vous vous engagez à mettre à notre disposition, dans les délais convenus, les informations et documents nécessaires. Nous nous engageons à exécuter la mission avec diligence, dans le respect du secret professionnel et des règles de notre profession.", "",
    "Nous vous serions obligés de nous retourner un exemplaire de cette lettre revêtu de votre signature.", "", "Veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.", "", o.cabinet, "", "Bon pour accord, le client :",
  ].join("\n");
}
