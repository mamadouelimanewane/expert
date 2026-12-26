import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { ecritureDotations, ecritureHonoraires, ecriturePaie, ecritureVariationStocks } from "@/lib/compta/generateurs";
import { bornesExercice, chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { COLLECTIF_PAR_TYPE, prochainCodeTiers } from "@/lib/compta/tiers";
import { ecartsDeConversion } from "@/lib/compta/devises";
import { genererSalaires } from "@/lib/compta/paie-compta-serveur";

export const maxDuration = 120;

// Écritures produites depuis les modules du dossier. Chaque écriture porte une clé (sourceModule)
// qui empêche de la générer deux fois ; elle part en brouillon pour revue.
async function deja(clientId: string, cles: string[]) {
  return new Set((await prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { in: cles } }, select: { sourceModule: true } })).map((e) => e.sourceModule));
}

export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [immos, periodes, stocks] = await Promise.all([
    prisma.fixedAsset.findMany({ where: { clientId }, take: 5000 }),
    prisma.payrollPeriod.findMany({ where: { clientId, status: { in: ["VALIDATED", "PAID"] } }, select: { id: true, periodName: true, status: true, paidAt: true, payslips: { select: { grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true } } }, orderBy: { createdAt: "desc" }, take: 36 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { gte: "31", lt: "39" } }, select: { compte: true, debit: true, credit: true } }),
  ]);
  const parametres = await chargerParametres(clientId);
  const dot = ecritureDotations(immos, exercice, parametres.comptes);
  const enDevise = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, lettrage: null, devise: { not: null } }, select: { devise: true, montantDevise: true, debit: true, credit: true, compte: true } });
  const devises = [...new Set(enDevise.filter((l) => /^4[0-7]/.test(l.compte)).map((l) => l.devise!))].map((dv) => ({ devise: dv, lignes: enDevise.filter((l) => l.devise === dv && /^4[0-7]/.test(l.compte)).length }));
  const fait = await deja(clientId, [`DOTATIONS:${exercice}`, `STOCKS:${exercice}`, `ECARTS:${exercice}`, ...periodes.flatMap((p) => [`PAIE:${p.id}`, `PAIE_PAIEMENT:${p.id}`])]);
  const stockInitial: Record<string, number> = {};
  for (const l of stocks) stockInitial[l.compte] = Math.round(((stockInitial[l.compte] ?? 0) + l.debit - l.credit) * 100) / 100;
  return NextResponse.json({
    dotations: { ...dot, faite: fait.has(`DOTATIONS:${exercice}`), immobilisations: immos.length },
    paie: periodes.map((p) => { const e = ecriturePaie(p.payslips, p.periodName, parametres.comptes); return { id: p.id, periode: p.periodName, statut: p.status, payee: !!p.paidAt, bulletins: p.payslips.length, totaux: e.totaux, avertissement: e.avertissement, faite: fait.has(`PAIE:${p.id}`), paiementFait: fait.has(`PAIE_PAIEMENT:${p.id}`) }; }),
    stocks: { initial: stockInitial, faite: fait.has(`STOCKS:${exercice}`) },
    devises: { liste: devises, faite: fait.has(`ECARTS:${exercice}`) },
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("dotations"), clientId: zId, exercice: z.number().int() }),
  z.object({ action: z.literal("paie"), clientId: zId, periodId: zId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  z.object({ action: z.literal("paiementPaie"), clientId: zId, periodId: zId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), compteTresorerie: z.string().regex(/^5\d{2,10}$/) }),
  z.object({ action: z.literal("stocks"), clientId: zId, exercice: z.number().int(), final: z.record(z.string().regex(/^3[1-8]\d{0,8}$/), z.number().min(0)) }),
  z.object({ action: z.literal("ecarts"), clientId: zId, exercice: z.number().int(), cours: z.record(z.string().regex(/^[A-Z]{3}$/), z.number().positive()) }),
  z.object({ action: z.literal("honoraires"), clientId: zId, du: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), au: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const { comptes } = await chargerParametres(b.clientId);
  const base = { clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE" };
  const repondre = (r: Awaited<ReturnType<typeof creerEcriture>>, extra: object = {}) => r.erreurs ? NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ ecriture: r.ecriture, ...extra }, { status: 201 });

  if (b.action === "dotations") {
    if ((await deja(b.clientId, [`DOTATIONS:${b.exercice}`])).size) return NextResponse.json({ error: "Dotations de l'exercice déjà générées." }, { status: 409 });
    const d = ecritureDotations(await prisma.fixedAsset.findMany({ where: { clientId: b.clientId }, take: 5000 }), b.exercice, comptes);
    if (!d.lignes.length) return NextResponse.json({ error: "Aucune dotation à passer (durées d'utilité à renseigner ?)." }, { status: 400 });
    const { fin } = await bornesExercice(b.clientId, b.exercice);
    return repondre(await creerEcriture({ ...base, journal: "OD", date: fin, piece: `DOT-${b.exercice}`, libelle: `Dotations aux amortissements ${b.exercice}`, lignes: d.lignes, sourceModule: `DOTATIONS:${b.exercice}` }), { anomalies: d.anomalies });
  }
  if (b.action === "paie" || b.action === "paiementPaie") {
    const per = await prisma.payrollPeriod.findFirst({ where: { id: b.periodId, clientId: b.clientId }, select: { id: true, periodName: true, status: true, payslips: { select: { grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true } } } });
    if (!per || !["VALIDATED", "PAID"].includes(per.status)) return NextResponse.json({ error: "Période de paie validée introuvable." }, { status: 404 });
    const cle = `${b.action === "paie" ? "PAIE" : "PAIE_PAIEMENT"}:${per.id}`;
    if ((await deja(b.clientId, [cle])).size) return NextResponse.json({ error: "Écriture déjà générée pour cette période." }, { status: 409 });
    // Écriture de salaires : même moteur que « Paie → comptabilité » (détail par organisme, retenues, réglages du dossier).
    if (b.action === "paie") { const g = await genererSalaires(session, b.clientId, per.id, b.date); return "erreur" in g && g.erreur ? NextResponse.json({ error: g.erreur }, { status: g.statut ?? 400 }) : NextResponse.json({ ecriture: (g as { ecriture?: unknown }).ecriture, avertissement: ((g as { avertissements?: string[] }).avertissements ?? []).join(" ") || null }, { status: 201 }); }
    if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: { startsWith: `PAIE_REGL:${per.id}:` } }, select: { id: true } })) return NextResponse.json({ error: "Des règlements de salaires de cette période sont déjà comptabilisés bulletin par bulletin (Paie → comptabilité)." }, { status: 409 });
    const e = ecriturePaie(per.payslips, per.periodName, comptes);
    const net = e.totaux.netCalcule;
    return repondre(await creerEcriture({ ...base, journal: b.compteTresorerie.startsWith("57") ? "CA" : "BQ", date: b.date, piece: `PAIE-${per.periodName}`.slice(0, 60), libelle: `Paiement des salaires ${per.periodName}`, lignes: [{ compte: comptes.personnel, libelle: "Salaires nets", debit: net, credit: 0 }, { compte: b.compteTresorerie, libelle: "Salaires nets", debit: 0, credit: net }], sourceModule: cle }));
  }
  if (b.action === "stocks") {
    if ((await deja(b.clientId, [`STOCKS:${b.exercice}`])).size) return NextResponse.json({ error: "Variation des stocks déjà générée pour cet exercice." }, { status: 409 });
    const lignesStock = await prisma.ligneEcriture.findMany({ where: { clientId: b.clientId, exercice: b.exercice, validee: true, compte: { gte: "31", lt: "39" } }, select: { compte: true, debit: true, credit: true } });
    const initial: Record<string, number> = {};
    for (const l of lignesStock) initial[l.compte] = (initial[l.compte] ?? 0) + l.debit - l.credit;
    const { fin } = await bornesExercice(b.clientId, b.exercice);
    const lignes = ecritureVariationStocks(initial, b.final, fin.toLocaleDateString("fr-FR", { timeZone: "UTC" }));
    if (!lignes.length) return NextResponse.json({ error: "Aucun stock à constater." }, { status: 400 });
    return repondre(await creerEcriture({ ...base, journal: "OD", date: fin, piece: `STOCK-${b.exercice}`, libelle: `Variation des stocks ${b.exercice}`, lignes, sourceModule: `STOCKS:${b.exercice}` }));
  }
  if (b.action === "ecarts") {
    if ((await deja(b.clientId, [`ECARTS:${b.exercice}`])).size) return NextResponse.json({ error: "Écarts de conversion déjà générés pour cet exercice." }, { status: 409 });
    const lignes = await prisma.ligneEcriture.findMany({ where: { clientId: b.clientId, exercice: b.exercice, validee: true, lettrage: null, devise: { not: null } }, select: { id: true, compte: true, tiersId: true, debit: true, credit: true, devise: true, montantDevise: true } });
    const e = ecartsDeConversion(lignes.filter((l) => l.montantDevise).map((l) => ({ ...l, devise: l.devise!, montantDevise: l.montantDevise! })), b.cours);
    if (!e.lignes.length) return NextResponse.json({ error: "Aucun écart de conversion à constater." }, { status: 400 });
    const { fin } = await bornesExercice(b.clientId, b.exercice);
    return repondre(await creerEcriture({ ...base, journal: "OD", date: fin, piece: `ECARTS-${b.exercice}`, libelle: `Écarts de conversion au ${fin.toLocaleDateString("fr-FR", { timeZone: "UTC" })}`, lignes: e.lignes, sourceModule: `ECARTS:${b.exercice}` }), { gainsLatents: e.gainsLatents, pertesLatentes: e.pertesLatentes });
  }
  // Honoraires du cabinet → dossier choisi (celui du cabinet lui-même) : une écriture de vente par facture, tiers créé au besoin.
  const factures = await prisma.invoice.findMany({ where: { status: { in: ["SENT", "OVERDUE", "PAID"] }, issueDate: { gte: new Date(`${b.du}T00:00:00Z`), lte: new Date(`${b.au}T23:59:59Z`) } }, select: { id: true, invoiceNumber: true, subtotal: true, taxAmount: true, total: true, issueDate: true, dueDate: true, paidDate: true, clientId: true, client: { select: { companyName: true, firstName: true, lastName: true } } }, take: 2000 });
  const faites = await deja(b.clientId, factures.flatMap((f) => [`HONO:${f.id}`, `HONO_PAY:${f.id}`]));
  const tiersExistants = await prisma.tiersComptable.findMany({ where: { clientId: b.clientId, type: "CLIENT" } });
  let creees = 0; const erreurs: string[] = [];
  for (const f of factures) {
    const nom = f.client.companyName || `${f.client.firstName ?? ""} ${f.client.lastName ?? ""}`.trim() || "Client";
    let t = tiersExistants.find((x) => x.nom.toLowerCase() === nom.toLowerCase());
    if (!t) {
      t = await prisma.tiersComptable.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, type: "CLIENT", code: prochainCodeTiers("CLIENT", tiersExistants.map((x) => x.code)), nom, compteCollectif: comptes.clients || COLLECTIF_PAR_TYPE.CLIENT } });
      tiersExistants.push(t);
    }
    if (!faites.has(`HONO:${f.id}`)) {
      const r = await creerEcriture({ ...base, journal: "VE", date: f.issueDate, piece: f.invoiceNumber, libelle: `Honoraires ${nom} ${f.invoiceNumber}`.slice(0, 200), lignes: ecritureHonoraires(f, t, f.dueDate, comptes), sourceModule: `HONO:${f.id}` });
      if (r.erreurs) { erreurs.push(`${f.invoiceNumber} : ${r.erreurs[0]}`); continue; }
      creees++;
    }
    if (f.paidDate && !faites.has(`HONO_PAY:${f.id}`)) {
      const r = await creerEcriture({ ...base, journal: "BQ", date: f.paidDate, piece: f.invoiceNumber, libelle: `Règlement ${nom} ${f.invoiceNumber}`.slice(0, 200), lignes: [{ compte: comptes.banque, libelle: `Règlement ${f.invoiceNumber}`, debit: f.total, credit: 0 }, { compte: t.compteCollectif, tiersId: t.id, libelle: `Règlement ${f.invoiceNumber}`, debit: 0, credit: f.total }], sourceModule: `HONO_PAY:${f.id}` });
      if (r.erreurs) erreurs.push(`${f.invoiceNumber} (règlement) : ${r.erreurs[0]}`); else creees++;
    }
  }
  return NextResponse.json({ creees, factures: factures.length, erreurs: erreurs.slice(0, 20) });
}
