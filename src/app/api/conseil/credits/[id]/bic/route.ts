import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { analyserRapportBic, BIC, texteConsentement, type RapportBic } from "@/lib/financement/bic";
import { nomClient, OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };

/** Dettes financières comptabilisées : emprunts (16), dettes de location-acquisition (17), crédits de trésorerie (56) ; lignes validées. */
async function dettesFinancieres(clientId: string | null) {
  if (!clientId) return null;
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, OR: [{ compte: { startsWith: "16" } }, { compte: { startsWith: "17" } }, { compte: { startsWith: "56" } }] }, select: { debit: true, credit: true }, take: 200000 });
  if (!lignes.length) return null;
  return Math.round(lignes.reduce((s, l) => s + (l.credit || 0) - (l.debit || 0), 0));
}

async function charger(id: string, cabinetId: string | null) {
  return prisma.dossierCredit.findFirst({ where: { id, cabinetId }, select: { id: true, clientId: true, nom: true, porteur: true, rapportBic: true } });
}

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await charger(id, session.cabinetId);
  if (!d) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const [client, cabinet, dettesCompta] = await Promise.all([
    d.clientId ? prisma.client.findFirst({ where: { id: d.clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true } }) : null,
    session.cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
    dettesFinancieres(d.clientId),
  ]);
  const entreprise = client ? nomClient(client) : ((d.porteur as { nom?: string } | null)?.nom || d.nom);
  const documents = d.clientId ? await prisma.document.findMany({ where: { clientId: d.clientId, cabinetId: session.cabinetId }, select: { id: true, originalName: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 50 }) : [];
  return NextResponse.json({
    rapport: (d.rapportBic as RapportBic | null) ?? null,
    dettesCompta,
    consentement: texteConsentement(entreprise, cabinet?.raisonSociale || cabinet?.nom || "le cabinet"),
    bic: BIC,
    documents,
  });
}

const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const corps = z.object({
  consentement: z.object({ le: jour, signataire: z.string().trim().min(1).max(160), qualite: z.string().trim().max(120).optional() }).nullable().optional(),
  demandeeLe: jour.nullable().optional(),
  recuLe: jour.nullable().optional(),
  documentId: z.string().regex(/^[0-9a-f]{24}$/i).nullable().optional(),
  saisie: z.object({
    encoursDeclare: z.number().finite().min(0).max(1e13),
    nombreEtablissements: z.number().int().min(0).max(200),
    incidentsPaiement: z.number().int().min(0).max(1000),
    retards90Jours: z.number().int().min(0).max(1000),
    contentieux: z.boolean(),
    erreursConstatees: z.string().trim().max(2000).optional(),
  }).nullable().optional(),
});

// PUT : étapes du rapport (consentement, demande, réception) et saisie du rapport reçu, analysée aussitôt.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const d = await charger(id, session.cabinetId);
  if (!d) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const r: RapportBic = { ...((d.rapportBic as RapportBic | null) ?? {}), ...p.data };
  if ((r.demandeeLe || r.recuLe || r.saisie) && !r.consentement) return NextResponse.json({ error: "Recueillez d'abord le consentement écrit du dirigeant." }, { status: 409 });
  if (p.data.documentId && d.clientId && !(await prisma.document.findFirst({ where: { id: p.data.documentId, clientId: d.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Pièce introuvable dans les documents du client." }, { status: 404 });
  if (r.saisie) {
    r.dettesFinancieresCompta = await dettesFinancieres(d.clientId);
    r.analyse = analyserRapportBic(r.saisie, r.dettesFinancieresCompta);
    r.recuLe = r.recuLe ?? new Date().toISOString().slice(0, 10);
  } else r.analyse = null;
  await prisma.dossierCredit.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { rapportBic: r as object } });
  return NextResponse.json({ rapport: r });
}
