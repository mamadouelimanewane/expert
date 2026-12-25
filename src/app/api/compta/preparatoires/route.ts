import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { tvaDuMois } from "@/lib/compta/fiscal-journal";
import { bornesExercice, chargerParametres } from "@/lib/compta/serveur";

// États préparatoires (CSV) des déclarations : TVA mois par mois, retenues à la source, salaires annuels par salarié.
// Ce ne sont pas les formats officiels de télédéclaration : ils servent à remplir le formulaire ou la plateforme.
const cellule = (v: unknown) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (lignes: unknown[][]) => "\uFEFF" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n");
const nb = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");

export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), type = u.searchParams.get("type") ?? "tva";
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, ninea: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const entete = [[`État préparatoire — ${type === "tva" ? "TVA" : type === "retenues" ? "retenues à la source" : "salaires annuels"} — ${client.companyName ?? ""}${client.ninea ? ` — NINEA ${client.ninea}` : ""} — exercice ${exercice}`], ["Document de travail établi depuis le journal comptable ; ce n'est pas le format officiel de télédéclaration."], []];
  let corps: unknown[][] = [];
  if (type === "tva") {
    const [{ mois }, params] = await Promise.all([bornesExercice(clientId, exercice), chargerParametres(clientId)]);
    const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true, date: true, ecritureId: true }, take: 300000 });
    const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
    let credit = 0;
    corps = [["Mois", "CA HT", "TVA collectée", "TVA déductible biens et services", "TVA déductible immobilisations", "Prorata %", "Déductible retenue", "TVA retenue par les clients", "Crédit antérieur", "TVA à payer", "Crédit à reporter"]];
    for (const m of mois) {
      const t = tvaDuMois(lignes.filter((l) => !an.has(l.ecritureId) && l.date.toISOString().slice(0, 7) === m), credit, { prorata: params.fiscalite.prorata, regime: params.fiscalite.regimeTVA, taux: params.tauxTVA, compteTvaRetenue: params.comptes.tvaRetenueClients });
      corps.push([m, nb(t.caHT), nb(t.collectee), nb(t.deductibleBiens), nb(t.deductibleImmo), t.prorata, nb(t.deductibleApresProrata), nb(t.tvaRetenueClients), nb(t.creditAnterieur), nb(t.tvaDue), nb(t.creditAReporter)]);
      credit = t.creditAReporter;
    }
  } else if (type === "retenues") {
    const { comptes } = await chargerParametres(clientId);
    const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: comptes.retenuesSource, credit: { gt: 0 } }, select: { date: true, libelle: true, credit: true, ecritureId: true }, orderBy: { date: "asc" }, take: 20000 });
    const tl = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: [...new Set(lignes.map((l) => l.ecritureId))] }, tiersId: { not: null } }, select: { ecritureId: true, tiersId: true, credit: true } });
    const tiers = await prisma.tiersComptable.findMany({ where: { id: { in: [...new Set(tl.map((x) => x.tiersId!))] } }, select: { id: true, nom: true, ninea: true } });
    corps = [["Mois", "Date", "Bénéficiaire", "NINEA du bénéficiaire", "Libellé", "Montant net payé", "Retenue"]];
    for (const l of lignes) { const t = tl.find((x) => x.ecritureId === l.ecritureId); const ti = tiers.find((x) => x.id === t?.tiersId); corps.push([l.date.toISOString().slice(0, 7), l.date.toISOString().slice(0, 10), ti?.nom ?? "", ti?.ninea ?? "", l.libelle, nb(t?.credit ?? 0), nb(l.credit)]); }
  } else {
    const periodes = await prisma.payrollPeriod.findMany({ where: { clientId, status: { in: ["VALIDATED", "PAID"] }, OR: [{ periodName: { contains: String(exercice) } }, { createdAt: { gte: new Date(Date.UTC(exercice, 0, 1)), lt: new Date(Date.UTC(exercice + 1, 0, 1)) } }] }, select: { id: true } });
    const bulletins = await prisma.payslip.findMany({ where: { periodId: { in: periodes.map((p) => p.id) } }, select: { employeeId: true, grossSalary: true, netSalary: true, taxableIncome: true, taxes: true, employeeSocials: true, employerSocials: true } });
    const salaries = await prisma.employee.findMany({ where: { id: { in: [...new Set(bulletins.map((b) => b.employeeId))] } }, select: { id: true, firstName: true, lastName: true } });
    corps = [["Salarié", "Bulletins", "Brut", "Imposable", "Impôts retenus", "Cotisations salariales", "Charges patronales", "Net"]];
    for (const s of salaries) { const b = bulletins.filter((x) => x.employeeId === s.id); const t = (k: "grossSalary" | "netSalary" | "taxableIncome" | "taxes" | "employeeSocials" | "employerSocials") => nb(b.reduce((a, x) => a + (x[k] ?? 0), 0)); corps.push([`${s.lastName} ${s.firstName}`, b.length, t("grossSalary"), t("taxableIncome"), t("taxes"), t("employeeSocials"), t("employerSocials"), t("netSalary")]); }
  }
  return new NextResponse(csv([...entete, ...corps]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="preparatoire-${type}-${exercice}.csv"` } });
}
