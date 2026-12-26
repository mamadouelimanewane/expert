import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { moisDePeriode, rapprocherPaie } from "@/lib/compta/rapprochement-paie";
import { bornesExercice, chargerParametres } from "@/lib/compta/serveur";
import { contextePaieCompta } from "@/lib/compta/paie-compta-serveur";
import { ventilerCotisations } from "@/lib/compta/paie-compta";

// Rapprochement mois par mois des bulletins de paie avec les comptes de personnel et d'organismes sociaux.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { mois } = await bornesExercice(clientId, exercice);
  const periodes = await prisma.payrollPeriod.findMany({ where: { clientId }, select: { id: true, periodName: true, status: true, payslips: { select: { id: true, employeeId: true, country: true, detail: true, grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true, retenues: true } } } });
  const { comptes } = await chargerParametres(clientId);
  const { cp } = await contextePaieCompta(clientId);
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, OR: [{ compte: { startsWith: "66" } }, { compte: { startsWith: "42" } }, { compte: { startsWith: "43" } }, { compte: { startsWith: "44" } }] }, select: { compte: true, debit: true, credit: true, date: true, ecritureId: true }, take: 200000 });
  const reglements = new Set((await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { startsWith: "5" }, ecritureId: { in: [...new Set(lignes.map((l) => l.ecritureId))] } }, select: { ecritureId: true } })).map((l) => l.ecritureId));
  const resultats = periodes.map((p) => ({ p, mois: moisDePeriode(p.periodName) })).filter((x) => x.mois && mois.includes(x.mois)).map(({ p, mois: m }) => {
    const b = p.payslips.reduce((a, s) => ({ brut: a.brut + s.grossSalary, net: a.net + s.netSalary, impots: a.impots + s.taxes, salariales: a.salariales + s.employeeSocials, patronales: a.patronales + s.employerSocials, retenues: a.retenues + (Array.isArray(s.retenues) ? (s.retenues as { montant: number }[]).reduce((t, x) => t + (Number(x.montant) || 0), 0) : 0) }), { brut: 0, net: 0, impots: 0, salariales: 0, patronales: 0, retenues: 0 });
    const taxesPatronales = cp.detail ? p.payslips.reduce((t, x) => t + ventilerCotisations({ ...x, nom: "", detail: x.detail as Record<string, number> | null }).parts.filter((y) => y.poste === "TAXES_SALAIRES").reduce((u, y) => u + y.patronal + y.salarie, 0), 0) : 0;
    // Les paiements (écritures touchant la trésorerie) ne comptent pas : on compare la constatation des salaires du mois.
    const mvts = lignes.filter((l) => l.date.toISOString().slice(0, 7) === m && !reglements.has(l.ecritureId));
    return { periode: p.periodName, mois: m, statut: p.status, bulletins: p.payslips.length, ...rapprocherPaie({ ...b, taxesPatronales }, mvts, comptes, cp.detail ? { charge: cp.comptes.taxesSalairesCharge, dette: cp.comptes.taxesSalairesDette } : undefined) };
  }).sort((a, b) => a.mois!.localeCompare(b.mois!));
  const nonReconnues = periodes.filter((p) => !moisDePeriode(p.periodName)).map((p) => p.periodName);
  return NextResponse.json({ mois: resultats, nonReconnues });
}
