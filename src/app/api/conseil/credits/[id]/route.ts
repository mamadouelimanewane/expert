import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { calculerDossier } from "@/lib/conseil/dossier-credit-serveur";

type Params = { params: Promise<{ id: string }> };

// GET : dossier et calculs (activité, capacité, tableau, points d'attention, pièces, fonds de garantie du pays).
export async function GET(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await prisma.dossierCredit.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!d) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  return NextResponse.json({ dossier: d, calcul: await calculerDossier(d) });
}

const mois = z.object({ mois: z.string().regex(/^\d{4}-\d{2}$/), encaissements: z.number().finite().min(0), decaissements: z.number().finite().min(0), echeances: z.number().finite().min(0), exclus: z.number().finite().min(0) });
const maj = z.object({
  nom: z.string().trim().min(1).max(160).optional(),
  pays: z.string().trim().min(2).max(3).optional(),
  typeEntreprise: z.enum(["INDIVIDUELLE", "SOCIETE", "PORTEUR"]).optional(),
  banque: z.string().trim().max(120).nullable().optional(),
  objet: z.string().trim().max(300).optional(),
  description: z.string().trim().max(3000).nullable().optional(),
  montant: z.number().finite().min(0).max(1e12).optional(),
  dureeMois: z.number().int().min(1).max(360).optional(),
  tauxAnnuel: z.number().finite().min(0).max(100).optional(),
  differeMois: z.number().int().min(0).max(60).optional(),
  apport: z.number().finite().min(0).max(1e12).optional(),
  coutProjet: z.number().finite().min(0).max(1e12).optional(),
  couvertureCible: z.number().finite().min(1).max(5).optional(),
  source: z.enum(["COMPTA", "RELEVES", "FICHIER"]).optional(),
  finPeriode: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  activiteImportee: z.object({ fichier: z.string().max(200), lignes: z.number().int().min(0), mois: z.array(mois).max(36) }).nullable().optional(),
  garanties: z.array(z.object({ nature: z.string().trim().max(80), description: z.string().trim().max(300), valeur: z.number().finite().min(0) })).max(30).optional(),
  pieces: z.record(z.string().max(40), z.enum(["MANQUANT", "RECU", "SANS_OBJET"])).optional(),
  redaction: z.record(z.string().max(40), z.string().max(20000)).optional(),
  statut: z.enum(["BROUILLON", "PRET", "DEPOSE", "ACCORDE", "REFUSE"]).optional(),
  porteur: z.object({ nom: z.string().trim().max(160), email: z.string().trim().max(160), telephone: z.string().trim().max(60), activite: z.string().trim().max(200) }).optional(),
});

// PUT : mise à jour partielle.
export async function PUT(req: Request, { params }: Params) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = maj.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const { finPeriode, pays, activiteImportee, ...reste } = p.data;
  const r = await prisma.dossierCredit.updateMany({ where: { id, cabinetId: session.cabinetId }, data: {
    ...reste,
    ...(pays ? { pays: pays.toUpperCase() } : {}),
    ...(finPeriode !== undefined ? { finPeriode: finPeriode ? new Date(`${finPeriode}T00:00:00Z`) : null } : {}),
    ...(activiteImportee !== undefined ? { activiteImportee: activiteImportee ?? undefined } : {}),
  } });
  if (!r.count) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
