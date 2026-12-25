import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { capitalRestantDu, interetsCourus, lignesEcheance, tableauRemboursement } from "@/lib/compta/emprunts";
import { comptesImmobilisation } from "@/lib/compta/generateurs";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";

// Emprunts et contrats de location-acquisition : tableaux, écritures d'échéance, intérêts courus à la clôture.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const emprunts = await prisma.empruntComptable.findMany({ where: { clientId }, orderBy: { createdAt: "desc" } });
  const faites = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { startsWith: "EMP:" } }, select: { sourceModule: true } })).map((e) => e.sourceModule));
  const maintenant = new Date();
  return NextResponse.json({ emprunts: emprunts.map((e) => {
    const t = tableauRemboursement(e);
    return { ...e, tableau: t, capitalRestant: capitalRestantDu(t, maintenant, e.capital), echeancesPassees: t.filter((x) => x.date <= maintenant).length, echeancesGenerees: t.filter((x) => faites.has(`EMP:${e.id}:${x.numero}`)).length, montantEcheance: t[0]?.total ?? 0 };
  }) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, type: z.enum(["EMPRUNT", "LOCATION_ACQUISITION"]), libelle: z.string().trim().min(1).max(120), preteur: z.string().trim().max(80).optional(), capital: z.number().positive(), tauxAnnuel: z.number().min(0).max(50), nombreEcheances: z.number().int().min(1).max(600), periodicite: z.union([z.literal(12), z.literal(4), z.literal(2), z.literal(1)]), premiereEcheance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), assurance: z.number().min(0).default(0), compteTresorerie: z.string().regex(/^5\d{2,10}$/).default("521100"), dateOrigine: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), bien: z.object({ categorie: z.string().trim().min(1).max(60), dureeAns: z.number().int().min(1).max(50) }).optional() }),
  z.object({ action: z.literal("echeances"), clientId: zId, id: zId }),
  z.object({ action: z.literal("interetsCourus"), clientId: zId, id: zId, exercice: z.number().int() }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { comptes } = await chargerParametres(b.clientId);
  const base = { clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE" };
  if (b.action === "creer") {
    if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    const location = b.type === "LOCATION_ACQUISITION";
    if (location && !b.bien) return NextResponse.json({ error: "Indiquez la catégorie et la durée d'utilité du bien loué." }, { status: 400 });
    const e = await prisma.empruntComptable.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, type: b.type, libelle: b.libelle, preteur: b.preteur ?? null, capital: b.capital, tauxAnnuel: b.tauxAnnuel, nombreEcheances: b.nombreEcheances, periodicite: b.periodicite, premiereEcheance: new Date(`${b.premiereEcheance}T00:00:00Z`), assurance: b.assurance, compteTresorerie: b.compteTresorerie, compteDette: location ? comptes.dettesLocationAcquisition : comptes.emprunts, compteInterets: location ? comptes.interetsLocationAcquisition : comptes.interetsEmprunts } });
    const date = new Date(`${b.dateOrigine}T00:00:00Z`);
    let lignes;
    if (location) {
      const n = await prisma.fixedAsset.count({ where: { clientId: b.clientId } });
      const immo = await prisma.fixedAsset.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, code: `IMM-${String(n + 1).padStart(4, "0")}`, label: `${b.libelle} (location-acquisition)`, category: b.bien!.categorie, purchaseDate: date, serviceDate: date, value: b.capital, usefulLifeYears: b.bien!.dureeAns, depreciationMethod: "LINEAIRE", status: "FOUND" } });
      await prisma.empruntComptable.update({ where: { id: e.id }, data: { fixedAssetId: immo.id } });
      lignes = [{ compte: comptesImmobilisation(b.bien!.categorie).immo, libelle: `Bien en location-acquisition : ${b.libelle}`, debit: b.capital, credit: 0 }, { compte: e.compteDette, libelle: `Dette de location-acquisition : ${b.libelle}`, debit: 0, credit: b.capital }];
    } else lignes = [{ compte: b.compteTresorerie, libelle: `Déblocage ${b.libelle}`, debit: b.capital, credit: 0 }, { compte: e.compteDette, libelle: `Emprunt ${b.libelle}`, debit: 0, credit: b.capital }];
    const r = await creerEcriture({ ...base, journal: location ? "OD" : "BQ", date, piece: location ? `CONTRAT-${e.id.slice(-6)}` : `PRET-${e.id.slice(-6)}`, libelle: `${location ? "Entrée en location-acquisition" : "Déblocage de l'emprunt"} ${b.libelle}`.slice(0, 200), lignes, sourceModule: `EMP:${e.id}:0` });
    return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" "), emprunt: e }, { status: 400 }) : NextResponse.json({ emprunt: e }, { status: 201 });
  }
  const e = await prisma.empruntComptable.findFirst({ where: { id: b.id, clientId: b.clientId } });
  if (!e) return NextResponse.json({ error: "Emprunt introuvable." }, { status: 404 });
  const tableau = tableauRemboursement(e);
  if (b.action === "echeances") {
    const faites = new Set((await prisma.ecritureComptable.findMany({ where: { clientId: b.clientId, sourceModule: { startsWith: `EMP:${e.id}:` } }, select: { sourceModule: true } })).map((x) => x.sourceModule));
    let creees = 0; const erreurs: string[] = [];
    for (const ech of tableau.filter((x) => x.date <= new Date() && !faites.has(`EMP:${e.id}:${x.numero}`))) {
      const r = await creerEcriture({ ...base, journal: e.compteTresorerie.startsWith("57") ? "CA" : "BQ", date: ech.date, piece: `ECH-${ech.numero}`, libelle: `${e.libelle} — échéance ${ech.numero}/${e.nombreEcheances}`.slice(0, 200), lignes: lignesEcheance(e, ech, comptes.assurancesEmprunts), sourceModule: `EMP:${e.id}:${ech.numero}` });
      if (r.erreurs) { erreurs.push(`Échéance ${ech.numero} : ${r.erreurs[0]}`); break; } else creees++;
    }
    return NextResponse.json({ creees, erreurs });
  }
  const cle = `ICNE:${e.id}:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Intérêts courus déjà constatés pour cet exercice." }, { status: 409 });
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const ic = interetsCourus(tableau, fin, e.periodicite);
  if (!ic) return NextResponse.json({ error: "Aucun intérêt couru à la clôture." }, { status: 400 });
  const r = await creerEcriture({ ...base, journal: "OD", date: fin, piece: `ICNE-${b.exercice}`, libelle: `Intérêts courus ${e.libelle}`.slice(0, 200), lignes: [{ compte: e.compteInterets, libelle: "Intérêts courus non échus", debit: ic, credit: 0 }, { compte: comptes.interetsCourus, libelle: "Intérêts courus non échus", debit: 0, credit: ic }], sourceModule: cle, aExtourner: true });
  return r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture, montant: ic }, { status: 201 });
}
