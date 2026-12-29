import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { preparerControle } from "@/lib/secretariat/controle-fiscal";
import { categorieDocument, CATEGORIES, type Categorie } from "@/lib/secretariat/conservation";
import { parDate } from "@/lib/secretariat/serveur";
import { listeClients, nomClient, OBJECT_ID } from "@/lib/financement/serveur";

// GET ?clientId&debut=AAAA-MM-JJ&fin=AAAA-MM-JJ : dossier de préparation d'un contrôle fiscal sur la période.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  if (!clientId) return NextResponse.json({ clients: await listeClients(session.cabinetId) });
  const debut = parDate(u.searchParams.get("debut")), fin = parDate(u.searchParams.get("fin"));
  if (!OBJECT_ID.test(clientId) || !debut || !fin || debut > fin) return NextResponse.json({ error: "Client et période requis (début avant fin)." }, { status: 400 });
  if (fin.getTime() - debut.getTime() > 6 * 366 * 86_400_000) return NextResponse.json({ error: "Période de six ans au plus." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const debutP = `${debut.toISOString().slice(0, 7)}`, finP = `${fin.toISOString().slice(0, 7)}`;
  const [declarations, tvaAvant, documents] = await Promise.all([
    prisma.taxDeclaration.findMany({ where: { cabinetId: session.cabinetId, clientId, period: { gte: debutP, lte: `${finP}-99` } }, select: { id: true, type: true, period: true, status: true, dueDate: true, submittedDate: true, reference: true, amount: true, accuseDepot: true }, orderBy: [{ period: "asc" }, { type: "asc" }], take: 2000 }),
    prisma.taxDeclaration.count({ where: { cabinetId: session.cabinetId, clientId, type: "TVA" } }),
    prisma.document.findMany({ where: { cabinetId: session.cabinetId, clientId, createdAt: { gte: debut, lte: new Date(fin.getTime() + 400 * 86_400_000) } }, select: { type: true, originalName: true }, take: 5000 }),
  ]);
  const parCategorie = new Map<Categorie, number>();
  for (const d of documents) { const c = categorieDocument(d.type, d.originalName); parCategorie.set(c, (parCategorie.get(c) ?? 0) + 1); }
  const r = preparerControle({ debut: debut.toISOString().slice(0, 10), fin: fin.toISOString().slice(0, 10), assujettiTva: tvaAvant > 0, declarations: declarations.map((d) => ({ type: d.type, period: d.period, status: d.status, dueDate: d.dueDate, submittedDate: d.submittedDate, reference: d.reference, accuse: Boolean(d.accuseDepot) })) });
  return NextResponse.json({
    client: nomClient(client), periode: { debut, fin }, ...r,
    declarations: declarations.map((d) => ({ ...d, accuseDepot: undefined, accuse: Boolean(d.accuseDepot) })),
    documents: (Object.keys(CATEGORIES) as Categorie[]).map((c) => ({ categorie: c, libelle: CATEGORIES[c].libelle, nombre: parCategorie.get(c) ?? 0 })),
  });
}
