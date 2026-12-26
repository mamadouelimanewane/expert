import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { isDeLExercice } from "@/lib/compta/fiscal-journal";
import { acomptesVerses, ajustementProvision, COMPTE_PROVISION, ECHEANCES_ACOMPTES_DEFAUT, situationImpot, syntheseEngagements, type Echeance, type Engagement, type NatureProvision, type TypeCharge } from "@/lib/compta/cloture-avancee";

export const maxDuration = 60;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Montant déjà comptabilisé pour une provision, lu dans le journal (brouillons compris) : la source de vérité reste les écritures. */
async function comptabilise(clientId: string, id: string, compte: string) {
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { startsWith: `PROVRISQUE:${id}:` } }, select: { id: true } });
  if (!ecritures.length) return 0;
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecritures.map((e) => e.id) }, compte }, select: { debit: true, credit: true } });
  return r2(lignes.reduce((s, l) => s + l.credit - l.debit, 0));
}

function echeancesDossier(fiscalite: unknown, pays: string | null | undefined): Echeance[] {
  const f = (fiscalite && typeof fiscalite === "object" ? fiscalite : {}) as { echeancesAcomptes?: Echeance[] };
  if (Array.isArray(f.echeancesAcomptes) && f.echeancesAcomptes.length) return f.echeancesAcomptes;
  return ECHEANCES_ACOMPTES_DEFAUT[(pays ?? "").toUpperCase()] ?? ECHEANCES_ACOMPTES_DEFAUT.AUTRE;
}

// GET : registre des provisions pour risques, engagements hors bilan, situation de l'impôt (acomptes, solde, échéancier).
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [client, bornes, provisions, engagements, lignes, lignesN1, params, ecrImpot] = await Promise.all([
    prisma.client.findFirst({ where: { id: clientId }, select: { country: true, sector: true, fiscalRegime: true } }),
    bornesExercice(clientId, exercice),
    prisma.provisionRisque.findMany({ where: { clientId }, orderBy: { dateOrigine: "desc" } }),
    prisma.engagementHorsBilan.findMany({ where: { clientId }, orderBy: { dateDebut: "desc" } }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true, ecritureId: true }, take: 400000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice: exercice - 1, validee: true, compte: { startsWith: "89" } }, select: { debit: true, credit: true } }),
    prisma.parametresCompta.findFirst({ where: { clientId }, select: { fiscalite: true } }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, OR: [{ origine: "A_NOUVEAUX" }, { sourceModule: `IMPOT:${exercice}` }] }, select: { id: true, origine: true } }),
  ]);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const an = new Set(ecrImpot.filter((e) => e.origine === "A_NOUVEAUX").map((e) => e.id)), impotCloture = new Set(ecrImpot.filter((e) => e.origine !== "A_NOUVEAUX").map((e) => e.id));
  const is = isDeLExercice(lignes.filter((l) => !l.compte.startsWith("89")), { pays: client.country, secteur: client.sector, regime: client.fiscalRegime });
  const { comptes } = await chargerParametres(clientId);
  const acomptes = acomptesVerses(lignes.map((l) => ({ ...l, an: an.has(l.ecritureId), impotCloture: impotCloture.has(l.ecritureId) })), comptes.etatImpotBenefices.slice(0, 3));
  const impotDu = is.simulation?.isDu ?? 0;
  const impotN1 = r2(lignesN1.reduce((s, l) => s + l.debit - l.credit, 0));
  const echeances = echeancesDossier(params?.fiscalite, client.country);
  const impot = { ...situationImpot({ impotDu, acomptes, impotReference: impotDu, fin: bornes.fin, echeances }), minimumApplique: !!is.simulation?.minimumApplique, resultatFiscal: is.baseImposable, avertissement: is.avertissement, impotExercicePrecedent: impotN1, echeances, echeancesParDefaut: !(params?.fiscalite && (params.fiscalite as { echeancesAcomptes?: unknown[] }).echeancesAcomptes?.length) };
  const liste = await Promise.all(provisions.map(async (p) => {
    const estimations = (p.estimations && typeof p.estimations === "object" ? p.estimations : {}) as Record<string, number>;
    const deja = await comptabilise(clientId, p.id, p.compte);
    const estimation = estimations[String(exercice)] ?? null;
    const fait = !!(await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `PROVRISQUE:${p.id}:${exercice}` }, select: { id: true } }));
    return { ...p, estimations, comptabilise: deja, estimationExercice: estimation, ajustement: estimation === null ? null : r2(estimation - deja), ajustementPasse: fait };
  }));
  return NextResponse.json({ exercice, fin: bornes.fin, provisions: liste, engagements, syntheseEngagements: syntheseEngagements(engagements as Engagement[], bornes.fin), impot, comptesProvision: COMPTE_PROVISION });
}

const echeanceZ = z.object({ moisApresCloture: z.number().int().min(0).max(24), jour: z.number().int().min(1).max(31), fraction: z.number().min(0).max(1) });
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creerProvision"), clientId: zId, libelle: z.string().trim().min(2).max(160), nature: z.enum(["LITIGE", "GARANTIE", "PERTE_CHANGE", "IMPOT", "RESTRUCTURATION", "AMENDE", "AUTRE"]), typeCharge: z.enum(["EXPLOITATION", "FINANCIERE", "HAO"]).default("EXPLOITATION"), compte: z.string().regex(/^19\d{1,10}$|^499\d{0,9}$/).optional(), justification: z.string().max(4000).optional(), dateOrigine: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("estimer"), clientId: zId, id: zId, exercice: z.number().int(), estimation: z.number().min(0), justification: z.string().max(4000).optional() }),
  z.object({ action: z.literal("comptabiliser"), clientId: zId, id: zId, exercice: z.number().int() }),
  z.object({ action: z.literal("solder"), clientId: zId, id: zId }),
  z.object({ action: z.literal("creerEngagement"), clientId: zId, sens: z.enum(["DONNE", "RECU"]), nature: z.enum(["CAUTION", "AVAL", "HYPOTHEQUE", "NANTISSEMENT", "GAGE", "CREDIT_BAIL", "EFFETS_ESCOMPTES", "AUTRE"]), beneficiaire: z.string().trim().min(2).max(160), montant: z.number().positive(), dateDebut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), echeance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), description: z.string().max(2000).optional() }),
  z.object({ action: z.literal("basculerEngagement"), clientId: zId, id: zId, actif: z.boolean() }),
  z.object({ action: z.literal("echeances"), clientId: zId, echeances: z.array(echeanceZ).max(6) }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });

  if (b.action === "creerProvision") {
    const x = await prisma.provisionRisque.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, libelle: b.libelle, nature: b.nature, typeCharge: b.typeCharge, compte: b.compte ?? COMPTE_PROVISION[b.nature as NatureProvision], justification: b.justification ?? null, dateOrigine: new Date(`${b.dateOrigine}T00:00:00Z`), creeParId: session.id } });
    return NextResponse.json(x, { status: 201 });
  }
  if (b.action === "estimer") {
    const x = await prisma.provisionRisque.findFirst({ where: { id: b.id, clientId: b.clientId } });
    if (!x) return NextResponse.json({ error: "Provision introuvable." }, { status: 404 });
    const est = { ...((x.estimations as Record<string, number>) ?? {}), [String(b.exercice)]: r2(b.estimation) };
    await prisma.provisionRisque.update({ where: { id: x.id }, data: { estimations: est, ...(b.justification ? { justification: b.justification } : {}) } });
    return NextResponse.json({ ok: true });
  }
  if (b.action === "comptabiliser") {
    const x = await prisma.provisionRisque.findFirst({ where: { id: b.id, clientId: b.clientId } });
    if (!x) return NextResponse.json({ error: "Provision introuvable." }, { status: 404 });
    const cle = `PROVRISQUE:${x.id}:${b.exercice}`;
    if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "L'ajustement de cet exercice est déjà passé (voir le journal)." }, { status: 409 });
    const estimation = ((x.estimations as Record<string, number>) ?? {})[String(b.exercice)];
    if (estimation === undefined) return NextResponse.json({ error: "Saisissez d'abord l'estimation à la clôture." }, { status: 400 });
    const deja = await comptabilise(b.clientId, x.id, x.compte);
    const a = ajustementProvision({ libelle: x.libelle, compte: x.compte, typeCharge: x.typeCharge as TypeCharge, estimation, dejaComptabilise: deja });
    if (a.sens === "AUCUN") return NextResponse.json({ error: "La provision comptabilisée correspond déjà à l'estimation." }, { status: 400 });
    const { fin } = await bornesExercice(b.clientId, b.exercice);
    const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `PROV-${b.exercice}`, libelle: `${a.sens === "DOTATION" ? "Dotation" : "Reprise"} provision ${x.libelle}`.slice(0, 200), sourceModule: cle, origine: "MODULE", lignes: a.lignes });
    if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
    return NextResponse.json({ ecriture: r.ecriture, sens: a.sens, montant: a.montant }, { status: 201 });
  }
  if (b.action === "solder") {
    const r = await prisma.provisionRisque.updateMany({ where: { id: b.id, clientId: b.clientId }, data: { statut: "SOLDEE" } });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Provision introuvable." }, { status: 404 });
  }
  if (b.action === "creerEngagement") {
    const x = await prisma.engagementHorsBilan.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, sens: b.sens, nature: b.nature, beneficiaire: b.beneficiaire, montant: b.montant, dateDebut: new Date(`${b.dateDebut}T00:00:00Z`), echeance: b.echeance ? new Date(`${b.echeance}T00:00:00Z`) : null, description: b.description ?? null, creeParId: session.id } });
    return NextResponse.json(x, { status: 201 });
  }
  if (b.action === "basculerEngagement") {
    const r = await prisma.engagementHorsBilan.updateMany({ where: { id: b.id, clientId: b.clientId }, data: { actif: b.actif } });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Engagement introuvable." }, { status: 404 });
  }
  // Échéancier des acomptes propre au dossier (enregistré dans les paramètres fiscaux).
  const existant = await prisma.parametresCompta.findFirst({ where: { clientId: b.clientId } });
  const fiscalite = { ...((existant?.fiscalite as object) ?? {}), echeancesAcomptes: b.echeances };
  if (existant) await prisma.parametresCompta.update({ where: { id: existant.id }, data: { fiscalite } });
  else await prisma.parametresCompta.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, fiscalite } });
  return NextResponse.json({ ok: true });
}
