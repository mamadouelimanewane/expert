import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { calculer, planModele, verifierPlan, type Plan, type LigneBalance } from "@/lib/analytique/moteur";

type Params = { params: Promise<{ clientId: string }> };

// GET ?periode=AAAA-MM : plan analytique du client (ou modèle proposé), balances
//   disponibles, et résultat analytique de la période (dernière balance par défaut).
// PUT  { activite, sections, cles, regles, cessions, unites? } : enregistre le plan.

async function client(id: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return prisma.client.findUnique({ where: { id }, select: { id: true, companyName: true, firstName: true, lastName: true } });
}

export async function GET(request: Request, { params }: Params) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { clientId } = await params;
  const c = await client(clientId);
  if (!c) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [enregistre, balances] = await Promise.all([
    prisma.planAnalytique.findFirst({ where: { clientId }, orderBy: { updatedAt: "desc" } }),
    prisma.balanceImportee.findMany({ where: { clientId }, orderBy: { periode: "desc" }, select: { periode: true }, take: 36 }),
  ]);
  const url = new URL(request.url);
  const activite = (url.searchParams.get("modele") as "INDUSTRIE" | "COMMERCE" | "SERVICES" | null) ?? null;
  const plan: Plan = enregistre && !activite
    ? { sections: enregistre.sections as Plan["sections"], cles: enregistre.cles as Plan["cles"], regles: enregistre.regles as Plan["regles"], cessions: enregistre.cessions as Plan["cessions"] }
    : planModele(activite ?? "INDUSTRIE");
  const periode = url.searchParams.get("periode") ?? balances[0]?.periode ?? null;
  let resultat = null;
  if (periode && /^\d{4}-\d{2}$/.test(periode)) {
    const bal = await prisma.balanceImportee.findFirst({ where: { clientId, periode }, select: { lignes: true } });
    if (bal && Array.isArray(bal.lignes)) {
      const unites = (enregistre?.unites as Record<string, Record<string, number>> | null)?.[periode] ?? {};
      const avecUnites: Plan = { ...plan, sections: plan.sections.map((s) => ({ ...s, nbUnites: unites[s.code] ?? s.nbUnites ?? null })) };
      if (!verifierPlan(avecUnites).length) resultat = calculer(bal.lignes as LigneBalance[], avecUnites);
    }
  }
  return NextResponse.json({
    client: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(),
    plan, enregistre: !!enregistre && !activite, activite: activite ?? enregistre?.activite ?? "INDUSTRIE",
    unites: enregistre?.unites ?? {}, erreurs: verifierPlan(plan), balances: balances.map((b: { periode: string }) => b.periode), periode, resultat,
  });
}

export async function PUT(request: Request, { params }: Params) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const { clientId } = await params;
  if (!(await client(clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !Array.isArray(b.sections) || !Array.isArray(b.cles) || !Array.isArray(b.regles) || !Array.isArray(b.cessions)) return NextResponse.json({ error: "Plan incomplet." }, { status: 400 });
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const txt = (v: unknown, max = 80) => String(v ?? "").trim().slice(0, max);
  const pct = (r: unknown) => Object.fromEntries(Object.entries((r && typeof r === "object" ? r : {}) as Record<string, unknown>).map(([k, v]) => [txt(k, 20), num(v)]).filter(([, v]) => (v as number) > 0));
  const plan: Plan = {
    sections: b.sections.slice(0, 60).map((s) => { const x = s as Record<string, unknown>; return { code: txt(x.code, 20).toUpperCase(), nom: txt(x.nom), type: x.type === "AUXILIAIRE" ? "AUXILIAIRE" : "PRINCIPALE", uniteOeuvre: txt(x.uniteOeuvre) || null, nbUnites: typeof x.nbUnites === "number" && x.nbUnites > 0 ? x.nbUnites : null }; }),
    cles: b.cles.slice(0, 40).map((c) => { const x = c as Record<string, unknown>; return { code: txt(x.code, 20).toUpperCase(), nom: txt(x.nom), repartition: pct(x.repartition) }; }),
    regles: b.regles.slice(0, 300).map((r) => { const x = r as Record<string, unknown>; return { prefixe: txt(x.prefixe, 12).replace(/\D/g, ""), section: txt(x.section, 20) || null, cle: txt(x.cle, 20) || null, nonIncorporable: x.nonIncorporable === true }; }),
    cessions: b.cessions.slice(0, 40).map((c) => { const x = c as Record<string, unknown>; return { auxiliaire: txt(x.auxiliaire, 20), repartition: pct(x.repartition) }; }),
  };
  const erreurs = verifierPlan(plan);
  if (erreurs.length) return NextResponse.json({ error: "Le plan n'est pas cohérent.", erreurs }, { status: 400 });
  const activite = ["INDUSTRIE", "COMMERCE", "SERVICES"].includes(String(b.activite)) ? String(b.activite) : "INDUSTRIE";
  const unites = b.unites && typeof b.unites === "object" ? b.unites : undefined;
  const existant = await prisma.planAnalytique.findFirst({ where: { clientId }, select: { id: true } });
  if (existant) await prisma.planAnalytique.update({ where: { id: existant.id }, data: { activite, ...plan, ...(unites ? { unites } : {}) } });
  else await prisma.planAnalytique.create({ data: { clientId, activite, ...plan, ...(unites ? { unites } : {}) } });
  return NextResponse.json({ ok: true });
}
