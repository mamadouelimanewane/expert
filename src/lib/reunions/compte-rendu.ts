import { z } from "zod";
import { completer } from "@/lib/llm";

// Compte rendu de réunion à partir d'une transcription ou de notes brutes.

export const CompteRenduSchema = z.object({
  resume: z.string(),
  decisions: z.array(z.string()).default([]),
  actions: z.array(z.object({ titre: z.string(), responsable: z.enum(["CABINET", "CLIENT"]).default("CABINET"), echeance: z.string().nullable().optional() })).default([]),
  pointsDeVigilance: z.array(z.string()).default([]),
  aDemanderAuClient: z.array(z.string()).default([]),
});
export type CompteRendu = z.infer<typeof CompteRenduSchema>;

export function compteRenduEnTexte(c: CompteRendu, titre: string, date: string) {
  const liste = (t: string, l: string[]) => (l.length ? `\n${t}\n${l.map((x) => `• ${x}`).join("\n")}\n` : "");
  return `Compte rendu — ${titre} (${date})\n\n${c.resume}\n${liste("Décisions", c.decisions)}${liste("Actions", c.actions.map((a) => `${a.titre} — ${a.responsable === "CLIENT" ? "client" : "cabinet"}${a.echeance ? `, pour le ${a.echeance}` : ""}`))}${liste("Points de vigilance", c.pointsDeVigilance)}${liste("À demander au client", c.aDemanderAuClient)}`.trim();
}

export async function genererCompteRendu(p: { titre: string; date: string; client?: string | null; transcription: string }): Promise<CompteRendu> {
  const brut = await completer(
    `Tu es assistant d'un cabinet d'expertise comptable. À partir de la transcription ou des notes d'une réunion, produis un compte rendu fidèle, en français.
Réponds UNIQUEMENT en JSON : {"resume": "5 lignes max", "decisions": [], "actions": [{"titre": "", "responsable": "CABINET" | "CLIENT", "echeance": "AAAA-MM-JJ" | null}], "pointsDeVigilance": [], "aDemanderAuClient": []}.
N'invente rien : une décision ou une échéance absente de la transcription n'apparaît pas. Dates au format AAAA-MM-JJ, en déduisant l'année de la date de réunion.`,
    `Réunion : ${p.titre} — ${p.date}${p.client ? ` — client : ${p.client}` : ""}\n\nTranscription / notes :\n${p.transcription.slice(0, 60_000)}`,
    { maxTokens: 2500, json: true, reglesCabinet: true, fonction: "compte-rendu-reunion", qualite: "standard", masquer: p.client ? [p.client] : [] },
  );
  const texte = brut.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
  return CompteRenduSchema.parse(JSON.parse(texte));
}
