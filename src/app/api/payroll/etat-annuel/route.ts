import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { cumulsAnnuels } from "@/lib/payroll/cumuls";

const MOIS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

/**
 * État annuel des salaires d'un dossier (xlsx) : une feuille récapitulative par salarié (brut, imposable, impôt,
 * cotisations, net, net payé), une feuille de brut mensuel et une feuille d'impôt mensuel. Base de travail pour
 * les déclarations annuelles ; le format officiel de chaque administration reste à respecter.
 */
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const q = new URL(req.url).searchParams;
  const clientId = q.get("clientId") ?? "";
  const annee = Number(q.get("annee")) || new Date().getUTCFullYear() - 1;
  if (!/^[0-9a-f]{24}$/.test(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true, ninea: true, ifu: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const bulletins = await prisma.payslip.findMany({
    where: { cabinetId: session.cabinetId, period: { clientId, mois: { gte: `${annee}-01`, lte: `${annee}-12` } } },
    select: { employeeId: true, grossSalary: true, taxableIncome: true, taxes: true, employeeSocials: true, employerSocials: true, netSalary: true, netAPayer: true, bonuses: true, period: { select: { mois: true } }, employee: { select: { firstName: true, lastName: true, position: true, dateEmbauche: true, dateSortie: true } } },
  });
  if (!bulletins.length) return NextResponse.json({ error: `Aucun bulletin daté en ${annee} pour ce dossier (les bulletins sans mois de paie ne sont pas comptés).` }, { status: 404 });
  const parSalarie = new Map<string, typeof bulletins>();
  for (const b of bulletins) parSalarie.set(b.employeeId, [...(parSalarie.get(b.employeeId) ?? []), b]);
  const salaries = [...parSalarie.values()].sort((a, b) => a[0].employee.lastName.localeCompare(b[0].employee.lastName, "fr"));
  const recap = salaries.map((l) => {
    const e = l[0].employee, c = cumulsAnnuels(l.map((x) => ({ ...x, mois: x.period.mois })), `${annee}-12`);
    return { Salarié: `${e.lastName} ${e.firstName}`, Fonction: e.position ?? "", Entrée: e.dateEmbauche ? e.dateEmbauche.toISOString().slice(0, 10) : "", Sortie: e.dateSortie ? e.dateSortie.toISOString().slice(0, 10) : "", "Mois payés": c.bulletins, "Brut": c.brut, "Brut imposable": c.imposable, "Impôt retenu": c.impots, "Cotisations salariales": c.cotisationsSalariales, "Charges patronales": c.chargesPatronales, "Net": c.net, "Net payé": c.netPaye };
  });
  const total = (k: string) => recap.reduce((s, r) => s + Number((r as Record<string, unknown>)[k] || 0), 0);
  recap.push({ Salarié: "TOTAL", Fonction: "", Entrée: "", Sortie: "", "Mois payés": total("Mois payés"), Brut: total("Brut"), "Brut imposable": total("Brut imposable"), "Impôt retenu": total("Impôt retenu"), "Cotisations salariales": total("Cotisations salariales"), "Charges patronales": total("Charges patronales"), Net: total("Net"), "Net payé": total("Net payé") });
  const mensuel = (champ: "grossSalary" | "taxes") => salaries.map((l) => ({ Salarié: `${l[0].employee.lastName} ${l[0].employee.firstName}`, ...Object.fromEntries(MOIS.map((m, i) => [m, Math.round(l.filter((x) => x.period.mois === `${annee}-${String(i + 1).padStart(2, "0")}`).reduce((s, x) => s + x[champ], 0))])), Total: Math.round(l.reduce((s, x) => s + x[champ], 0)) }));
  const wb = XLSX.utils.book_new();
  const nom = client.companyName || `${client.firstName ?? ""} ${client.lastName ?? ""}`.trim();
  const entete = XLSX.utils.aoa_to_sheet([[`État annuel des salaires ${annee}`], [nom], [client.ninea ? `NINEA ${client.ninea}` : client.ifu ? `IFU ${client.ifu}` : ""], []]);
  XLSX.utils.sheet_add_json(entete, recap, { origin: "A5" });
  XLSX.utils.book_append_sheet(wb, entete, "Récapitulatif");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mensuel("grossSalary")), "Brut mensuel");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mensuel("taxes")), "Impôt mensuel");
  const fichier = `etat-annuel-salaires-${annee}-${nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.xlsx`;
  return new NextResponse(new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "xlsx" })), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${fichier}"` } });
}
