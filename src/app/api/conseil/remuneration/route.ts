import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/api-auth";
import { calculatePayroll, PAYS_SUPPORTES } from "@/lib/payroll/engines";
import { comparer } from "@/lib/conseil/remuneration";
import { erreurZod } from "@/lib/cac/serveur";

const situation = z.object({ maritalStatus: z.string().max(20).default("MARIE"), childrenCount: z.number().int().min(0).max(20).default(0), isCadre: z.boolean().default(true) });
const corps = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("dirigeant"), pays: z.string().length(2), situation, parametres: z.object({ tauxIS: z.number().min(0).max(60), tauxRetenueDividendes: z.number().min(0).max(60), benefice: z.number().min(0).max(1e13) }), scenarios: z.array(z.object({ libelle: z.string().max(80), salaireBrutMensuel: z.number().min(0).max(1e10), dividendesAnnuels: z.number().min(0).max(1e13) })).min(1).max(6) }),
  z.object({ mode: z.literal("embauche"), pays: z.string().length(2), situation, brutMensuel: z.number().min(0).max(1e10), transport: z.number().min(0).max(1e8).default(0) }),
]);

const paie = (pays: string, s: z.infer<typeof situation>, brut: number, transport = 0) => {
  const r = calculatePayroll(pays, { baseSalary: brut, absencesDays: 0, overtimeHours: 0, bonuses: 0, transportAllowance: transport, maritalStatus: s.maritalStatus, childrenCount: s.childrenCount, isCadre: s.isCadre });
  return { brut: r.grossSalary, net: r.netSalary, chargesPatronales: r.employerContributions, avertissements: r.avertissements };
};

// POST : comparaison salaire / dividendes pour le dirigeant, ou coût complet d'une embauche, avec le moteur de paie du pays.
export async function POST(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const pays = p.data.pays.toUpperCase();
  if (!(PAYS_SUPPORTES as readonly string[]).includes(pays)) return NextResponse.json({ error: `Moteur de paie disponible pour : ${PAYS_SUPPORTES.join(", ")}. Pour un autre pays, le calcul ne peut pas être fait ici.` }, { status: 422 });
  if (p.data.mode === "embauche") {
    const r = paie(pays, p.data.situation, p.data.brutMensuel, p.data.transport);
    return NextResponse.json({ ...r, coutMensuel: Math.round(r.brut + r.chargesPatronales + p.data.transport), coutAnnuel: Math.round((r.brut + r.chargesPatronales + p.data.transport) * 12), pays });
  }
  const s = p.data.situation;
  return NextResponse.json({ pays, resultats: comparer(p.data.scenarios, p.data.parametres, (brut) => paie(pays, s, brut)) });
}
