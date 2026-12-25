import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { echeanceTVA } from "@/lib/ohada/tax-deadlines";
import { echeancesFiscalesAnnuelles } from "@/lib/ohada/annual-tax-calendar";
import { etatEcheance, type EcheanceCalendrier } from "@/lib/compta/calendrier";
import { bornesExercice } from "@/lib/compta/serveur";

// Calendrier fiscal du dossier pour un exercice : TVA mensuelle et échéances annuelles, reliées au suivi des déclarations et au journal.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true, country: true, sector: true, fiscalRegime: true, type: true, taxProfile: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const { mois } = await bornesExercice(clientId, exercice);
  const [declarations, verrous, brouillons] = await Promise.all([
    prisma.taxDeclaration.findMany({ where: { clientId }, select: { type: true, period: true, status: true, amount: true, obligationCode: true } }),
    prisma.periodeVerrouillee.findMany({ where: { clientId, periode: { in: mois } }, select: { periode: true } }),
    prisma.ecritureComptable.groupBy({ by: ["periode"], where: { clientId, exercice, statut: "BROUILLON" }, _count: { _all: true } }),
  ]);
  const verrouilles = new Set(verrous.map((v) => v.periode));
  const nbBrouillons = new Map(brouillons.map((b) => [b.periode, b._count._all]));
  const aujourdHui = new Date();
  const liste: EcheanceCalendrier[] = mois.map((m) => {
    const [a, mm] = m.split("-").map(Number);
    const ech = echeanceTVA({ country: client.country, sector: client.sector }, mm === 12 ? a + 1 : a, mm === 12 ? 0 : mm);
    const d = declarations.find((x) => x.type === "TVA" && x.period === m) ?? null;
    return { code: `TVA-${m}`, titre: `TVA de ${m}`, type: "TVA", periode: m, echeance: ech, etat: etatEcheance({ echeance: ech, declaration: d }, aujourdHui), montant: d?.amount ?? null, brouillons: nbBrouillons.get(m) ?? 0, moisVerrouille: verrouilles.has(m), source: "Échéance mensuelle de TVA du pays" };
  });
  for (const an of [exercice, exercice + 1]) {
    for (const e of echeancesFiscalesAnnuelles({ id: client.id, country: client.country, type: client.type ?? "ENTREPRISE", fiscalRegime: client.fiscalRegime ?? "", sector: client.sector, taxProfile: client.taxProfile }, an)) {
      if (!e.period.startsWith(String(exercice))) continue;
      const d = declarations.find((x) => x.obligationCode === e.code && x.period === e.period) ?? (e.categorie === "IS" && e.period.endsWith("-A") ? declarations.find((x) => x.type === "IS" && x.period === String(exercice)) ?? null : null);
      liste.push({ code: `${e.code}-${e.period}`, titre: e.titre, type: e.categorie === "IS" ? "IS" : "AUTRE", periode: e.period, echeance: e.dueDate, etat: etatEcheance({ echeance: e.dueDate, declaration: d }, aujourdHui), montant: d?.amount ?? null, brouillons: 0, moisVerrouille: null, source: e.reference });
    }
  }
  liste.sort((a, b) => a.echeance.getTime() - b.echeance.getTime());
  return NextResponse.json({ echeances: liste, alertes: liste.filter((e) => e.etat === "EN_RETARD" || e.etat === "A_PREPARER").length });
}
