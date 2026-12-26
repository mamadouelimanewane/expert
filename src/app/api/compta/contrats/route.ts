import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { ajustementProvisionPerte, COMPTES_CONTRAT, ecritureRegularisation, situationContrat, type Contrat, type Methode, type Suivi } from "@/lib/compta/contrats-long-terme";

export const maxDuration = 60;
const r2 = (n: number) => Math.round(n * 100) / 100;
const suivisDe = (j: unknown) => (j && typeof j === "object" ? (j as Record<string, Suivi>) : {});

async function comptes(clientId: string) {
  const { comptes: c } = await chargerParametres(clientId);
  return { ...COMPTES_CONTRAT, factureAEtablir: c.clientsFAE || COMPTES_CONTRAT.factureAEtablir, produitAvance: c.produitsAvance || COMPTES_CONTRAT.produitAvance };
}

/** Provision déjà comptabilisée pour un contrat (brouillons compris), lue dans le journal. */
async function provisionComptabilisee(clientId: string, id: string, compte: string) {
  const ecr = await prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { startsWith: `CLT-PROV:${id}:` } }, select: { id: true } });
  if (!ecr.length) return 0;
  const l = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecr.map((e) => e.id) }, compte }, select: { debit: true, credit: true } });
  return r2(l.reduce((s, x) => s + x.credit - x.debit, 0));
}

function calculer(c: { libelle: string; prixTotal: number; methode: string; compteProduit: string; suivis: unknown }, exercice: number) {
  const s = suivisDe(c.suivis);
  const ct: Contrat = { libelle: c.libelle, prixTotal: c.prixTotal, methode: c.methode as Methode, compteProduit: c.compteProduit };
  const n = s[String(exercice)];
  if (!n) return null;
  const precedent = s[String(exercice - 1)];
  const caAnterieur = precedent ? situationContrat(ct, precedent).caCumul : 0;
  return situationContrat(ct, n, { caReconnuCumul: caAnterieur });
}

// GET : contrats du dossier et situation à la clôture de l'exercice.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [contrats, cpt] = await Promise.all([prisma.contratLongTerme.findMany({ where: { clientId }, orderBy: { dateDebut: "desc" } }), comptes(clientId)]);
  const liste = await Promise.all(contrats.map(async (c) => {
    const situation = calculer(c, exercice);
    const provision = await provisionComptabilisee(clientId, c.id, cpt.provisionPerte);
    const fait = !!(await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: `CLT:${c.id}:${exercice}` }, select: { id: true } }));
    return { ...c, suivis: suivisDe(c.suivis), situation, provisionComptabilisee: provision, regularisationPassee: fait };
  }));
  const actifs = liste.filter((c) => c.situation);
  return NextResponse.json({ exercice, comptes: cpt, contrats: liste, totaux: { caExercice: r2(actifs.reduce((s, c) => s + c.situation!.caExercice, 0)), facturesAEtablir: r2(actifs.reduce((s, c) => s + Math.max(0, c.situation!.ecartFacturation), 0)), produitsAvance: r2(actifs.reduce((s, c) => s + Math.max(0, -c.situation!.ecartFacturation), 0)), provisions: r2(actifs.reduce((s, c) => s + c.situation!.perteTerminaison, 0)) } });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, libelle: z.string().trim().min(2).max(160), prixTotal: z.number().positive(), methode: z.enum(["COUTS", "TRAVAUX"]), compteProduit: z.string().regex(/^70\d{1,10}$/).default("705000"), dateDebut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dateFin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), tiersId: zId.optional() }),
  z.object({ action: z.literal("suivi"), clientId: zId, id: zId, exercice: z.number().int(), coutsTotauxEstimes: z.number().min(0), coutsEngagesCumul: z.number().min(0), avancementManuel: z.number().min(0).max(100).nullable().optional(), factureCumul: z.number().min(0), prixTotal: z.number().positive().optional() }),
  z.object({ action: z.literal("comptabiliser"), clientId: zId, id: zId, exercice: z.number().int() }),
  z.object({ action: z.literal("terminer"), clientId: zId, id: zId }),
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
    const x = await prisma.contratLongTerme.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, libelle: b.libelle, prixTotal: b.prixTotal, methode: b.methode, compteProduit: b.compteProduit, dateDebut: new Date(`${b.dateDebut}T00:00:00Z`), dateFin: b.dateFin ? new Date(`${b.dateFin}T00:00:00Z`) : null, tiersId: b.tiersId ?? null, creeParId: session.id } });
    return NextResponse.json(x, { status: 201 });
  }
  const c = await prisma.contratLongTerme.findFirst({ where: { id: b.id, clientId: b.clientId } });
  if (!c) return NextResponse.json({ error: "Contrat introuvable." }, { status: 404 });
  if (b.action === "suivi") {
    if (c.methode === "COUTS" && b.coutsTotauxEstimes <= 0) return NextResponse.json({ error: "Indiquez les coûts totaux estimés du contrat." }, { status: 400 });
    if (c.methode === "COUTS" && b.coutsEngagesCumul > b.coutsTotauxEstimes * 1.5) return NextResponse.json({ error: "Coûts engagés très supérieurs aux coûts estimés : révisez l'estimation des coûts totaux." }, { status: 400 });
    const suivis = { ...suivisDe(c.suivis), [String(b.exercice)]: { coutsTotauxEstimes: b.coutsTotauxEstimes, coutsEngagesCumul: b.coutsEngagesCumul, avancementManuel: b.avancementManuel ?? null, factureCumul: b.factureCumul } };
    await prisma.contratLongTerme.update({ where: { id: c.id }, data: { suivis, ...(b.prixTotal ? { prixTotal: b.prixTotal } : {}) } });
    return NextResponse.json({ ok: true });
  }
  if (b.action === "terminer") {
    await prisma.contratLongTerme.update({ where: { id: c.id }, data: { statut: "TERMINE" } });
    return NextResponse.json({ ok: true });
  }
  const situation = calculer(c, b.exercice);
  if (!situation) return NextResponse.json({ error: "Saisissez d'abord le suivi de l'exercice." }, { status: 400 });
  const cpt = await comptes(b.clientId);
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const ct: Contrat = { libelle: c.libelle, prixTotal: c.prixTotal, methode: c.methode as Methode, compteProduit: c.compteProduit };
  const resultats: string[] = [];
  const cleReg = `CLT:${c.id}:${b.exercice}`;
  if (!(await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cleReg }, select: { id: true } }))) {
    const lignes = ecritureRegularisation(ct, situation.ecartFacturation, cpt);
    if (lignes.length) {
      const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `CLT-${b.exercice}`, libelle: `Régularisation CA à l'avancement — ${c.libelle}`.slice(0, 200), sourceModule: cleReg, origine: "MODULE", aExtourner: true, lignes });
      if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
      resultats.push(situation.ecartFacturation > 0 ? "factures à établir" : "produits constatés d'avance");
    }
  }
  const cleProv = `CLT-PROV:${c.id}:${b.exercice}`;
  if (!(await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cleProv }, select: { id: true } }))) {
    const deja = await provisionComptabilisee(b.clientId, c.id, cpt.provisionPerte);
    const a = ajustementProvisionPerte(c.libelle, situation.perteTerminaison, deja, cpt);
    if (a.sens !== "AUCUN") {
      const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `CLT-${b.exercice}`, libelle: `${a.sens === "DOTATION" ? "Dotation" : "Reprise"} provision perte à terminaison — ${c.libelle}`.slice(0, 200), sourceModule: cleProv, origine: "MODULE", lignes: a.lignes });
      if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
      resultats.push(a.sens === "DOTATION" ? "dotation à la provision" : "reprise de provision");
    }
  }
  return NextResponse.json({ ok: true, ecritures: resultats });
}
