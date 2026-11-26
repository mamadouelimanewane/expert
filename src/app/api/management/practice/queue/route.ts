import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

type QueueItem = {
  id: string;
  category: string;
  status: string;
  title: string;
  detail: string;
  href: string;
  dueAt: Date | null;
  priority: number;
};

const clientName = (client: { companyName: string | null; firstName: string | null; lastName: string | null } | null) =>
  client?.companyName || [client?.firstName, client?.lastName].filter(Boolean).join(" ") || "Client";

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId;
  if (!cabinetId) return NextResponse.json({ error: "Aucun cabinet actif dans cette session." }, { status: 403 });

  try {
    const wholeCabinet = session.role === "EXPERT" || session.role === "ADMIN";
    const missions = wholeCabinet ? [] : await prisma.mission.findMany({
      where: {
        cabinetId,
        status: { in: ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] },
        ...(!wholeCabinet ? { OR: [{ assignedToId: session.id }, { createdById: session.id }] } : {}),
      },
      select: { id: true, clientId: true },
      take: 500,
    });
    const missionIds = missions.map((mission) => mission.id);
    const clientIds = [...new Set(missions.map((mission) => mission.clientId))];
    const missionScope = wholeCabinet ? {} : { missionId: { in: missionIds } };
    const clientScope = wholeCabinet ? {} : { clientId: { in: clientIds } };

    const now = new Date();
    const horizon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const [tasks, requests, invoices, declarations, journals, reviews, closeItems] = await Promise.all([
      (wholeCabinet || missionIds.length) ? prisma.task.findMany({
        where: { cabinetId, ...missionScope, status: { notIn: ["COMPLETED", "CANCELLED"] } },
        orderBy: [{ dueDate: "asc" }, { priority: "desc" }], take: 80,
        include: { mission: { select: { id: true, title: true, client: { select: { companyName: true, firstName: true, lastName: true } } } } },
      }) : Promise.resolve([]),
      (wholeCabinet || clientIds.length) ? prisma.clientRequest.findMany({
        where: { cabinetId, ...clientScope, statut: { in: ["A_ENVOYER", "ENVOYEE", "REPONSE_RECUE"] } },
        orderBy: { updatedAt: "desc" }, take: 60,
        include: { client: { select: { id: true, companyName: true, firstName: true, lastName: true } } },
      }) : Promise.resolve([]),
      (wholeCabinet || clientIds.length) ? prisma.invoice.findMany({
        where: { cabinetId, ...clientScope, status: "OVERDUE" },
        orderBy: { dueDate: "asc" }, take: 60,
        include: { client: { select: { id: true, companyName: true, firstName: true, lastName: true } } },
      }) : Promise.resolve([]),
      (wholeCabinet || clientIds.length) ? prisma.taxDeclaration.findMany({
        where: { cabinetId, ...clientScope, status: "PENDING", dueDate: { lte: horizon } },
        orderBy: { dueDate: "asc" }, take: 60,
        include: { client: { select: { id: true, companyName: true, firstName: true, lastName: true } } },
      }) : Promise.resolve([]),
      (wholeCabinet || clientIds.length) ? prisma.tpeJournal.findMany({
        where: { cabinetId, ...clientScope, status: { in: ["PENDING", "APPROVED"] }, source: { not: "WHATSAPP_TEST" } },
        orderBy: { createdAt: "asc" }, take: 60,
        include: { client: { select: { id: true, companyName: true, firstName: true, lastName: true } } },
      }) : Promise.resolve([]),
      prisma.auditReviewComment.findMany({
        where: { cabinetId, status: "OPEN", ...(wholeCabinet ? {} : { assignedToId: session.id }) },
        orderBy: { createdAt: "asc" }, take: 60,
        include: { mission: { select: { id: true, title: true } } },
      }),
      (wholeCabinet || clientIds.length) ? prisma.yearEndCloseItem.findMany({
        where: {
          cabinetId,
          ...(wholeCabinet ? {} : { assignedToId: session.id }),
          status: "PENDING",
          close: { cabinetId, status: "OPEN", ...(wholeCabinet ? {} : { clientId: { in: clientIds } }) },
        },
        orderBy: { createdAt: "asc" }, take: 60,
        include: { close: { include: { client: { select: { id: true, companyName: true, firstName: true, lastName: true } } } } },
      }) : Promise.resolve([]),
    ]);

    const items: QueueItem[] = [
      ...tasks.map((item) => ({ id: item.id, category: "TÂCHE", status: item.status, title: item.title, detail: `${item.mission.title} · ${clientName(item.mission.client)}`, href: `/missions/${item.mission.id}`, dueAt: item.dueDate, priority: item.dueDate && item.dueDate < now ? 5 : item.priority >= 4 ? 4 : 2 })),
      ...requests.map((item) => ({ id: item.id, category: "DEMANDE CLIENT", status: item.statut, title: item.type, detail: `${clientName(item.client)} · ${item.details}`, href: `/clients/${item.client.id}`, dueAt: null, priority: item.priorite === "Haute" || item.statut === "REPONSE_RECUE" ? 4 : 2 })),
      ...invoices.map((item) => ({ id: item.id, category: "FACTURE EN RETARD", status: item.status, title: `Facture ${item.invoiceNumber}`, detail: `${clientName(item.client)} · ${Math.round(item.total).toLocaleString("fr-FR")} FCFA`, href: `/billing/${item.id}`, dueAt: item.dueDate, priority: 4 })),
      ...declarations.map((item) => ({ id: item.id, category: "OBLIGATION FISCALE", status: item.status, title: `${item.type} · ${item.period}`, detail: `${clientName(item.client)} · échéance ${item.dueDate?.toLocaleDateString("fr-FR") ?? "à confirmer"}`, href: "/fiscalite/obligations", dueAt: item.dueDate, priority: item.dueDate && item.dueDate < now ? 5 : 4 })),
      ...journals.map((item) => ({ id: item.id, category: "ÉCRITURE À RÉVISER", status: item.status, title: `${item.periode} · ${item.libelle}`, detail: clientName(item.client), href: "/comptabilite/tpe-processing", dueAt: item.createdAt, priority: 4 })),
      ...reviews.map((item) => ({ id: item.id, category: "REVUE D’AUDIT", status: item.status, title: item.title, detail: item.mission.title, href: `/missions/${item.mission.id}`, dueAt: item.createdAt, priority: 4 })),
      ...closeItems.map((item) => ({ id: item.id, category: "CLÔTURE ANNUELLE", status: item.status, title: item.title, detail: `${clientName(item.close.client)} · exercice ${item.close.fiscalYear}`, href: `/comptabilite/cloture-annuelle?clientId=${item.close.clientId}&fiscalYear=${item.close.fiscalYear}`, dueAt: null, priority: 3 })),
    ].sort((a, b) => b.priority - a.priority || (a.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER));

    return NextResponse.json({
      asOf: now.toISOString(),
      items: items.slice(0, 80).map((item) => ({ ...item, dueAt: item.dueAt?.toISOString() ?? null })),
      totalAvailable: items.length,
      truncated: items.length > 80,
      horizonDays: 14,
    });
  } catch (error) {
    console.error("Practice production queue GET:", error);
    return NextResponse.json({ error: "Impossible de charger les priorités de production." }, { status: 500 });
  }
}
