import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { estOperateur } from "@/lib/ia/compteur";
import { installerDemo } from "@/lib/demo/installer";
import { SLUG_DEMO } from "@/lib/demo/jeu-demo";

export const maxDuration = 300;

// Cabinet de démonstration (opérateurs de la plateforme) : état, installation, remise à zéro.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!estOperateur(session.email)) return NextResponse.json({ error: "Réservé aux opérateurs de la plateforme (variable PLATEFORME_ADMINS)." }, { status: 403 });
  const c = await prismaSystem.cabinet.findUnique({ where: { slug: SLUG_DEMO }, select: { id: true, nom: true, updatedAt: true } });
  if (!c) return NextResponse.json({ installe: false });
  const [clients, ecritures] = await Promise.all([prismaSystem.client.count({ where: { cabinetId: c.id } }), prismaSystem.tpeJournal.count({ where: { cabinetId: c.id } })]);
  return NextResponse.json({ installe: true, nom: c.nom, clients, ecritures });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!estOperateur(session.email)) return NextResponse.json({ error: "Réservé aux opérateurs de la plateforme (variable PLATEFORME_ADMINS)." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { email?: string; prenom?: string; nom?: string };
  if (!b.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return NextResponse.json({ error: "Adresse du compte de présentation requise." }, { status: 400 });
  try {
    const r = await installerDemo({ email: b.email, firstName: b.prenom || "Présentation", lastName: b.nom || "Démonstration" });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Installation impossible." }, { status: 400 });
  }
}
