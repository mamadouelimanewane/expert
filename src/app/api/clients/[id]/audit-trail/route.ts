import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";

type SourceRecord = {
  id: string;
  type: string;
  title: string;
  status: string;
  at: Date;
  href: string;
};

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id: clientId } = await context.params;
  if (!isObjectId(clientId)) return NextResponse.json({ error: "Identifiant client invalide." }, { status: 400 });
  const cabinetId = session.cabinetId;
  if (!cabinetId) return NextResponse.json({ error: "Aucun cabinet actif dans cette session." }, { status: 403 });

  try {
    const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId }, select: { id: true } });
    if (!client) return NextResponse.json({ error: "Dossier introuvable dans ce cabinet." }, { status: 404 });

    const [documents, invoices, declarations, journals, closes] = await Promise.all([
      prisma.document.findMany({ where: { clientId, cabinetId }, select: { id: true, originalName: true, type: true, status: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 100 }),
      prisma.invoice.findMany({ where: { clientId, cabinetId }, select: { id: true, invoiceNumber: true, status: true, total: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 100 }),
      prisma.taxDeclaration.findMany({ where: { clientId, cabinetId }, select: { id: true, type: true, period: true, status: true, updatedAt: true, ruleVersion: true }, orderBy: { updatedAt: "desc" }, take: 100 }),
      prisma.tpeJournal.findMany({ where: { clientId, cabinetId }, select: { id: true, periode: true, libelle: true, status: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 100 }),
      prisma.yearEndClose.findMany({ where: { clientId, cabinetId }, select: { id: true, fiscalYear: true, status: true, updatedAt: true, items: { select: { id: true } } }, orderBy: { fiscalYear: "desc" }, take: 20 }),
    ]);

    const sources: SourceRecord[] = [
      ...documents.map((row) => ({ id: row.id, type: "DOCUMENT", title: row.originalName, status: row.status, at: row.createdAt, href: `/api/documents/${row.id}/fichier` })),
      ...invoices.map((row) => ({ id: row.id, type: "FACTURE", title: `Facture ${row.invoiceNumber} · ${Math.round(row.total).toLocaleString("fr-FR")} FCFA`, status: row.status, at: row.updatedAt, href: "/billing" })),
      ...declarations.map((row) => ({ id: row.id, type: "DÉCLARATION", title: `${row.type} · ${row.period}${row.ruleVersion ? ` · règle v${row.ruleVersion}` : ""}`, status: row.status, at: row.updatedAt, href: "/declarations" })),
      ...journals.map((row) => ({ id: row.id, type: "ÉCRITURE", title: `${row.periode} · ${row.libelle}`, status: row.status, at: row.createdAt, href: "/comptabilite/tpe-processing" })),
      ...closes.map((row) => ({ id: row.id, type: "CLÔTURE", title: `Exercice ${row.fiscalYear}`, status: row.status, at: row.updatedAt, href: `/comptabilite/cloture-annuelle?clientId=${clientId}&fiscalYear=${row.fiscalYear}` })),
    ].sort((a, b) => b.at.getTime() - a.at.getTime());

    const byType = (type: string, ids: string[]) => ids.length ? { entity: type, entityId: { in: ids } } : null;
    const eventFilters = [
      { entity: "CLIENT", entityId: clientId },
      byType("DOCUMENT", documents.map((row) => row.id)),
      byType("INVOICE", invoices.map((row) => row.id)),
      byType("TAX_DECLARATION", declarations.map((row) => row.id)),
      byType("TPE_JOURNAL", journals.map((row) => row.id)),
      byType("YEAR_END_CLOSE", closes.map((row) => row.id)),
      byType("YEAR_END_CLOSE_ITEM", closes.flatMap((row) => row.items.map((item) => item.id))),
    ].filter((filter): filter is NonNullable<typeof filter> => filter !== null);
    const events = await prisma.auditLog.findMany({
      where: { cabinetId, OR: eventFilters },
      select: { id: true, action: true, entity: true, entityId: true, details: true, createdAt: true, user: { select: { firstName: true, lastName: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    return NextResponse.json({
      clientId,
      asOf: new Date().toISOString(),
      sources,
      events,
      limits: [
        "Les pièces et enregistrements sont présentés comme des sources du dossier ; un lien comptable n’est affiché que lorsqu’il existe dans les données.",
        "L’absence d’événement dans le journal ne prouve pas qu’aucune action n’a eu lieu avant l’activation de l’audit.",
      ],
    });
  } catch (error) {
    console.error("Client audit trail GET:", error);
    return NextResponse.json({ error: "Impossible de charger les éléments de traçabilité de ce dossier." }, { status: 500 });
  }
}
