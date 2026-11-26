import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { canManageReviewResolution, validReviewCommentText } from "@/lib/audit-review-policy";
import { AuditService } from "@/lib/audit";
import { isObjectId } from "@/lib/tenant-security";
import { evaluateMonthlyCloseReadiness } from "@/lib/monthly-close-readiness";

const CONTROL_TEMPLATE = [
  ["CASH", "Rapprocher les banques et la caisse"],
  ["SALES", "Contrôler les ventes, factures et encaissements"],
  ["PURCHASES", "Contrôler les achats, fournisseurs et paiements"],
  ["PAYROLL", "Rapprocher la paie et les charges sociales"],
  ["TAX", "Contrôler les déclarations et échéances fiscales"],
  ["ASSETS", "Contrôler les immobilisations et amortissements"],
  ["BALANCE", "Revoir la balance et les comptes inhabituels"],
  ["REVIEW", "Revue indépendante du dossier mensuel"],
] as const;
const typeFor = (period: string) => `MONTHLY_CLOSE_${period}`;
type CloseItem = { key: string; title: string; status: "PENDING" | "DONE"; evidence: string | null; notes: string | null; completedById: string | null; completedAt: string | null };
type CloseData = { version: 1; period: string; status: "OPEN" | "UNDER_REVIEW" | "CLOSED"; items: CloseItem[]; preparedById: string | null; preparedAt: string | null; approvedById: string | null; approvedAt: string | null; reviewEvidence: string | null; reopenReason: string | null; reopenedById: string | null; reopenedAt: string | null };
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

function validPeriod(value: string | null): value is string {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  return year >= 2000 && year <= 2100;
}

function readClose(data: unknown, period: string): CloseData | null {
  if (!isRecord(data) || data.version !== 1 || data.period !== period || !Array.isArray(data.items)) return null;
  const items = data.items.filter((item): item is CloseItem => isRecord(item)
    && typeof item.key === "string" && typeof item.title === "string"
    && (item.status === "DONE" || item.status === "PENDING")
    && (item.evidence === null || typeof item.evidence === "string")
    && (item.notes === null || typeof item.notes === "string")
    && (item.completedById === null || typeof item.completedById === "string")
    && (item.completedAt === null || typeof item.completedAt === "string"));
  if (items.length !== CONTROL_TEMPLATE.length || new Set(items.map((item) => item.key)).size !== CONTROL_TEMPLATE.length
    || CONTROL_TEMPLATE.some(([key]) => !items.some((item) => item.key === key))) return null;
  if (!(["OPEN", "UNDER_REVIEW", "CLOSED"] as unknown[]).includes(data.status)) return null;
  return {
    version: 1, period, status: data.status as CloseData["status"], items,
    preparedById: typeof data.preparedById === "string" ? data.preparedById : null,
    preparedAt: typeof data.preparedAt === "string" ? data.preparedAt : null,
    approvedById: typeof data.approvedById === "string" ? data.approvedById : null,
    approvedAt: typeof data.approvedAt === "string" ? data.approvedAt : null,
    reviewEvidence: typeof data.reviewEvidence === "string" ? data.reviewEvidence : null,
    reopenReason: typeof data.reopenReason === "string" ? data.reopenReason : null,
    reopenedById: typeof data.reopenedById === "string" ? data.reopenedById : null,
    reopenedAt: typeof data.reopenedAt === "string" ? data.reopenedAt : null,
  };
}

function initialClose(period: string): CloseData {
  return {
    version: 1, period, status: "OPEN",
    items: CONTROL_TEMPLATE.map(([key, title]) => ({ key, title, status: "PENDING", evidence: null, notes: null, completedById: null, completedAt: null })),
    preparedById: null, preparedAt: null, approvedById: null, approvedAt: null, reviewEvidence: null,
    reopenReason: null, reopenedById: null, reopenedAt: null,
  };
}

async function readContext(clientId: string, period: string, cabinetId: string) {
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (!client) return null;
  const type = typeFor(period);
  const [paper, lock, journals] = await Promise.all([
    prisma.workPaper.findFirst({ where: { clientId, cabinetId, type } }),
    prisma.accountingPeriodLock.findFirst({ where: { clientId, cabinetId, periode: period }, select: { id: true, lockedAt: true, reason: true } }),
    prisma.tpeJournal.findMany({ where: { clientId, cabinetId, periode: period, status: { in: ["PENDING", "APPROVED"] } }, select: { id: true } }),
  ]);
  const close = paper ? readClose(paper.data, period) : null;
  const actorIds = [...new Set([close?.preparedById, close?.approvedById].filter((id): id is string => Boolean(id)))];
  const actors = actorIds.length ? await prisma.user.findMany({ where: { cabinetId, id: { in: actorIds } }, select: { id: true, firstName: true, lastName: true } }) : [];
  const actorName = (id: string | null) => {
    const actor = actors.find((user) => user.id === id);
    return actor ? `${actor.firstName} ${actor.lastName}`.trim() : null;
  };
  const readiness = close ? evaluateMonthlyCloseReadiness({ items: close.items, locked: Boolean(lock), pendingEntries: journals.length }) : null;
  return { client, paper, close, lock, pendingEntries: journals.length, readiness, preparedByName: actorName(close?.preparedById ?? null), approvedByName: actorName(close?.approvedById ?? null) };
}

export async function GET(request: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Aucun cabinet actif dans cette session." }, { status: 403 });
  const params = new URL(request.url).searchParams;
  const clientId = params.get("clientId");
  const period = params.get("period");
  if (!clientId || !isObjectId(clientId) || !validPeriod(period)) return NextResponse.json({ error: "clientId et période au format AAAA-MM valides requis." }, { status: 400 });
  try {
    const state = await readContext(clientId, period, session.cabinetId);
    if (!state) return NextResponse.json({ error: "Client introuvable dans ce cabinet." }, { status: 404 });
    return NextResponse.json({ ...state, paper: undefined, currentUserId: session.id, canApprove: canManageReviewResolution(session.role) });
  } catch (error) {
    console.error("Monthly close GET:", error);
    return NextResponse.json({ error: "Impossible de charger la clôture mensuelle." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Aucun cabinet actif dans cette session." }, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  const clientId = typeof body.clientId === "string" ? body.clientId : "";
  const period = typeof body.period === "string" ? body.period : null;
  if (!isObjectId(clientId) || !validPeriod(period)) return NextResponse.json({ error: "clientId ou période invalide." }, { status: 400 });
  const action = body.action;

  try {
    const state = await readContext(clientId, period, session.cabinetId);
    if (!state) return NextResponse.json({ error: "Client introuvable dans ce cabinet." }, { status: 404 });
    let close = state.close;
    const type = typeFor(period);

    if (action === "START") {
      if (state.paper) return NextResponse.json({ error: "Une clôture existe déjà pour cette période." }, { status: 409 });
      const created = initialClose(period);
      const paper = await prisma.workPaper.create({ data: { cabinetId: session.cabinetId, clientId, type, data: asJson(created) } });
      await AuditService.log({ action: "CREATE", entity: "WORK_PAPER", entityId: paper.id, newValue: { type, period }, details: `Dossier de clôture mensuelle ${period} créé par ${session.name}.` });
      return NextResponse.json({ close: created }, { status: 201 });
    }

    if (!state.paper || !close) return NextResponse.json({ error: "Démarrez d’abord le dossier de clôture mensuelle." }, { status: 404 });
    if (close.status === "CLOSED" && action !== "REOPEN") return NextResponse.json({ error: "Cette période est clôturée. Toute réouverture doit suivre une procédure de correction autorisée." }, { status: 409 });

    if (action === "REOPEN") {
      if (!canManageReviewResolution(session.role)) return NextResponse.json({ error: "La réouverture est réservée à un expert ou administrateur." }, { status: 403 });
      if (close.status !== "CLOSED") return NextResponse.json({ error: "Seule une clôture approuvée peut être rouverte." }, { status: 409 });
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (!validReviewCommentText(reason, 10, 1000)) return NextResponse.json({ error: "Un motif de réouverture de 10 à 1 000 caractères est requis." }, { status: 400 });
      close = { ...close, status: "OPEN", preparedById: null, preparedAt: null, approvedById: null, approvedAt: null, reviewEvidence: null, reopenReason: reason, reopenedById: session.id, reopenedAt: new Date().toISOString(), items: close.items.map((item) => item.key === "REVIEW" ? { ...item, status: "PENDING", evidence: null, notes: null, completedById: null, completedAt: null } : item) };
    }

    else if (action === "SAVE_ITEM") {
      if (close.status !== "OPEN") return NextResponse.json({ error: "Le dossier est en revue; le préparateur ne peut plus le modifier." }, { status: 409 });
      const key = typeof body.key === "string" ? body.key : "";
      if (!CONTROL_TEMPLATE.some(([controlKey]) => controlKey === key) || key === "REVIEW") return NextResponse.json({ error: "Contrôle mensuel invalide." }, { status: 400 });
      const status = body.status;
      if (status !== "PENDING" && status !== "DONE") return NextResponse.json({ error: "Statut de contrôle invalide." }, { status: 400 });
      const evidence = body.evidence === null ? null : typeof body.evidence === "string" ? body.evidence.trim() : undefined;
      const notes = body.notes === null ? null : typeof body.notes === "string" ? body.notes.trim() : undefined;
      if (evidence === undefined || (evidence ?? "").length > 1000 || notes === undefined || (notes ?? "").length > 3000) return NextResponse.json({ error: "Référence ou note invalide." }, { status: 400 });
      if (status === "DONE" && !validReviewCommentText(evidence, 5, 1000)) return NextResponse.json({ error: "Une référence de preuve d’au moins 5 caractères est requise." }, { status: 400 });
      close = { ...close, items: close.items.map((item) => item.key === key ? { ...item, status, evidence, notes, completedById: status === "DONE" ? session.id : null, completedAt: status === "DONE" ? new Date().toISOString() : null } : item) };
    } else if (action === "REQUEST_REVIEW") {
      if (close.status !== "OPEN") return NextResponse.json({ error: "Le dossier n’est plus en préparation." }, { status: 409 });
      const readiness = evaluateMonthlyCloseReadiness({ items: close.items, locked: Boolean(state.lock), pendingEntries: state.pendingEntries });
      if (!readiness.canRequestReview) return NextResponse.json({ error: "La revue ne peut pas commencer tant que les contrôles, le verrou de période et les écritures ne sont pas prêts.", readiness }, { status: 409 });
      close = { ...close, status: "UNDER_REVIEW", preparedById: session.id, preparedAt: new Date().toISOString() };
    } else if (action === "APPROVE") {
      if (!canManageReviewResolution(session.role)) return NextResponse.json({ error: "L’approbation est réservée à un expert ou administrateur." }, { status: 403 });
      if (close.status !== "UNDER_REVIEW") return NextResponse.json({ error: "Le dossier doit être transmis en revue avant approbation." }, { status: 409 });
      if (close.preparedById === session.id) return NextResponse.json({ error: "Le préparateur ne peut pas approuver son propre dossier." }, { status: 403 });
      const reviewEvidence = typeof body.reviewEvidence === "string" ? body.reviewEvidence.trim() : "";
      if (!validReviewCommentText(reviewEvidence, 20, 2000)) return NextResponse.json({ error: "La note de revue doit documenter les diligences effectuées (20 caractères minimum)." }, { status: 400 });
      const currentReadiness = evaluateMonthlyCloseReadiness({ items: close.items, locked: Boolean(state.lock), pendingEntries: state.pendingEntries });
      if (!currentReadiness.canRequestReview) return NextResponse.json({ error: "Les conditions comptables ont changé; le dossier doit être revérifié.", readiness: currentReadiness }, { status: 409 });
      close = { ...close, status: "CLOSED", approvedById: session.id, approvedAt: new Date().toISOString(), reviewEvidence, items: close.items.map((item) => item.key === "REVIEW" ? { ...item, status: "DONE", evidence: reviewEvidence, notes: null, completedById: session.id, completedAt: new Date().toISOString() } : item) };
    } else {
      return NextResponse.json({ error: "Action attendue : START, SAVE_ITEM, REQUEST_REVIEW, APPROVE ou REOPEN." }, { status: 400 });
    }

    const update = await prisma.workPaper.updateMany({ where: { id: state.paper.id, cabinetId: session.cabinetId, updatedAt: state.paper.updatedAt }, data: { data: asJson(close) } });
    if (update.count !== 1) return NextResponse.json({ error: "Le dossier a été modifié entre-temps. Rechargez-le avant de poursuivre." }, { status: 409 });
    await AuditService.log({ action: action === "APPROVE" ? "CLOSE" : action === "REQUEST_REVIEW" ? "SUBMIT_FOR_REVIEW" : action === "REOPEN" ? "REOPEN" : "UPDATE", entity: "WORK_PAPER", entityId: state.paper.id, oldValue: { status: state.close?.status }, newValue: { status: close.status, period, ...(action === "SAVE_ITEM" ? { key: body.key } : {}), ...(action === "REOPEN" ? { reason: close.reopenReason } : {}) }, details: `Dossier de clôture mensuelle ${period} mis à jour par ${session.name}.` });
    return NextResponse.json({ close, readiness: evaluateMonthlyCloseReadiness({ items: close.items, locked: Boolean(state.lock), pendingEntries: state.pendingEntries }) });
  } catch (error) {
    console.error("Monthly close POST:", error);
    return NextResponse.json({ error: "Impossible d’enregistrer la clôture mensuelle." }, { status: 500 });
  }
}
