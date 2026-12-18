import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { canalVisible, publierMessage } from "@/lib/messagerie/serveur";
import { completer, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";

export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

const TacheSchema = z.object({
  titre: z.string().min(3).max(140),
  description: z.string().max(1500),
  echeance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  priorite: z.number().int().min(1).max(5),
});

const CONSIGNES = {
  resumer: `Tu résumes pour un collaborateur de cabinet d'expertise comptable une conversation de messagerie.
En 3 à 6 puces courtes : ce qui est demandé, ce qui a été répondu, ce qui reste en suspens et qui doit agir. N'invente rien. Français.`,
  repondre: `Tu proposes un brouillon de réponse pour un collaborateur de cabinet d'expertise comptable, au dernier message de la conversation.
Ton professionnel et cordial, phrases courtes, vouvoiement avec un client. Ne promets ni délai, ni montant, ni avis fiscal qui ne figure pas dans la conversation : mets [à préciser] à la place.
Donne seulement le texte du message, sans objet ni signature.`,
  tache: `Tu transformes la dernière demande de cette conversation en une tâche pour le cabinet.
Réponds en JSON : {"titre":"verbe à l'infinitif + objet","description":"ce qu'il faut faire et les éléments utiles de la conversation","echeance":"AAAA-MM-JJ ou null si aucune date n'est donnée","priorite":1 à 5}. N'invente pas de date.`,
} as const;

/**
 * POST { action: "resumer" | "repondre" | "tache" }
 * Lit les derniers messages de la conversation et renvoie une proposition.
 * Rien n'est publié ni créé : le collaborateur relit puis envoie ou confirme.
 */
export async function POST(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  const { id } = await params;
  const canal = await canalVisible(cabinetId, id, session.id);
  if (!canal) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { action?: string; missionId?: string; tache?: unknown } | null;
  const action = body?.action;

  // Deuxième temps : le collaborateur a relu la tâche proposée et choisi la mission.
  if (action === "creer-tache") {
    if (!["ADMIN", "EXPERT", "COLLABORATOR"].includes(session.role)) return NextResponse.json({ error: "Droits insuffisants." }, { status: 403 });
    const t = TacheSchema.safeParse(body?.tache);
    if (!t.success) return NextResponse.json({ error: "Tâche invalide." }, { status: 400 });
    const missionId = body?.missionId;
    if (!missionId || !/^[a-f0-9]{24}$/i.test(missionId)) return NextResponse.json({ error: "Choisissez une mission." }, { status: 400 });
    const mission = await prismaSystem.mission.findFirst({ where: { id: missionId, cabinetId, ...(canal.clientId ? { clientId: canal.clientId } : {}) }, select: { id: true, title: true, status: true } });
    if (!mission) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
    if (mission.status === "COMPLETED" || mission.status === "CANCELLED") return NextResponse.json({ error: "Mission close : rouvrez-la d'abord." }, { status: 409 });
    const tache = await prismaSystem.task.create({
      data: {
        cabinetId, missionId: mission.id, title: t.data.titre, description: `${t.data.description}\n\n(Créée depuis la conversation « ${canal.nom} »)`,
        priority: t.data.priorite, dueDate: t.data.echeance ? new Date(`${t.data.echeance}T12:00:00Z`) : null, status: "DRAFT", completedAt: null,
      },
    });
    await publierMessage({
      cabinetId, canal, auteur: { type: "STAFF", id: session.id, nom: session.name },
      contenu: `Tâche créée dans la mission « ${mission.title} » : ${t.data.titre}${t.data.echeance ? ` (échéance ${t.data.echeance})` : ""}.`,
      interne: true,
    }).catch(() => undefined);
    return NextResponse.json({ tache }, { status: 201 });
  }

  if (action !== "resumer" && action !== "repondre" && action !== "tache") return NextResponse.json({ error: "Action attendue : resumer, repondre ou tache." }, { status: 400 });

  const messages = (await prismaSystem.messageCanal.findMany({
    where: { cabinetId, canalId: canal.id },
    orderBy: { createdAt: "desc" },
    take: action === "resumer" ? 80 : 30,
    select: { auteurNom: true, auteurType: true, contenu: true, interne: true, createdAt: true, supprimeAt: true },
  })).filter((m) => !m.supprimeAt).reverse();
  if (messages.length === 0) return NextResponse.json({ error: "La conversation est vide." }, { status: 400 });

  const fil = messages.map((m) => `[${m.createdAt.toISOString().slice(0, 16).replace("T", " ")}] ${m.auteurNom}${m.auteurType === "CLIENT" ? " (client)" : ""}${m.interne ? " (note interne)" : ""} : ${m.contenu.slice(0, 2000)}`).join("\n");
  const noms = Array.from(new Set<string>(messages.map((m: { auteurNom: string }) => String(m.auteurNom))));
  let nomClient: string | null = null;
  if (canal.clientId) {
    const c = await prismaSystem.client.findFirst({ where: { id: canal.clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true } });
    nomClient = c ? c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") : null;
  }
  const contexte = `Conversation « ${canal.nom} »${canal.type === "CLIENT" ? " avec un client du cabinet" : " interne au cabinet"}. Nous sommes le ${new Date().toISOString().slice(0, 10)}.\n\n${fil}`;
  const masquer = [...noms, ...(nomClient ? [nomClient] : [])];

  try {
    if (action === "tache") {
      const texte = await completer(CONSIGNES.tache, contexte, { json: true, maxTokens: 800, reglesCabinet: true, fonction: "messagerie-tache", qualite: "standard", masquer });
      const lu = TacheSchema.safeParse(JSON.parse(texte));
      if (!lu.success) return NextResponse.json({ error: "Proposition de tâche incomplète : réessayez." }, { status: 502 });
      const missions = await prismaSystem.mission.findMany({
        where: { cabinetId, ...(canal.clientId ? { clientId: canal.clientId } : {}), status: { in: ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] } },
        orderBy: { updatedAt: "desc" }, take: 30, select: { id: true, title: true },
      }).catch(() => [] as { id: string; title: string }[]);
      return NextResponse.json({ tache: lu.data, missions });
    }
    const texte = await completer(CONSIGNES[action], contexte, {
      maxTokens: action === "resumer" ? 700 : 600,
      reglesCabinet: true, fonction: action === "resumer" ? "messagerie-resume" : "messagerie-reponse",
      qualite: action === "resumer" ? "standard" : "elevee",
      masquer,
    });
    return NextResponse.json({ texte });
  } catch (e) {
    const message = e instanceof Error ? e.message : "IA indisponible";
    return NextResponse.json({ error: message.slice(0, 300) }, { status: /Crédits IA/.test(message) ? 402 : 502 });
  }
}
