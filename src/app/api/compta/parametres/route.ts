import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { COMPTES_PAR_DEFAUT, LIBELLES_COMPTES, LIBELLES_RETENUES, SEUILS_PAR_DEFAUT, VALIDATION_REGLES } from "@/lib/compta/parametres";
import { chargerParametres } from "@/lib/compta/serveur";

// Paramètres comptables d'un dossier : comptes par défaut, TVA, seuils de révision, plan strict.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  return NextResponse.json({ parametres: await chargerParametres(clientId), defauts: { comptes: COMPTES_PAR_DEFAUT, seuils: SEUILS_PAR_DEFAUT }, libelles: LIBELLES_COMPTES, libellesRetenues: LIBELLES_RETENUES, validation: VALIDATION_REGLES });
}

const cles = Object.keys(COMPTES_PAR_DEFAUT) as [string, ...string[]];
const schema = z.object({
  clientId: zId,
  comptes: z.record(z.enum(cles), z.string().regex(/^[1-9]\d{1,11}$/)).optional(),
  tauxTVA: z.number().min(0).max(30).nullable().optional(),
  seuils: z.object({ joursTiersAnciens: z.number().int().min(30).max(730).optional(), tvaMin: z.number().min(0).max(1).optional(), tvaMax: z.number().min(1).max(3).optional(), seuilSignification: z.number().min(0).max(1e13).optional(), seuilInsignifiant: z.number().min(0).max(1e13).optional() }).optional(),
  planStrict: z.boolean().optional(),
  structure: z.enum(["SOCIETE", "EBNL", "GIE"]).nullable().optional(),
  fiscalite: z.object({ prorata: z.number().min(0).max(100), regimeTVA: z.enum(["DEBITS", "ENCAISSEMENTS"]), tauxRetenues: z.record(z.string(), z.number().min(0).max(50)) }).optional(),
});

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, ...data } = p.data;
  if (!(await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (data.planStrict && !(await prisma.compteDossier.count({ where: { clientId } }))) return NextResponse.json({ error: "Initialisez d'abord le plan de comptes du dossier." }, { status: 409 });
  const existant = await prisma.parametresCompta.findFirst({ where: { clientId } });
  // Fusion : les réglages enregistrés ailleurs (échéancier des acomptes, seuil de signification) ne sont pas effacés.
  if (existant && data.fiscalite) data.fiscalite = { ...((existant.fiscalite as object) ?? {}), ...data.fiscalite };
  if (existant && data.seuils) data.seuils = { ...((existant.seuils as object) ?? {}), ...data.seuils };
  if (existant) await prisma.parametresCompta.update({ where: { id: existant.id }, data });
  else await prisma.parametresCompta.create({ data: { ...data, clientId, cabinetId: session.cabinetId } });
  return NextResponse.json({ parametres: await chargerParametres(clientId) });
}
