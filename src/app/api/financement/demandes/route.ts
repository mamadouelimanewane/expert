import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { GUICHETS, syntheseDemandes } from "@/lib/financement/guichets";
import { enDate, schemaDemande } from "@/lib/financement/demandes-schema";
import { clientDuCabinet, listeClients, OBJECT_ID } from "@/lib/financement/serveur";

// GET : demandes de financement suivies par le cabinet (toutes, ou celles d'un client).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const clientId = new URL(req.url).searchParams.get("clientId");
  const nature = new URL(req.url).searchParams.get("nature");
  const where = { cabinetId: session.cabinetId, ...(clientId && OBJECT_ID.test(clientId) ? { clientId } : {}), ...(nature ? { nature } : {}) };
  const [demandes, clients] = await Promise.all([
    prisma.demandeFinancement.findMany({ where, orderBy: { updatedAt: "desc" }, take: 1000 }),
    listeClients(session.cabinetId),
  ]);
  const noms = new Map(clients.map((c) => [c.id, c.nom]));
  return NextResponse.json({
    demandes: demandes.map((d) => ({ ...d, client: noms.get(d.clientId) ?? "Client" })),
    synthese: syntheseDemandes(demandes, new Date()),
    clients,
  });
}

// POST : nouvelle demande, depuis le catalogue des guichets ou saisie libre.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schemaDemande.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const d = p.data;
  if (!(await clientDuCabinet(session.cabinetId, d.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const g = d.guichet ? GUICHETS.find((x) => x.code === d.guichet) : undefined;
  const organisme = d.organisme || g?.organisme;
  if (!organisme) return NextResponse.json({ error: "Indiquez l'organisme." }, { status: 400 });
  const nature = d.nature ?? (g ? (["ACCOMPAGNEMENT", "BOURSE"].includes(g.nature) ? "AUTRE" : g.nature) : "BANQUE");
  const statut = d.statut ?? "A_PREPARER";
  const demande = await prisma.demandeFinancement.create({ data: {
    cabinetId: session.cabinetId, clientId: d.clientId, dossierCreditId: d.dossierCreditId ?? null, guichet: g?.code ?? null,
    nature: nature as string, organisme, objet: d.objet ?? (g ? g.nom : ""), montant: d.montant ?? 0, statut,
    deposeeLe: enDate(d.deposeeLe) ?? null, prochaineRelance: enDate(d.prochaineRelance) ?? null, contact: d.contact ?? null, notes: d.notes ?? null,
    historique: [{ le: new Date().toISOString(), statut, note: "Demande créée", parId: session.id }], creeParId: session.id,
  } });
  return NextResponse.json({ demande }, { status: 201 });
}
