import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { normaliserDateISO } from "@/lib/validation";
import { amortissement, bilanSmt, compteResultatSmt, INVENTAIRE_VIDE, journalUnique, type Inventaire } from "@/lib/ebnl/smt";

const lire = (x: { immobilisations: unknown; stocks: unknown; creances: unknown; dettes: unknown; dotations: unknown } | null): Inventaire =>
  x ? { immobilisations: (x.immobilisations as Inventaire["immobilisations"]) ?? [], stocks: (x.stocks as Inventaire["stocks"]) ?? [], creances: (x.creances as Inventaire["creances"]) ?? [], dettes: (x.dettes as Inventaire["dettes"]) ?? [], dotations: (x.dotations as Inventaire["dotations"]) ?? [] } : INVENTAIRE_VIDE;

// États du système minimal de trésorerie (SYCEBNL, chapitre 4) pour un exercice, N et N−1.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const annee = Number(u.searchParams.get("annee")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [ecritures, invs] = await Promise.all([
    prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" } }, select: { date: true, libelle: true, debitCompte: true, creditCompte: true, montant: true }, take: 100000 }),
    prisma.inventaireSmt.findMany({ where: { clientId, exercice: { in: [annee, annee - 1, annee - 2] } } }),
  ]);
  const e = ecritures.map((x) => ({ ...x, date: normaliserDateISO(x.date) ?? x.date }));
  const inv = (a: number) => lire(invs.find((i) => i.exercice === a) ?? null);
  const etats = (a: number) => {
    const j = journalUnique(e, a);
    const cr = compteResultatSmt(j, inv(a), inv(a - 1), a);
    return { journal: j, compteDeResultat: cr, bilan: bilanSmt(j, inv(a), cr.resultat, a) };
  };
  const n = etats(annee), n1 = etats(annee - 1);
  return NextResponse.json({
    annee, inventaire: inv(annee), inventaireSaisi: invs.some((i) => i.exercice === annee), n, n1: { compteDeResultat: n1.compteDeResultat, bilan: n1.bilan },
    amortissements: inv(annee).immobilisations.map((i) => ({ ...i, ...amortissement(i, annee) })),
  });
}

const tiers = z.array(z.object({ nom: z.string().trim().min(1).max(200), montant: z.number().min(0) })).max(500);
const schema = z.object({
  clientId: z.string().min(1), annee: z.number().int().min(2000).max(2100),
  immobilisations: z.array(z.object({ designation: z.string().trim().min(1).max(200), montant: z.number().min(0), dateAcquisition: z.string().min(8), dureeAns: z.number().min(0).max(100), dateSortie: z.string().nullable().optional(), prixCession: z.number().min(0).nullable().optional() })).max(500),
  stocks: z.array(z.object({ reference: z.string().max(40).optional(), designation: z.string().trim().min(1).max(200), quantite: z.number().min(0), prixUnitaire: z.number().min(0) })).max(1000),
  creances: tiers, dettes: tiers,
  dotations: z.array(z.object({ nom: z.string().trim().min(1).max(200), nationalite: z.string().max(60).optional(), nature: z.enum(["NON_CONSOMPTIBLE", "DROIT_ENTREE", "CONSOMPTIBLE"]), montant: z.number().min(0), droitEntree: z.boolean().optional() })).max(500),
});

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, annee, ...data } = p.data;
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const ex = await prisma.inventaireSmt.findFirst({ where: { clientId, exercice: annee }, select: { id: true } });
  if (ex) await prisma.inventaireSmt.update({ where: { id: ex.id }, data });
  else await prisma.inventaireSmt.create({ data: { ...data, clientId, exercice: annee, cabinetId: session.cabinetId } });
  return NextResponse.json({ ok: true });
}
