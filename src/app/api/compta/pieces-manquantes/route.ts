import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";

// Demande de justificatif au client depuis une écriture : la demande apparaît sur son portail ; sa réponse revient sur l'écriture.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, demandePieceId: { not: null } }, select: { id: true, journal: true, numero: true, piece: true, libelle: true, date: true, demandePieceId: true, documentId: true } });
  const demandes = await prisma.clientRequest.findMany({ where: { clientId, id: { in: ecritures.map((e) => e.demandePieceId!) } }, select: { id: true, statut: true, documentIds: true, reponseClient: true, echeance: true } });
  return NextResponse.json({ pieces: ecritures.map((e) => ({ ...e, demande: demandes.find((d) => d.id === e.demandePieceId) ?? null })) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.discriminatedUnion("action", [
    z.object({ action: z.literal("demander"), clientId: zId, ecritureId: zId, details: z.string().trim().max(500).optional(), echeance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
    z.object({ action: z.literal("rattacher"), clientId: zId, ecritureId: zId }),
  ]).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const e = await prisma.ecritureComptable.findFirst({ where: { id: b.ecritureId, clientId: b.clientId }, select: { id: true, journal: true, numero: true, piece: true, libelle: true, date: true, demandePieceId: true } });
  if (!e) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  if (b.action === "demander") {
    if (e.demandePieceId) return NextResponse.json({ error: "Une demande est déjà en cours pour cette écriture." }, { status: 409 });
    const montant = await prisma.ligneEcriture.aggregate({ where: { ecritureId: e.id }, _sum: { debit: true } });
    const d = await prisma.clientRequest.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, type: "Justificatif manquant", titre: `Justificatif : ${e.libelle}`.slice(0, 120), details: b.details || `Merci de nous transmettre la pièce justificative de l'opération du ${e.date.toISOString().slice(0, 10)} « ${e.libelle} » (${Math.round(montant._sum.debit ?? 0).toLocaleString("fr-FR")} FCFA)${e.piece ? `, pièce ${e.piece}` : ""}.`, priorite: "Moyenne", statut: "ENVOYEE", categorie: "Comptabilité", echeance: b.echeance ? new Date(`${b.echeance}T00:00:00Z`) : null } });
    await prisma.ecritureComptable.update({ where: { id: e.id }, data: { demandePieceId: d.id } });
    return NextResponse.json({ demande: d }, { status: 201 });
  }
  if (!e.demandePieceId) return NextResponse.json({ error: "Aucune demande pour cette écriture." }, { status: 400 });
  const d = await prisma.clientRequest.findFirst({ where: { id: e.demandePieceId, clientId: b.clientId } });
  const doc = d?.documentIds[0];
  if (!doc) return NextResponse.json({ error: "Le client n'a pas encore déposé de pièce." }, { status: 400 });
  await prisma.ecritureComptable.update({ where: { id: e.id }, data: { documentId: doc } });
  await prisma.clientRequest.update({ where: { id: d!.id }, data: { statut: "TRAITEE", traiteeAt: new Date() } });
  return NextResponse.json({ documentId: doc });
}
