import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { affectationResultat, ecritureImpot, ecritureProvisionChange, etapesCloture } from "@/lib/compta/cloture";
import { isDeLExercice } from "@/lib/compta/fiscal-journal";
import { controlesRevision } from "@/lib/compta/revision";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { CYCLES } from "@/lib/compta/dossier-revision";

export const maxDuration = 60;

// Assistant de fin d'exercice : liste de contrôle, impôt, provision pour perte de change, affectation du résultat.
async function etat(clientId: string, exercice: number) {
  const [bornes, params, client] = await Promise.all([bornesExercice(clientId, exercice), chargerParametres(clientId), prisma.client.findFirst({ where: { id: clientId }, select: { country: true, sector: true, fiscalRegime: true } })]);
  const [lignes, ecritures, brouillons, verrous, releves, liens, immos, modules, paies, inventaire] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { id: true, ecritureId: true, compte: true, debit: true, credit: true, date: true, tiersId: true, lettrage: true, libelle: true, devise: true }, take: 300000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, origine: true }, take: 100000 }),
    prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON" } }),
    prisma.periodeVerrouillee.findMany({ where: { clientId }, select: { periode: true, cloture: true } }),
    prisma.ligneReleveBancaire.findMany({ where: { clientId, date: { gte: bornes.debut, lte: bornes.fin } }, select: { id: true }, take: 20000 }),
    prisma.rapprochementJournal.findMany({ where: { clientId }, select: { ligneReleveId: true }, take: 50000 }),
    prisma.fixedAsset.count({ where: { clientId, status: { not: "DISPOSED" } } }),
    prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { in: [`DOTATIONS:${exercice}`, `STOCKS:${exercice}`, `ECARTS:${exercice}`, `IMPOT:${exercice}`, `PROVCHANGE:${exercice}`, `AFFECTATION:${exercice}`] } }, select: { sourceModule: true, id: true } }),
    prisma.payrollPeriod.findMany({ where: { clientId, status: { in: ["VALIDATED", "PAID"] }, createdAt: { gte: bornes.debut, lte: new Date(bornes.fin.getTime() + 60 * 86_400_000) } }, select: { id: true } }),
    prisma.ecritureComptable.count({ where: { clientId, exercice, aExtourner: true } }),
  ]);
  const fait = new Set(modules.map((m) => m.sourceModule));
  const paieFaites = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { in: paies.map((p) => `PAIE:${p.id}`) } }, select: { sourceModule: true } })).map((e) => e.sourceModule));
  const anomalies = controlesRevision({ lignes, ecritures, brouillons: 0, moisClos: verrous.map((v) => v.periode), moisEcoules: [], maintenant: new Date(), tauxTVA: params.tauxTVA, seuils: params.seuils });
  const rapproches = new Set(liens.map((l) => l.ligneReleveId));
  const horsImpot = lignes.filter((l) => !l.compte.startsWith("89"));
  const is = client ? isDeLExercice(horsImpot, { pays: client.country, secteur: client.sector, regime: client.fiscalRegime }) : null;
  const ecartsLignes = fait.has(`ECARTS:${exercice}`) ? await prisma.ligneEcriture.findMany({ where: { ecritureId: modules.find((m) => m.sourceModule === `ECARTS:${exercice}`)!.id, compte: { startsWith: "478" } }, select: { debit: true } }) : [];
  const cyclesValides = await prisma.feuilleRevision.count({ where: { clientId, exercice, statut: "VALIDE" } });
  const etapes = etapesCloture({
    cyclesValides, cyclesTotal: CYCLES.length,
    brouillons, bloquants: anomalies.filter((a) => a.gravite === "BLOQUANT").length, alertes: anomalies.filter((a) => a.gravite === "ALERTE").length,
    relevesNonRapproches: releves.filter((r) => !rapproches.has(r.id)).length, immobilisations: immos, dotationsFaites: fait.has(`DOTATIONS:${exercice}`),
    comptesStock: lignes.some((l) => /^3[1-8]/.test(l.compte)), stocksFaits: fait.has(`STOCKS:${exercice}`), lignesDevise: lignes.some((l) => l.devise && /^4[0-7]/.test(l.compte)), ecartsFaits: fait.has(`ECARTS:${exercice}`),
    paieSansEcriture: paies.filter((p) => !paieFaites.has(`PAIE:${p.id}`)).length, inventaire, impotComptabilise: lignes.some((l) => l.compte.startsWith("89")),
    resultatAvantImpot: is?.resultatComptable ?? 0, moisOuverts: bornes.mois.filter((m) => !verrous.some((v) => v.periode === m)).length, cloture: verrous.some((v) => v.periode === bornes.mois[bornes.mois.length - 1] && v.cloture),
  });
  return { bornes, params, etapes, is, pertesLatentes: Math.round(ecartsLignes.reduce((s, l) => s + l.debit, 0) * 100) / 100, provisionFaite: fait.has(`PROVCHANGE:${exercice}`), impotFait: fait.has(`IMPOT:${exercice}`), affectationFaite: fait.has(`AFFECTATION:${exercice}`) };
}

/** Éléments de l'affectation du résultat de l'exercice N, lus dans les à-nouveaux de l'exercice suivant. */
async function elementsAffectation(clientId: string, exercice: number) {
  const { fin } = await bornesExercice(clientId, exercice);
  const ouverture = new Date(fin.getTime() + 86_400_000);
  const an = await prisma.ecritureComptable.findFirst({ where: { clientId, origine: "A_NOUVEAUX", date: ouverture, statut: "VALIDEE" }, select: { id: true } });
  if (!an) return null;
  const l = await prisma.ligneEcriture.findMany({ where: { ecritureId: an.id }, select: { compte: true, debit: true, credit: true } });
  const solde = (re: RegExp) => Math.round(l.filter((x) => re.test(x.compte)).reduce((s, x) => s + x.credit - x.debit, 0) * 100) / 100;
  return { ouverture, resultat: solde(/^13[19]/), capital: solde(/^10[1-4]/), reserveLegale: solde(/^111/), reportDebiteur: -solde(/^129/) };
}

export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [e, aff] = await Promise.all([etat(clientId, exercice), elementsAffectation(clientId, exercice - 1)]);
  const affPrecedente = aff ? { ...aff, faite: !!(await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `AFFECTATION:${exercice - 1}` }, select: { id: true } })), proposition: affectationResultat(aff, e.params.comptes) } : null;
  return NextResponse.json({ ...e, affectationPrecedente: affPrecedente });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("impot"), clientId: zId, exercice: z.number().int(), montant: z.number().min(0), minimumApplique: z.boolean() }),
  z.object({ action: z.literal("provisionChange"), clientId: zId, exercice: z.number().int() }),
  z.object({ action: z.literal("affectation"), clientId: zId, exercice: z.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dividendes: z.number().min(0).default(0), autresReserves: z.number().min(0).default(0), dotationLegale: z.number().min(0).nullable().optional() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { comptes } = await chargerParametres(b.clientId);
  const cle = `${b.action === "impot" ? "IMPOT" : b.action === "provisionChange" ? "PROVCHANGE" : "AFFECTATION"}:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Écriture déjà passée pour cet exercice." }, { status: 409 });
  const base = { clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", origine: "MODULE", sourceModule: cle };
  const repondre = (r: Awaited<ReturnType<typeof creerEcriture>>) => r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture }, { status: 201 });
  if (b.action === "impot") {
    const lignes = ecritureImpot(b.montant, b.minimumApplique, comptes);
    if (!lignes.length) return NextResponse.json({ error: "Montant d'impôt nul." }, { status: 400 });
    const { fin } = await bornesExercice(b.clientId, b.exercice);
    return repondre(await creerEcriture({ ...base, date: fin, piece: `IS-${b.exercice}`, libelle: `Impôt sur le résultat ${b.exercice}`, lignes }));
  }
  if (b.action === "provisionChange") {
    const ecarts = await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: `ECARTS:${b.exercice}` }, select: { id: true } });
    if (!ecarts) return NextResponse.json({ error: "Constatez d'abord les écarts de conversion." }, { status: 409 });
    const pertes = (await prisma.ligneEcriture.findMany({ where: { ecritureId: ecarts.id, compte: { startsWith: "478" } }, select: { debit: true } })).reduce((s, l) => s + l.debit, 0);
    const lignes = ecritureProvisionChange(pertes, comptes);
    if (!lignes.length) return NextResponse.json({ error: "Aucune perte latente à provisionner." }, { status: 400 });
    const { fin } = await bornesExercice(b.clientId, b.exercice);
    return repondre(await creerEcriture({ ...base, date: fin, piece: `PROV-CHANGE-${b.exercice}`, libelle: `Provision pour perte de change ${b.exercice}`, lignes, aExtourner: true }));
  }
  const el = await elementsAffectation(b.clientId, b.exercice);
  if (!el) return NextResponse.json({ error: "Exercice non clôturé : les à-nouveaux de l'exercice suivant n'existent pas encore." }, { status: 409 });
  if (new Date(`${b.date}T12:00:00Z`) < el.ouverture) return NextResponse.json({ error: "La décision d'affectation est datée dans l'exercice suivant." }, { status: 400 });
  const a = affectationResultat({ ...el, dividendes: b.dividendes, autresReserves: b.autresReserves, dotationLegaleImposee: b.dotationLegale ?? null }, comptes);
  if (a.erreur) return NextResponse.json({ error: a.erreur }, { status: 400 });
  return repondre(await creerEcriture({ ...base, date: b.date, piece: `AG-${b.exercice}`, libelle: `Affectation du résultat ${b.exercice}`, lignes: a.lignes }));
}
