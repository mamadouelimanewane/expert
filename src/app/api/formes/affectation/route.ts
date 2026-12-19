import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { codeForme, FORMES_JURIDIQUES } from "@/lib/formes/catalogue";
import { affectationCoop, repartitionQuotePart, resultatDepuisEcritures } from "@/lib/formes/groupements";

async function contexte(clientId: string, exercice: number) {
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { formeJuridique: true } });
  if (!client) return null;
  const code = codeForme(client.formeJuridique);
  const [ecritures, membres, enregistree] = await Promise.all([
    prisma.tpeJournal.findMany({ where: { clientId, date: { startsWith: String(exercice) }, status: { in: ["APPROVED", "EXPORTED"] } }, select: { debitCompte: true, creditCompte: true, montant: true }, take: 50_000 }),
    prisma.membreEntite.findMany({ where: { clientId } }),
    prisma.affectationResultat.findFirst({ where: { clientId, exercice } }),
  ]);
  return { code, mode: code ? FORMES_JURIDIQUES[code].affectation : "AUCUNE", calcule: resultatDepuisEcritures(ecritures.map((e) => ({ debitCompte: e.debitCompte ?? "", creditCompte: e.creditCompte ?? "", montant: e.montant ?? 0 }))), membres, enregistree };
}

// Affectation du résultat : répartition entre membres (GIE, sociétés de personnes) ou ristournes (coopératives).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear() - 1;
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const c = await contexte(clientId, exercice);
  if (!c) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  return NextResponse.json({ exercice, mode: c.mode, resultatEcritures: c.calcule, enregistree: c.enregistree });
}

const schema = z.object({
  clientId: z.string().min(1), exercice: z.number().int().min(2000).max(2100), resultat: z.number(),
  parametres: z.object({ reservePct: z.number().min(0).max(100), tauxInteretParts: z.number().min(0).max(100), ristournePct: z.number().min(0).max(100) }).optional(),
  operations: z.record(z.string(), z.number().min(0)).optional(), valider: z.boolean().default(false),
});

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, resultat, parametres, operations, valider } = p.data;
  if (valider && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "La validation revient à un expert ou un administrateur." }, { status: 403 });
  const c = await contexte(clientId, exercice);
  if (!c) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (c.enregistree?.validee) return NextResponse.json({ error: "L'affectation de cet exercice est déjà validée." }, { status: 409 });
  let details: unknown;
  if (c.mode === "QUOTE_PART") {
    const r = repartitionQuotePart(resultat, c.membres);
    if (!r.controle.ok) return NextResponse.json({ error: r.controle.message }, { status: 400 });
    details = r;
  } else if (c.mode === "RISTOURNE") {
    if (!parametres) return NextResponse.json({ error: "Paramètres des statuts requis (réserves, intérêt aux parts, ristournes)." }, { status: 400 });
    const r = affectationCoop(resultat, c.membres, operations ?? {}, parametres);
    if (r.erreur && resultat > 0) return NextResponse.json({ error: r.erreur }, { status: 400 });
    details = { ...r, parametres, operations };
  } else return NextResponse.json({ error: "Cette forme juridique n'a pas d'affectation à calculer ici." }, { status: 400 });
  const data = { mode: c.mode, resultat, details: details as object, validee: valider };
  const a = c.enregistree
    ? await prisma.affectationResultat.update({ where: { id: c.enregistree.id }, data })
    : await prisma.affectationResultat.create({ data: { ...data, clientId, exercice, cabinetId: session.cabinetId } });
  return NextResponse.json({ affectation: a });
}
