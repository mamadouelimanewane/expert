import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { lignesCutOff } from "@/lib/compta/cut-off";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Charges et produits constatés d'avance : périodes couvertes renseignées sur les lignes, calcul et écriture d'inventaire extournée.
async function elements(clientId: string, exercice: number) {
  const periodes = await prisma.periodeCouverte.findMany({ where: { clientId } });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, id: { in: periodes.map((p) => p.ligneId) } }, select: { id: true, compte: true, libelle: true, debit: true, credit: true, validee: true } });
  return lignes.map((l) => { const p = periodes.find((x) => x.ligneId === l.id)!; return { ligneId: l.id, compte: l.compte, libelle: l.libelle, montant: l.compte.startsWith("6") ? l.debit - l.credit : l.credit - l.debit, debut: p.debut, fin: p.fin, validee: l.validee, periodeId: p.id }; });
}

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice")), recherche = (u.searchParams.get("q") ?? "").trim();
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { fin } = await bornesExercice(clientId, exercice);
  const { comptes } = await chargerParametres(clientId);
  const els = await elements(clientId, exercice);
  const calcul = lignesCutOff(els, fin, comptes);
  const candidates = recherche.length >= 2 ? await prisma.ligneEcriture.findMany({ where: { clientId, exercice, OR: [{ compte: { startsWith: "6" } }, { compte: { startsWith: "7" } }], libelle: { contains: recherche, mode: "insensitive" } }, select: { id: true, date: true, compte: true, libelle: true, debit: true, credit: true }, take: 50, orderBy: { date: "desc" } }) : [];
  const deja = await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `CUTOFF:${exercice}` }, select: { id: true, statut: true } });
  return NextResponse.json({ cloture: fin, elements: els.map((e) => ({ ...e, part: calcul.detail.find((d) => d.ligneId === e.ligneId)?.part ?? 0 })), total: calcul.lignes.reduce((s, l) => s + l.debit, 0), candidates, ecriture: deja });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("periode"), clientId: zId, ligneId: zId, debut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("retirer"), clientId: zId, ligneId: zId }),
  z.object({ action: z.literal("comptabiliser"), clientId: zId, exercice: z.number().int() }),
]);
export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "periode") {
    if (b.fin < b.debut) return NextResponse.json({ error: "La fin de période précède son début." }, { status: 400 });
    if (!(await prisma.ligneEcriture.findFirst({ where: { id: b.ligneId, clientId: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Ligne introuvable." }, { status: 404 });
    const data = { debut: new Date(`${b.debut}T00:00:00Z`), fin: new Date(`${b.fin}T00:00:00Z`) };
    const ex = await prisma.periodeCouverte.findFirst({ where: { ligneId: b.ligneId, clientId: b.clientId } });
    if (ex) await prisma.periodeCouverte.update({ where: { id: ex.id }, data });
    else await prisma.periodeCouverte.create({ data: { ...data, ligneId: b.ligneId, clientId: b.clientId, cabinetId: session.cabinetId } });
    return NextResponse.json({ ok: true });
  }
  if (b.action === "retirer") { await prisma.periodeCouverte.deleteMany({ where: { ligneId: b.ligneId, clientId: b.clientId } }); return NextResponse.json({ ok: true }); }
  const cle = `CUTOFF:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Écriture de charges et produits constatés d'avance déjà passée : supprimez le brouillon pour la refaire." }, { status: 409 });
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const { comptes } = await chargerParametres(b.clientId);
  const c = lignesCutOff((await elements(b.clientId, b.exercice)).filter((e) => e.validee), fin, comptes);
  if (!c.lignes.length) return NextResponse.json({ error: "Aucune part à reporter sur l'exercice suivant (seules les lignes validées comptent)." }, { status: 400 });
  const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `CCA-PCA-${b.exercice}`, libelle: `Charges et produits constatés d'avance ${b.exercice}`, origine: "MODULE", sourceModule: cle, aExtourner: true, lignes: c.lignes });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture, elements: c.detail.length }, { status: 201 });
}
