import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { completer, extraireJson, isLLMConfigured, MESSAGE_LLM_NON_CONFIGURE } from "@/lib/llm";
import { CONSIGNE_COMPTE_RENDU, normaliserCompteRendu, texteCompteRendu, type CompteRendu } from "@/lib/secretariat/compte-rendu";
import { erreurZod } from "@/lib/cac/serveur";
import { nomClient, OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const action = z.object({ action: z.string().max(500), responsable: z.string().max(120), echeance: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/) });
const corps = z.discriminatedUnion("mode", [
  // Rédaction par l'IA à partir des notes. Le consentement des participants à l'usage de leurs propos est demandé.
  z.object({ mode: z.literal("rediger"), notes: z.string().trim().min(20).max(30000), consentement: z.literal(true) }),
  z.object({ mode: z.literal("enregistrer"), resume: z.string().max(3000), decisions: z.array(z.string().max(500)).max(30), actions: z.array(action).max(30), valide: z.boolean().optional() }),
  z.object({ mode: z.literal("statut"), status: z.enum(["PLANIFIE", "TERMINE", "ANNULE"]) }),
]);

async function texteDe(cabinetId: string, m: { title: string; startTime: Date; clientId: string | null }, cr: CompteRendu) {
  const [cabinet, client] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true } }),
    m.clientId ? prisma.client.findFirst({ where: { id: m.clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true } }) : null,
  ]);
  return texteCompteRendu({ titre: m.title, date: m.startTime.toLocaleDateString("fr-FR", { timeZone: "UTC" }), client: client ? nomClient(client) : "le client", cabinet: cabinet?.nom ?? "", cr });
}

export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id) || !session.cabinetId) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const m = await prisma.meeting.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, title: true, startTime: true, clientId: true, compteRendu: true } });
  if (!m) return NextResponse.json({ error: "Réunion introuvable." }, { status: 404 });

  if (p.data.mode === "statut") {
    await prisma.meeting.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { status: p.data.status } });
    return NextResponse.json({ ok: true });
  }
  let cr: CompteRendu;
  if (p.data.mode === "rediger") {
    if (!isLLMConfigured()) return NextResponse.json({ error: MESSAGE_LLM_NON_CONFIGURE }, { status: 503 });
    try {
      const t = await completer(CONSIGNE_COMPTE_RENDU, `Réunion : ${m.title}\nNotes :\n"""\n${p.data.notes}\n"""`, { json: true, maxTokens: 1500, fonction: "secretariat-compte-rendu", qualite: "standard" });
      cr = normaliserCompteRendu(JSON.parse(extraireJson(t)));
    } catch {
      return NextResponse.json({ error: "La rédaction du compte rendu a échoué ; réessayez." }, { status: 502 });
    }
  } else {
    cr = normaliserCompteRendu(p.data);
  }
  const valide = p.data.mode === "enregistrer" && p.data.valide === true;
  await prisma.meeting.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { compteRendu: { ...cr, brouillon: !valide, majLe: new Date().toISOString(), parId: session.id, ...(valide ? { valideLe: new Date().toISOString() } : {}) }, ...(valide ? { status: "TERMINE" } : {}) } });
  return NextResponse.json({ compteRendu: cr, texte: await texteDe(session.cabinetId, m, cr), valide });
}

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id) || !session.cabinetId) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const m = await prisma.meeting.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, title: true, startTime: true, clientId: true, compteRendu: true } });
  if (!m) return NextResponse.json({ error: "Réunion introuvable." }, { status: 404 });
  const cr = m.compteRendu ? normaliserCompteRendu(m.compteRendu) : null;
  return NextResponse.json({ compteRendu: m.compteRendu, texte: cr ? await texteDe(session.cabinetId, m, cr) : null });
}
