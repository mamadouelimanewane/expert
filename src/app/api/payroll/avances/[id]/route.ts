import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { reechelonner, soldeAvance, type Echeance } from "@/lib/payroll/retenues";

const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ANNULER") }),
  z.object({ action: z.literal("REECHELONNER"), nombre: z.number().int().min(1).max(120), aPartirDe: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }),
  z.object({ action: z.literal("REMBOURSEMENT_DIRECT"), montant: z.number().positive().max(1e11), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reference: z.string().max(80).optional() }),
  z.object({ action: z.literal("SUSPENDRE") }),
  z.object({ action: z.literal("REPRENDRE") }),
]);

// PATCH : annulation (si rien n'a été retenu), rééchelonnement du restant dû, remboursement direct hors paie, suspension.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const a = await prisma.avanceSalaire.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!a) return NextResponse.json({ error: "Avance introuvable." }, { status: 404 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const ech = a.echeancier as Echeance[];
  const s = soldeAvance(ech);
  let data: { statut?: string; echeancier?: Echeance[] } = {};
  const b = r.data;
  if (b.action === "ANNULER") {
    if (s.retenu > 0) return NextResponse.json({ error: "Des retenues ont déjà été faites : rééchelonnez ou enregistrez un remboursement plutôt que d'annuler." }, { status: 400 });
    data = { statut: "ANNULE" };
  } else if (b.action === "REECHELONNER") {
    if (s.solde) return NextResponse.json({ error: "Avance déjà soldée." }, { status: 400 });
    data = { echeancier: reechelonner(ech, b.nombre, b.aPartirDe), statut: "EN_COURS" };
  } else if (b.action === "REMBOURSEMENT_DIRECT") {
    if (b.montant > s.restant) return NextResponse.json({ error: `Le restant dû est de ${s.restant.toLocaleString("fr-FR")} F.` }, { status: 400 });
    let reste = Math.round(b.montant);
    const maj = ech.map((e) => { const du = e.montant - (e.retenu ?? 0); if (reste <= 0 || du <= 0) return e; const m = Math.min(du, reste); reste -= m; return { ...e, retenu: (e.retenu ?? 0) + m, payslipId: `DIRECT:${b.date}${b.reference ? `:${b.reference}` : ""}` }; });
    data = { echeancier: maj, statut: soldeAvance(maj).solde ? "SOLDE" : a.statut };
  } else if (b.action === "SUSPENDRE") {
    if (a.statut !== "EN_COURS") return NextResponse.json({ error: "Seule une avance en cours peut être suspendue." }, { status: 400 });
    data = { statut: "SUSPENDU" };
  } else {
    if (a.statut !== "SUSPENDU") return NextResponse.json({ error: "Avance non suspendue." }, { status: 400 });
    data = { statut: "EN_COURS" };
  }
  const out = await prisma.avanceSalaire.update({ where: { id }, data });
  await AuditService.log({ action: "UPDATE", entity: "AVANCE_SALAIRE", entityId: id, oldValue: { statut: a.statut, echeancier: a.echeancier }, newValue: { action: b.action, ...data }, details: `Avance sur salaire : ${b.action.toLowerCase().replace("_", " ")}` });
  return NextResponse.json({ avance: out });
}
