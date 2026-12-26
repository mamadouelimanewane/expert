import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { auteurEcriture, droitsDossier, motifRefus } from "@/lib/compta/droits";
import { zId } from "@/lib/compta/ids";
import { validerEcriture } from "@/lib/compta/serveur";

export const maxDuration = 300;

// Validation en lot des brouillons d'un dossier (après une reprise ou une revue), dans l'ordre des dates.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int(), origine: z.string().optional(), periode: z.string().regex(/^\d{4}-\d{2}$/).optional(), mode: z.enum(["valider", "soumettre"]).default("valider") }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, origine, periode, mode } = p.data;
  const brouillons = await prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "BROUILLON", ...(origine ? { origine } : {}), ...(periode ? { periode } : {}) }, orderBy: [{ date: "asc" }, { createdAt: "asc" }], select: { id: true, soumiseLe: true }, take: 3000 });
  const droits = await droitsDossier(clientId);
  if (mode === "soumettre") {
    const refusSaisie = motifRefus(droits, session, "saisie");
    if (refusSaisie) return NextResponse.json({ error: refusSaisie }, { status: 403 });
    const ids = brouillons.filter((b) => !b.soumiseLe).map((b) => b.id);
    if (ids.length) await prisma.ecritureComptable.updateMany({ where: { id: { in: ids } }, data: { soumiseLe: new Date(), soumiseParId: session.id, motifRenvoi: null, renvoyeeLe: null } });
    return NextResponse.json({ soumises: ids.length });
  }
  const refusGlobal = motifRefus(droits, session, "validation");
  if (refusGlobal) return NextResponse.json({ error: refusGlobal }, { status: 403 });
  let validees = 0; const erreurs: string[] = []; const debut = Date.now();
  // Validation à deux niveaux : l'expert valide les brouillons soumis (et les siens).
  const aValider = droits.validationDeuxNiveaux ? brouillons.filter((b) => b.soumiseLe) : brouillons;
  for (const b of aValider) {
    if (droits.separationTaches && session.role !== "ADMIN" && (await auteurEcriture(b.id)) === session.id) { if (erreurs.length < 20) erreurs.push("Séparation des tâches : vos propres écritures sont laissées à un autre valideur."); continue; }
    if (Date.now() - debut > 270_000) { erreurs.push("Temps écoulé : relancez la validation pour terminer."); break; }
    const r = await validerEcriture(b.id, session.id);
    if ("erreur" in r) { if (erreurs.length < 20) erreurs.push(r.erreur ?? "Erreur."); } else validees++;
  }
  return NextResponse.json({ validees, restantes: brouillons.length - validees, nonSoumises: brouillons.length - aValider.length, erreurs });
}
