import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { lienWhatsApp, telephoneInternational, trierAppels } from "@/lib/secretariat/appels";
import { erreurZod, nomsClients } from "@/lib/cac/serveur";
import { listeClients } from "@/lib/financement/serveur";

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const depuis = new Date(Date.now() - 60 * 86_400_000);
  const [appels, clients, membres, cabinet] = await Promise.all([
    prisma.appelMessage.findMany({ where: { cabinetId: session.cabinetId, OR: [{ statut: { in: ["A_RAPPELER", "TRANSMIS"] } }, { recuLe: { gte: depuis } }] }, orderBy: { recuLe: "desc" }, take: 500 }),
    listeClients(session.cabinetId),
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true }, select: { id: true, firstName: true, lastName: true, email: true }, take: 300 }),
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { pays: true } }),
  ]);
  const noms = await nomsClients(session.cabinetId, appels.map((a) => a.clientId).filter((x): x is string => Boolean(x)));
  const pays = cabinet?.pays ?? "SN";
  return NextResponse.json({
    clients, membres: membres.map((m) => ({ id: m.id, nom: [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email })),
    appels: trierAppels(appels).map((a) => ({ ...a, client: a.clientId ? noms.get(a.clientId) ?? null : null, whatsapp: a.brouillon ? lienWhatsApp(telephoneInternational(a.telephone, pays), a.brouillon) : null, appeler: telephoneInternational(a.telephone, pays) })),
  });
}

const corps = z.object({
  nom: z.string().trim().min(1).max(160), telephone: z.string().trim().max(40).optional(), clientId: z.string().regex(/^[0-9a-f]{24}$/i).nullable().optional(),
  objet: z.string().trim().max(300).optional(), message: z.string().trim().max(4000).optional(),
  rappelerAvant: z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/).nullable().optional(), priorite: z.enum(["NORMALE", "HAUTE", "URGENTE"]).optional(),
  destinataireId: z.string().regex(/^[0-9a-f]{24}$/i).nullable().optional(),
});

// POST : saisie rapide d'un appel ou d'un message reçu ; le destinataire est notifié.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const d = p.data;
  if (d.clientId && !(await prisma.client.findFirst({ where: { id: d.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const a = await prisma.appelMessage.create({ data: {
    cabinetId: session.cabinetId, nom: d.nom, telephone: d.telephone || null, clientId: d.clientId ?? null, objet: d.objet ?? "", message: d.message ?? "",
    rappelerAvant: d.rappelerAvant ? new Date(d.rappelerAvant.length === 10 ? `${d.rappelerAvant}T17:00:00Z` : `${d.rappelerAvant}:00Z`) : null,
    priorite: d.priorite ?? "NORMALE", destinataireId: d.destinataireId ?? null, statut: d.destinataireId ? "TRANSMIS" : "A_RAPPELER", creeParId: session.id,
  } });
  if (d.destinataireId && d.destinataireId !== session.id) {
    await prisma.notification.create({ data: { cabinetId: session.cabinetId, userId: d.destinataireId, title: `Message de ${d.nom}`, message: [d.objet, d.message].filter(Boolean).join(" — ").slice(0, 500) || "À rappeler", type: "INFO", lien: "/secretariat/appels" } }).catch(() => {});
  }
  return NextResponse.json({ appel: a }, { status: 201 });
}
