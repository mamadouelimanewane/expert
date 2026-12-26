// Assistant IA des business plans : prompts et lecture stricte des réponses (fonctions pures, testables).
// 1. Hypothèses préremplies à partir d'une description (estimations marquées « à valider », jamais de taux d'impôt ni d'intérêt).
// 2. Relecture critique façon analyste crédit.
// 3. Recherche de marché sur internet : questions publiques et anonymisées, réponses sourcées.
import { z } from "zod";
import type { ChargeFixe, Hypotheses, Investissement, LigneRevenu, Poste, ResultatBP } from "./business-plan";
import { LIBELLES_MODE } from "./business-plan";

const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const nombre = z.coerce.number().finite().min(0).max(1e13);
const texte = (max = 300) => z.string().trim().max(max);

// ───────────── 1. Hypothèses préremplies ─────────────

export function promptHypotheses(description: string, projet: { nom: string; secteur: string | null; pays: string; anneeDebut: number }) {
  const systeme = [
    "Tu aides un expert-comptable de la zone OHADA à préparer les hypothèses d'un business plan à partir de la description d'un projet.",
    "Propose des lignes chiffrées plausibles et prudentes, en francs CFA (ou dans la monnaie du pays), en t'appuyant d'abord sur les chiffres donnés dans la description.",
    "Quand tu dois estimer, dis-le dans la justification ; ne prétends jamais tenir un chiffre d'une source.",
    "Ne propose AUCUN taux d'impôt, AUCUN taux d'intérêt, AUCUN emprunt ni apport : ces choix appartiennent au cabinet.",
    "Liste aussi les questions à poser au porteur pour fiabiliser les chiffres.",
    "Réponds en JSON strict au format :",
    '{"revenus":[{"libelle":"","mode":"UNITES|CLIENTS|ABONNEMENT|COMMISSION|FORFAIT","quantite":0,"frequence":1,"prix":0,"taux":100,"croissanceVolume":[0],"coutVariablePct":0,"justification":""}],',
    '"chargesFixes":[{"libelle":"","nature":"EXTERNES|IMPOTS_TAXES","montant":0,"justification":""}],',
    '"personnel":[{"intitule":"","effectifs":[1],"salaireBrutMensuel":0,"moisPayes":12,"cadre":false,"justification":""}],',
    '"investissements":[{"libelle":"","montant":0,"annee":0,"dureeAmortissement":5,"justification":""}],',
    '"bfr":{"delaiClientsJours":0,"delaiFournisseursJours":0,"stockJoursAchats":0,"justification":""},"questions":[""]}',
    "Montants annuels pour les charges fixes, mensuels pour les salaires bruts. Quantités annuelles (UNITES, COMMISSION, FORFAIT) ou nombre de clients ou d'abonnés (CLIENTS, ABONNEMENT, avec la fréquence d'achat annuelle ou 12 mois).",
  ].join("\n");
  const utilisateur = `Projet : ${projet.nom}${projet.secteur ? ` (secteur : ${projet.secteur})` : ""}, pays : ${projet.pays}, démarrage prévu en ${projet.anneeDebut}.\n\nDescription :\n${description}`;
  return { systeme, utilisateur };
}

const modes = z.enum(["UNITES", "CLIENTS", "ABONNEMENT", "COMMISSION", "FORFAIT"]).catch("UNITES");
const suggestionsSchema = z.object({
  revenus: z.array(z.object({ libelle: texte(160), mode: modes, quantite: nombre, frequence: nombre.catch(1), prix: nombre, taux: z.coerce.number().min(0).max(100).catch(100), croissanceVolume: z.array(z.coerce.number().min(-100).max(1000)).max(10).catch([0]), coutVariablePct: z.coerce.number().min(0).max(100).catch(0), justification: texte(500).catch("") })).max(15).catch([]),
  chargesFixes: z.array(z.object({ libelle: texte(160), nature: z.enum(["EXTERNES", "IMPOTS_TAXES"]).catch("EXTERNES"), montant: nombre, justification: texte(500).catch("") })).max(30).catch([]),
  personnel: z.array(z.object({ intitule: texte(160), effectifs: z.array(z.coerce.number().min(0).max(10000)).min(1).max(10).catch([1]), salaireBrutMensuel: nombre, moisPayes: z.coerce.number().min(1).max(16).catch(12), cadre: z.coerce.boolean().catch(false), justification: texte(500).catch("") })).max(30).catch([]),
  investissements: z.array(z.object({ libelle: texte(160), montant: nombre, annee: z.coerce.number().int().min(0).max(10).catch(0), dureeAmortissement: z.coerce.number().int().min(0).max(50).catch(5), justification: texte(500).catch("") })).max(30).catch([]),
  bfr: z.object({ delaiClientsJours: nombre.catch(0), delaiFournisseursJours: nombre.catch(0), stockJoursAchats: nombre.catch(0), justification: texte(500).catch("") }).nullable().catch(null),
  questions: z.array(texte(300)).max(20).catch([]),
});

export type Suggestions = {
  revenus: LigneRevenu[]; chargesFixes: ChargeFixe[]; personnel: Poste[]; investissements: Investissement[];
  bfr: (Hypotheses["bfr"] & { note: string }) | null; questions: string[];
};

/** Réponse de l'IA convertie en lignes d'hypothèses, chacune marquée comme estimation à valider. */
export function lireSuggestions(json: string): Suggestions {
  let brut: unknown;
  try { brut = JSON.parse(json); } catch { throw new Error("Réponse de l'assistant illisible : relancez la proposition."); }
  const s = suggestionsSchema.parse(brut ?? {});
  const note = (j: string) => `Estimation IA à valider${j ? ` : ${j}` : ""}`;
  return {
    revenus: s.revenus.filter((l) => l.libelle).map((l) => ({ libelle: l.libelle, mode: l.mode, quantite: l.quantite, frequence: l.mode === "ABONNEMENT" ? l.frequence || 12 : l.mode === "CLIENTS" ? l.frequence || 1 : 1, prix: l.prix, taux: l.mode === "COMMISSION" ? l.taux : 100, croissanceVolume: l.croissanceVolume.length ? l.croissanceVolume : [0], croissancePrix: 0, coutVariablePct: l.coutVariablePct, note: note(l.justification) })),
    chargesFixes: s.chargesFixes.filter((l) => l.libelle).map((l) => ({ libelle: l.libelle, nature: l.nature, montant: l.montant, croissance: 0, note: note(l.justification) })),
    personnel: s.personnel.filter((l) => l.intitule).map((l) => ({ intitule: l.intitule, effectifs: l.effectifs, salaireBrutMensuel: l.salaireBrutMensuel, moisPayes: l.moisPayes, croissance: 0, cadre: l.cadre, note: note(l.justification) })),
    investissements: s.investissements.filter((l) => l.libelle).map((l) => ({ libelle: l.libelle, montant: l.montant, annee: l.annee, dureeAmortissement: l.dureeAmortissement, note: note(l.justification) })),
    bfr: s.bfr ? { delaiClientsJours: s.bfr.delaiClientsJours, delaiFournisseursJours: s.bfr.delaiFournisseursJours, stockJoursAchats: s.bfr.stockJoursAchats, note: note(s.bfr.justification) } : null,
    questions: s.questions.filter(Boolean),
  };
}

// ───────────── 2. Relecture critique ─────────────

/** Résumé chiffré du projet pour les prompts (hypothèses détaillées, états par année, ratios). */
export function resumeProjet(projet: { nom: string; secteur: string | null; pays: string; description: string | null }, h: Hypotheses, res: ResultatBP) {
  const A = res.annees.slice(1);
  const lignes = [
    `Projet : ${projet.nom}${projet.secteur ? ` — secteur ${projet.secteur}` : ""} — pays ${projet.pays} — ${h.general.duree} ans à partir de ${h.general.anneeDebut}.`,
    projet.description ? `Description : ${projet.description}` : "",
    "Revenus : " + (h.revenus.map((l) => `${l.libelle} [${l.mode}] ${LIBELLES_MODE[l.mode].quantite} ${f(l.quantite)}${l.mode === "CLIENTS" || l.mode === "ABONNEMENT" ? ` × ${l.frequence}` : ""}, ${LIBELLES_MODE[l.mode].prix.toLowerCase()} ${f(l.prix)}${l.mode === "COMMISSION" ? `, commission ${l.taux} %` : ""}, croissance volumes ${l.croissanceVolume.join("/")} %, coût variable ${l.coutVariablePct} %`).join(" ; ") || "aucun"),
    "Charges fixes : " + (h.chargesFixes.map((c) => `${c.libelle} ${f(c.montant)}`).join(", ") || "aucune"),
    "Personnel : " + (h.personnel.map((p) => `${p.intitule} effectifs ${p.effectifs.join("/")} à ${f(p.salaireBrutMensuel)} brut/mois`).join(", ") || "aucun"),
    "Investissements : " + (h.investissements.map((i) => `${i.libelle} ${f(i.montant)} (année ${i.annee}, ${i.dureeAmortissement} ans)`).join(", ") || "aucun"),
    `BFR : clients ${h.bfr.delaiClientsJours} j, fournisseurs ${h.bfr.delaiFournisseursJours} j, stocks ${h.bfr.stockJoursAchats} j d'achats.`,
    `Financement : apports ${f(h.financement.apports.reduce((s, a) => s + a.montant, 0))} ; emprunts ${h.financement.emprunts.map((e) => `${f(e.montant)} à ${e.tauxAnnuel} % sur ${e.dureeAnnees} ans (différé ${e.differeAnnees})`).join(", ") || "aucun"} ; subventions ${f(h.financement.subventions.reduce((s, x) => s + x.montant, 0))}.`,
    `Impôt sur les bénéfices ${h.general.tauxIS} %, minimum ${h.general.impotMinimumPctCA} % du CA, actualisation ${h.general.tauxActualisation} %.`,
    "Par année (CA / marge brute / EBE / résultat net / trésorerie fin / DSCR / effectif) : " + A.map((a) => `${a.libelle} : ${f(a.ca)} / ${f(a.margeBrute)} / ${f(a.ebe)} / ${f(a.resultatNet)} / ${f(a.tresorerie)} / ${a.dscr ?? "—"} / ${a.effectif}`).join(" | "),
    `Démarrage : emplois ${f(res.planInitial.totalEmplois)}, ressources ${f(res.planInitial.totalRessources)}, écart ${f(res.planInitial.ecart)}.`,
    `Indicateurs : VAN ${f(res.indicateurs.van)}, TRI ${res.indicateurs.triProjet ?? "n.d."} %, délai de récupération ${res.indicateurs.delaiRecuperation ?? "au-delà de l'horizon"}, trésorerie minimale ${f(res.indicateurs.tresorerieMin)}, autonomie financière ${res.indicateurs.autonomieFinanciere ?? "n.d."} %.`,
    (() => { const n = [...h.revenus, ...h.chargesFixes, ...h.personnel, ...h.investissements].filter((x) => x.note).length; return n ? `${n} ligne(s) d'hypothèses proposées par l'assistant et pas encore validées par le cabinet.` : ""; })(),
    res.controles.length ? "Contrôles automatiques : " + res.controles.map((c) => c.texte).join(" ") : "",
  ];
  return lignes.filter(Boolean).join("\n");
}

export function promptRelecture(resume: string, redaction: Record<string, string>) {
  const systeme = [
    "Tu es analyste crédit dans une banque de la zone UEMOA/CEMAC et tu relis un business plan avant un comité de crédit.",
    "Sois exigeant, précis et constructif. Appuie chaque remarque sur un chiffre ou un passage du dossier. N'invente aucun chiffre externe : si tu compares à des usages du secteur, dis que c'est un ordre de grandeur à vérifier.",
    "Cherche : incohérences entre chiffres (capacité, effectif, prix, volumes, marge, BFR), hypothèses optimistes, oublis (charges, impôts, renouvellement des équipements), faiblesses du financement, sections absentes ou faibles.",
    'Réponds en JSON strict : {"avis":"FAVORABLE|RESERVES|DEFAVORABLE","synthese":"","points":[{"categorie":"INCOHERENCE|HYPOTHESE_OPTIMISTE|OUBLI|FINANCEMENT|REDACTION","gravite":"MAJEURE|MOYENNE|MINEURE","constat":"","suggestion":""}],"questions":[""]}',
    "« avis » est ton appréciation provisoire du dossier tel qu'il est, pas une décision de crédit.",
  ].join("\n");
  const textes = Object.entries(redaction).filter(([, t]) => t?.trim()).map(([k, t]) => `[${k}] ${t.slice(0, 2500)}`).join("\n");
  const utilisateur = `${resume}\n\nSections rédigées :\n${textes || "aucune section rédigée"}`;
  return { systeme, utilisateur };
}

const relectureSchema = z.object({
  avis: z.enum(["FAVORABLE", "RESERVES", "DEFAVORABLE"]).catch("RESERVES"),
  synthese: texte(3000).catch(""),
  points: z.array(z.object({ categorie: z.enum(["INCOHERENCE", "HYPOTHESE_OPTIMISTE", "OUBLI", "FINANCEMENT", "REDACTION"]).catch("REDACTION"), gravite: z.enum(["MAJEURE", "MOYENNE", "MINEURE"]).catch("MOYENNE"), constat: texte(1200), suggestion: texte(1200).catch("") })).max(40).catch([]),
  questions: z.array(texte(400)).max(25).catch([]),
});
export type Relecture = z.infer<typeof relectureSchema>;
const ORDRE_GRAVITE = { MAJEURE: 0, MOYENNE: 1, MINEURE: 2 } as const;

export function lireRelecture(json: string): Relecture {
  let brut: unknown;
  try { brut = JSON.parse(json); } catch { throw new Error("Réponse de l'assistant illisible : relancez la relecture."); }
  const r = relectureSchema.parse(brut ?? {});
  return { ...r, points: r.points.filter((p) => p.constat).sort((a, b) => ORDRE_GRAVITE[a.gravite] - ORDRE_GRAVITE[b.gravite]), questions: r.questions.filter(Boolean) };
}

// ───────────── 3. Recherche de marché ─────────────

/** Termes du dossier qui ne doivent jamais partir sur internet : noms du client, du porteur, du projet. */
export function termesInterdits(noms: (string | null | undefined)[]) {
  const vides = new Set(["sarl", "sa", "sas", "suarl", "gie", "ets", "etablissements", "societe", "société", "et", "fils", "de", "du", "la", "le", "les"]);
  return [...new Set(noms.filter(Boolean).flatMap((n) => [n!.trim(), ...n!.split(/[\s&,.'’-]+/)]).map((x) => x.trim()).filter((x) => x.length >= 4 && !vides.has(x.toLowerCase())))];
}
export function contientTermeInterdit(question: string, interdits: string[]) {
  const q = question.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return interdits.find((t) => q.includes(t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")));
}

/** Question proposée par défaut : secteur et pays seulement. */
export function questionParDefaut(secteur: string | null, pays: string, objet: "prix" | "equipements" | "marche" | "concurrents") {
  const s = secteur || "[activité]";
  const p = ({ SN: "Sénégal", CI: "Côte d'Ivoire", BJ: "Bénin", BF: "Burkina Faso", ML: "Mali", NE: "Niger", TG: "Togo", GW: "Guinée-Bissau", CM: "Cameroun", GA: "Gabon", CG: "Congo" } as Record<string, string>)[pays] ?? pays;
  return {
    prix: `Prix de vente pratiqués au ${p} pour : ${s}. Donner des fourchettes de prix récentes avec leurs sources.`,
    equipements: `Équipements nécessaires pour démarrer une activité de ${s} au ${p} : prix d'achat indicatifs et fournisseurs ou distributeurs présents dans le pays.`,
    marche: `Données publiques sur le marché de ${s} au ${p} : taille, consommation, croissance, tendances, avec les sources et leurs dates.`,
    concurrents: `Principaux acteurs et concurrents connus dans ${s} au ${p}, avec leur positionnement et leurs prix quand ils sont publics.`,
  }[objet];
}

export const SYSTEME_RECHERCHE = [
  "Tu fais une recherche documentaire pour une étude de marché en Afrique de l'Ouest et du Centre.",
  "Réponds en français, de façon structurée et concise. Pour chaque chiffre, indique la source et sa date ; distingue clairement ce que tu as trouvé de ce que tu estimes. Convertis en francs CFA si la source est dans une autre monnaie, en le signalant.",
  "Si les sources sont rares ou anciennes, dis-le. N'invente ni prix, ni fournisseur, ni source.",
  "Termine par un bloc ```json contenant {\"valeurs\":[{\"libelle\":\"\",\"montant\":0,\"unite\":\"\",\"type\":\"PRIX_VENTE|INVESTISSEMENT|CHARGE|SALAIRE|AUTRE\",\"source\":\"url\"}]} avec seulement les montants trouvés dans une source (montant unitaire en francs CFA).",
].join("\n");

const valeursSchema = z.object({ valeurs: z.array(z.object({ libelle: texte(200), montant: nombre, unite: texte(60).catch(""), type: z.enum(["PRIX_VENTE", "INVESTISSEMENT", "CHARGE", "SALAIRE", "AUTRE"]).catch("AUTRE"), source: texte(500).catch("") })).max(30).catch([]) });
export type ValeurTrouvee = z.infer<typeof valeursSchema>["valeurs"][number];

/** Sépare le texte de la réponse et les valeurs chiffrées du bloc JSON final (montants sans source écartés). */
export function lireRecherche(reponse: string): { texte: string; valeurs: ValeurTrouvee[] } {
  const m = reponse.match(/```json\s*([\s\S]*?)```/i);
  const texteSeul = (m ? reponse.replace(m[0], "") : reponse).trim();
  if (!m) return { texte: texteSeul, valeurs: [] };
  try {
    const v = valeursSchema.parse(JSON.parse(m[1]));
    return { texte: texteSeul, valeurs: v.valeurs.filter((x) => x.libelle && x.montant > 0 && /^https?:\/\//.test(x.source)) };
  } catch { return { texte: texteSeul, valeurs: [] }; }
}
