import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { MOYENS_SMT, RUBRIQUES_SMT, etatSMT, lignesSMT } from "@/lib/compta/smt";
import { bornesExercice, creerEcriture } from "@/lib/compta/serveur";
import { refuserSiNonHabilite } from "@/lib/compta/droits";

// Système minimal de trésorerie : recettes et dépenses par rubrique, état de l'exercice, créances et dettes de fin d'exercice.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { debut, fin } = await bornesExercice(clientId, exercice);
  const [lignes, ouverture, param, mouvements] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 50000 }),
    prisma.ligneEcriture.aggregate({ where: { clientId, validee: true, compte: { startsWith: "5" }, date: { lt: debut } }, _sum: { debit: true, credit: true } }),
    prisma.parametresCompta.findFirst({ where: { clientId }, select: { systeme: true } }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, sourceModule: { startsWith: "SMT:" } }, orderBy: { date: "desc" }, take: 50, select: { id: true, date: true, libelle: true, statut: true, sourceModule: true } }),
  ]);
  const tiers = async (pref: string, avant: Date) => { const a = await prisma.ligneEcriture.aggregate({ where: { clientId, validee: true, compte: { startsWith: pref }, date: { lte: avant } }, _sum: { debit: true, credit: true } }); return (a._sum.debit ?? 0) - (a._sum.credit ?? 0); };
  const veille = new Date(debut.getTime() - 86_400_000);
  const [cD, cF, dD, dF] = await Promise.all([tiers("41", veille), tiers("41", fin), tiers("40", veille), tiers("40", fin)]);
  const etat = etatSMT(lignes, (ouverture._sum.debit ?? 0) - (ouverture._sum.credit ?? 0), { debut: cD, fin: cF }, { debut: -dD, fin: -dF });
  return NextResponse.json({ systeme: param?.systeme ?? "NORMAL", rubriques: RUBRIQUES_SMT, moyens: MOYENS_SMT, etat, mouvements });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mouvement"), clientId: zId, rubrique: z.string(), moyen: z.enum(["CAISSE", "BANQUE", "MOBILE"]), montant: z.number().positive(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), libelle: z.string().trim().min(1).max(160), piece: z.string().trim().max(40).optional(), valider: z.boolean().default(false) }),
  z.object({ action: z.literal("systeme"), clientId: zId, systeme: z.enum(["NORMAL", "SMT"]) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "systeme") {
    if (!["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Le choix du système comptable revient à un expert." }, { status: 403 });
    const ex = await prisma.parametresCompta.findFirst({ where: { clientId: b.clientId } });
    if (ex) await prisma.parametresCompta.update({ where: { id: ex.id }, data: { systeme: b.systeme } });
    else await prisma.parametresCompta.create({ data: { clientId: b.clientId, cabinetId: session.cabinetId, systeme: b.systeme } });
    return NextResponse.json({ systeme: b.systeme });
  }
  const rub = RUBRIQUES_SMT.find((r) => r.code === b.rubrique);
  if (!rub) return NextResponse.json({ error: "Rubrique inconnue." }, { status: 400 });
  const refus = await refuserSiNonHabilite(b.clientId, session, b.valider ? "validation" : "saisie");
  if (refus) return refus;
  if (b.valider && session.role === "ASSISTANT") return NextResponse.json({ error: "La validation revient à un collaborateur, un expert ou un administrateur." }, { status: 403 });
  const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: MOYENS_SMT[b.moyen].journal, date: b.date, piece: b.piece || null, libelle: b.libelle, origine: "SAISIE", lignes: lignesSMT(rub, b.moyen, b.montant, b.libelle), valider: b.valider, sourceModule: `SMT:${rub.code}:${Date.now()}` });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture }, { status: 201 });
}
