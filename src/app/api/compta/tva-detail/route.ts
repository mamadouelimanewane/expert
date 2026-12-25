import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { calculDepuisNotes, lignesAutoliquidation, rapprochementDeclare, ventilationParTaux } from "@/lib/compta/tva-detail";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// TVA approfondie : par mois de l'exercice, CA et TVA du journal rapprochés du projet de déclaration ; détail d'un mois par taux ; autoliquidation.
const bornesMois = (p: string) => ({ gte: new Date(`${p}-01T00:00:00Z`), lt: new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5, 7)), 1)) });

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice")), periode = u.searchParams.get("periode");
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { mois } = await bornesExercice(clientId, exercice);
  const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
  const lignes = (await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, OR: [{ compte: { startsWith: "70" } }, { compte: { startsWith: "443" } }] }, select: { ecritureId: true, compte: true, debit: true, credit: true, date: true }, take: 300000 })).filter((l) => !an.has(l.ecritureId));
  const declarations = await prisma.taxDeclaration.findMany({ where: { clientId, type: "TVA", period: { in: mois } }, select: { period: true, status: true, calculationNotes: true, amount: true } });
  const parMois = mois.map((m) => {
    const ls = lignes.filter((l) => l.date.toISOString().slice(0, 7) === m);
    const caHT = Math.round(ls.filter((l) => /^70[1-7]/.test(l.compte)).reduce((s, l) => s + l.credit - l.debit, 0));
    const collectee = Math.round(ls.filter((l) => /^443/.test(l.compte) && !/^4435/.test(l.compte)).reduce((s, l) => s + l.credit - l.debit, 0));
    const d = declarations.find((x) => x.period === m);
    return { periode: m, caHT, collectee, tauxApparent: caHT ? Math.round((collectee / caHT) * 1000) / 10 : null, declaration: d ? { statut: d.status, montant: d.amount } : null, ...rapprochementDeclare(d ? calculDepuisNotes(d.calculationNotes) : null, { caHT, collectee }) };
  });
  let detail = null;
  if (periode && /^\d{4}-\d{2}$/.test(periode)) {
    const lm = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, date: bornesMois(periode) }, select: { ecritureId: true, compte: true, debit: true, credit: true, tiersId: true }, take: 100000 });
    const nonRes = new Set((await prisma.tiersComptable.findMany({ where: { clientId, nonResident: true }, select: { id: true } })).map((t) => t.id));
    const params = await chargerParametres(clientId);
    const auto = lignesAutoliquidation(lm, nonRes, params.tauxTVA, params.comptes, periode);
    const fait = await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `AUTOLIQ:${periode}` }, select: { id: true } });
    detail = { periode, ventilation: ventilationParTaux(lm.filter((l) => !an.has(l.ecritureId))), autoliquidation: { base: auto.base, tva: auto.tva, factures: auto.factures, faite: !!fait }, nonResidents: nonRes.size };
  }
  return NextResponse.json({ mois: parMois, detail });
}

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, periode: z.string().regex(/^\d{4}-\d{2}$/) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, periode } = p.data, cle = `AUTOLIQ:${periode}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Autoliquidation déjà passée pour ce mois." }, { status: 409 });
  const lm = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, date: bornesMois(periode) }, select: { ecritureId: true, compte: true, debit: true, credit: true, tiersId: true }, take: 100000 });
  const nonRes = new Set((await prisma.tiersComptable.findMany({ where: { clientId, nonResident: true }, select: { id: true } })).map((t) => t.id));
  const params = await chargerParametres(clientId);
  const a = lignesAutoliquidation(lm, nonRes, params.tauxTVA, params.comptes, periode);
  if (!a.lignes.length) return NextResponse.json({ error: "Aucune prestation de fournisseur non résident sans TVA sur ce mois." }, { status: 400 });
  const fin = new Date(Date.UTC(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 0));
  const r = await creerEcriture({ clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `AUTOLIQ-${periode}`, libelle: `TVA autoliquidée ${periode}`, origine: "MODULE", sourceModule: cle, lignes: a.lignes });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture, tva: a.tva }, { status: 201 });
}
