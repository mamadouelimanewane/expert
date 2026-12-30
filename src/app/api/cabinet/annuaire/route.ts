import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { refusDemonstration, requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { profilSchema } from "@/lib/annuaire";

// GET ?specialite=&pays= : fiches publiées des autres cabinets + la fiche du cabinet courant.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const specialite = u.searchParams.get("specialite");
  const pays = u.searchParams.get("pays");
  const [fiches, mienne, cabinet] = await Promise.all([
    prismaSystem.profilAnnuaire.findMany({
      where: { publie: true, cabinetId: { not: session.cabinetId! }, ...(specialite ? { specialites: { has: specialite } } : {}), ...(pays && /^[A-Z]{2}$/.test(pays) ? { pays: { has: pays } } : {}) },
      select: { id: true, nomAffiche: true, presentation: true, specialites: true, pays: true, villes: true, recherche: true, contactEmail: true, majLe: true },
      orderBy: { majLe: "desc" }, take: 300,
    }),
    prismaSystem.profilAnnuaire.findUnique({ where: { cabinetId: session.cabinetId! } }),
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { nom: true, raisonSociale: true, pays: true } }),
  ]);
  return NextResponse.json({ fiches, mienne, suggestion: { nomAffiche: cabinet?.raisonSociale || cabinet?.nom || "", pays: cabinet?.pays ? [cabinet.pays.toUpperCase().slice(0, 2)] : [] } });
}

// PUT : crée ou met à jour la fiche du cabinet (administrateur). publie=false la retire de l'annuaire.
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  const demo = refusDemonstration(session);
  if (demo) return demo;
  const p = profilSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`).join(" ; ") }, { status: 400 });
  const cabinetId = session.cabinetId!;
  const fiche = await prismaSystem.profilAnnuaire.upsert({ where: { cabinetId }, create: { cabinetId, ...p.data }, update: p.data });
  await AuditService.log({ action: "UPDATE", entity: "CABINET", entityId: cabinetId, details: `Fiche de l'annuaire des confrères ${p.data.publie ? "publiée" : "non publiée"}` }).catch(() => undefined);
  return NextResponse.json({ fiche });
}
