import { z } from "zod";
import { completer } from "@/lib/llm";
import type { ResultatRevue } from "./revue-analytique";

export const RedactionSchema = z.object({
  synthese: z.string().min(10).max(3000),
  cycles: z.array(z.object({
    id: z.string(),
    commentaire: z.string().max(1500),
    risques: z.array(z.string().max(300)).max(6).default([]),
    travaux: z.array(z.string().max(300)).max(6).default([]),
  })),
  questionsClient: z.array(z.string().max(400)).max(20),
});
export type Redaction = z.infer<typeof RedactionSchema>;

const CONSIGNE = `Tu es chef de mission dans un cabinet d'expertise comptable de l'espace OHADA (SYSCOHADA révisé).
Tu rédiges la revue analytique d'un dossier à partir des chiffres fournis, qui sont déjà calculés et exacts. Montants en FCFA.
Règles :
- N'utilise que les chiffres fournis. Ne recalcule pas, n'invente aucun montant, aucune cause, aucun événement.
- Une explication possible est une hypothèse à vérifier : écris « peut s'expliquer par… à confirmer », jamais une affirmation.
- Pour chaque cycle qui a des comptes significatifs : un commentaire de 2 à 4 phrases, les risques (assertions d'audit : exhaustivité, existence, séparation des exercices, évaluation…) et les travaux de révision à mener.
- Un cycle sans compte significatif : commentaire d'une phrase, listes vides.
- Questions au client : concrètes, polies, compréhensibles par un dirigeant de PME, une demande de pièce quand c'est utile.
- Synthèse : 4 à 8 phrases sur l'évolution de l'activité, de la rentabilité, de la trésorerie, et les points d'attention.
- Français professionnel, phrases courtes.
Réponds en JSON : {"synthese":"…","cycles":[{"id":"…","commentaire":"…","risques":["…"],"travaux":["…"]}],"questionsClient":["…"]}`;

export async function redigerRevue(p: { client: string; activite: string | null; periodeN: string; periodeN1: string; resultat: ResultatRevue }) {
  const donnees = {
    activite: p.activite ?? "non précisée",
    exercice: p.periodeN,
    comparatif: p.periodeN1,
    seuilDeSignification: p.resultat.seuil,
    indicateursN: p.resultat.indicateursN,
    indicateursN1: p.resultat.indicateursN1,
    cycles: p.resultat.cycles.map((c) => ({ id: c.id, nom: c.nom, totalN: c.totalN, totalN1: c.totalN1, comptesSignificatifs: c.comptesSignificatifs })),
  };
  const texte = await completer(CONSIGNE, JSON.stringify(donnees), {
    json: true, maxTokens: 6000, reglesCabinet: true, fonction: "revue-analytique", qualite: "elevee", masquer: p.client ? [p.client] : [],
  });
  const lu = RedactionSchema.safeParse(JSON.parse(texte));
  if (!lu.success) throw new Error("Réponse de l'IA incomplète : relancez la rédaction.");
  const ids = new Set(p.resultat.cycles.map((c) => c.id));
  return { ...lu.data, cycles: lu.data.cycles.filter((c) => ids.has(c.id)) };
}
