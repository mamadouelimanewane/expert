import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { completer, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";
import { estAttente } from "@/lib/imputation/memoire";

export const maxDuration = 60;

const Reponse = z.object({
  suggestions: z.array(z.object({
    id: z.string(),
    compte: z.string().regex(/^\d{2,8}$/),
    intitule: z.string().min(2).max(120),
    confiance: z.number().min(0).max(1),
    justification: z.string().max(300),
    pieceAttendue: z.string().max(200).nullable().optional(),
  })),
});

const CONSIGNE = `Tu es collaborateur d'un cabinet d'expertise comptable au Sénégal (SYSCOHADA révisé).
On te donne des opérations Wave / Orange Money d'une petite entreprise restées au compte d'attente 471, et les imputations que le cabinet a déjà validées pour ce même client.
Pour chaque opération, propose le compte de contrepartie SYSCOHADA (classe 2, 4, 6 ou 7 le plus souvent) et son intitulé.
Règles :
- Appuie-toi d'abord sur les imputations déjà validées du client quand le libellé est proche.
- Ne propose jamais 471 : si tu ne peux pas décider, mets confiance 0.2 et dis quelle pièce demander.
- Un transfert vers une personne sans motif peut être un salaire, un prêt ou un prélèvement de l'exploitant : confiance basse, et dis-le.
- Justification en une phrase, en français.
Réponds en JSON : {"suggestions":[{"id":"…","compte":"…","intitule":"…","confiance":0.0,"justification":"…","pieceAttendue":"… ou null"}]}`;

// POST { clientId } : propositions de l'IA pour les lignes en attente (471) du dossier. Rien n'est écrit.
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE }, { status: 503 });
  const body = await req.json().catch(() => null) as { clientId?: string } | null;
  const clientId = body?.clientId;
  if (!clientId || !isObjectId(clientId) || !session.cabinetId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const cabinetId = session.cabinetId;

  const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true, sector: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });

  const lignes = (await prismaSystem.tpeJournal.findMany({
    where: { cabinetId, clientId, status: "PENDING" },
    orderBy: { date: "asc" },
    take: 300,
    select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, creditCompte: true },
  })).filter((l) => estAttente(l.debitCompte) || estAttente(l.creditCompte)).slice(0, 40);
  if (lignes.length === 0) return NextResponse.json({ suggestions: [], message: "Aucune ligne en attente (471) sur ce dossier." });

  const memoires = await prismaSystem.memoireImputation.findMany({
    where: { cabinetId, clientId }, orderBy: { validations: "desc" }, take: 60,
    select: { libelleExemple: true, sens: true, debitCompte: true, debitIntitule: true, creditCompte: true, creditIntitule: true },
  });

  const donnees = {
    activite: client.sector ?? "non précisée",
    dejaValide: memoires.map((m) => ({ libelle: m.libelleExemple, sens: m.sens, compte: m.sens === "sortie" ? `${m.debitCompte} ${m.debitIntitule}` : `${m.creditCompte} ${m.creditIntitule}` })),
    operations: lignes.map((l) => ({ id: l.id, date: l.date, libelle: l.libelle, montant: l.montant, sens: estAttente(l.debitCompte) ? "sortie" : "entree" })),
  };
  const nom = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ");

  try {
    const texte = await completer(CONSIGNE, JSON.stringify(donnees), {
      json: true, maxTokens: 4000, reglesCabinet: true, fonction: "imputation-suggestion", qualite: "standard", masquer: nom ? [nom] : [],
    });
    const lu = Reponse.safeParse(JSON.parse(texte));
    if (!lu.success) return NextResponse.json({ error: "Réponse de l'IA incomplète : réessayez." }, { status: 502 });
    const ids = new Set(lignes.map((l) => l.id));
    const suggestions = lu.data.suggestions.filter((s) => ids.has(s.id) && !estAttente(s.compte));
    return NextResponse.json({ suggestions });
  } catch (e) {
    const message = e instanceof Error ? e.message : "IA indisponible";
    return NextResponse.json({ error: message.slice(0, 300) }, { status: /Crédits IA/.test(message) ? 402 : 502 });
  }
}
