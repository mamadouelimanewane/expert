import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { CATALOGUE, totauxProposition, validerLignes, type LigneProposition } from "@/lib/propositions/regles";

// Propositions commerciales en ligne (côté cabinet).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [propositions, abonnements] = await Promise.all([
    prismaSystem.proposal.findMany({
      where: { cabinetId: session.cabinetId }, orderBy: { createdAt: "desc" }, take: 300,
      include: { client: { select: { companyName: true, firstName: true, lastName: true } } },
    }),
    prismaSystem.facturationRecurrente.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { prochaineDate: "asc" }, take: 500 }),
  ]);
  return NextResponse.json({
    catalogue: CATALOGUE,
    propositions: propositions.map((p) => ({
      ...p, client: p.client ? (p.client.companyName || [p.client.firstName, p.client.lastName].filter(Boolean).join(" ")) : null,
      totaux: totauxProposition((p.lignes ?? []) as LigneProposition[]),
    })),
    abonnements,
  });
}

// POST { clientId, titre, lignes, conditions?, validiteJours?, revalorisationPct?, type? }
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const clientId = String(b?.clientId ?? "");
  const lignes = validerLignes(b?.lignes);
  const titre = String(b?.titre ?? "").trim().slice(0, 160);
  if (!session.cabinetId || !isObjectId(clientId) || !lignes || !titre) return NextResponse.json({ error: "Client, titre et au moins une ligne valide requis." }, { status: 400 });
  const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const type = ["ACCOUNTING", "AUDIT", "LEGAL", "ADVISORY"].includes(String(b?.type)) ? String(b?.type) as "ACCOUNTING" : "ACCOUNTING";
  const reval = Number(b?.revalorisationPct);
  const p = await prismaSystem.proposal.create({
    data: {
      cabinetId: session.cabinetId, clientId, expertId: session.id, title: titre, type, status: "DRAFT",
      amount: totauxProposition(lignes).premiereAnneeHT, lignes, conditions: b?.conditions ? String(b.conditions).slice(0, 4000) : null,
      validiteJours: Math.min(90, Math.max(1, Number(b?.validiteJours) || 30)), revalorisationPct: reval > 0 && reval <= 20 ? reval : null,
      tokenPublic: null, envoyeeAt: null, accepteeAt: null, signataire: null, signatureHash: null, missionId: null, engagementLetterId: null,
    },
  });
  return NextResponse.json({ proposition: p }, { status: 201 });
}

// PATCH { id, action: "envoyer" | "supprimer" | "arreter-abonnement", abonnementId? }
export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { id?: string; action?: string } | null;
  const id = b?.id ?? "";
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "id requis." }, { status: 400 });
  if (b?.action === "arreter-abonnement") {
    const r = await prismaSystem.facturationRecurrente.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { actif: false } });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
  const p = await prismaSystem.proposal.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!p) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  if (b?.action === "envoyer") {
    if (p.status === "SIGNED") return NextResponse.json({ error: "Proposition déjà acceptée." }, { status: 409 });
    const token = p.tokenPublic ?? randomBytes(24).toString("base64url");
    await prismaSystem.proposal.update({ where: { id }, data: { status: "SENT", tokenPublic: token, envoyeeAt: new Date() } });
    return NextResponse.json({ lien: `/portal/proposition/${token}` });
  }
  if (b?.action === "supprimer") {
    if (p.status === "SIGNED") return NextResponse.json({ error: "Une proposition acceptée se conserve." }, { status: 409 });
    await prismaSystem.proposal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}
