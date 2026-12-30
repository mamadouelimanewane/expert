// Missions d'assurance et services connexes autres que l'audit légal. Les trames de rapport sont des modèles à
// adapter : les formulations définitives dépendent des normes adoptées par l'ordre professionnel du pays.

export type Procedure = { id: string; libelle: string; constat: string; exception: boolean };
export type TypeMission = "EXAMEN_LIMITE" | "EXAMEN_INTERMEDIAIRE" | "PROCEDURES_CONVENUES" | "ATTESTATION";

export const TYPES: Record<TypeMission, { libelle: string; norme: string; assurance: string; procedures: string[] }> = {
  EXAMEN_LIMITE: {
    libelle: "Examen limité des comptes annuels", norme: "ISRE 2400 (révisée)", assurance: "Assurance modérée : conclusion exprimée sous forme négative.",
    procedures: ["Prise de connaissance de l'entité et de son environnement, y compris du référentiel comptable appliqué.", "Entretiens avec la direction sur les méthodes comptables, les estimations et les événements postérieurs.", "Procédures analytiques sur les postes du bilan et du compte de résultat, avec explication des variations significatives.", "Lecture des procès-verbaux des organes de direction et d'assemblée.", "Obtention d'une lettre d'affirmation de la direction."],
  },
  EXAMEN_INTERMEDIAIRE: {
    libelle: "Examen limité d'informations financières intermédiaires", norme: "ISRE 2410", assurance: "Assurance modérée, par l'auditeur des comptes annuels.",
    procedures: ["Mise à jour de la connaissance de l'entité depuis le dernier audit.", "Entretiens avec la direction sur les opérations significatives de la période.", "Procédures analytiques comparant la période à la période correspondante et au budget.", "Rapprochement des informations intermédiaires avec la comptabilité.", "Lettre d'affirmation couvrant la période."],
  },
  PROCEDURES_CONVENUES: {
    libelle: "Procédures convenues", norme: "ISRS 4400 (révisée)", assurance: "Aucune assurance : constats factuels, sans opinion ni conclusion.",
    procedures: ["Obtenir l'état des dépenses du projet et le rapprocher de la comptabilité.", "Pour chaque dépense de l'échantillon, vérifier l'existence d'une pièce justificative au nom de l'entité.", "Vérifier que chaque dépense de l'échantillon est rattachée à une ligne du budget approuvé.", "Vérifier que les dépenses de l'échantillon sont intervenues pendant la période d'éligibilité.", "Rapprocher les fonds reçus des relevés bancaires du compte du projet."],
  },
  ATTESTATION: {
    libelle: "Attestation particulière", norme: "ISAE 3000 (révisée) ou norme nationale", assurance: "Assurance raisonnable ou modérée sur une information précise.",
    procedures: ["Définir l'information attestée et les critères applicables.", "Rapprocher l'information de la comptabilité et des pièces sous-jacentes.", "Vérifier la concordance arithmétique.", "Obtenir les déclarations écrites de la direction sur l'information attestée."],
  },
};

const id = () => Math.random().toString(36).slice(2, 10);
export const proceduresModeles = (t: TypeMission): Procedure[] => TYPES[t].procedures.map((libelle) => ({ id: id(), libelle, constat: "", exception: false }));

const d = (x: Date | string | null | undefined) => (x ? new Date(x).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "[[date]]");

/** Trame de rapport. Les mentions entre [[ ]] restent à compléter par l'expert. */
export function trameRapport(o: { type: TypeMission; cabinet: string; client: string; objet: string; destinataire: string; debut: Date | string | null; fin: Date | string | null; procedures: Procedure[]; conclusion: string; date: Date }) {
  const t = TYPES[o.type];
  const entete = [o.cabinet, "", `À l'attention de ${o.destinataire || "[[destinataire]]"}`, "", `${t.libelle} — ${o.client}`, `Période du ${d(o.debut)} au ${d(o.fin)}`, ""];
  const fin = ["", `Fait le ${d(o.date)}`, "", o.cabinet, "[[signature de l'expert-comptable]]"];
  if (o.type === "PROCEDURES_CONVENUES") {
    const constats = o.procedures.map((p, i) => `${i + 1}. Procédure : ${p.libelle}\n   Constat : ${p.constat || "[[constat factuel]]"}${p.exception ? " (exception relevée)" : ""}`).join("\n\n");
    return [...entete,
      `Nous avons mis en œuvre les procédures convenues avec vous et énumérées ci-dessous, relatives à ${o.objet || "[[objet]]"}, conformément à la norme ${t.norme}.`,
      "Les procédures ont été mises en œuvre uniquement pour vous aider à apprécier l'objet de la mission. Elles ne constituent ni un audit ni un examen limité ; en conséquence, nous n'exprimons aucune opinion ni conclusion d'assurance. Si nous avions mis en œuvre des procédures complémentaires, d'autres éléments auraient pu être portés à votre connaissance.", "",
      "Procédures et constats", "", constats, "",
      `Ce rapport est destiné exclusivement à ${o.destinataire || "[[destinataire]]"} et ne doit pas être utilisé à d'autres fins ni diffusé à des tiers sans notre accord préalable.`, ...fin].join("\n");
  }
  const travaux = o.procedures.map((p) => `– ${p.libelle}`).join("\n");
  const conclusionNegative = o.conclusion?.trim() || (o.type === "ATTESTATION"
    ? `Sur la base de nos travaux, nous n'avons pas relevé d'élément de nature à remettre en cause la concordance de ${o.objet || "[[information attestée]]"} avec la comptabilité. [[à adapter selon le niveau d'assurance]]`
    : "Sur la base de notre examen limité, nous n'avons pas relevé d'élément nous laissant penser que les comptes ne donnent pas, dans tous leurs aspects significatifs, une image fidèle conformément au référentiel comptable SYSCOHADA révisé.");
  return [...entete,
    `Nous avons effectué ${o.type === "ATTESTATION" ? "les travaux" : "un examen limité"} portant sur ${o.objet || "[[objet]]"}, conformément à la norme ${t.norme}.`,
    "La direction est responsable de l'établissement de ces informations. Notre responsabilité est d'exprimer une conclusion sur la base de nos travaux.",
    o.type === "ATTESTATION" ? "" : "Un examen limité consiste essentiellement en des entretiens avec la direction et des procédures analytiques. Il est sensiblement moins étendu qu'un audit ; il ne permet donc pas d'obtenir l'assurance d'avoir relevé tous les éléments significatifs qu'un audit permettrait d'identifier, et nous n'exprimons pas d'opinion d'audit.", "",
    "Travaux mis en œuvre", travaux, "", "Conclusion", conclusionNegative, ...fin].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}
