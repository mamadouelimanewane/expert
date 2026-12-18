import { prismaSystem } from "@/lib/prisma";
import { adresseDe, categoriser, rattacherClient } from "./tri-email";

/** Trie les e-mails pas encore triés d'un cabinet (catégorie, urgence, dossier client). */
export async function trierEmails(cabinetId: string) {
  const [aTrier, clients] = await Promise.all([
    prismaSystem.communication.findMany({ where: { cabinetId, type: "email", categorie: null }, take: 500, select: { id: true, sender: true, subject: true, content: true, tags: true, clientId: true } }),
    prismaSystem.client.findMany({ where: { cabinetId }, select: { id: true, email: true } }),
  ]);
  let tries = 0, rattaches = 0;
  for (const m of aTrier) {
    const adresse = m.tags.find((t) => t.startsWith("de:"))?.slice(3) ?? adresseDe(m.sender);
    const { categorie, urgence } = categoriser(m.subject ?? "", m.content);
    const r = m.clientId ? { clientId: m.clientId } : rattacherClient(adresse, clients);
    if (r.clientId && !m.clientId) rattaches++;
    await prismaSystem.communication.update({ where: { id: m.id }, data: { categorie, urgence, clientId: r.clientId ?? null, statut: "A_TRAITER" } });
    tries++;
  }
  return { tries, rattaches };
}
