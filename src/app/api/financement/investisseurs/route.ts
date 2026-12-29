import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { evaluerDiagnostic, preRemplir, QUESTIONS_DIAGNOSTIC, type ReponseDiagnostic } from "@/lib/financement/pret-investisseur";
import { clientDuCabinet, listeClients } from "@/lib/financement/serveur";

// GET : questions, dernier diagnostic du client (ou pré-remplissage depuis sa fiche).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const clientId = new URL(req.url).searchParams.get("clientId");
  const clients = await listeClients(session.cabinetId);
  if (!clientId) return NextResponse.json({ clients, questions: QUESTIONS_DIAGNOSTIC });
  const client = await clientDuCabinet(session.cabinetId, clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const dernier = await prisma.evaluationClient.findFirst({ where: { cabinetId: session.cabinetId, clientId, type: "PRET_INVESTISSEUR" }, orderBy: { createdAt: "desc" } });
  const reponses = (dernier?.reponses as Record<string, ReponseDiagnostic> | undefined) ?? preRemplir(client);
  return NextResponse.json({ clients, questions: QUESTIONS_DIAGNOSTIC, reponses, resultat: evaluerDiagnostic(reponses), enregistreLe: dernier?.createdAt ?? null, preRempli: !dernier });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), reponses: z.record(z.string().max(40), z.enum(["OUI", "PARTIEL", "NON"])) });

// POST : enregistre le diagnostic (un historique par client permet de mesurer le progrès).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, p.data.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const reponses = Object.fromEntries(Object.entries(p.data.reponses).filter(([k]) => QUESTIONS_DIAGNOSTIC.some((q) => q.cle === k)));
  const resultat = evaluerDiagnostic(reponses);
  await prisma.evaluationClient.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, type: "PRET_INVESTISSEUR", reponses, resultat: resultat as object, creeParId: session.id } });
  return NextResponse.json({ resultat });
}
