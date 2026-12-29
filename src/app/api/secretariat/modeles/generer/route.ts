import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { MODELES_FOURNIS, remplirModele } from "@/lib/secretariat/modeles";
import { erreurZod } from "@/lib/cac/serveur";
import { nomClient } from "@/lib/financement/serveur";

const id24 = z.string().regex(/^[0-9a-f]{24}$/i);
const corps = z.object({
  modele: z.union([z.object({ fourni: z.string().max(40) }), z.object({ id: id24 })]),
  clientId: id24,
  // Texte final relu par l'utilisateur, à enregistrer au registre comme courrier sortant.
  enregistrer: z.object({ texte: z.string().trim().min(10).max(30000), objet: z.string().trim().max(300) }).optional(),
});

// POST : remplit un modèle avec les données du client ; avec « enregistrer », consigne le courrier sortant au registre.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true, address: true, formeJuridique: true, ninea: true, ifu: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });

  if (p.data.enregistrer) {
    const numero = (await prisma.courrier.count({ where: { cabinetId: session.cabinetId } })) + 1;
    const c = await prisma.courrier.create({ data: { cabinetId: session.cabinetId, sens: "SORTANT", recuLe: new Date(), expediteur: "Cabinet", objet: p.data.enregistrer.objet || "Courrier", type: "AUTRE", clientId: client.id, texte: p.data.enregistrer.texte, priorite: "NORMALE", statut: "TRAITE", numero, creeParId: session.id } });
    return NextResponse.json({ courrierId: c.id, numero }, { status: 201 });
  }

  let modele: { titre: string; corps: string } | undefined;
  if ("fourni" in p.data.modele) { const cle = p.data.modele.fourni; modele = MODELES_FOURNIS.find((m) => m.cle === cle); }
  else modele = (await prisma.modeleCourrier.findFirst({ where: { id: p.data.modele.id, cabinetId: session.cabinetId }, select: { titre: true, corps: true } })) ?? undefined;
  if (!modele) return NextResponse.json({ error: "Modèle introuvable." }, { status: 404 });
  const [cabinet, moi] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true, adresse: true, ville: true } }),
    prismaSystem.user.findUnique({ where: { id: session.id }, select: { firstName: true, lastName: true } }),
  ]);
  const r = remplirModele(modele.corps, {
    cabinet: { nom: cabinet?.raisonSociale || cabinet?.nom || "", adresse: cabinet?.adresse, ville: cabinet?.ville },
    client: { nom: nomClient(client), adresse: client.address, forme: client.formeJuridique, identifiant: client.ninea || client.ifu },
    expert: [moi?.firstName, moi?.lastName].filter(Boolean).join(" "), date: new Date(),
  });
  return NextResponse.json({ titre: modele.titre, ...r });
}
