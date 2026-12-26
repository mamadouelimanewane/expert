import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { estOperateurSession, etatCredits } from "@/lib/ia/compteur";
import { debutDuMois, estNiveau, margeIA, NIVEAUX, PACKS_IA, tauxUsdXof } from "@/lib/ia/tarification";
import { descriptionLLM } from "@/lib/llm";

// GET : solde, consommation du mois par fonction, derniers appels, packs.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const cabinetId = session.cabinetId;

  const [etat, usages, recharges] = await Promise.all([
    etatCredits(cabinetId),
    prismaSystem.usageIA.findMany({
      where: { cabinetId, createdAt: { gte: debutDuMois() } },
      orderBy: { createdAt: "desc" },
      take: 2000,
      select: { fonction: true, modele: true, fournisseur: true, niveau: true, jetonsEntree: true, jetonsSortie: true, coutUsd: true, credits: true, createdAt: true },
    }),
    prismaSystem.rechargeIA.findMany({ where: { cabinetId }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  const parFonction = new Map<string, { appels: number; credits: number; coutUsd: number }>();
  for (const u of usages) {
    const f = parFonction.get(u.fonction) ?? { appels: 0, credits: 0, coutUsd: 0 };
    f.appels += 1; f.credits += u.credits; f.coutUsd += u.coutUsd;
    parFonction.set(u.fonction, f);
  }

  return NextResponse.json({
    etat,
    moteur: descriptionLLM(),
    niveaux: NIVEAUX,
    packs: PACKS_IA,
    hypotheses: { tauxUsdXof: tauxUsdXof(), marge: margeIA() },
    parFonction: [...parFonction].map(([fonction, v]) => ({ fonction, ...v })).sort((a, b) => b.credits - a.credits),
    derniers: usages.slice(0, 30),
    recharges,
    peutConfirmer: estOperateurSession(session),
  });
}

// PUT : niveau d'IA du cabinet (administrateur du cabinet).
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const body = await req.json().catch(() => null) as { niveau?: unknown; secoursAutorise?: unknown; iaDesactivee?: unknown } | null;
  if (typeof body?.iaDesactivee === "boolean") {
    await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data: { iaDesactivee: body.iaDesactivee } });
    return NextResponse.json({ iaDesactivee: body.iaDesactivee });
  }
  if (typeof body?.secoursAutorise === "boolean") {
    await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data: { iaSecoursAutorise: body.secoursAutorise } });
    return NextResponse.json({ secoursAutorise: body.secoursAutorise });
  }
  if (!estNiveau(body?.niveau)) return NextResponse.json({ error: "Niveau attendu : economique, equilibre ou premium." }, { status: 400 });
  await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data: { niveauIA: body!.niveau as string } });
  return NextResponse.json({ niveau: body!.niveau });
}

// POST : { action: "demander", packId } par le cabinet ; { action: "confirmer", rechargeId, reference } par un opérateur.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const body = await req.json().catch(() => null) as { action?: string; packId?: string; rechargeId?: string; reference?: string } | null;

  if (body?.action === "demander") {
    const pack = PACKS_IA.find((p) => p.id === body.packId);
    if (!pack) return NextResponse.json({ error: "Pack inconnu." }, { status: 400 });
    const r = await prismaSystem.rechargeIA.create({
      data: { cabinetId: session.cabinetId, packId: pack.id, credits: pack.credits, montantXof: pack.prix, statut: "DEMANDEE", demandeParId: session.id, reference: null, payeeAt: null },
    });
    return NextResponse.json({ recharge: r }, { status: 201 });
  }

  if (body?.action === "confirmer") {
    if (!estOperateurSession(session)) return NextResponse.json({ error: "Seul un opérateur de la plateforme confirme un paiement." }, { status: 403 });
    if (!body.rechargeId || !/^[a-f0-9]{24}$/i.test(body.rechargeId)) return NextResponse.json({ error: "rechargeId invalide." }, { status: 400 });
    const maj = await prismaSystem.rechargeIA.updateMany({
      where: { id: body.rechargeId, statut: "DEMANDEE" },
      data: { statut: "PAYEE", payeeAt: new Date(), reference: (body.reference ?? "").slice(0, 120) || null },
    });
    if (maj.count !== 1) return NextResponse.json({ error: "Recharge introuvable ou déjà traitée." }, { status: 409 });
    const r = await prismaSystem.rechargeIA.findUnique({ where: { id: body.rechargeId } });
    if (r?.cabinetId) await prismaSystem.cabinet.update({ where: { id: r.cabinetId }, data: { creditsIABonus: { increment: r.credits } } });
    return NextResponse.json({ recharge: r });
  }

  return NextResponse.json({ error: "Action attendue : demander ou confirmer." }, { status: 400 });
}
