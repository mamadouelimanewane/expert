import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { nomClient } from "@/lib/financement/serveur";
import { ipRequete, journaliserAcces, ouvrirLien } from "@/lib/financement/salle-externe";

type Ctx = { params: Promise<{ token: string }> };

// GET : contenu de la salle pour le destinataire du lien (liste des documents, jamais leur emplacement de stockage).
export async function GET(req: Request, { params }: Ctx) {
  const { token } = await params;
  const ip = ipRequete(req);
  const o = await ouvrirLien(token, ip);
  if ("erreur" in o) return NextResponse.json({ error: o.erreur }, { status: o.statut, headers: { "Cache-Control": "no-store" } });
  const { lien, salle } = o;
  const [cabinet, client, documents] = await Promise.all([
    lien.cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: lien.cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
    prismaSystem.client.findFirst({ where: { id: salle.clientId, cabinetId: lien.cabinetId }, select: { companyName: true, firstName: true, lastName: true } }),
    prismaSystem.document.findMany({ where: { id: { in: salle.documentIds }, clientId: salle.clientId, cabinetId: lien.cabinetId }, select: { id: true, originalName: true, fileSize: true, mimeType: true } }),
  ]);
  await journaliserAcces(lien.id, lien.journal, { action: "OUVERTURE" }, ip);
  return NextResponse.json({
    cabinet: cabinet?.raisonSociale || cabinet?.nom || "Cabinet",
    entreprise: client ? nomClient(client) : "Entreprise",
    salle: salle.nom, destinataire: lien.destinataire, expireLe: lien.expireLe, telechargement: lien.telechargement,
    documents: documents.map((d) => ({ id: d.id, nom: d.originalName, taille: d.fileSize, type: d.mimeType })),
  }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
}
