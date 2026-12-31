import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refuserSiNonHabilite } from "@/lib/compta/droits";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { creerEcriture, ligneSchema } from "@/lib/compta/serveur";

const schema = z.object({ clientId: zId, journal: z.string().trim().min(1).max(6), date: z.string().min(8), piece: z.string().trim().max(60).nullable().optional(), libelle: z.string().trim().min(1).max(200), lignes: z.array(ligneSchema).min(2).max(200), valider: z.boolean().default(false), etablissementId: zId.nullable().optional(), documentId: z.string().regex(/^[a-f0-9]{24}$/i).nullable().optional() });

// Écritures d'un dossier, avec leurs lignes.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  const where = { clientId, exercice, ...(u.searchParams.get("journal") ? { journal: u.searchParams.get("journal")! } : {}), ...(u.searchParams.get("periode") ? { periode: u.searchParams.get("periode")! } : {}), ...(u.searchParams.get("etablissement") ? { etablissementId: u.searchParams.get("etablissement") === "SIEGE" ? null : u.searchParams.get("etablissement")! } : {}), ...(u.searchParams.get("statut") === "A_VALIDER" ? { statut: "BROUILLON", soumiseLe: { not: null } } : u.searchParams.get("statut") === "RENVOYEE" ? { statut: "BROUILLON", motifRenvoi: { not: null }, soumiseLe: null } : u.searchParams.get("statut") ? { statut: u.searchParams.get("statut")! } : {}) };
  const recherche = u.searchParams.get("recherche")?.trim();
  const page = Math.max(1, Number(u.searchParams.get("page")) || 1), parPage = 200;
  const whereR = recherche ? { ...where, OR: [{ libelle: { contains: recherche, mode: "insensitive" as const } }, { piece: { contains: recherche, mode: "insensitive" as const } }] } : where;
  const [ecritures, total, nbBrouillons, nbSoumises] = await Promise.all([
    prisma.ecritureComptable.findMany({ where: whereR, orderBy: [{ date: "desc" }, { numero: "desc" }], skip: (page - 1) * parPage, take: parPage }),
    prisma.ecritureComptable.count({ where: whereR }),
    prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON" } }),
    prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON", soumiseLe: { not: null } } }),
  ]);
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecritures.map((e) => e.id) } } });
  return NextResponse.json({ ecritures: ecritures.map((e) => ({ ...e, lignes: lignes.filter((l) => l.ecritureId === e.id) })), total, nbBrouillons, nbSoumises, page, pages: Math.max(1, Math.ceil(total / parPage)) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const refus = await refuserSiNonHabilite(p.data.clientId, session, p.data.valider ? "validation" : "saisie", undefined, p.data.lignes) ?? (p.data.valider ? await refuserSiNonHabilite(p.data.clientId, session, "saisie") : null);
  if (refus) return refus;
  if (p.data.valider && session.role === "ASSISTANT") return NextResponse.json({ error: "La validation revient à un collaborateur, un expert ou un administrateur." }, { status: 403 });
  if (p.data.documentId) {
    if (!(await prisma.document.findFirst({ where: { id: p.data.documentId, clientId: p.data.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Pièce introuvable dans ce dossier." }, { status: 404 });
    if (await prisma.ecritureComptable.findFirst({ where: { documentId: p.data.documentId }, select: { id: true } })) return NextResponse.json({ error: "Cette pièce est déjà comptabilisée." }, { status: 409 });
  }
  if (p.data.etablissementId && !(await prisma.etablissement.findFirst({ where: { id: p.data.etablissementId, clientId: p.data.clientId, actif: true }, select: { id: true } }))) return NextResponse.json({ error: "Établissement inconnu ou inactif dans ce dossier." }, { status: 400 });
  const r = await creerEcriture({ ...p.data, cabinetId: session.cabinetId, userId: session.id, origine: p.data.documentId ? "PIECE" : "SAISIE" });
  if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" "), erreurs: r.erreurs }, { status: 400 });
  return NextResponse.json({ ecriture: r.ecriture }, { status: 201 });
}
