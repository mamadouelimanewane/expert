import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refuserSiNonHabilite } from "@/lib/compta/droits";
import { zId } from "@/lib/compta/ids";

// Verrouillage d'une période (mois) : plus aucune saisie ni validation n'y est possible.
// Un verrou posé par la clôture de l'exercice est définitif.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, periode: z.string().regex(/^\d{4}-\d{2}$/), verrouiller: z.boolean() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, periode, verrouiller } = p.data;
  const refus = await refuserSiNonHabilite(clientId, session, "cloture");
  if (refus) return refus;
  const v = await prisma.periodeVerrouillee.findFirst({ where: { clientId, periode } });
  if (verrouiller) {
    const brouillons = await prisma.ecritureComptable.count({ where: { clientId, periode, statut: "BROUILLON" } });
    if (brouillons) return NextResponse.json({ error: `${brouillons} écriture(s) en brouillon sur ${periode} : validez-les ou supprimez-les avant de verrouiller.` }, { status: 409 });
    if (!v) await prisma.periodeVerrouillee.create({ data: { clientId, periode, cabinetId: session.cabinetId, parId: session.id } });
    return NextResponse.json({ ok: true });
  }
  if (!v) return NextResponse.json({ ok: true });
  if (v.cloture) return NextResponse.json({ error: "Période close avec l'exercice : le verrou est définitif." }, { status: 409 });
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Seul un administrateur rouvre une période." }, { status: 403 });
  await prisma.periodeVerrouillee.delete({ where: { id: v.id } });
  return NextResponse.json({ ok: true });
}
