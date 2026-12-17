import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { LOTS } from "@/lib/demandes/modeles";
import { prevenirClient, relancerClient } from "@/lib/demandes/serveur";

// Liste de demandes vivante, côté cabinet.
// GET ?clientId= (facultatif) : demandes et modèles disponibles.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const clientId = new URL(req.url).searchParams.get("clientId");
  const where = { cabinetId: session.cabinetId, ...(clientId && isObjectId(clientId) ? { clientId } : {}) };
  const demandes = await prismaSystem.clientRequest.findMany({
    where, orderBy: [{ echeance: "asc" }, { createdAt: "desc" }], take: 1000,
    include: { client: { select: { companyName: true, firstName: true, lastName: true } } },
  });
  const documents = await prismaSystem.document.findMany({
    where: { cabinetId: session.cabinetId, id: { in: demandes.flatMap((d) => d.documentIds) } },
    select: { id: true, originalName: true, fileName: true, fileUrl: true },
  });
  return NextResponse.json({
    lots: LOTS.map((l) => ({ id: l.id, libelle: l.libelle, description: l.description, nombre: l.demandes.length })),
    documents,
    demandes: demandes.map((d) => ({
      ...d, client: d.client.companyName || [d.client.firstName, d.client.lastName].filter(Boolean).join(" ") || "Client",
    })),
  });
}

// POST { clientId, lot?, titre?, details?, categorie?, echeance?, envoyer? }
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { clientId?: string; lot?: string; titre?: string; details?: string; categorie?: string; echeance?: string; missionId?: string; envoyer?: boolean } | null;
  const clientId = b?.clientId ?? "";
  if (!session.cabinetId || !isObjectId(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const echeance = b?.echeance && /^\d{4}-\d{2}-\d{2}$/.test(b.echeance) ? new Date(`${b.echeance}T23:59:00Z`) : null;
  const statut = b?.envoyer ? "ENVOYEE" : "A_ENVOYER";
  const missionId = b?.missionId && isObjectId(b.missionId) ? b.missionId : null;

  let modeles: { titre: string; categorie: string; details: string; spec: object }[] = [];
  if (b?.lot) {
    const lot = LOTS.find((l) => l.id === b.lot);
    if (!lot) return NextResponse.json({ error: "Modèle inconnu." }, { status: 400 });
    modeles = lot.demandes.map((d) => ({ titre: d.titre, categorie: d.categorie, details: d.details, spec: { attendu: d.attendu, formats: d.formats ?? [], mots: d.mots ?? [] } }));
  } else {
    const titre = (b?.titre ?? "").trim();
    if (!titre) return NextResponse.json({ error: "Titre requis." }, { status: 400 });
    modeles = [{ titre: titre.slice(0, 160), categorie: (b?.categorie ?? "Divers").slice(0, 60), details: (b?.details ?? "").slice(0, 2000), spec: { attendu: "document", formats: [], mots: [] } }];
  }

  const lotNom = b?.lot ? `${b.lot}-${new Date().toISOString().slice(0, 10)}` : null;
  await prismaSystem.clientRequest.createMany({
    data: modeles.map((m) => ({
      cabinetId: session.cabinetId, clientId, type: "Information manquante", details: m.details || m.titre, priorite: "Moyenne", statut,
      titre: m.titre, categorie: m.categorie, lot: lotNom, echeance, missionId, relances: 0, derniereRelanceAt: null, documentIds: [],
      reponseClient: null, motifRejet: null, traiteeAt: null, controle: { spec: m.spec },
    })),
  });

  if (b?.envoyer) await prevenirClient(session.cabinetId, clientId, session.id, modeles.length);
  return NextResponse.json({ creees: modeles.length }, { status: 201 });
}

// PATCH { id | ids, action: "envoyer" | "valider" | "rejeter" | "relancer" | "supprimer", motif? }
export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { id?: string; ids?: string[]; action?: string; motif?: string } | null;
  const ids = (b?.ids ?? (b?.id ? [b.id] : [])).filter(isObjectId).slice(0, 200);
  if (!session.cabinetId || !ids.length) return NextResponse.json({ error: "id requis." }, { status: 400 });
  const where = { cabinetId: session.cabinetId, id: { in: ids } };
  const cibles = await prismaSystem.clientRequest.findMany({ where, select: { id: true, clientId: true } });
  if (!cibles.length) return NextResponse.json({ error: "Introuvable." }, { status: 404 });

  switch (b?.action) {
    case "envoyer":
      await prismaSystem.clientRequest.updateMany({ where: { ...where, statut: "A_ENVOYER" }, data: { statut: "ENVOYEE" } });
      for (const c of new Set<string>(cibles.map((x: { clientId: string }) => x.clientId))) await prevenirClient(session.cabinetId, c, session.id, cibles.filter((x) => x.clientId === c).length);
      break;
    case "valider":
      await prismaSystem.clientRequest.updateMany({ where, data: { statut: "TRAITEE", traiteeAt: new Date(), motifRejet: null } });
      break;
    case "rejeter": {
      const motif = (b.motif ?? "").trim().slice(0, 500);
      if (!motif) return NextResponse.json({ error: "Indiquez au client ce qui ne va pas." }, { status: 400 });
      await prismaSystem.clientRequest.updateMany({ where, data: { statut: "A_REVOIR", motifRejet: motif } });
      break;
    }
    case "relancer":
      await prismaSystem.clientRequest.updateMany({ where, data: { relances: { increment: 1 }, derniereRelanceAt: new Date() } });
      for (const c of new Set<string>(cibles.map((x: { clientId: string }) => x.clientId))) await relancerClient(session.cabinetId, c, session.id);
      break;
    case "supprimer":
      await prismaSystem.clientRequest.deleteMany({ where });
      break;
    default:
      return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
