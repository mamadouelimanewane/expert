import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { lignesRepartitionGIE, resultatJournal } from "@/lib/compta/gie";
import { repartitionQuotePart } from "@/lib/formes/groupements";
import { chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// GIE : membres (registre des formes juridiques), résultat de l'exercice au journal, répartition et écriture.
async function contexte(clientId: string, exercice: number) {
  const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
  const [lignes, membres, client] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { gte: "6", lt: "9" } }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 300000 }),
    prisma.membreEntite.findMany({ where: { clientId, dateSortie: null }, orderBy: { nom: "asc" } }),
    prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, optionIS: true, ninea: true, address: true } }),
  ]);
  return { resultat: resultatJournal(lignes.filter((l) => !an.has(l.ecritureId))), membres, client };
}

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const c = await contexte(clientId, exercice);
  const fait = await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `GIE_REPART:${exercice}` }, select: { statut: true, date: true } });
  return NextResponse.json({ resultat: c.resultat, membres: c.membres.map((m) => ({ id: m.id, nom: m.nom, quotePart: m.quotePart, ninea: m.ninea, qualite: m.qualite })), repartition: repartitionQuotePart(c.resultat, c.membres), optionIS: !!c.client?.optionIS, entite: { nom: c.client?.companyName ?? "", ninea: c.client?.ninea ?? null, adresse: c.client?.address ?? null }, ecriture: fait });
}

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, date } = p.data, cle = `GIE_REPART:${exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Répartition déjà passée pour cet exercice." }, { status: 409 });
  const c = await contexte(clientId, exercice);
  if (c.client?.optionIS) return NextResponse.json({ error: "Le GIE a opté pour l'impôt sur les sociétés : son résultat s'affecte comme celui d'une société (onglet Clôture)." }, { status: 400 });
  if (!c.membres.length) return NextResponse.json({ error: "Aucun membre enregistré : renseignez-les dans Formes juridiques." }, { status: 400 });
  const { comptes } = await chargerParametres(clientId);
  const tiers = await prisma.tiersComptable.findMany({ where: { clientId, compteCollectif: comptes.membresGIE }, select: { id: true, nom: true } });
  const avecTiers = [];
  let n = await prisma.tiersComptable.count({ where: { clientId } });
  for (const m of c.membres) {
    let t = tiers.find((x) => x.nom === m.nom);
    if (!t) { n++; t = await prisma.tiersComptable.create({ data: { clientId, cabinetId: session.cabinetId, type: "AUTRE", code: `MBR${String(n).padStart(4, "0")}`, nom: m.nom, compteCollectif: comptes.membresGIE, ninea: m.ninea ?? null } }); }
    avecTiers.push({ ...m, tiersId: t.id });
  }
  const r = lignesRepartitionGIE(c.resultat, avecTiers, comptes.membresGIE, exercice);
  if (r.erreur) return NextResponse.json({ error: r.erreur }, { status: 400 });
  const e = await creerEcriture({ clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date, piece: `REPART-${exercice}`, libelle: `Répartition du résultat ${exercice} entre les membres`, origine: "MODULE", sourceModule: cle, lignes: r.lignes });
  return e.erreurs ? NextResponse.json({ error: e.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: e.ecriture, detail: r.detail }, { status: 201 });
}
