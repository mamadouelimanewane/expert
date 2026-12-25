import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { controlerLettrage, prochainLettrage } from "@/lib/compta/journal";
import { lettrageAutomatique } from "@/lib/compta/tiers";
import { ecartDeReglement } from "@/lib/compta/devises";
import { chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Lettrage des lignes d'un compte (tiers) dont le solde est nul ; délettrage par code.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const corps = await req.json().catch(() => ({}));
  if (corps?.auto === true) return lettrerAutomatiquement(corps);
  const p = z.object({ clientId: zId, ligneIds: z.array(zId).min(2).max(500), mode: z.enum(["total", "partiel", "ecartChange"]).default("total"), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).safeParse(corps);
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId: p.data.clientId, id: { in: p.data.ligneIds } } });
  if (lignes.length !== p.data.ligneIds.length) return NextResponse.json({ error: "Lignes introuvables." }, { status: 404 });
  if (p.data.mode !== "total") {
    if (lignes.some((l) => !l.validee || l.lettrage) || new Set(lignes.map((l) => l.compte)).size > 1) return NextResponse.json({ error: "Lignes validées, non lettrées et d'un même compte requises." }, { status: 400 });
    const existants = (await prisma.ligneEcriture.findMany({ where: { clientId: p.data.clientId, compte: lignes[0].compte, lettragePartiel: { not: null } }, select: { lettragePartiel: true }, distinct: ["lettragePartiel"] })).map((x) => x.lettragePartiel!.toUpperCase());
    const code = prochainLettrage(existants).toLowerCase();
    if (p.data.mode === "ecartChange") {
      const ecart = ecartDeReglement(lignes);
      if ("erreur" in ecart) return NextResponse.json({ error: ecart.erreur }, { status: 400 });
      const { comptes } = await chargerParametres(p.data.clientId);
      const perte = ecart.montant > 0; // solde débiteur résiduel sur un compte client = perte ; voir ecartDeReglement
      const t = lignes[0];
      const r = await creerEcriture({ clientId: p.data.clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE", journal: "OD", date: new Date(`${p.data.date ?? new Date().toISOString().slice(0, 10)}T00:00:00Z`), piece: `ECART-${code}`, libelle: `Écart de change au règlement (${t.devise})`, sourceModule: `ECART_REG:${t.compte}:${code}`, lignes: [
        { compte: perte ? comptes.pertesChange : t.compte, tiersId: perte ? null : t.tiersId, libelle: "Écart de change au règlement", debit: Math.abs(ecart.montant), credit: 0 },
        { compte: perte ? t.compte : comptes.gainsChange, tiersId: perte ? t.tiersId : null, libelle: "Écart de change au règlement", debit: 0, credit: Math.abs(ecart.montant) },
      ] });
      if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
      await prisma.ligneEcriture.updateMany({ where: { id: { in: p.data.ligneIds } }, data: { lettragePartiel: code } });
      return NextResponse.json({ code, ecart: ecart.montant, ecriture: r.ecriture, message: `Écart de ${Math.abs(ecart.montant)} (${perte ? "perte" : "gain"} de change) passé en brouillon : validez-le puis lettrez les lignes avec la ligne d'écart.` });
    }
    await prisma.ligneEcriture.updateMany({ where: { id: { in: p.data.ligneIds } }, data: { lettragePartiel: code } });
    return NextResponse.json({ code, partiel: true });
  }
  const err = controlerLettrage(lignes);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const codes = (await prisma.ligneEcriture.findMany({ where: { clientId: p.data.clientId, compte: lignes[0].compte, lettrage: { not: null } }, select: { lettrage: true }, distinct: ["lettrage"] })).map((x) => x.lettrage!);
  const code = prochainLettrage(codes);
  await prisma.ligneEcriture.updateMany({ where: { id: { in: p.data.ligneIds } }, data: { lettrage: code, lettreeLe: new Date() } });
  return NextResponse.json({ code });
}

export async function DELETE(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), compte = u.searchParams.get("compte"), code = u.searchParams.get("code");
  if (!clientId || !OBJECT_ID.test(clientId) || !compte || !code) return NextResponse.json({ error: "clientId, compte et code requis." }, { status: 400 });
  const r = await prisma.ligneEcriture.updateMany({ where: { clientId, compte, lettrage: code }, data: { lettrage: null, lettreeLe: null } });
  return NextResponse.json({ delettrees: r.count });
}

// Lettrage automatique d'un compte, d'une racine (ex. 411) ou d'un tiers.
async function lettrerAutomatiquement(corps: unknown) {
  const p = z.object({ clientId: zId, compte: z.string().regex(/^\d{2,12}$/).optional(), tiersId: zId.optional() }).safeParse(corps);
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, compte, tiersId } = p.data;
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, lettrage: null, ...(tiersId ? { tiersId } : {}), ...(compte ? { compte: { startsWith: compte } } : { compte: { startsWith: "4" } }) }, select: { id: true, compte: true, tiersId: true, debit: true, credit: true, date: true, ecritureId: true, validee: true, lettrage: true }, take: 50000 });
  const pieces = new Map((await prisma.ecritureComptable.findMany({ where: { id: { in: [...new Set(lignes.map((l) => l.ecritureId))] } }, select: { id: true, piece: true } })).map((e) => [e.id, e.piece]));
  const groupes = lettrageAutomatique(lignes.map((l) => ({ ...l, piece: pieces.get(l.ecritureId) ?? null })));
  const codesParCompte = new Map<string, string[]>();
  let lettrees = 0;
  for (const g of groupes) {
    const c = lignes.find((l) => l.id === g[0])!.compte;
    if (!codesParCompte.has(c)) codesParCompte.set(c, (await prisma.ligneEcriture.findMany({ where: { clientId, compte: c, lettrage: { not: null } }, select: { lettrage: true }, distinct: ["lettrage"] })).map((x) => x.lettrage!));
    const code = prochainLettrage(codesParCompte.get(c)!);
    codesParCompte.get(c)!.push(code);
    await prisma.ligneEcriture.updateMany({ where: { id: { in: g } }, data: { lettrage: code, lettreeLe: new Date() } });
    lettrees += g.length;
  }
  return NextResponse.json({ groupes: groupes.length, lignes: lettrees });
}
