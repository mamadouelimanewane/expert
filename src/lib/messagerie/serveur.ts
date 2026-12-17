import { prismaSystem } from "@/lib/prisma";
import { apercu, cleDirect, extraireMentions, nomDirect, peutVoirCanal, type TypeCanal } from "@/lib/messagerie/regles";

// ─────────────────────────────────────────────────────────────────────────────
// Messagerie — accès aux données. Toutes les requêtes portent explicitement le
// cabinetId (et le clientId côté portail) : ces fonctions servent aussi bien
// aux routes du personnel qu'aux routes du portail client.
// ─────────────────────────────────────────────────────────────────────────────

export type PieceJointe = { documentId: string; nom: string; mimeType: string; taille: number };
export type MembreEquipe = { id: string; nom: string; role: string };

type CanalBrut = {
  id: string; type: string; nom: string; description: string | null; prive: boolean; membresIds: string[];
  clientId: string | null; createdById: string | null; archive: boolean; dernierMessageAt: Date; dernierApercu: string | null;
};

const SELECT_CANAL = { id: true, type: true, nom: true, description: true, prive: true, membresIds: true, clientId: true, createdById: true, archive: true, dernierMessageAt: true, dernierApercu: true } as const;

export async function equipe(cabinetId: string): Promise<MembreEquipe[]> {
  const users = await prismaSystem.user.findMany({
    where: { cabinetId, isActive: true },
    select: { id: true, firstName: true, lastName: true, role: true },
    orderBy: { firstName: "asc" },
    take: 500,
  });
  return users.map((u: { id: string; firstName: string; lastName: string; role: string }) => ({ id: u.id, nom: `${u.firstName} ${u.lastName}`.trim(), role: u.role }));
}

export async function canalVisible(cabinetId: string, canalId: string, userId: string): Promise<CanalBrut | null> {
  if (!/^[a-f0-9]{24}$/i.test(canalId)) return null;
  const canal = (await prismaSystem.canal.findFirst({ where: { id: canalId, cabinetId }, select: SELECT_CANAL })) as CanalBrut | null;
  if (!canal || !peutVoirCanal({ type: canal.type as TypeCanal, prive: canal.prive, membresIds: canal.membresIds }, userId)) return null;
  return canal;
}

/** Canal #général créé au premier accès, pour que la messagerie ne soit jamais vide. */
export async function assurerCanalGeneral(cabinetId: string, userId: string) {
  const existe = await prismaSystem.canal.findFirst({ where: { cabinetId, type: "EQUIPE" }, select: { id: true } });
  if (existe) return;
  await prismaSystem.canal.create({
    data: { cabinetId, type: "EQUIPE", nom: "général", description: "Annonces et échanges de tout le cabinet", prive: false, membresIds: [], createdById: userId, dernierApercu: null },
  });
}

/** Conversation d'un client, créée au besoin ; les anciens messages du portail y sont repris. */
export async function canalClient(cabinetId: string, clientId: string, creePar?: string): Promise<CanalBrut | null> {
  const existant = (await prismaSystem.canal.findFirst({ where: { cabinetId, clientId, type: "CLIENT" }, select: SELECT_CANAL })) as CanalBrut | null;
  if (existant) return existant;
  const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  if (!client) return null;
  const nom = client.companyName || `${client.firstName ?? ""} ${client.lastName ?? ""}`.trim() || "Client";
  const anciens = await prismaSystem.communication.findMany({ where: { cabinetId, clientId, type: "portal" }, orderBy: { date: "asc" }, take: 500 });
  const canal = (await prismaSystem.canal.create({
    data: {
      cabinetId, type: "CLIENT", nom, prive: false, membresIds: [], clientId, createdById: creePar ?? null,
      dernierMessageAt: anciens.length ? anciens[anciens.length - 1].date : new Date(),
      dernierApercu: anciens.length ? apercu(anciens[anciens.length - 1].content, anciens[anciens.length - 1].sender === "client" ? nom : "Cabinet") : null,
    },
    select: SELECT_CANAL,
  })) as CanalBrut;
  if (anciens.length) {
    await prismaSystem.messageCanal.createMany({
      data: anciens.map((m: { sender: string; content: string; date: Date }) => ({
        cabinetId, canalId: canal.id, auteurType: m.sender === "client" ? "CLIENT" : "STAFF",
        auteurNom: m.sender === "client" ? nom : "Cabinet", contenu: m.content, mentionsIds: [], createdAt: m.date,
        // MongoDB : un champ absent ne répond pas au filtre « = null », on l'écrit donc explicitement.
        parentId: null, supprimeAt: null, modifieAt: null,
      })),
    });
  }
  return canal;
}

/** Conversation directe entre ces membres, retrouvée si elle existe déjà. */
export async function canalDirect(cabinetId: string, membresIds: string[], creePar: string): Promise<CanalBrut> {
  const ids = [...new Set([...membresIds, creePar])];
  const cle = cleDirect(ids);
  const existant = (await prismaSystem.canal.findFirst({ where: { cabinetId, type: "DIRECT", cleDirect: cle }, select: SELECT_CANAL })) as CanalBrut | null;
  if (existant) return existant;
  return (await prismaSystem.canal.create({
    data: { cabinetId, type: "DIRECT", nom: "direct", prive: true, membresIds: ids, cleDirect: cle, createdById: creePar },
    select: SELECT_CANAL,
  })) as CanalBrut;
}

export async function marquerLu(cabinetId: string, canalId: string, lecteur: string) {
  await prismaSystem.lectureCanal.upsert({
    where: { canalId_lecteur: { canalId, lecteur } },
    create: { cabinetId, canalId, lecteur, luAt: new Date() },
    update: { luAt: new Date() },
  });
}

/** Liste des conversations visibles par un collaborateur, avec leurs messages non lus. */
export async function listerCanaux(cabinetId: string, userId: string) {
  const [canaux, lectures, membres] = await Promise.all([
    prismaSystem.canal.findMany({
      where: { cabinetId, archive: false, OR: [{ type: "CLIENT" }, { type: "EQUIPE", prive: false }, { membresIds: { has: userId } }] },
      select: SELECT_CANAL,
      orderBy: { dernierMessageAt: "desc" },
      take: 400,
    }) as Promise<CanalBrut[]>,
    prismaSystem.lectureCanal.findMany({ where: { cabinetId, lecteur: userId }, select: { canalId: true, luAt: true }, take: 2000 }),
    equipe(cabinetId),
  ]);
  const lu = new Map(lectures.map((l: { canalId: string; luAt: Date }) => [l.canalId, l.luAt]));
  const nonLus = await Promise.all(canaux.map((c) => {
    const depuis = lu.get(c.id);
    if (depuis && depuis >= c.dernierMessageAt) return 0;
    return prismaSystem.messageCanal.count({
      where: { cabinetId, canalId: c.id, NOT: { auteurId: userId }, ...(depuis ? { createdAt: { gt: depuis } } : {}) },
    });
  }));
  return canaux.map((c, i) => ({
    ...c,
    nom: c.type === "DIRECT" ? nomDirect(membres.filter((m) => c.membresIds.includes(m.id)), userId) : c.nom,
    nonLus: nonLus[i],
  }));
}

type Auteur = { type: "STAFF"; id: string; nom: string } | { type: "CLIENT"; nom: string };

/** Publie un message et prévient les personnes concernées (mentions, conversation directe, message client). */
export async function publierMessage(opts: {
  cabinetId: string; canal: CanalBrut; auteur: Auteur; contenu: string;
  parentId?: string | null; interne?: boolean; piecesJointes?: PieceJointe[];
  visio?: { salle: string; mode: string } | null;
}) {
  const { cabinetId, canal, auteur, contenu } = opts;
  const membres = await equipe(cabinetId);
  const { ids: mentionnes, tous } = extraireMentions(contenu, membres);
  let parentId: string | null = null;
  if (opts.parentId && /^[a-f0-9]{24}$/i.test(opts.parentId)) {
    const parent = await prismaSystem.messageCanal.findFirst({ where: { id: opts.parentId, cabinetId, canalId: canal.id, parentId: null }, select: { id: true, interne: true } });
    if (parent) parentId = parent.id;
  }
  const interne = auteur.type === "STAFF" && canal.type === "CLIENT" && !!opts.interne;

  const message = await prismaSystem.messageCanal.create({
    data: {
      cabinetId, canalId: canal.id, auteurType: auteur.type, auteurId: auteur.type === "STAFF" ? auteur.id : null,
      auteurNom: auteur.nom, contenu, parentId, mentionsIds: mentionnes, interne,
      // MongoDB : un champ absent ne répond pas au filtre « = null », on l'écrit donc explicitement.
      supprimeAt: null, modifieAt: null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      piecesJointes: (opts.piecesJointes?.length ? opts.piecesJointes : undefined) as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      visio: (opts.visio ?? undefined) as any,
    },
  });
  await Promise.all([
    parentId ? prismaSystem.messageCanal.update({ where: { id: parentId }, data: { nbReponses: { increment: 1 } } }) : null,
    !parentId ? prismaSystem.canal.update({ where: { id: canal.id }, data: { dernierMessageAt: message.createdAt, dernierApercu: apercu(interne ? `[note interne] ${contenu}` : contenu, auteur.nom) } })
      : prismaSystem.canal.update({ where: { id: canal.id }, data: { dernierMessageAt: message.createdAt } }),
    auteur.type === "STAFF" ? marquerLu(cabinetId, canal.id, auteur.id) : null,
  ]);

  // Notifications : mentions ; tous les membres d'une conversation directe ;
  // pour un message du client, les collaborateurs qui suivent ce dossier.
  const destinataires = new Set<string>(mentionnes);
  if (tous) {
    const cible = canal.type === "EQUIPE" && !canal.prive ? membres.map((m) => m.id) : canal.membresIds;
    cible.forEach((id) => destinataires.add(id));
  }
  if (canal.type === "DIRECT") canal.membresIds.forEach((id) => destinataires.add(id));
  if (auteur.type === "CLIENT") {
    const suiveurs = await prismaSystem.lectureCanal.findMany({ where: { cabinetId, canalId: canal.id, NOT: { lecteur: "client" } }, select: { lecteur: true }, take: 50 });
    const ids = suiveurs.map((s: { lecteur: string }) => s.lecteur).filter((id: string) => membres.some((m) => m.id === id));
    (ids.length ? ids : membres.filter((m) => m.role === "ADMIN").map((m) => m.id)).forEach((id: string) => destinataires.add(id));
  }
  if (auteur.type === "STAFF") destinataires.delete(auteur.id);
  const nomCanal = canal.type === "DIRECT" ? "message direct" : canal.type === "CLIENT" ? canal.nom : `#${canal.nom}`;
  if (destinataires.size) {
    await prismaSystem.notification.createMany({
      data: [...destinataires].map((userId) => ({
        cabinetId, userId, type: "INFO",
        title: auteur.type === "CLIENT" ? `Message de ${canal.nom}` : mentionnes.includes(userId) ? `${auteur.nom} vous a mentionné` : `${auteur.nom} — ${nomCanal}`,
        message: `${contenu.slice(0, 180)}${contenu.length > 180 ? "…" : ""}`,
      })),
    }).catch(() => undefined);
  }
  return message;
}

/** Forme envoyée aux écrans ; côté client, les notes internes ne sortent jamais. */
export function formaterMessage(m: {
  id: string; auteurType: string; auteurId: string | null; auteurNom: string; contenu: string; parentId: string | null; nbReponses: number;
  mentionsIds: string[]; piecesJointes: unknown; interne: boolean; reactions: unknown; modifieAt: Date | null; supprimeAt: Date | null; createdAt: Date;
  visio?: unknown;
}) {
  const supprime = !!m.supprimeAt;
  return {
    id: m.id, auteurType: m.auteurType, auteurId: m.auteurId, auteurNom: m.auteurNom,
    contenu: supprime ? "" : m.contenu, supprime, parentId: m.parentId, nbReponses: m.nbReponses,
    mentionsIds: m.mentionsIds, interne: m.interne,
    piecesJointes: supprime ? [] : (Array.isArray(m.piecesJointes) ? (m.piecesJointes as PieceJointe[]) : []),
    reactions: (m.reactions && typeof m.reactions === "object" ? m.reactions : {}) as Record<string, string[]>,
    modifie: !!m.modifieAt, createdAt: m.createdAt.toISOString(),
    visio: !supprime && m.visio && typeof m.visio === "object" ? { salle: String((m.visio as { salle?: unknown }).salle ?? "") } : null,
  };
}
