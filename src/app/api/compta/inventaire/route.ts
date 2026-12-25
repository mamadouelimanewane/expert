import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { contrepasser } from "@/lib/compta/journal";
import { LIBELLES_INVENTAIRE, lignesInventaire, type TypeInventaire } from "@/lib/compta/inventaire";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Écritures d'inventaire de l'exercice (à extourner) et extourne à l'ouverture de l'exercice suivant.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, exercice, aExtourner: true }, orderBy: { date: "asc" } });
  const extournes = await prisma.ecritureComptable.findMany({ where: { clientId, extourneDe: { in: ecritures.map((e) => e.id) } }, select: { extourneDe: true, id: true, statut: true } });
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecritures.map((e) => e.id) } }, select: { ecritureId: true, debit: true } });
  return NextResponse.json({ ecritures: ecritures.map((e) => ({ ...e, montant: Math.round(lignes.filter((l) => l.ecritureId === e.id).reduce((s, l) => s + l.debit, 0) * 100) / 100, extournee: extournes.find((x) => x.extourneDe === e.id) ?? null })) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, exercice: z.number().int(), type: z.enum(["CCA", "PCA", "FNP", "FAE", "CAP"]), compteGestion: z.string().regex(/^[67]\d{2,11}$/), montant: z.number().positive(), libelle: z.string().trim().min(1).max(200), tiersId: zId.optional() }),
  z.object({ action: z.literal("extourner"), clientId: zId, exercice: z.number().int() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  if (b.action === "creer") {
    const { comptes } = await chargerParametres(b.clientId);
    const r = lignesInventaire(b.type as TypeInventaire, b.compteGestion, b.montant, b.libelle, comptes);
    if (r.erreur) return NextResponse.json({ error: r.erreur }, { status: 400 });
    const res = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, journal: "OD", date: fin, piece: `INV-${b.type}`, libelle: `${LIBELLES_INVENTAIRE[b.type as TypeInventaire]} : ${b.libelle}`.slice(0, 200), lignes: r.lignes, userId: session.id, origine: "INVENTAIRE", aExtourner: true });
    return res.erreurs ? NextResponse.json({ error: res.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: res.ecriture }, { status: 201 });
  }
  // Extourne : contrepassation datée du premier jour de l'exercice suivant, des écritures d'inventaire validées
  // et des écarts de conversion de clôture, une seule fois chacune.
  const ouverture = new Date(fin.getTime() + 86_400_000);
  const aExtourner = await prisma.ecritureComptable.findMany({ where: { clientId: b.clientId, exercice: b.exercice, statut: "VALIDEE", OR: [{ aExtourner: true }, { sourceModule: `ECARTS:${b.exercice}` }] } });
  const deja = new Set((await prisma.ecritureComptable.findMany({ where: { clientId: b.clientId, extourneDe: { in: aExtourner.map((e) => e.id) } }, select: { extourneDe: true } })).map((e) => e.extourneDe));
  const nonValidees = await prisma.ecritureComptable.count({ where: { clientId: b.clientId, exercice: b.exercice, aExtourner: true, statut: "BROUILLON" } });
  let creees = 0; const erreurs: string[] = [];
  for (const e of aExtourner.filter((x) => !deja.has(x.id))) {
    const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: e.id } });
    const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, journal: e.journal, date: ouverture, piece: e.piece, libelle: `Extourne : ${e.libelle}`.slice(0, 200), lignes: contrepasser(lignes), userId: session.id, origine: "EXTOURNE", extourneDe: e.id });
    if (r.erreurs) erreurs.push(`${e.libelle} : ${r.erreurs[0]}`); else creees++;
  }
  return NextResponse.json({ creees, dejaExtournees: deja.size, nonValidees, erreurs: erreurs.slice(0, 20) });
}
