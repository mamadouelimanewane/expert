import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { controlerDemande, joursDecomptes, soldeConges } from "@/lib/rh/conges";
import { chargerParametres, dossierInterne, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

// GET : demandes de congé. Direction : toutes ; responsable : son équipe ; collaborateur : les siennes.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  const annee = Number(new URL(req.url).searchParams.get("annee")) || new Date().getUTCFullYear();
  const direction = estDirection(session, p);
  const equipe = Object.entries(p.responsables).filter(([, r]) => r === session.id).map(([u]) => u);
  const users = await personnelDuCabinet(session.cabinetId);
  const visibles = direction ? users.map((u) => u.id) : [session.id, ...equipe];
  const demandes = await prisma.demandeConge.findMany({ where: { cabinetId: session.cabinetId, userId: { in: visibles }, debut: { lte: new Date(Date.UTC(annee, 11, 31)) }, fin: { gte: new Date(Date.UTC(annee, 0, 1)) } }, orderBy: { debut: "asc" }, take: 2000 });
  const noms = Object.fromEntries(users.map((u) => [u.id, u.name || u.email]));
  return NextResponse.json({ demandes: demandes.map((d) => ({ ...d, nom: noms[d.userId] ?? "" })), peutValider: direction || equipe.length > 0, direction, moi: session.id, personnel: users.filter((u) => visibles.includes(u.id)).map((u) => ({ id: u.id, nom: noms[u.id] })) });
}

const corps = z.object({
  userId: z.string().regex(/^[0-9a-f]{24}$/).optional(),
  type: z.string().min(1).max(30),
  debut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  demiJourneeDebut: z.boolean().default(false), demiJourneeFin: z.boolean().default(false),
  motif: z.string().trim().max(500).optional(),
  simulation: z.boolean().default(false),
});

// POST : nouvelle demande (pour soi, ou pour un collaborateur par la direction). simulation=true : calcule sans enregistrer.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: r.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = r.data;
  const userId = b.userId ?? session.id;
  if (userId !== session.id && !estDirection(session, p)) return NextResponse.json({ error: "Vous ne pouvez saisir une demande que pour vous-même." }, { status: 403 });
  if (!(await prisma.user.findFirst({ where: { id: userId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Collaborateur introuvable." }, { status: 404 });
  const jours = joursDecomptes(b.debut, b.fin, p, b.demiJourneeDebut, b.demiJourneeFin);
  const dossier = await dossierInterne(session.cabinetId, false);
  const e = dossier ? await prisma.employee.findFirst({ where: { cabinetId: session.cabinetId, clientId: dossier.id, userId }, select: { soldeCongesInitial: true, dateEmbauche: true, dateSortie: true } }) : null;
  const autres = await prisma.demandeConge.findMany({ where: { cabinetId: session.cabinetId, userId }, select: { id: true, userId: true, type: true, debut: true, fin: true, jours: true, statut: true } });
  const solde = soldeConges(p, { soldeCongesInitial: e?.soldeCongesInitial ?? 0, dateEmbauche: e?.dateEmbauche ?? null, dateSortie: e?.dateSortie ?? null }, autres);
  const demande = { userId, type: b.type, debut: b.debut, fin: b.fin, jours, statut: "DEMANDEE" };
  const c = controlerDemande(p, demande, autres, solde.tauxManquant ? null : solde.solde);
  if (solde.tauxManquant) c.alertes.push("Le taux d'acquisition des congés n'est pas encore paramétré : le solde n'est pas contrôlé.");
  if (b.simulation || c.erreurs.length) return NextResponse.json({ jours, solde, ...c }, { status: c.erreurs.length && !b.simulation ? 400 : 200 });
  const d = await prisma.demandeConge.create({ data: { cabinetId: session.cabinetId, userId, type: b.type, debut: new Date(`${b.debut}T00:00:00Z`), fin: new Date(`${b.fin}T00:00:00Z`), jours, motif: b.motif ?? null } });
  return NextResponse.json({ demande: d, jours, solde, ...c }, { status: 201 });
}
