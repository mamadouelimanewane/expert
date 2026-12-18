import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { parseBody } from "@/lib/validation";
import { normaliserDateISO } from "@/lib/validation";
import { baseDepuisEcritures, projeter, type Base, type Hypotheses } from "@/lib/conseil/previsions";

// Prévisions à trois états d'un dossier : base tirée des écritures, scénarios
// enregistrés. Le calcul tourne aussi dans le navigateur (même bibliothèque)
// pour que chaque hypothèse modifiée se voie aussitôt.

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId") ?? "";
  if (!objectId.safeParse(clientId).success) return NextResponse.json({ error: "Dossier invalide." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });

  const brutes = await prisma.tpeJournal.findMany({
    where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" } },
    select: { date: true, montant: true, debitCompte: true, creditCompte: true },
    take: 50_000,
  });
  const lignes = brutes.map((b) => ({ ...b, date: normaliserDateISO(b.date) ?? "" })).filter((b) => b.date);
  const dernier = lignes.reduce((m, l) => (l.date.slice(0, 7) > m ? l.date.slice(0, 7) : m), "");
  const fin = dernier || new Date().toISOString().slice(0, 7);
  const base = baseDepuisEcritures(lignes, fin);
  const scenarios = await prisma.scenarioPrevision.findMany({
    where: { cabinetId: session.cabinetId, clientId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, nom: true, hypotheses: true, syntheses: true, updatedAt: true },
  });
  return NextResponse.json({ base, finPeriode: fin, nbEcritures: lignes.length, scenarios });
}

const montant = z.number().finite().min(-1e13).max(1e13);
const baseSchema = z.object({
  ca: montant, achats: montant, externes: montant, impots: montant, personnel: montant, dotations: montant, financieres: montant,
  immobilisationsNettes: montant, stocks: montant, creancesClients: montant, tresorerie: montant, capitauxPropres: montant, emprunts: montant, dettesFournisseurs: montant,
});
const mois = z.number().int().min(1).max(36);
const hypSchema = z.object({
  debut: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  duree: z.union([z.literal(12), z.literal(24), z.literal(36)]),
  croissanceCA: z.number().min(-90).max(500), tauxAchats: z.number().min(0).max(100).nullable(),
  variationExternes: z.number().min(-90).max(500), augmentationSalaires: z.number().min(-50).max(100), chargesSociales: z.number().min(0).max(60),
  delaiClients: z.number().min(0).max(365), delaiFournisseurs: z.number().min(0).max(365), tauxIS: z.number().min(0).max(60),
  saisonnalite: z.array(z.number().min(0).max(12)).length(12).nullable(),
  embauches: z.array(z.object({ mois, nombre: z.number().int().min(1).max(500), salaireMensuel: z.number().min(0).max(1e9) })).max(50),
  investissements: z.array(z.object({ mois, montant: z.number().min(0).max(1e13), dureeAnnees: z.number().min(0).max(50), libelle: z.string().max(100).optional() })).max(50),
  emprunts: z.array(z.object({ mois, montant: z.number().min(0).max(1e13), tauxAnnuel: z.number().min(0).max(40), dureeMois: z.number().int().min(1).max(360) })).max(20),
  apports: z.array(z.object({ mois, montant: z.number().min(0).max(1e13) })).max(20),
  dividendes: z.array(z.object({ mois, montant: z.number().min(0).max(1e13) })).max(20),
});
const creation = z.object({ clientId: objectId, nom: z.string().trim().min(2).max(80), base: baseSchema, hypotheses: hypSchema, id: objectId.optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, creation);
  if (invalid) return invalid;
  const client = await prisma.client.findFirst({ where: { id: data.clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const { synthese } = projeter(data.base as Base, data.hypotheses as Hypotheses);
  const contenu = { nom: data.nom, hypotheses: { base: data.base, hypotheses: data.hypotheses }, syntheses: synthese };
  if (data.id) {
    const r = await prisma.scenarioPrevision.updateMany({ where: { id: data.id, cabinetId: session.cabinetId, clientId: data.clientId }, data: contenu });
    if (!r.count) return NextResponse.json({ error: "Scénario introuvable." }, { status: 404 });
    return NextResponse.json({ id: data.id, synthese });
  }
  const s = await prisma.scenarioPrevision.create({ data: { ...contenu, cabinetId: session.cabinetId, clientId: data.clientId, creeParId: session.id } });
  return NextResponse.json({ id: s.id, synthese }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!objectId.safeParse(id).success) return NextResponse.json({ error: "Scénario invalide." }, { status: 400 });
  const r = await prisma.scenarioPrevision.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Scénario introuvable." }, { status: 404 });
}
