import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { stockerPiece } from "@/lib/stockage-pieces";
import { prioriteCourrier, TYPES_COURRIER } from "@/lib/secretariat/courrier";
import { analyserCourrier, clientsPourRapprochement, FORMATS_COURRIER, parDate, rapprocher, TAILLE_MAX_COURRIER } from "@/lib/secretariat/serveur";
import { nomsClients } from "@/lib/cac/serveur";
import { listeClients } from "@/lib/financement/serveur";
import { prismaSystem } from "@/lib/prisma";

// GET : registre du courrier (filtre statut, client), clients et membres pour l'affectation.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const statut = u.searchParams.get("statut");
  const clientId = u.searchParams.get("clientId");
  const where = { cabinetId: session.cabinetId, ...(statut === "OUVERT" ? { statut: { in: ["A_TRAITER", "EN_COURS"] } } : statut ? { statut } : {}), ...(clientId ? { clientId } : {}) };
  const [courriers, clients, membres] = await Promise.all([
    prisma.courrier.findMany({ where, orderBy: { recuLe: "desc" }, take: 500, omit: { texte: true } }),
    listeClients(session.cabinetId),
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true }, select: { id: true, firstName: true, lastName: true, email: true }, take: 300 }),
  ]);
  const noms = await nomsClients(session.cabinetId, courriers.map((c) => c.clientId).filter((x): x is string => Boolean(x)));
  return NextResponse.json({
    types: TYPES_COURRIER, clients,
    membres: membres.map((m) => ({ id: m.id, nom: [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email })),
    courriers: courriers.map((c) => ({ ...c, storageKey: undefined, aFichier: Boolean(c.storageKey), client: c.clientId ? noms.get(c.clientId) ?? null : null })),
  });
}

// POST (multipart) : enregistre un courrier, avec fichier facultatif ; « analyser=1 » demande la lecture par l'IA.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Formulaire invalide." }, { status: 400 });
  const champ = (k: string, n = 500) => String(form.get(k) ?? "").trim().slice(0, n);
  const fichier = form.get("fichier");
  let piece: { contenu: Buffer; mimeType: string; nom: string } | null = null;
  if (fichier instanceof File && fichier.size > 0) {
    if (fichier.size > TAILLE_MAX_COURRIER) return NextResponse.json({ error: "Fichier trop lourd (15 Mo au plus)." }, { status: 413 });
    if (!FORMATS_COURRIER.includes(fichier.type)) return NextResponse.json({ error: "Format accepté : PDF, JPEG, PNG ou WebP." }, { status: 415 });
    piece = { contenu: Buffer.from(await fichier.arrayBuffer()), mimeType: fichier.type, nom: fichier.name.slice(0, 200) };
  }
  const texte = champ("texte", 20000);
  const { analyse, message } = champ("analyser") === "1" ? await analyserCourrier({ texte, fichier: piece ?? undefined }) : { analyse: null, message: undefined };
  const clients = await clientsPourRapprochement(session.cabinetId);
  const clientSaisi = champ("clientId", 24);
  const suggestion = clientSaisi ? null : rapprocher(analyse, texte, clients);
  const clientId = clientSaisi && clients.some((c) => c.id === clientSaisi) ? clientSaisi : suggestion?.clientId ?? null;
  const type = champ("type", 40) || analyse?.type || "AUTRE";
  const echeance = parDate(champ("echeance", 10)) ?? parDate(analyse?.echeance ?? "");
  const stocke = piece ? await stockerPiece(piece.contenu, piece.nom, piece.mimeType, { cabinetId: session.cabinetId, origine: "courrier" }) : null;
  const numero = (await prisma.courrier.count({ where: { cabinetId: session.cabinetId } })) + 1;
  const c = await prisma.courrier.create({ data: {
    cabinetId: session.cabinetId, sens: champ("sens") === "SORTANT" ? "SORTANT" : "ENTRANT", recuLe: parDate(champ("recuLe", 10)) ?? new Date(),
    expediteur: champ("expediteur", 200) || analyse?.expediteur || "", objet: champ("objet", 300) || analyse?.objet || "",
    type: TYPES_COURRIER.some((t) => t.cle === type) ? type : "AUTRE", clientId, resume: analyse?.resume || null, texte: texte || null, echeance,
    priorite: prioriteCourrier(type, echeance, new Date()), storageKey: stocke?.cle ?? null, nomFichier: piece?.nom ?? null, mimeType: piece?.mimeType ?? null,
    analyseIA: analyse ? { ...analyse, rapprochement: suggestion } : undefined, numero, creeParId: session.id,
  } });
  return NextResponse.json({ courrier: { ...c, storageKey: undefined }, suggestion, message }, { status: 201 });
}
