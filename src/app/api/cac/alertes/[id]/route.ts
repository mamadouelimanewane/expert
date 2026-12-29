import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { ETAPES_ALERTE, type EtapeFaite, type RegimeAlerte } from "@/lib/cac/obligations-legales";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const corps = z.object({
  etape: z.object({ cle: z.string().max(40), faiteLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().max(4000).optional() }).optional(),
  annulerEtape: z.string().max(40).optional(),
  statut: z.enum(["EN_COURS", "INTERROMPUE", "CLOTUREE"]).optional(),
});

// PUT : enregistre une étape faite, l'annule, ou change le statut (expert ou administrateur).
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const proc = await prisma.procedureAlerte.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!proc) return NextResponse.json({ error: "Procédure introuvable." }, { status: 404 });
  let etapes = [...((proc.etapes as EtapeFaite[] | null) ?? [])];
  if (p.data.etape) {
    if (!ETAPES_ALERTE[proc.regime as RegimeAlerte].some((e) => e.cle === p.data.etape!.cle)) return NextResponse.json({ error: "Étape inconnue." }, { status: 400 });
    etapes = [...etapes.filter((e) => e.cle !== p.data.etape!.cle), p.data.etape];
  }
  if (p.data.annulerEtape) etapes = etapes.filter((e) => e.cle !== p.data.annulerEtape);
  await prisma.procedureAlerte.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { etapes, ...(p.data.statut ? { statut: p.data.statut, clotureeLe: p.data.statut === "EN_COURS" ? null : new Date() } : {}) } });
  return NextResponse.json({ ok: true });
}
