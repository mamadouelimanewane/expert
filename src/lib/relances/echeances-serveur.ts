import { prismaSystem } from "@/lib/prisma";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { lienWhatsApp, normaliserTelephoneSN } from "./pieces-manquantes";
import { urlPortailClient } from "@/lib/portail/lien";
import { cleObjet, declarationsARappeler, facturesARappeler, messageRappel, rappelRecent, type ObjetRappel } from "./echeances-clients";

export type DossierRappel = { clientId: string; nom: string; email: string | null; telephone: string | null; objets: ObjetRappel[]; sujet: string; texte: string; lienWhatsApp: string | null; portail: boolean; dernierRappel: Date | null };

/** Rappels dus pour un cabinet (prismaSystem + cabinetId explicite : utilisable par la tâche quotidienne). */
export async function construireRappels(cabinetId: string, maintenant = new Date(), joursAvant?: number): Promise<DossierRappel[]> {
  const reglage = await prismaSystem.reglageRappels.findUnique({ where: { cabinetId } });
  const jours = joursAvant ?? reglage?.joursAvant ?? 5;
  const [decls, factures] = await Promise.all([
    prismaSystem.taxDeclaration.findMany({ where: { cabinetId, status: { in: ["DRAFT", "PENDING", "REJECTED"] }, dueDate: { lte: new Date(maintenant.getTime() + (jours + 1) * 86_400_000), gte: new Date(maintenant.getTime() - 31 * 86_400_000) } }, select: { id: true, clientId: true, type: true, period: true, dueDate: true, status: true, amount: true }, take: 5000 }),
    prismaSystem.invoice.findMany({ where: { cabinetId, status: { in: ["SENT", "OVERDUE"] }, dueDate: { lt: maintenant } }, select: { id: true, clientId: true, invoiceNumber: true, dueDate: true, total: true, status: true }, take: 5000 }),
  ]);
  const parClient = new Map<string, ObjetRappel[]>();
  const ajouter = (clientId: string, o: ObjetRappel) => { const _l = parClient.get(clientId); if (_l) _l.push(o); else parClient.set(clientId, [o]); };
  for (const o of declarationsARappeler(decls, maintenant, jours)) ajouter(decls.find((d) => d.id === o.id)!.clientId, o);
  // Quand les relances d'honoraires automatiques sont actives, les impayés sont suivis par le recouvrement (pas de double message).
  if (!reglage?.relanceHonorairesAuto) for (const o of facturesARappeler(factures, maintenant)) ajouter(factures.find((f) => f.id === o.id)!.clientId, o);
  if (!parClient.size) return [];
  const ids = [...parClient.keys()];
  const [clients, cabinet, derniers] = await Promise.all([
    prismaSystem.client.findMany({ where: { cabinetId, id: { in: ids }, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true, email: true, phone: true, portalEnabled: true, portalToken: true } }),
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }),
    prismaSystem.rappelClient.findMany({ where: { cabinetId, clientId: { in: ids } }, orderBy: { createdAt: "desc" }, select: { clientId: true, createdAt: true }, take: 5000 }),
  ]);
  const nomCabinet = cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet comptable";
  return clients.map((c) => {
    const nom = c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Madame, Monsieur";
    const objets = parClient.get(c.id) ?? [];
    const lienDepot = c.portalEnabled && c.portalToken ? urlPortailClient(c.portalToken) : null;
    const { sujet, texte } = messageRappel({ nomClient: nom, nomCabinet, objets, lienDepot });
    const telephone = normaliserTelephoneSN(c.phone);
    const email = c.email && /.+@.+\..+/.test(c.email) ? c.email : null;
    return { clientId: c.id, nom, email, telephone, objets, sujet, texte, lienWhatsApp: telephone ? lienWhatsApp(telephone, texte) : null, portail: !!lienDepot, dernierRappel: derniers.find((d) => d.clientId === c.id)?.createdAt ?? null };
  }).sort((a, b) => b.objets.length - a.objets.length);
}

export async function tracerRappel(p: { cabinetId: string; clientId: string; canal: string; auto?: boolean; objets: ObjetRappel[]; parId?: string | null }) {
  await prismaSystem.rappelClient.create({ data: { cabinetId: p.cabinetId, clientId: p.clientId, canal: p.canal, auto: !!p.auto, objets: p.objets.map(cleObjet), parId: p.parId ?? null } });
}

/** Tâche quotidienne : e-mails automatiques pour les cabinets qui l'ont activé, un par client et par semaine au plus. */
export async function rappelsAutomatiques(maintenant = new Date()) {
  if (!isEmailSendConfigured()) return { envoyes: 0, raison: "e-mail non configuré" };
  const reglages = await prismaSystem.reglageRappels.findMany({ where: { emailAuto: true }, take: 500 });
  let envoyes = 0, ignores = 0;
  for (const r of reglages) {
    const dossiers = await construireRappels(r.cabinetId, maintenant, r.joursAvant);
    for (const d of dossiers) {
      if (!d.email || (d.dernierRappel && rappelRecent([{ createdAt: d.dernierRappel }], maintenant))) { ignores++; continue; }
      try {
        await sendEmail({ to: d.email, subject: d.sujet, text: d.texte });
        await tracerRappel({ cabinetId: r.cabinetId, clientId: d.clientId, canal: "EMAIL", auto: true, objets: d.objets });
        envoyes++;
      } catch { ignores++; }
    }
  }
  return { cabinets: reglages.length, envoyes, ignores };
}
