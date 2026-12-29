import prisma from "@/lib/prisma";
import type { ConstatsAuto } from "@/lib/secretariat/accueil";

// Constats automatiques du parcours d'accueil, client par client (requêtes groupées).
export async function constatsAccueil(cabinetId: string, clientIds: string[]): Promise<Map<string, ConstatsAuto>> {
  if (!clientIds.length) return new Map();
  const [clients, lettres, demandes, forfaits] = await Promise.all([
    prisma.client.findMany({ where: { cabinetId, id: { in: clientIds } }, select: { id: true, email: true, phone: true, address: true, formeJuridique: true, ninea: true, ifu: true, kycStatus: true, portalEnabled: true, portalToken: true } }),
    prisma.engagementLetter.findMany({ where: { cabinetId, clientId: { in: clientIds }, status: "SIGNEE" }, select: { clientId: true } }),
    prisma.clientRequest.findMany({ where: { cabinetId, clientId: { in: clientIds }, statut: { not: "A_ENVOYER" } }, select: { clientId: true }, distinct: ["clientId"] }),
    prisma.facturationRecurrente.findMany({ where: { cabinetId, clientId: { in: clientIds }, actif: true }, select: { clientId: true } }),
  ]);
  const a = (l: { clientId: string }[]) => new Set(l.map((x) => x.clientId));
  const sl = a(lettres), sd = a(demandes), sf = a(forfaits);
  return new Map(clients.map((c) => [c.id, {
    FICHE: Boolean(c.email && c.phone && c.address && c.formeJuridique && (c.ninea || c.ifu)),
    KYC: c.kycStatus === "valid", LETTRE: sl.has(c.id), PIECES: sd.has(c.id), PORTAIL: Boolean(c.portalEnabled && c.portalToken), FORFAIT: sf.has(c.id),
  }]));
}
