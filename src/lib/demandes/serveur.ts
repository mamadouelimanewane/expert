import { prismaSystem } from "@/lib/prisma";
import { canalClient, publierMessage } from "@/lib/messagerie/serveur";
import { messageRelance, relanceDue } from "./modeles";

/** Auteur des messages automatiques : l'utilisateur qui agit, sinon l'administrateur du cabinet. */
async function auteurCabinet(cabinetId: string, userId: string | null) {
  if (userId) return { type: "STAFF" as const, id: userId, nom: "Cabinet" };
  const admin = await prismaSystem.user.findFirst({ where: { cabinetId, role: "ADMIN", isActive: true }, select: { id: true } });
  return admin ? { type: "STAFF" as const, id: admin.id, nom: "Cabinet (relance automatique)" } : null;
}

export async function prevenirClient(cabinetId: string, clientId: string, userId: string, nombre: number) {
  try {
    const canal = await canalClient(cabinetId, clientId, userId);
    if (!canal) return;
    await publierMessage({ cabinetId, canal, auteur: { type: "STAFF", id: userId, nom: "Cabinet" }, contenu: `Nous avons ${nombre > 1 ? `${nombre} nouvelles demandes` : "une nouvelle demande"} pour vous. Retrouvez-les dans votre espace, onglet « Demandes ».` });
  } catch (e) { console.error("Notification demandes impossible:", e); }
}

export async function relancerClient(cabinetId: string, clientId: string, userId: string | null) {
  try {
    const ouvertes = await prismaSystem.clientRequest.findMany({ where: { cabinetId, clientId, statut: { in: ["ENVOYEE", "A_REVOIR"] } }, select: { titre: true, details: true, echeance: true }, take: 30 });
    if (!ouvertes.length) return false;
    const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId }, select: { companyName: true, firstName: true, lastName: true } });
    const nom = client?.companyName || [client?.firstName, client?.lastName].filter(Boolean).join(" ") || "";
    const auteur = await auteurCabinet(cabinetId, userId);
    const canal = await canalClient(cabinetId, clientId, userId ?? undefined);
    if (!canal || !auteur) return false;
    await publierMessage({ cabinetId, canal, auteur, contenu: messageRelance(nom, ouvertes.map((o) => ({ titre: o.titre ?? o.details.slice(0, 80), echeance: o.echeance }))) });
    return true;
  } catch (e) { console.error("Relance demandes impossible:", e); return false; }
}

/** Passe quotidienne : relance chaque client qui a au moins une demande due, un seul message par client. */
export async function relancesAutomatiques(maintenant = new Date()) {
  const ouvertes = await prismaSystem.clientRequest.findMany({
    where: { statut: { in: ["ENVOYEE", "A_REVOIR"] }, echeance: { not: null } },
    select: { id: true, cabinetId: true, clientId: true, statut: true, echeance: true, relances: true, derniereRelanceAt: true },
    take: 20_000,
  });
  const dues = ouvertes.filter((d) => d.cabinetId && relanceDue(d, maintenant));
  const parClient = new Map<string, { cabinetId: string; clientId: string; ids: string[] }>();
  for (const d of dues) {
    const k = `${d.cabinetId}|${d.clientId}`;
    const e = parClient.get(k) ?? { cabinetId: d.cabinetId!, clientId: d.clientId, ids: [] };
    e.ids.push(d.id);
    parClient.set(k, e);
  }
  let clients = 0;
  for (const e of parClient.values()) {
    if (await relancerClient(e.cabinetId, e.clientId, null)) {
      clients++;
      await prismaSystem.clientRequest.updateMany({ where: { id: { in: e.ids } }, data: { relances: { increment: 1 }, derniereRelanceAt: maintenant } });
    }
  }
  return { demandesDues: dues.length, clientsRelances: clients };
}
