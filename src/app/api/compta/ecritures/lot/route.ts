import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { validerEcriture } from "@/lib/compta/serveur";

export const maxDuration = 300;

// Validation en lot des brouillons d'un dossier (après une reprise ou une revue), dans l'ordre des dates.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int(), origine: z.string().optional(), periode: z.string().regex(/^\d{4}-\d{2}$/).optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, origine, periode } = p.data;
  const brouillons = await prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "BROUILLON", ...(origine ? { origine } : {}), ...(periode ? { periode } : {}) }, orderBy: [{ date: "asc" }, { createdAt: "asc" }], select: { id: true }, take: 3000 });
  let validees = 0; const erreurs: string[] = []; const debut = Date.now();
  for (const b of brouillons) {
    if (Date.now() - debut > 270_000) { erreurs.push("Temps écoulé : relancez la validation pour terminer."); break; }
    const r = await validerEcriture(b.id, session.id);
    if ("erreur" in r) { if (erreurs.length < 20) erreurs.push(r.erreur ?? "Erreur."); } else validees++;
  }
  return NextResponse.json({ validees, restantes: brouillons.length - validees, erreurs });
}
