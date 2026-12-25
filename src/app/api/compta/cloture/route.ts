import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refuserSiNonHabilite } from "@/lib/compta/droits";
import { zId } from "@/lib/compta/ids";
import { aNouveaux, resultatExercice } from "@/lib/compta/journal";
import { bornesExercice, creerEcriture } from "@/lib/compta/serveur";

// Clôture d'un exercice : contrôles, verrou définitif des douze mois, écriture d'à-nouveaux au 1er janvier suivant.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int().min(2000).max(2100) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice } = p.data;
  const refus = await refuserSiNonHabilite(clientId, session, "cloture");
  if (refus) return refus;
  const brouillons = await prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON" } });
  if (brouillons) return NextResponse.json({ error: `${brouillons} écriture(s) en brouillon : validez-les ou supprimez-les avant de clôturer.` }, { status: 409 });
  const bornes = await bornesExercice(clientId, exercice);
  if (await prisma.periodeVerrouillee.findFirst({ where: { clientId, periode: bornes.mois[bornes.mois.length - 1], cloture: true } })) return NextResponse.json({ error: "Exercice déjà clôturé." }, { status: 409 });
  // Exercice suivant : s'il n'est pas défini alors que celui-ci est décalé, on le crée sur 12 mois.
  const ouverture = new Date(bornes.fin.getTime() + 86_400_000);
  const defini = await prisma.exerciceComptable.findFirst({ where: { clientId, code: exercice } });
  if (defini && !(await prisma.exerciceComptable.findFirst({ where: { clientId, debut: { lte: ouverture }, fin: { gte: ouverture } } }))) {
    const finSuivant = new Date(Date.UTC(ouverture.getUTCFullYear() + 1, ouverture.getUTCMonth(), 0));
    await prisma.exerciceComptable.create({ data: { cabinetId: session.cabinetId, clientId, code: finSuivant.getUTCFullYear(), debut: ouverture, fin: finSuivant } }).catch(() => {});
  }
  if (await prisma.ecritureComptable.findFirst({ where: { clientId, origine: "A_NOUVEAUX", date: ouverture }, select: { id: true } })) return NextResponse.json({ error: "Des à-nouveaux existent déjà sur l'exercice suivant." }, { status: 409 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true }, take: 200000 });
  if (!lignes.length) return NextResponse.json({ error: "Aucune écriture validée sur l'exercice." }, { status: 400 });
  const an = aNouveaux(lignes);
  let ecritureAN = null;
  if (an.length >= 2) {
    const r = await creerEcriture({ clientId, cabinetId: session.cabinetId, journal: "AN", date: ouverture, piece: `CLOTURE-${exercice}`, libelle: `À-nouveaux de l'exercice ${exercice}`, lignes: an, valider: true, userId: session.id, origine: "A_NOUVEAUX" });
    if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
    ecritureAN = r.ecriture;
  }
  for (const periode of bornes.mois) {
    const v = await prisma.periodeVerrouillee.findFirst({ where: { clientId, periode } });
    if (v) await prisma.periodeVerrouillee.update({ where: { id: v.id }, data: { cloture: true } });
    else await prisma.periodeVerrouillee.create({ data: { clientId, periode, cloture: true, cabinetId: session.cabinetId, parId: session.id } });
  }
  return NextResponse.json({ ok: true, resultat: resultatExercice(lignes), lignesANouveaux: an.length, ecritureAN });
}
