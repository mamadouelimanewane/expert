import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { evaluationControleInterne } from "@/lib/compta/controle-interne-serveur";
import { agregatsBilan, alertesJuridiques, benford, cadrages, equilibre, impactAjustement, syntheseAjustements, testsEcritures, type Ajustement, type LigneAjustement } from "@/lib/compta/synthese-revision";

export const maxDuration = 60;

/** Taux normal de TVA retenu pour le cadrage, quand le pays du dossier est connu (à confirmer par le praticien). */
const TAUX_TVA_PAYS: Record<string, number> = { SN: 18, CI: 18, BJ: 18, BF: 18, ML: 18, NE: 19, TG: 18 };

const resultatDe = (l: { compte: string; debit: number; credit: number }[]) => Math.round(l.filter((x) => /^[678]/.test(x.compte)).reduce((s, x) => s + x.credit - x.debit, 0) * 100) / 100;

// GET : alertes juridiques et continuité, cadrages, tests sur les écritures, ajustements et conclusion.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [client, bornes, params, ecritures, lignes, lignesN1, lignesN2, ajustements] = await Promise.all([
    prisma.client.findFirst({ where: { id: clientId }, select: { country: true, formeJuridique: true } }),
    bornesExercice(clientId, exercice),
    chargerParametres(clientId),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, select: { id: true, date: true, createdAt: true, journal: true, piece: true, libelle: true, origine: true, sourceModule: true, contrepasseeDe: true }, take: 100000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 400000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice: exercice - 1, validee: true }, select: { compte: true, debit: true, credit: true }, take: 400000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice: exercice - 2, validee: true, compte: { gte: "6", lt: "9" } }, select: { compte: true, debit: true, credit: true }, take: 400000 }),
    prisma.ajustementRevision.findMany({ where: { clientId, exercice }, orderBy: { createdAt: "asc" } }),
  ]);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const seuils = { seuilSignification: params.seuils.seuilSignification ?? 0, seuilInsignifiant: params.seuils.seuilInsignifiant ?? 0 };
  const an = new Set(ecritures.filter((e) => e.origine === "A_NOUVEAUX").map((e) => e.id));
  const lignesAn = lignes.map((l) => ({ ...l, an: an.has(l.ecritureId) }));
  const agregats = agregatsBilan(lignes);
  const resultatsAnterieurs = [lignesN1.length ? resultatDe(lignesN1) : null, lignesN2.length ? resultatDe(lignesN2) : null].filter((x): x is number => x !== null);
  const pays = (client.country ?? "").toUpperCase();
  const tests = testsEcritures(ecritures, lignes, { fin: bornes.fin, pays, seuil: seuils.seuilInsignifiant });
  const infos = new Map(ecritures.map((e) => [e.id, { date: e.date, journal: e.journal, piece: e.piece, libelle: e.libelle }]));
  const enrichir = <T extends { id: string }>(x: T) => ({ ...x, ...infos.get(x.id) });
  const montantsLignes = lignes.filter((l) => !an.has(l.ecritureId)).map((l) => Math.abs(l.debit || l.credit));
  const ci = await evaluationControleInterne(clientId, exercice);
  return NextResponse.json({
    exercice,
    fin: bornes.fin,
    controleInterne: ci.evaluations.map((e) => ({ code: e.code, libelle: e.libelle, niveau: e.niveau, faiblesses: e.faiblesses.length, repondues: e.repondues, total: e.total })),
    seuils,
    formeJuridique: client.formeJuridique,
    agregats,
    resultatsAnterieurs,
    alertes: alertesJuridiques({ ...agregats, forme: client.formeJuridique, resultatsAnterieurs }),
    cadrages: cadrages(lignesAn, lignesN1, { tauxTVA: TAUX_TVA_PAYS[pays] ?? null, seuil: seuils.seuilSignification }),
    tests: { ...tests, tests: tests.tests.map((t) => ({ ...t, nombre: t.ecritures.length, montant: Math.round(t.ecritures.reduce((s, e) => s + e.montant, 0)), ecritures: t.ecritures.slice(0, 15).map(enrichir) })), priorites: tests.priorites.map(enrichir) },
    benford: benford(montantsLignes),
    synthese: syntheseAjustements(ajustements.map((a) => ({ id: a.id, libelle: a.libelle, nature: a.nature as Ajustement["nature"], statut: a.statut as Ajustement["statut"], lignes: (a.lignes as LigneAjustement[]) ?? [] })), seuils),
    ajustements: ajustements.map((a) => ({ ...a, impact: impactAjustement((a.lignes as LigneAjustement[]) ?? []) })),
  });
}

const ligneZ = z.object({ compte: z.string().regex(/^\d{2,12}$/, "Compte invalide."), libelle: z.string().max(200).optional(), debit: z.number().min(0).default(0), credit: z.number().min(0).default(0) });
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, exercice: z.number().int(), libelle: z.string().trim().min(3).max(200), nature: z.enum(["FACTUELLE", "JUGEMENT", "EXTRAPOLEE"]), cycle: z.string().max(60).optional(), lignes: z.array(ligneZ).min(2).max(20) }),
  z.object({ action: z.literal("accepter"), clientId: zId, id: zId }),
  z.object({ action: z.literal("refuser"), clientId: zId, id: zId, motif: z.string().trim().min(3).max(1000) }),
  z.object({ action: z.literal("rouvrir"), clientId: zId, id: zId }),
  z.object({ action: z.literal("supprimer"), clientId: zId, id: zId }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });

  if (b.action === "creer") {
    const lignes = b.lignes.filter((l) => l.debit || l.credit);
    if (lignes.some((l) => l.debit && l.credit)) return NextResponse.json({ error: "Une ligne porte soit un débit, soit un crédit." }, { status: 400 });
    if (!equilibre(lignes).equilibre) return NextResponse.json({ error: "L'ajustement doit être équilibré (total des débits = total des crédits)." }, { status: 400 });
    const x = await prisma.ajustementRevision.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, exercice: b.exercice, libelle: b.libelle, nature: b.nature, cycle: b.cycle ?? null, lignes, creeParId: session.id } });
    return NextResponse.json(x, { status: 201 });
  }
  const x = await prisma.ajustementRevision.findFirst({ where: { id: b.id, clientId: b.clientId } });
  if (!x) return NextResponse.json({ error: "Ajustement introuvable." }, { status: 404 });
  // La décision (accepter, refuser) revient à l'expert ; un collaborateur propose.
  if ((b.action === "accepter" || b.action === "refuser" || b.action === "rouvrir") && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Seul un expert ou un administrateur décide du sort d'un ajustement." }, { status: 403 });

  if (b.action === "accepter") {
    if (x.statut === "ACCEPTE") return NextResponse.json({ error: "Ajustement déjà accepté." }, { status: 409 });
    const cle = `AJUST:${x.id}`;
    const existante = await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } });
    let ecritureId = existante?.id ?? null;
    if (!ecritureId) {
      const { fin } = await bornesExercice(b.clientId, x.exercice);
      const lignes = ((x.lignes as LigneAjustement[]) ?? []).map((l) => ({ compte: l.compte, libelle: l.libelle || x.libelle, debit: l.debit || 0, credit: l.credit || 0 }));
      const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `AJ-${x.exercice}`, libelle: `Ajustement de révision : ${x.libelle}`.slice(0, 200), sourceModule: cle, origine: "MODULE", lignes });
      if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
      ecritureId = r.ecriture.id;
    }
    await prisma.ajustementRevision.update({ where: { id: x.id }, data: { statut: "ACCEPTE", motif: null, ecritureId } });
    return NextResponse.json({ ok: true, ecritureId });
  }
  if (b.action === "refuser") {
    if (x.statut === "ACCEPTE") return NextResponse.json({ error: "Ajustement déjà comptabilisé : contrepassez l'écriture dans le journal avant de le refuser." }, { status: 409 });
    await prisma.ajustementRevision.update({ where: { id: x.id }, data: { statut: "REFUSE", motif: b.motif } });
    return NextResponse.json({ ok: true });
  }
  if (b.action === "rouvrir") {
    if (x.statut === "ACCEPTE") return NextResponse.json({ error: "Ajustement déjà comptabilisé : il ne peut plus être rouvert." }, { status: 409 });
    await prisma.ajustementRevision.update({ where: { id: x.id }, data: { statut: "PROPOSE", motif: null } });
    return NextResponse.json({ ok: true });
  }
  if (x.statut === "ACCEPTE") return NextResponse.json({ error: "Un ajustement comptabilisé ne se supprime pas." }, { status: 409 });
  await prisma.ajustementRevision.delete({ where: { id: x.id } });
  return NextResponse.json({ ok: true });
}
