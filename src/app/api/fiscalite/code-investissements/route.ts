import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { ETAPES_AGREMENT, evaluerCodeInvestissements, PIECES_AGREMENT, SOURCES_CODE_INVESTISSEMENTS } from "@/lib/fiscalite/code-investissements-sn";
import { clientDuCabinet, listeClients, OBJECT_ID } from "@/lib/financement/serveur";

// GET : clients sénégalais, dernière évaluation du client choisi, dernier seuil vérifié par le cabinet.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const clientId = new URL(req.url).searchParams.get("clientId");
  const [clients, derniere, historique] = await Promise.all([
    listeClients(session.cabinetId),
    prisma.evaluationClient.findFirst({ where: { cabinetId: session.cabinetId, type: "CODE_INVESTISSEMENTS_SN" }, orderBy: { createdAt: "desc" }, select: { reponses: true } }),
    clientId && OBJECT_ID.test(clientId) ? prisma.evaluationClient.findMany({ where: { cabinetId: session.cabinetId, clientId, type: "CODE_INVESTISSEMENTS_SN" }, orderBy: { createdAt: "desc" }, take: 10 }) : [],
  ]);
  const seuil = (derniere?.reponses as { seuilMinimum?: number | null } | undefined)?.seuilMinimum ?? null;
  return NextResponse.json({ clients: clients.filter((c) => c.pays === "SN"), seuilMinimum: seuil, historique, pieces: PIECES_AGREMENT, etapes: ETAPES_AGREMENT, sources: SOURCES_CODE_INVESTISSEMENTS });
}

const corps = z.object({
  clientId: z.string().regex(/^[0-9a-f]{24}$/i),
  seuilMinimum: z.number().finite().min(0).max(1e14).nullable(),
  reponses: z.object({
    montantProgramme: z.number().finite().min(0).max(1e14),
    activite: z.string().trim().max(300),
    negoce: z.boolean(),
    localisation: z.enum(["DAKAR", "AUTRE_REGION", ""]),
    nature: z.enum(["CREATION", "EXTENSION", "RENOUVELLEMENT", ""]),
    emploisPrevus: z.number().int().min(0).max(1e6),
    acquisitionsLocales: z.number().finite().min(0).max(1e14),
    importations: z.number().finite().min(0).max(1e14),
    engagementsSocialementResponsables: z.boolean(),
    projetStrategique: z.boolean(),
    investissementCommence: z.boolean(),
    piecesDisponibles: z.array(z.string().max(40)).max(20),
  }),
});

// POST : évalue le projet et conserve l'évaluation (réponses et résultat).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const client = await clientDuCabinet(session.cabinetId, p.data.clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const resultat = evaluerCodeInvestissements(p.data.reponses, p.data.seuilMinimum);
  if (resultat.statut === "INCOMPLET") return NextResponse.json({ resultat });
  const e = await prisma.evaluationClient.create({ data: { cabinetId: session.cabinetId, clientId: client.id, type: "CODE_INVESTISSEMENTS_SN", reponses: { ...p.data.reponses, seuilMinimum: p.data.seuilMinimum }, resultat: resultat as object, creeParId: session.id } });
  return NextResponse.json({ resultat, evaluation: e });
}
