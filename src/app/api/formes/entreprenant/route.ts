import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { codeForme } from "@/lib/formes/catalogue";
import { alerteSeuilCgu, calculCgu, eligibiliteCgu, registreCsv, smtPossible, syntheseRegistre, SEUIL_CGU, SOURCES_CGU, TAUX_CGU } from "@/lib/formes/cgu";

// Registre des recettes et des achats de l'entreprenant, CGU indicative et seuils.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { formeJuridique: true, fiscalRegime: true, activiteCgu: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const mouvements = await prisma.mouvementEntreprenant.findMany({ where: { clientId, date: { gte: new Date(Date.UTC(exercice, 0, 1)), lt: new Date(Date.UTC(exercice + 1, 0, 1)) } }, orderBy: { date: "desc" }, take: 10_000 });
  if (u.searchParams.get("format") === "csv") return new NextResponse("\uFEFF" + registreCsv(mouvements), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="registre-${exercice}.csv"` } });
  const s = syntheseRegistre(mouvements, exercice);
  const code = codeForme(client.formeJuridique);
  const activite = (client.activiteCgu ?? "NEGOCE") as keyof typeof TAUX_CGU;
  const anneeEnCours = exercice === new Date().getUTCFullYear();
  const moisEcoules = anneeEnCours ? new Date().getUTCMonth() + 1 : 12;
  return NextResponse.json({
    exercice, mouvements, synthese: s, regime: client.fiscalRegime, activite,
    cgu: { ...calculCgu(s.recettes, activite), seuil: SEUIL_CGU, eligibilite: eligibiliteCgu({ personnePhysique: !code || ["EI", "ENTREPRENANT"].includes(code), chiffreAffairesTTC: s.recettes }), alerte: alerteSeuilCgu(s.recettes, moisEcoules) },
    smt: smtPossible(s.recettes, activite === "SERVICES" ? "SERVICES" : "NEGOCE"), sources: SOURCES_CGU,
  });
}

const schema = z.object({ clientId: z.string().min(1), date: z.string().min(8), sens: z.enum(["RECETTE", "ACHAT"]), libelle: z.string().trim().min(1).max(200), montant: z.number().positive(), mode: z.enum(["ESPECES", "MOBILE", "BANQUE", "CHEQUE"]).default("ESPECES"), piece: z.string().trim().max(80).nullable().optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const m = await prisma.mouvementEntreprenant.create({ data: { ...p.data, date: new Date(p.data.date), cabinetId: session.cabinetId } });
  return NextResponse.json({ mouvement: m }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id requis." }, { status: 400 });
  const r = await prisma.mouvementEntreprenant.deleteMany({ where: { id } });
  if (!r.count) return NextResponse.json({ error: "Mouvement introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
