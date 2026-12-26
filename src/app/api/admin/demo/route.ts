import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { estOperateurSession } from "@/lib/ia/compteur";
import { installerDemoOffre } from "@/lib/demo/installer";
import { PROFILS_DEMO, type IdDemo } from "@/lib/demo/jeu-demo";

export const maxDuration = 300;

// Cabinets de démonstration Gratuit, Pro et Gold (opérateurs de la plateforme) : état, installation, remise à zéro.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!estOperateurSession(session)) return NextResponse.json({ error: "Réservé aux opérateurs de la plateforme (variable PLATEFORME_ADMINS)." }, { status: 403 });
  const demos = await Promise.all((Object.keys(PROFILS_DEMO) as IdDemo[]).map(async (id) => {
    const p = PROFILS_DEMO[id];
    const base = { id, offre: p.offre, type: p.type };
    const c = await prismaSystem.cabinet.findUnique({ where: { slug: p.slug }, select: { id: true, nom: true, updatedAt: true, plan: true } });
    if (!c) return { ...base, nom: p.nom, installe: false };
    const [clients, ecritures, utilisateurs, presentateur] = await Promise.all([
      prismaSystem.client.count({ where: { cabinetId: c.id } }),
      prismaSystem.ecritureComptable.count({ where: { cabinetId: c.id } }),
      prismaSystem.user.count({ where: { cabinetId: c.id } }),
      prismaSystem.user.findFirst({ where: { cabinetId: c.id, role: "ADMIN", NOT: { email: { endsWith: "@demo.cabinet360.sn" } } }, select: { email: true, isActive: true } }),
    ]);
    return { ...base, nom: c.nom, installe: true, clients, ecritures, utilisateurs, misAJour: c.updatedAt, presentateur };
  }));
  // Compatibilité avec l'ancien écran (un seul cabinet, Gold).
  const gold = demos.find((d) => d.id === "GOLD")!;
  return NextResponse.json({ demos, installe: gold.installe, nom: gold.nom, clients: "clients" in gold ? gold.clients : 0, ecritures: "ecritures" in gold ? gold.ecritures : 0 });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!estOperateurSession(session)) return NextResponse.json({ error: "Réservé aux opérateurs de la plateforme (variable PLATEFORME_ADMINS)." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { email?: string; prenom?: string; nom?: string; offre?: string; id?: string };
  const id = (b.id ?? b.offre ?? "GOLD").toUpperCase() as IdDemo;
  if (!(id in PROFILS_DEMO)) return NextResponse.json({ error: "Démonstration inconnue." }, { status: 400 });
  const profil = PROFILS_DEMO[id];
  if (!b.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return NextResponse.json({ error: "Adresse du compte de présentation requise." }, { status: 400 });
  try {
    const r = await installerDemoOffre(id, { email: b.email, firstName: b.prenom || "Présentation", lastName: b.nom || `Démo ${profil.offre === "GRATUIT" ? "Gratuit" : profil.offre === "PRO" ? "Pro" : "Gold"} ${profil.type === "CABINET" ? "cabinet" : "entreprise"}` });
    await prismaSystem.auditLog.create({ data: { userId: session.id, action: "DEMO_INSTALLATION", entity: "Cabinet", entityId: r.cabinetId, details: `Démonstration ${id} installée (${r.clients} clients, ${r.ecrituresJournal} écritures au journal)` } }).catch(() => undefined);
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Installation impossible." }, { status: 400 });
  }
}
