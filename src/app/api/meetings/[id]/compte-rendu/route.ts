import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { CreditsIAEpuises } from "@/lib/ia/compteur";
import { compteRenduEnTexte, genererCompteRendu, type CompteRendu } from "@/lib/reunions/compte-rendu";

export const maxDuration = 90;
type Params = { params: Promise<{ id: string }> };

// POST { transcription } → compte rendu (non enregistré)
// POST { compteRendu, enregistrer: true, creerTaches?, creerDemandes? } → enregistre dans la réunion,
//   crée les tâches cabinet (sur la mission en cours du client) et les demandes au client.
export async function POST(req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const reunion = await prismaSystem.meeting.findFirst({ where: { id, cabinetId: session.cabinetId }, include: { client: { select: { id: true, companyName: true, firstName: true, lastName: true } } } });
  if (!reunion) return NextResponse.json({ error: "Réunion introuvable." }, { status: 404 });
  const nomClient = reunion.client ? reunion.client.companyName || [reunion.client.firstName, reunion.client.lastName].filter(Boolean).join(" ") : null;
  const b = await req.json().catch(() => null) as { transcription?: string; compteRendu?: CompteRendu; enregistrer?: boolean; creerTaches?: boolean; creerDemandes?: boolean } | null;
  const date = reunion.startTime.toISOString().slice(0, 10);

  if (!b?.enregistrer) {
    const transcription = (b?.transcription ?? "").trim();
    if (transcription.length < 40) return NextResponse.json({ error: "Collez la transcription ou vos notes (40 caractères au moins)." }, { status: 400 });
    try {
      return NextResponse.json({ compteRendu: await genererCompteRendu({ titre: reunion.title, date, client: nomClient, transcription }) });
    } catch (e) {
      if (e instanceof CreditsIAEpuises) return NextResponse.json({ error: e.message }, { status: 402 });
      return NextResponse.json({ error: e instanceof Error ? `Compte rendu impossible : ${e.message}` : "Compte rendu impossible." }, { status: 503 });
    }
  }

  const cr = b.compteRendu;
  if (!cr?.resume) return NextResponse.json({ error: "Compte rendu manquant." }, { status: 400 });
  await prismaSystem.meeting.update({ where: { id }, data: { notes: compteRenduEnTexte(cr, reunion.title, date), reportGenerated: true, status: "TERMINE" } }).catch(async () => {
    await prismaSystem.meeting.update({ where: { id }, data: { notes: compteRenduEnTexte(cr, reunion.title, date), reportGenerated: true } });
  });
  let taches = 0, demandes = 0;
  const echeance = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T23:59:00Z`) : null);
  if (b.creerTaches && reunion.clientId) {
    const mission = await prismaSystem.mission.findFirst({ where: { cabinetId: session.cabinetId, clientId: reunion.clientId, status: { in: ["IN_PROGRESS", "DRAFT", "PENDING_REVIEW"] } }, orderBy: { startDate: "desc" }, select: { id: true } });
    const aFaire = cr.actions.filter((a) => a.responsable === "CABINET");
    if (mission && aFaire.length) {
      await prismaSystem.task.createMany({ data: aFaire.map((a) => ({ cabinetId: session.cabinetId, missionId: mission.id, title: a.titre.slice(0, 200), description: `Issue de la réunion « ${reunion.title} » du ${date}`, status: "DRAFT", priority: 2, dueDate: echeance(a.echeance), completedAt: null })) });
      taches = aFaire.length;
    }
  }
  if (b.creerDemandes && reunion.clientId) {
    const liste = [...cr.actions.filter((a) => a.responsable === "CLIENT").map((a) => ({ titre: a.titre, echeance: echeance(a.echeance) })), ...cr.aDemanderAuClient.map((t) => ({ titre: t, echeance: null }))];
    if (liste.length) {
      await prismaSystem.clientRequest.createMany({ data: liste.map((d) => ({ cabinetId: session.cabinetId, clientId: reunion.clientId!, type: "Information manquante", details: `Suite à la réunion du ${date}`, priorite: "Moyenne", statut: "A_ENVOYER", titre: d.titre.slice(0, 160), categorie: "Réunion", lot: null, echeance: d.echeance, missionId: null, relances: 0, derniereRelanceAt: null, documentIds: [], reponseClient: null, motifRejet: null, traiteeAt: null, controle: { spec: { attendu: "document", formats: [], mots: [] } } })) });
      demandes = liste.length;
    }
  }
  return NextResponse.json({ ok: true, taches, demandes });
}
