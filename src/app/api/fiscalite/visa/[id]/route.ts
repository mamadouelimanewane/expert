import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { controlerEtats } from "@/lib/audit/controle-etats";
import { avancementVisa, CONCLUSION_PAR_DEFAUT, obstaclesVisa, PROGRAMME_VISA, texteAttestation, type EtatControle, type PointVisa } from "@/lib/fiscalite/visa-ci";
import { nomClient, OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };

/** Contrôles automatiques sur la balance de l'exercice (lignes validées). */
async function controlesAutomatiques(clientId: string, exercice: number) {
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true }, take: 300000 });
  if (!lignes.length) return null;
  const parCompte = new Map<string, number>();
  let totalDebit = 0, totalCredit = 0;
  for (const l of lignes) { parCompte.set(l.compte, (parCompte.get(l.compte) ?? 0) + (l.debit || 0) - (l.credit || 0)); totalDebit += l.debit || 0; totalCredit += l.credit || 0; }
  const soldes = [...parCompte.entries()].map(([compte, solde]) => ({ compte, solde })).filter((s) => Math.abs(s.solde) >= 1);
  return { lignes: lignes.length, controles: controlerEtats(soldes, { totalDebit, totalCredit }) };
}

/** Texte de l'attestation, reconstruit à l'identique à partir des données de la mission visée. */
async function attestationDe(m: { clientId: string; exercice: number; conclusion: string | null; viseLe: Date | null; viseParId: string | null }, cabinetId: string | null) {
  const [client, cabinet, expert] = await Promise.all([
    prisma.client.findFirst({ where: { id: m.clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true } }),
    cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
    m.viseParId ? prismaSystem.user.findUnique({ where: { id: m.viseParId }, select: { firstName: true, lastName: true, email: true } }) : null,
  ]);
  return texteAttestation({
    cabinet: cabinet?.raisonSociale || cabinet?.nom || "Le cabinet",
    expert: [expert?.firstName, expert?.lastName].filter(Boolean).join(" ") || expert?.email || "l'expert-comptable",
    entite: client ? nomClient(client) : "l'entité", exercice: m.exercice,
    conclusion: m.conclusion || CONCLUSION_PAR_DEFAUT,
    date: (m.viseLe ?? new Date()).toLocaleDateString("fr-FR", { timeZone: "UTC" }),
  });
}

async function charger(id: string, cabinetId: string | null) {
  return prisma.missionVisa.findFirst({ where: { id, cabinetId } });
}

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const m = await charger(id, session.cabinetId);
  if (!m) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
  const client = await prisma.client.findFirst({ where: { id: m.clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true, formeJuridique: true } });
  const controles = m.controles as Record<string, { etat: EtatControle; note?: string }> | null;
  const points = (m.points as PointVisa[] | null) ?? [];
  return NextResponse.json({
    mission: m, client: client ? nomClient(client) : "Client", programme: PROGRAMME_VISA,
    avancement: avancementVisa(controles, points), obstacles: obstaclesVisa(controles, points),
    automatiques: await controlesAutomatiques(m.clientId, m.exercice),
    attestation: m.statut === "VISE" ? await attestationDe(m, session.cabinetId) : null,
    conclusionParDefaut: CONCLUSION_PAR_DEFAUT, peutSigner: session.role === "ADMIN" || session.role === "EXPERT",
  });
}

const etat = z.enum(["A_FAIRE", "OK", "ANOMALIE", "SANS_OBJET"]);
const corps = z.object({
  controle: z.object({ cle: z.string().max(40), etat, note: z.string().trim().max(2000).optional() }).optional(),
  ajouterPoint: z.object({ texte: z.string().trim().min(1).max(2000), gravite: z.enum(["MINEUR", "SIGNIFICATIF", "BLOQUANT"]) }).optional(),
  majPoint: z.object({ id: z.string().max(60), resolu: z.boolean().optional(), reponse: z.string().trim().max(2000).optional() }).optional(),
  conclusion: z.string().trim().max(4000).optional(),
  action: z.enum(["VISER", "REFUSER", "ROUVRIR"]).optional(),
});

// PUT : avancement du programme, points relevés, conclusion ; VISER émet l'attestation (expert ou administrateur).
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const m = await charger(id, session.cabinetId);
  if (!m) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
  const b = p.data;
  if (m.statut === "VISE" && b.action !== "ROUVRIR") return NextResponse.json({ error: "Mission visée : rouvrez-la pour la modifier (l'attestation émise sera annulée)." }, { status: 409 });
  const controles = { ...((m.controles as Record<string, { etat: EtatControle; note?: string }> | null) ?? {}) };
  let points = [...((m.points as PointVisa[] | null) ?? [])];
  if (b.controle) {
    if (!PROGRAMME_VISA.some((c) => c.cle === b.controle!.cle)) return NextResponse.json({ error: "Contrôle inconnu." }, { status: 400 });
    controles[b.controle.cle] = { etat: b.controle.etat, note: b.controle.note ?? controles[b.controle.cle]?.note };
  }
  if (b.ajouterPoint) points.push({ id: randomUUID(), texte: b.ajouterPoint.texte, gravite: b.ajouterPoint.gravite, resolu: false });
  if (b.majPoint) points = points.map((x) => (x.id === b.majPoint!.id ? { ...x, ...(b.majPoint!.resolu !== undefined ? { resolu: b.majPoint!.resolu } : {}), ...(b.majPoint!.reponse !== undefined ? { reponse: b.majPoint!.reponse } : {}) } : x));
  const data: Record<string, unknown> = { controles, points, ...(b.conclusion !== undefined ? { conclusion: b.conclusion } : {}) };
  let attestation: string | null = null;
  if (b.action) {
    if (session.role !== "ADMIN" && session.role !== "EXPERT") return NextResponse.json({ error: "Seul un expert-comptable peut viser, refuser ou rouvrir la mission." }, { status: 403 });
    if (b.action === "VISER") {
      const obstacles = obstaclesVisa(controles, points);
      if (obstacles.length) return NextResponse.json({ error: obstacles.join(" ") }, { status: 409 });
      const maintenant = new Date();
      const conclusion = (b.conclusion ?? m.conclusion ?? CONCLUSION_PAR_DEFAUT) || CONCLUSION_PAR_DEFAUT;
      attestation = await attestationDe({ clientId: m.clientId, exercice: m.exercice, conclusion, viseLe: maintenant, viseParId: session.id }, session.cabinetId);
      Object.assign(data, { statut: "VISE", viseLe: maintenant, viseParId: session.id, conclusion, empreinte: createHash("sha256").update(attestation).digest("hex") });
    } else if (b.action === "REFUSER") Object.assign(data, { statut: "REFUSE", viseLe: null, viseParId: null, empreinte: null });
    else Object.assign(data, { statut: "EN_COURS", viseLe: null, viseParId: null, empreinte: null });
  } else if (m.statut !== "VISE") data.statut = avancementVisa(controles, points).peutViser ? "PRET" : "EN_COURS";
  await prisma.missionVisa.updateMany({ where: { id, cabinetId: session.cabinetId }, data });
  return NextResponse.json({ ok: true, attestation, avancement: avancementVisa(controles, points) });
}
