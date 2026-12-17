import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { planifier, seuilGroupePropose, type Composante, type Referentiel } from "@/lib/audit/isa600";

// GET : plans enregistrés et groupes de consolidation (avec les agrégats de leurs balances).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [plans, groupes] = await Promise.all([
    prismaSystem.planAuditGroupe.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { updatedAt: "desc" }, take: 50 }),
    prismaSystem.consolidationGroup.findMany({ where: { cabinetId: session.cabinetId }, select: { id: true, name: true, entities: { select: { name: true, country: true, balanceLines: { select: { compte: true, debit: true, credit: true } } } } }, take: 50 }),
  ]);
  return NextResponse.json({
    plans,
    groupes: groupes.map((g) => ({
      id: g.id, nom: g.name,
      composantes: g.entities.map((e): Composante => {
        let ca = 0, actif = 0, produits = 0, charges = 0;
        for (const l of e.balanceLines) {
          const solde = l.debit - l.credit;
          if (/^70/.test(l.compte)) ca -= solde;
          if (/^7/.test(l.compte)) produits -= solde;
          if (/^6/.test(l.compte)) charges += solde;
          if (/^[2-5]/.test(l.compte) && solde > 0) actif += solde;
        }
        return { nom: e.name, pays: e.country, chiffreAffaires: Math.round(ca), totalActif: Math.round(actif), resultat: Math.round(produits - charges) };
      }),
    })),
  });
}

// POST { nom, exercice, referentiel, seuilGroupe?, composantes, enregistrer?, id? } → plan calculé (et enregistré si demandé)
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = await req.json().catch(() => null) as { id?: string; nom?: string; exercice?: string; referentiel?: Referentiel; seuilGroupe?: number; composantes?: Composante[]; enregistrer?: boolean } | null;
  const referentiel: Referentiel = b?.referentiel === "ACTIF" || b?.referentiel === "RESULTAT" ? b.referentiel : "CA";
  const composantes = (Array.isArray(b?.composantes) ? b!.composantes : []).slice(0, 100).map((c) => ({
    nom: String(c.nom ?? "").slice(0, 120), pays: c.pays ? String(c.pays).slice(0, 40) : null,
    chiffreAffaires: Number(c.chiffreAffaires) || 0, totalActif: Number(c.totalActif) || 0, resultat: Number(c.resultat) || 0, risqueSignificatif: !!c.risqueSignificatif,
  })).filter((c) => c.nom);
  if (!session.cabinetId || composantes.length < 2) return NextResponse.json({ error: "Au moins deux composantes nommées." }, { status: 400 });
  const seuilGroupe = Number(b?.seuilGroupe) > 0 ? Math.round(Number(b!.seuilGroupe)) : seuilGroupePropose(composantes, referentiel);
  const resultat = planifier(composantes, { referentiel, seuilGroupe });
  let id: string | null = null;
  if (b?.enregistrer) {
    const data = { nom: (b.nom ?? "Groupe").slice(0, 120), exercice: (b.exercice ?? String(new Date().getFullYear())).slice(0, 10), referentiel, seuilGroupe, composantes: resultat.plan as object, statut: "PLANIFICATION" };
    if (b.id && isObjectId(b.id)) {
      const r = await prismaSystem.planAuditGroupe.updateMany({ where: { id: b.id, cabinetId: session.cabinetId }, data });
      if (r.count) id = b.id;
    }
    if (!id) id = (await prismaSystem.planAuditGroupe.create({ data: { ...data, cabinetId: session.cabinetId }, select: { id: true } })).id;
  }
  return NextResponse.json({ id, seuilGroupe, referentiel, ...resultat });
}
