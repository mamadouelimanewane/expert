import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { coutHoraire } from "@/lib/rh/couts";
import { chargerParametres, dossierInterne, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

// GET : coût horaire réel de chaque collaborateur (12 derniers bulletins du dossier interne) face au taux de coût utilisé.
export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  if (!estDirection(session, p)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const [users, dossier] = await Promise.all([personnelDuCabinet(session.cabinetId), dossierInterne(session.cabinetId, false)]);
  const employes = dossier ? await prisma.employee.findMany({ where: { cabinetId: session.cabinetId, clientId: dossier.id, userId: { not: null } }, select: { id: true, userId: true } }) : [];
  const lignes = await Promise.all(users.map(async (u) => {
    const e = employes.find((x) => x.userId === u.id);
    const bulletins = e ? await prisma.payslip.findMany({ where: { cabinetId: session.cabinetId, employeeId: e.id }, orderBy: { createdAt: "desc" }, take: 12, select: { grossSalary: true, employerSocials: true } }) : [];
    const c = coutHoraire(bulletins, p.heuresAnnuellesDisponibles);
    return { userId: u.id, nom: u.name || u.email, tauxActuel: u.costRate ?? null, calcule: c, tauxVente: p.tauxVente[u.id] ?? null };
  }));
  return NextResponse.json({ heuresAnnuelles: p.heuresAnnuellesDisponibles, lignes });
}

const corps = z.object({ maj: z.array(z.object({ userId: z.string().regex(/^[0-9a-f]{24}$/), coutHoraire: z.number().min(0).max(1e7) })).min(1).max(500) });

// POST : applique les taux de coût confirmés par la direction (rentabilité des missions).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  let n = 0;
  for (const m of r.data.maj) n += (await prisma.user.updateMany({ where: { id: m.userId, cabinetId: session.cabinetId }, data: { costRate: Math.round(m.coutHoraire) } })).count;
  await AuditService.log({ action: "UPDATE", entity: "USER", entityId: session.cabinetId ?? undefined, newValue: r.data.maj, details: `Taux de coût horaire mis à jour (${n})` });
  return NextResponse.json({ misAJour: n });
}
